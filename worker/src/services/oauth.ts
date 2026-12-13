import { Effect } from 'effect'
import { and, eq, lt } from 'drizzle-orm'
import dayjs from 'dayjs'
import { Database } from '../core/database'
import { ExternalServiceError, ForbiddenError, ValidationError } from '../core/errors'
import { t } from '../core/i18n'
import { oauth } from '../db/schema'
import { authService, type ClientMeta } from './auth'
import { settingService } from './setting'
import { userService } from './user'

type Platform = 'linuxdo' | 'github' | 'google'

export const oauthService = {
  clearNoBindOathUser: Effect.fn('oauth.clearNoBind')(function* () {
    const db = yield* Database
    const cutoff = dayjs().subtract(1, 'day').format('YYYY-MM-DD HH:mm:ss')
    yield* db.runWrite(
      db.db.delete(oauth).where(and(eq(oauth.userId, 0), lt(oauth.createTime, cutoff))).run()
    )
  }),

  loginWithPlatform: Effect.fn('oauth.loginWithPlatform')(function* (
    platform: Platform,
    code: string,
    origin: string,
    meta: ClientMeta
  ) {
    const db = yield* Database
    const s = yield* settingService.query()

    let oauthUserId = ''
    let username = ''
    let name = ''
    let avatar = ''

    if (platform === 'linuxdo') {
      if (s.linuxdoSwitch !== 0) return yield* new ForbiddenError({ message: t('oauthDisabled') || 'OAuth disabled' })
      const tokenRes = yield* Effect.tryPromise({
        try: async () => {
          const resp = await fetch('https://connect.linux.do/oauth2/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              client_id: s.linuxdoClientId,
              client_secret: s.linuxdoClientSecret,
              code,
              grant_type: 'authorization_code',
              redirect_uri: `${origin}/oauth/linuxDo`
            })
          })
          return (await resp.json()) as { access_token?: string }
        },
        catch: (e) => new ExternalServiceError({ message: `LinuxDo token error: ${String(e)}` })
      })
      if (!tokenRes.access_token) return yield* new ValidationError({ message: 'OAuth token failed' })
      const userJson = yield* Effect.tryPromise({
        try: async () => {
          const resp = await fetch('https://connect.linux.do/api/user', {
            headers: { Authorization: `Bearer ${tokenRes.access_token}` }
          })
          return (await resp.json()) as { id: number; username: string; name?: string; avatar_url?: string }
        },
        catch: (e) => new ExternalServiceError({ message: `LinuxDo user error: ${String(e)}` })
      })
      oauthUserId = String(userJson.id)
      username = userJson.username
      name = userJson.name || userJson.username
      avatar = userJson.avatar_url || ''
    } else if (platform === 'github') {
      if (s.githubSwitch !== 0) return yield* new ForbiddenError({ message: t('oauthDisabled') || 'OAuth disabled' })
      const tokenRes = yield* Effect.tryPromise({
        try: async () => {
          const resp = await fetch('https://github.com/login/oauth/access_token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
              client_id: s.githubClientId,
              client_secret: s.githubClientSecret,
              code
            })
          })
          return (await resp.json()) as { access_token?: string }
        },
        catch: (e) => new ExternalServiceError({ message: `GitHub token error: ${String(e)}` })
      })
      if (!tokenRes.access_token) return yield* new ValidationError({ message: 'OAuth token failed' })
      const userJson = yield* Effect.tryPromise({
        try: async () => {
          const resp = await fetch('https://api.github.com/user', {
            headers: {
              Authorization: `Bearer ${tokenRes.access_token}`,
              'User-Agent': 'cloud-mail'
            }
          })
          return (await resp.json()) as { id: number; login: string; name?: string; avatar_url?: string }
        },
        catch: (e) => new ExternalServiceError({ message: `GitHub user error: ${String(e)}` })
      })
      oauthUserId = String(userJson.id)
      username = userJson.login
      name = userJson.name || userJson.login
      avatar = userJson.avatar_url || ''
    } else {
      if (s.googleSwitch !== 0) return yield* new ForbiddenError({ message: t('oauthDisabled') || 'OAuth disabled' })
      const tokenRes = yield* Effect.tryPromise({
        try: async () => {
          const resp = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              client_id: s.googleClientId,
              client_secret: s.googleClientSecret,
              code,
              grant_type: 'authorization_code',
              redirect_uri: `${origin}/oauth/google`
            })
          })
          return (await resp.json()) as { access_token?: string }
        },
        catch: (e) => new ExternalServiceError({ message: `Google token error: ${String(e)}` })
      })
      if (!tokenRes.access_token) return yield* new ValidationError({ message: 'OAuth token failed' })
      const userJson = yield* Effect.tryPromise({
        try: async () => {
          const resp = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
            headers: { Authorization: `Bearer ${tokenRes.access_token}` }
          })
          return (await resp.json()) as { id: string; email?: string; name?: string; picture?: string }
        },
        catch: (e) => new ExternalServiceError({ message: `Google user error: ${String(e)}` })
      })
      oauthUserId = userJson.id
      username = userJson.email || userJson.id
      name = userJson.name || username
      avatar = userJson.picture || ''
    }

    let row = yield* db.run(
      db.db
        .select()
        .from(oauth)
        .where(and(eq(oauth.oauthUserId, oauthUserId), eq(oauth.platform, platform)))
        .get()
    )

    if (!row) {
      row = yield* db.runWrite(
        db.db
          .insert(oauth)
          .values({ oauthUserId, username, name, avatar, platform, userId: 0 })
          .returning()
          .get()
      )
    }

    if (row.userId === 0) {
      return { userId: 0, oauthUserId, platform, username, name, avatar }
    }

    const userRow = yield* userService.selectById(row.userId)
    if (!userRow) {
      return { userId: 0, oauthUserId, platform, username, name, avatar }
    }

    yield* userService.updateUserInfo(userRow.userId, meta)
    const token = yield* authService.createSession({
      userId: userRow.userId,
      email: userRow.email,
      type: userRow.type
    })
    return { token }
  }),

  bindUser: Effect.fn('oauth.bindUser')(function* (
    params: { email: string; password: string; oauthUserId: string; platform: string },
    meta: ClientMeta
  ) {
    const db = yield* Database
    const regResult = yield* authService.register(
      { email: params.email, password: params.password },
      meta,
      true
    )
    const userId = 'userId' in regResult ? regResult.userId : 0
    yield* db.runWrite(
      db.db
        .update(oauth)
        .set({ userId })
        .where(and(eq(oauth.oauthUserId, params.oauthUserId), eq(oauth.platform, params.platform)))
        .run()
    )
    const userRow = yield* userService.selectById(userId)
    if (!userRow) return yield* new ValidationError({ message: 'User bind failed' })
    const token = yield* authService.createSession({
      userId: userRow.userId,
      email: userRow.email,
      type: userRow.type
    })
    return { token }
  })
}
