import { Effect, Option } from 'effect'
import { eq } from 'drizzle-orm'
import { constant } from '../const/constant'
import { settingConst } from '../const/entity-const'
import { KvConst } from '../const/kv-const'
import { AppConfig } from '../core/config'
import { Database } from '../core/database'
import { DatabaseError, ExternalServiceError, ValidationError } from '../core/errors'
import { t } from '../core/i18n'
import { KvStore } from '../core/kv'
import { Storage } from '../core/storage'
import { perm, role, rolePerm, setting, user } from '../db/schema'
import type { LoadedSetting, SettingRow } from '../types'
import { hashPassword } from '../utils/crypto'
import { emailUtils } from '../utils/email-utils'
import { account } from '../db/schema/accounts'

const DEFAULT_PERMS = [
  { permId: 1, name: '邮件', permKey: null, pid: 0, type: 1, sort: 1 },
  { permId: 2, name: '邮件发送', permKey: 'email:send', pid: 1, type: 2, sort: 1 },
  { permId: 3, name: '邮件删除', permKey: 'email:delete', pid: 1, type: 2, sort: 2 },
  { permId: 4, name: '邮箱侧栏', permKey: null, pid: 0, type: 1, sort: 2 },
  { permId: 5, name: '邮箱查看', permKey: 'account:query', pid: 4, type: 2, sort: 1 },
  { permId: 6, name: '邮箱添加', permKey: 'account:add', pid: 4, type: 2, sort: 2 },
  { permId: 7, name: '邮箱删除', permKey: 'account:delete', pid: 4, type: 2, sort: 3 },
  { permId: 8, name: '个人设置', permKey: null, pid: 0, type: 1, sort: 3 },
  { permId: 9, name: '用户注销', permKey: 'my:delete', pid: 8, type: 2, sort: 1 },
  { permId: 10, name: '分析页', permKey: null, pid: 0, type: 1, sort: 4 },
  { permId: 11, name: '数据查看', permKey: 'analysis:query', pid: 10, type: 2, sort: 1 },
  { permId: 12, name: '用户信息', permKey: null, pid: 0, type: 1, sort: 5 },
  { permId: 13, name: '用户查看', permKey: 'user:query', pid: 12, type: 2, sort: 1 },
  { permId: 14, name: '用户添加', permKey: 'user:add', pid: 12, type: 2, sort: 2 },
  { permId: 15, name: '密码修改', permKey: 'user:set-pwd', pid: 12, type: 2, sort: 3 },
  { permId: 16, name: '状态修改', permKey: 'user:set-status', pid: 12, type: 2, sort: 4 },
  { permId: 17, name: '权限修改', permKey: 'user:set-type', pid: 12, type: 2, sort: 5 },
  { permId: 18, name: '用户删除', permKey: 'user:delete', pid: 12, type: 2, sort: 6 },
  { permId: 19, name: '发件重置', permKey: 'user:reset-send', pid: 12, type: 2, sort: 7 },
  { permId: 20, name: '全部邮件', permKey: null, pid: 0, type: 1, sort: 6 },
  { permId: 21, name: '邮件查看', permKey: 'all-email:query', pid: 20, type: 2, sort: 1 },
  { permId: 22, name: '邮件删除', permKey: 'all-email:delete', pid: 20, type: 2, sort: 2 },
  { permId: 23, name: '权限管理', permKey: null, pid: 0, type: 1, sort: 7 },
  { permId: 24, name: '角色查看', permKey: 'role:query', pid: 23, type: 2, sort: 1 },
  { permId: 25, name: '角色添加', permKey: 'role:add', pid: 23, type: 2, sort: 2 },
  { permId: 26, name: '角色修改', permKey: 'role:set', pid: 23, type: 2, sort: 3 },
  { permId: 27, name: '角色删除', permKey: 'role:delete', pid: 23, type: 2, sort: 4 },
  { permId: 28, name: '系统设置', permKey: null, pid: 0, type: 1, sort: 8 },
  { permId: 29, name: '设置查看', permKey: 'setting:query', pid: 28, type: 2, sort: 1 },
  { permId: 30, name: '设置修改', permKey: 'setting:set', pid: 28, type: 2, sort: 2 },
  { permId: 31, name: '注册码', permKey: null, pid: 0, type: 1, sort: 9 },
  { permId: 32, name: '注册码查看', permKey: 'reg-key:query', pid: 31, type: 2, sort: 1 },
  { permId: 33, name: '注册码添加', permKey: 'reg-key:add', pid: 31, type: 2, sort: 2 },
  { permId: 34, name: '注册码删除', permKey: 'reg-key:delete', pid: 31, type: 2, sort: 3 }
] as const

