import type { Context } from 'hono'
import { Effect } from 'effect'
import type { AppError } from '../core/errors'
import { decodeBody, ok } from '../core/http'
import type { AppServices } from '../core/runtime'
import { getSessionUser } from '../middleware/auth'
import { addRegKeySchema } from '../schemas'
import { regKeyService } from '../services/reg-key'
import { readJson } from './base'

export const regKeyHandlers = {
  add: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const user = getSessionUser(c)
      const body = yield* readJson(c)
      const data = yield* decodeBody(addRegKeySchema, body)
      const created = yield* regKeyService.add(data, user.userId)
      return ok(c, created)
    }),

  list: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const code = c.req.query('code')
      const list = yield* regKeyService.list(code !== undefined ? { code } : {})
      return ok(c, list)
    }),

  delete: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const ids = (c.req.query('regKeyIds') || '').split(',').map(Number).filter((n) => !Number.isNaN(n))
      yield* regKeyService.delete(ids)
      return ok(c)
    }),

  clearNotUse: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      yield* regKeyService.clearNotUse()
      return ok(c)
    }),

  history: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const list = yield* regKeyService.history(Number(c.req.query('regKeyId')))
      return ok(c, list)
    })
}
