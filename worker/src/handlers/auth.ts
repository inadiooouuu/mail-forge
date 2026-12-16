import type { Context } from 'hono'
import { Effect } from 'effect'
import { constant } from '../const/constant'
import type { AppError } from '../core/errors'
import { decodeBody, ok } from '../core/http'
import type { AppServices } from '../core/runtime'
import { getSessionUser } from '../middleware/auth'
import { loginSchema, oauthBindSchema, oauthLoginSchema, registerSchema } from '../schemas'
import { authService } from '../services/auth'
import { oauthService } from '../services/oauth'
import { reqUtils } from '../utils/req-utils'
import { readJson } from './base'

const metaOf = (c: Context) => ({
  ip: reqUtils.getIp(c),
  ...reqUtils.getUserAgent(c)
})

export const authHandlers = {
  login: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const body = yield* readJson(c)
      const data = yield* decodeBody(loginSchema, body)
      const res = yield* authService.login(data, metaOf(c))
      return ok(c, res)
    }),

  register: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const body = yield* readJson(c)
      const data = yield* decodeBody(registerSchema, body)
      const res = yield* authService.register(data, metaOf(c))
      return ok(c, res)
    }),

  logout: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const user = getSessionUser(c)
      yield* authService.logout(user.userId, c.req.header(constant.TOKEN_HEADER))
      return ok(c)
    }),

  oauthLogin:
    (platform: 'linuxdo' | 'github' | 'google') =>
    (c: Context): Effect.Effect<Response, AppError, AppServices> =>
      Effect.gen(function* () {
        const body = yield* readJson(c)
        const data = yield* decodeBody(oauthLoginSchema, body)
        const origin = new URL(c.req.url).origin
        const res = yield* oauthService.loginWithPlatform(platform, data.code, origin, metaOf(c))
        return ok(c, res)
      }),

  oauthBind: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const body = yield* readJson(c)
      const data = yield* decodeBody(oauthBindSchema, body)
      const res = yield* oauthService.bindUser(data, metaOf(c))
      return ok(c, res)
    })
}
