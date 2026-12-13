import { Effect, Option, Redacted } from 'effect'
import { constant } from '../const/constant'
import { isDel, settingConst, userConst, verifyRecordType } from '../const/entity-const'
import { KvConst } from '../const/kv-const'
import { AppConfig } from '../core/config'
import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError, ValidationError } from '../core/errors'
import { t } from '../core/i18n'
import { KvStore } from '../core/kv'
import type { AuthSession, AuthUser } from '../types'
import { generateJwt, hashPassword, verifyJwt, verifyPassword } from '../utils/crypto'
import { emailUtils } from '../utils/email-utils'
import { verifyUtils } from '../utils/verify-utils'
import { accountService } from './account'
import { regKeyService } from './reg-key'
import { roleService } from './role'
import { settingService } from './setting'
import { userService } from './user'
import { verifyRecordService } from './verify-record'

export interface ClientMeta {
  readonly ip: string
  readonly os: string
  readonly browser: string
  readonly device: string
}

const createSession = Effect.fn('auth.createSession')(function* (authUser: AuthUser) {
  const config = yield* AppConfig
  const kv = yield* KvStore
  const sessionToken = crypto.randomUUID()
  const jwt = yield* Effect.promise(() =>
    generateJwt(
      Redacted.value(config.jwtSecret),
      { userId: authUser.userId, token: sessionToken, gen: constant.AUTH_GEN },
      constant.TOKEN_EXPIRE
    )
  )

  const existingOpt = yield* kv.getJson<AuthSession>(KvConst.AUTH_INFO + authUser.userId)
  const tokens =
    Option.isSome(existingOpt) && Array.isArray(existingOpt.value.tokens)
      ? [...existingOpt.value.tokens.slice(-9), sessionToken]
      : [sessionToken]

  const session: AuthSession = {
    user: authUser,
    tokens,
    refreshTime: new Date().toISOString()
  }
  yield* kv.put(KvConst.AUTH_INFO + authUser.userId, JSON.stringify(session), {
    expirationTtl: constant.TOKEN_EXPIRE
  })
  return jwt
})

