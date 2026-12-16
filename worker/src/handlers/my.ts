import type { Context } from 'hono'
import { Effect, Redacted } from 'effect'
import { constant } from '../const/constant'
import { AppConfig } from '../core/config'
import type { AppError } from '../core/errors'
import { decodeBody, ok } from '../core/http'
import type { AppServices } from '../core/runtime'
import { getSessionUser } from '../middleware/auth'
import { resetPasswordSchema } from '../schemas'
import { userService } from '../services/user'
import { verifyJwt } from '../utils/crypto'
import { readJson } from './base'

export const myHandlers = {
  loginUserInfo: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const user = getSessionUser(c)
      const info = yield* userService.loginUserInfo(user.userId)
      return ok(c, info)
    }),

  resetPassword: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const user = getSessionUser(c)
      const config = yield* AppConfig
      const body = yield* readJson(c)
      const data = yield* decodeBody(resetPasswordSchema, body)
      const jwt = c.req.header(constant.TOKEN_HEADER)
      const payload = jwt
        ? yield* Effect.promise(() => verifyJwt(Redacted.value(config.jwtSecret), jwt))
        : null
      yield* userService.resetPassword(data.password, user.userId, user.userId, payload?.token)
      return ok(c)
    }),

  delete: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const user = getSessionUser(c)
      yield* userService.delete(user.userId)
      return ok(c)
    })
}