const ensureSeeded = Effect.fn('setting.ensureSeeded')(function* () {
  const { db } = yield* Database
  const config = yield* AppConfig

  const existingSetting = yield* Effect.tryPromise({
    try: () => db.select().from(setting).get(),
    catch: (e) => new DatabaseError({ message: String(e), retryable: false })
  })
  if (!existingSetting) {
    yield* Effect.tryPromise({
      try: () => db.insert(setting).values({ title: 'Cloud Mail' }).run(),
      catch: (e) => new DatabaseError({ message: String(e), retryable: false })
    })
  }

  const existingRole = yield* Effect.tryPromise({
    try: () => db.select().from(role).get(),
    catch: (e) => new DatabaseError({ message: String(e), retryable: false })
  })
  if (!existingRole) {
    const inserted = yield* Effect.tryPromise({
      try: () =>
        db
          .insert(role)
          .values({ name: 'user', key: 'user', description: 'Default user', isDefault: 1, sort: 1 })
          .returning()
          .get(),
      catch: (e) => new DatabaseError({ message: String(e), retryable: false })
    })
    for (const p of DEFAULT_PERMS) {
      yield* Effect.tryPromise({
        try: () => db.insert(perm).values({ ...p }).onConflictDoNothing().run(),
        catch: (e) => new DatabaseError({ message: String(e), retryable: false })
      })
    }
    for (const permId of [2, 3, 5, 6, 7, 9]) {
      yield* Effect.tryPromise({
        try: () => db.insert(rolePerm).values({ roleId: inserted.roleId, permId }).run(),
        catch: (e) => new DatabaseError({ message: String(e), retryable: false })
      })
    }
  }

  if (config.adminEmail && config.adminPassword) {
    const adminRow = yield* Effect.tryPromise({
      try: () => db.select().from(user).where(eq(user.email, config.adminEmail)).get(),
      catch: (e) => new DatabaseError({ message: String(e), retryable: false })
    })
    if (!adminRow) {
      const { salt, hash } = yield* Effect.promise(() => hashPassword(config.adminPassword!))
      const created = yield* Effect.tryPromise({
        try: () =>
          db
            .insert(user)
            .values({ email: config.adminEmail, password: hash, salt, type: 0 })
            .returning()
            .get(),
        catch: (e) => new DatabaseError({ message: String(e), retryable: false })
      })
      yield* Effect.tryPromise({
        try: () =>
          db
            .insert(account)
            .values({
              userId: created.userId,
              email: config.adminEmail,
              name: emailUtils.getName(config.adminEmail)
            })
            .run(),
        catch: (e) => new DatabaseError({ message: String(e), retryable: false })
      })
    }
  }
})

function loadSetting(
  domains: ReadonlyArray<string>,
  projectLink: boolean,
  raw: Record<string, unknown>
): LoadedSetting {
  const resendRaw = raw.resendTokens
  const resendTokens: Record<string, string> =
    typeof resendRaw === 'string'
      ? (JSON.parse(resendRaw || '{}') as Record<string, string>)
      : ((resendRaw as Record<string, string>) ?? {})
  const prefixRaw = raw.emailPrefixFilter
  const emailPrefixFilter = Array.isArray(prefixRaw)
    ? (prefixRaw as string[])
    : String(prefixRaw || '')
        .split(',')
        .filter(Boolean)

  return {
    ...(raw as unknown as SettingRow),
    resendTokens,
    emailPrefixFilter,
    domainList: domains.map((d) => `@${d}`),
    projectLink,
    loginVerify: (raw.loginVerify as number | undefined) ?? settingConst.loginVerify.CLOSE,
    loginVerifyCount: (raw.loginVerifyCount as number | undefined) ?? 1,
    autoRefresh: Number(raw.autoRefresh) === 1 ? 1 : 2,
    version: constant.SETTING_VERSION
  }
}

