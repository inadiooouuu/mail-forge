import type { Context } from 'hono'
import { Effect } from 'effect'
import type { AppError } from '../core/errors'
import { decodeBody, ok } from '../core/http'
import type { AppServices } from '../core/runtime'
import { getAuthUser } from '../middleware/auth'
import { starEmailSchema } from '../schemas'
import { starService } from '../services/star'
import { readJson } from './base'

export const starHandlers = {
  add: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const user = getAuthUser(c)
      const body = yield* readJson(c)
      const data = yield* decodeBody(starEmailSchema, body)
      yield* starService.add(data.emailId, user.userId)
      return ok(c)
    }),

  list: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const user = getAuthUser(c)
      const res = yield* starService.list(
        {
          emailId: Number(c.req.query('emailId')),
          size: Number(c.req.query('size')),
          full: c.req.query('full') !== undefined ? Number(c.req.query('full')) : 1
        },
        user.userId
      )
      return ok(c, res)
    }),

  cancel: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const user = getAuthUser(c)
      yield* starService.cancel(Number(c.req.query('emailId')), user.userId)
      return ok(c)
    })
}