export const authService = {
  createSession,

  login: Effect.fn('auth.login')(function* (
    params: { email: string; password: string; token?: string | undefined },
    meta: ClientMeta,
    isOauth = false
  ) {
    const s = yield* settingService.query()
    if (!isOauth) {
      if (s.loginVerify === settingConst.loginVerify.OPEN) {
        yield* settingService.verifyTurnstile(params.token)
      } else if (s.loginVerify === settingConst.loginVerify.COUNT) {
        const needVerify = yield* verifyRecordService.isOpenTurnstile(
          meta.ip,
          verifyRecordType.LOGIN,
          s.loginVerifyCount
        )
        if (needVerify) yield* settingService.verifyTurnstile(params.token)
        yield* verifyRecordService.increase(meta.ip, verifyRecordType.LOGIN)
      }
    }

    const emailAddr = params.email.trim().toLowerCase()
    if (!emailAddr || !params.password) {
      return yield* new ValidationError({ message: t('emptyEmail') })
    }

    const userRow = yield* userService.selectByEmailIncludeDel(emailAddr)
    if (!userRow) return yield* new NotFoundError({ message: t('notExistUser') })
    if (userRow.isDel === isDel.DELETE) return yield* new ForbiddenError({ message: t('isDelUser') })
    if (userRow.status === userConst.status.BAN) return yield* new ForbiddenError({ message: t('isBanUser') })

    if (!isOauth) {
      const valid = yield* Effect.promise(() =>
        verifyPassword(params.password, userRow.salt, userRow.password)
      )
      if (!valid) return yield* new UnauthorizedError({ message: t('IncorrectPwd') })
    }

    yield* userService.updateUserInfo(userRow.userId, meta)
    const jwt = yield* createSession({
      userId: userRow.userId,
      email: userRow.email,
      type: userRow.type
    })
    return { token: jwt }
  }),

  register: Effect.fn('auth.register')(function* (
    params: { email: string; password: string; code?: string | undefined; token?: string | undefined },
    meta: ClientMeta,
    isOauth = false
  ) {
    const config = yield* AppConfig
    const s = yield* settingService.query()
    if (s.register === settingConst.register.CLOSE && !isOauth) {
      return yield* new ForbiddenError({ message: t('regDisabled') })
    }

    const emailAddr = params.email.trim().toLowerCase()
    if (!verifyUtils.isEmail(emailAddr)) {
      return yield* new ValidationError({ message: t('notEmail') })
    }
    const domain = emailUtils.getDomain(emailAddr)
    if (!config.domains.includes(domain)) {
      return yield* new ValidationError({ message: t('notExistDomain') })
    }
    if (params.password.length < 6) {
      return yield* new ValidationError({ message: t('pwdMinLength') })
    }

    if (!isOauth) {
      const prefix = emailUtils.getName(emailAddr)
      if (s.minEmailPrefix > 0 && prefix.length < s.minEmailPrefix) {
        return yield* new ValidationError({ message: t('emailPrefixMinLength', { count: s.minEmailPrefix }) })
      }
      if (s.emailPrefixFilter.some((f: string) => prefix.toLowerCase().includes(f.toLowerCase()))) {
        return yield* new ValidationError({ message: t('banEmailPrefix') })
      }

      if (s.registerVerify === settingConst.registerVerify.OPEN) {
        yield* settingService.verifyTurnstile(params.token)
      } else if (s.registerVerify === settingConst.registerVerify.COUNT) {
        const needVerify = yield* verifyRecordService.isOpenTurnstile(
          meta.ip,
          verifyRecordType.REG,
          s.regVerifyCount
        )
        if (needVerify) yield* settingService.verifyTurnstile(params.token)
        yield* verifyRecordService.increase(meta.ip, verifyRecordType.REG)
      }
    }

    let roleId: number | undefined
    let regKeyId = 0

    if (!isOauth) {
      if (s.regKey === settingConst.regKey.OPEN && !params.code) {
        return yield* new ValidationError({ message: t('emptyRegKey') })
      }
      if (params.code && s.regKey !== settingConst.regKey.CLOSE) {
        const keyRow = yield* regKeyService.reduceCount(params.code)
        roleId = keyRow.roleId
        regKeyId = keyRow.regKeyId
      }
    }

    const existingAcc = yield* accountService.selectByEmailIncludeDel(emailAddr)
    if (existingAcc) {
      return yield* new ConflictError({ message: t('isRegAccount') })
    }

    if (roleId === undefined) {
      const defaultRole = yield* roleService.selectDefaultRole()
      if (!defaultRole) return yield* new NotFoundError({ message: t('roleNotExist') })
      roleId = defaultRole.roleId
    }

    const { salt, hash } = yield* Effect.promise(() => hashPassword(params.password))
    const userId = yield* userService.insert({
      email: emailAddr,
      password: hash,
      salt,
      type: roleId,
      regKeyId
    })
    yield* userService.updateUserInfo(userId, meta, true)
    yield* accountService.insert({
      userId,
      email: emailAddr,
      name: emailUtils.getName(emailAddr)
    })

    if (isOauth) {
      return { userId }
    }
    const jwt = yield* createSession({ userId, email: emailAddr, type: roleId })
    return { token: jwt }
  }),

  logout: Effect.fn('auth.logout')(function* (userId: number, rawJwt: string | undefined) {
    const config = yield* AppConfig
    const kv = yield* KvStore
    if (!rawJwt) return
    const payload = yield* Effect.promise(() => verifyJwt(Redacted.value(config.jwtSecret), rawJwt))
    if (!payload) return
    const sessionOpt = yield* kv.getJson<AuthSession>(KvConst.AUTH_INFO + userId)
    if (Option.isNone(sessionOpt)) return
    const nextTokens = sessionOpt.value.tokens.filter((tk) => tk !== payload.token)
    yield* kv.put(
      KvConst.AUTH_INFO + userId,
      JSON.stringify({ ...sessionOpt.value, tokens: nextTokens }),
      { expirationTtl: constant.TOKEN_EXPIRE }
    )
  })
}