const refreshSetting = Effect.fn('setting.refresh')(function* () {
  const db = yield* Database
  const kv = yield* KvStore
  const config = yield* AppConfig

  const row = yield* db.run(db.db.select().from(setting).get())
  if (!row) {
    yield* ensureSeeded()
  }
  const settingRow = (row ?? (yield* db.run(db.db.select().from(setting).get())))!
  const cached = {
    ...settingRow,
    resendTokens: JSON.parse(settingRow.resendTokens || '{}') as Record<string, string>,
    r2Domain: '',
    version: constant.SETTING_VERSION
  }
  yield* kv.put(KvConst.SETTING, JSON.stringify(cached))
  return loadSetting(config.domains, config.projectLink, cached)
})

const querySetting = Effect.fn('setting.query')(function* () {
  const kv = yield* KvStore
  const config = yield* AppConfig
  const cached = yield* kv.getJson<Record<string, unknown>>(KvConst.SETTING)
  if (Option.isSome(cached) && cached.value.version === constant.SETTING_VERSION) {
    return loadSetting(config.domains, config.projectLink, cached.value)
  }
  yield* ensureSeeded()
  return yield* refreshSetting()
})

const getSetting = Effect.fn('setting.get')(function* (maskSecrets = false) {
  const s = yield* querySetting()
  if (!maskSecrets) return s
  return {
    ...s,
    secretKey: s.secretKey ? '******' : '',
    s3SecretKey: s.s3SecretKey ? '******' : '',
    tgBotToken: s.tgBotToken ? '******' : '',
    linuxdoClientSecret: s.linuxdoClientSecret ? '******' : '',
    githubClientSecret: s.githubClientSecret ? '******' : '',
    googleClientSecret: s.googleClientSecret ? '******' : '',
    webhookSecret: s.webhookSecret ? '******' : ''
  }
})

