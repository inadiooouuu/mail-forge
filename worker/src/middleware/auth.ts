import type { Context, Next } from 'hono'
import { Effect, Option, Redacted } from 'effect'
import dayjs from 'dayjs'
import { constant } from '../const/constant'
import { KvConst } from '../const/kv-const'
import { AppConfig } from '../core/config'
import { ForbiddenError, NotFoundError, UnauthorizedError } from '../core/errors'
import { runForResult } from '../core/http'
import { setLanguage, t } from '../core/i18n'
import { KvStore } from '../core/kv'
import { roleService } from '../services/role'
import { settingService } from '../services/setting'
import { userService } from '../services/user'
import type { AuthSession, AuthUser } from '../types'
import { verifyJwt } from '../utils/crypto'
import { reqUtils } from '../utils/req-utils'

const EXCLUDE_PREFIXES = [
  '/login',
  '/register',
  '/oss',
  '/setting/websiteConfig',
  '/webhooks',
  '/public/genToken',
  '/telegram',
  '/test',
  '/oauth',
  '/health',
  '/openapi.json',
  '/docs'
] as const

const PERM_KEY_MAP = {
  'email:delete': ['/email/delete'],
  'email:send': ['/email/send'],
  'account:add': ['/account/add'],
  'account:query': ['/account/list'],
  'account:delete': ['/account/delete'],
  'my:delete': ['/my/delete'],
  'role:add': ['/role/add'],
  'role:set': ['/role/set', '/role/setDefault'],
  'role:query': ['/role/list', '/role/tree'],
  'role:delete': ['/role/delete'],
  'user:query': ['/user/list', '/user/allAccount'],
  'user:add': ['/user/add'],
  'user:reset-send': ['/user/resetSendCount'],
  'user:set-pwd': ['/user/setPwd'],
  'user:set-status': ['/user/setStatus', '/user/restore'],
  'user:set-type': ['/user/setType'],
  'user:delete': ['/user/delete', '/user/deleteAccount'],
  'all-email:query': ['/allEmail/list', '/allEmail/latest'],
  'all-email:delete': ['/allEmail/delete', '/allEmail/batchDelete'],
  'setting:query': ['/setting/query'],
  'setting:set': ['/setting/set', '/setting/setBackground', '/setting/deleteBackground', '/setting/setBlacklist'],
  'analysis:query': ['/analysis/echarts'],
  'reg-key:add': ['/regKey/add'],
  'reg-key:query': ['/regKey/list', '/regKey/history'],
  'reg-key:delete': ['/regKey/delete', '/regKey/clearNotUse']
} as const

export type PermKey = keyof typeof PERM_KEY_MAP

const REQUIRE_PERM_PATHS: ReadonlyArray<string> = Object.values(PERM_KEY_MAP).flat()

function permKeysToPaths(keys: ReadonlyArray<string>): string[] {
  const paths: string[] = []
  for (const key of keys) {
    const mapped = PERM_KEY_MAP[key as PermKey]
    if (mapped) paths.push(...mapped)
  }
  return paths
}

export async function authMiddleware(c: Context, next: Next): Promise<Response | void> {
  setLanguage(c.req.header('accept-language'))

  const path = c.req.path
  if (EXCLUDE_PREFIXES.some((prefix) => path.startsWith(prefix))) {
    const res = await runForResult(c, settingService.query())
    if (!res.ok) return res.response
    return next()
  }

  if (path.startsWith('/public')) {
    const res = await runForResult(
      c,
      Effect.gen(function* () {
        yield* settingService.query()
        const kv = yield* KvStore
        const storedOpt = yield* kv.getText(KvConst.PUBLIC_KEY)
        const token = c.req.header(constant.TOKEN_HEADER)
        if (Option.isNone(storedOpt) || token !== storedOpt.value) {
          return yield* new UnauthorizedError({ message: t('publicTokenFail') })
        }
        return true
      })
    )
    if (!res.ok) return res.response
    return next()
  }

  const jwt = c.req.header(constant.TOKEN_HEADER)
  const clientMeta = {
    ip: reqUtils.getIp(c),
    ...reqUtils.getUserAgent(c)
  }

  const res = await runForResult(
    c,
    Effect.gen(function* () {
      yield* settingService.query()
      const config = yield* AppConfig
      const kv = yield* KvStore

      if (!jwt) return yield* new UnauthorizedError({ message: t('authExpired') })
      const payload = yield* Effect.promise(() => verifyJwt(Redacted.value(config.jwtSecret), jwt))
      if (!payload || payload.gen !== constant.AUTH_GEN) {
        return yield* new UnauthorizedError({ message: t('authExpired') })
      }

      const sessionOpt = yield* kv.getJson<AuthSession>(KvConst.AUTH_INFO + payload.userId)
      if (Option.isNone(sessionOpt) || !sessionOpt.value.tokens.includes(payload.token)) {
        return yield* new UnauthorizedError({ message: t('authExpired') })
      }

      const authInfo = sessionOpt.value
      if (REQUIRE_PERM_PATHS.some((p) => path.startsWith(p))) {
        const keys = yield* roleService.userPermKeys(authInfo.user.userId)
        const allowed = permKeysToPaths(keys)
        if (!allowed.some((p) => path.startsWith(p)) && authInfo.user.email !== config.adminEmail) {
          return yield* new ForbiddenError({ message: t('unauthorized') })
        }
      }

      // View as user: an admin (or `user:query` holder) may read another user's data by sending this header.
      // `user` stays the real session user for identity/permission/account actions;
      // `actingUser` drives mailbox and email data handlers.
      let actingUser: AuthUser = authInfo.user
      const viewAsId = Number(c.req.header(constant.VIEW_AS_HEADER)) || 0
      if (viewAsId > 0 && viewAsId !== authInfo.user.userId) {
        const keys = yield* roleService.userPermKeys(authInfo.user.userId)
        if (authInfo.user.email !== config.adminEmail && !keys.includes('user:query')) {
          return yield* new ForbiddenError({ message: t('unauthorized') })
        }
        const target = yield* userService.selectById(viewAsId)
        if (!target) return yield* new NotFoundError({ message: t('notExistUser') })
        actingUser = { userId: target.userId, email: target.email, type: target.type }
      }

      const refreshDay = dayjs(authInfo.refreshTime).startOf('day')
      if (!dayjs().startOf('day').isSame(refreshDay)) {
        const updated: AuthSession = { ...authInfo, refreshTime: dayjs().toISOString() }
        yield* userService.updateUserInfo(authInfo.user.userId, clientMeta)
        yield* kv.put(KvConst.AUTH_INFO + payload.userId, JSON.stringify(updated), {
          expirationTtl: constant.TOKEN_EXPIRE
        })
      }

      return { actingUser, sessionUser: authInfo.user }
    })
  )

  if (!res.ok) return res.response
  c.set('user', res.value.actingUser)
  c.set('sessionUser', res.value.sessionUser)
  return next()
}

export const getAuthUser = (c: Context): AuthUser => c.get('user') as AuthUser
export const getSessionUser = (c: Context): AuthUser => c.get('sessionUser') as AuthUser