export const settingService = {
  refresh: refreshSetting,
  query: querySetting,
  get: getSetting,

  set: Effect.fn('setting.set')(function* (params: Record<string, unknown>) {
    const db = yield* Database
    const current = yield* querySetting()

    const incomingResend = (params.resendTokens ?? {}) as Record<string, string>
    const mergedResend: Record<string, string> = { ...current.resendTokens, ...incomingResend }
    for (const domain of Object.keys(mergedResend)) {
      if (!mergedResend[domain]) delete mergedResend[domain]
    }

    const updateData: Record<string, unknown> = { ...params, resendTokens: JSON.stringify(mergedResend) }
    if (Array.isArray(params.emailPrefixFilter)) {
      updateData.emailPrefixFilter = params.emailPrefixFilter.join(',')
    }
    if (Array.isArray(params.aiCodeFilter)) {
      updateData.aiCodeFilter = params.aiCodeFilter.join(',')
    }
    if (params.autoRefresh !== undefined) {
      updateData.autoRefresh = Number(params.autoRefresh) === 1 ? 1 : 2
    }
    if (
      params.loginVerifyCount !== undefined &&
      (!Number.isSafeInteger(params.loginVerifyCount) || (params.loginVerifyCount as number) < 1)
    ) {
      updateData.loginVerifyCount = 1
    }

    yield* db.runWrite(db.db.update(setting).set(updateData as Partial<SettingRow>).run())
    yield* refreshSetting()
  }),

  setBlacklist: Effect.fn('setting.setBlacklist')(function* (params: {
    blackSubject: string
    blackContent: string
    blackFrom: string
  }) {
    const db = yield* Database
    yield* db.runWrite(db.db.update(setting).set(params).run())
    yield* refreshSetting()
    return yield* getSetting(true)
  }),

  setBackground: Effect.fn('setting.setBackground')(function* (base64Image: string) {
    const storage = yield* Storage
    const db = yield* Database
    const s = yield* querySetting()
    const match = base64Image.match(/^data:(image\/\w+);base64,(.+)$/)
    if (!match) {
      return yield* new ValidationError({ message: t('notImage') || 'Invalid image' })
    }
    const mimeType = match[1]!
    const ext = mimeType.split('/')[1] || 'png'
    const raw = Uint8Array.from(atob(match[2]!), (c) => c.charCodeAt(0))
    const key = `${constant.BACKGROUND_PREFIX}${crypto.randomUUID()}.${ext}`
    const s3Config = s.bucket
      ? {
          bucket: s.bucket,
          region: s.region,
          endpoint: s.endpoint,
          accessKey: s.s3AccessKey,
          secretKey: s.s3SecretKey,
          forcePathStyle: s.forcePathStyle === 0
        }
      : undefined

    yield* storage.put(key, raw, { contentType: mimeType, ...(s3Config ? { s3Config } : {}) })
    if (s.background) {
      yield* storage.delete(s.background, s3Config).pipe(Effect.catch(() => Effect.void))
    }
    yield* db.runWrite(db.db.update(setting).set({ background: key }).run())
    yield* refreshSetting()
    return key
  }),

  deleteBackground: Effect.fn('setting.deleteBackground')(function* () {
    const storage = yield* Storage
    const db = yield* Database
    const s = yield* querySetting()
    if (s.background) {
      yield* storage.delete(s.background).pipe(Effect.catch(() => Effect.void))
    }
    yield* db.runWrite(db.db.update(setting).set({ background: '' }).run())
    yield* refreshSetting()
  }),

  websiteConfig: Effect.fn('setting.websiteConfig')(function* () {
    const s = yield* querySetting()
    return {
      register: s.register,
      title: s.title,
      manyEmail: s.manyEmail,
      addEmail: s.addEmail,
      autoRefresh: s.autoRefresh,
      registerVerify: s.registerVerify,
      loginVerify: s.loginVerify,
      addEmailVerify: s.addEmailVerify,
      siteKey: s.siteKey,
      regKey: s.regKey,
      background: s.background,
      loginOpacity: s.loginOpacity,
      domainList: s.domainList,
      noticeTitle: s.noticeTitle,
      noticeContent: s.noticeContent,
      noticeType: s.noticeType,
      noticeDuration: s.noticeDuration,
      noticePosition: s.noticePosition,
      noticeOffset: s.noticeOffset,
      noticeWidth: s.noticeWidth,
      notice: s.notice,
      loginDomain: s.loginDomain,
      projectLink: s.projectLink,
      minEmailPrefix: s.minEmailPrefix,
      linuxdoSwitch: s.linuxdoSwitch,
      githubSwitch: s.githubSwitch,
      googleSwitch: s.googleSwitch,
      linuxdoClientId: s.linuxdoClientId,
      githubClientId: s.githubClientId,
      googleClientId: s.googleClientId
    }
  }),

  verifyTurnstile: Effect.fn('setting.verifyTurnstile')(function* (token: string | undefined) {
    const s = yield* querySetting()
    if (!s.secretKey) return
    if (!token) {
      return yield* new ValidationError({ message: t('botVerifyFail') })
    }
    const res = yield* Effect.tryPromise({
      try: async () => {
        const form = new URLSearchParams({ secret: s.secretKey!, response: token })
        const resp = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
          method: 'POST',
          body: form
        })
        return (await resp.json()) as { success: boolean }
      },
      catch: (e) => new ExternalServiceError({ message: `Turnstile error: ${String(e)}` })
    })
    if (!res.success) {
      return yield* new ValidationError({ message: t('botVerifyFail') })
    }
  })
}
