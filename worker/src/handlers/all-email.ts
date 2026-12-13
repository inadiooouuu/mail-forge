import type { Context } from 'hono'
import { Effect } from 'effect'
import type { AppError } from '../core/errors'
import { ok } from '../core/http'
import type { AppServices } from '../core/runtime'
import { emailService } from '../services/email'

export const allEmailHandlers = {
  list: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const res = yield* emailService.allList({
        emailId: Number(c.req.query('emailId')),
        size: Number(c.req.query('size')),
        ...(c.req.query('type') !== undefined ? { type: c.req.query('type')! } : {}),
        timeSort: Number(c.req.query('timeSort')),
        full: c.req.query('full') !== undefined ? Number(c.req.query('full')) : 1,
        ...(c.req.query('text') !== undefined ? { text: c.req.query('text')! } : {}),
        ...(c.req.query('searchType') !== undefined ? { searchType: c.req.query('searchType')! } : {}),
        ...(c.req.query('userEmail') !== undefined ? { userEmail: c.req.query('userEmail')! } : {}),
        ...(c.req.query('accountEmail') !== undefined ? { accountEmail: c.req.query('accountEmail')! } : {}),
        ...(c.req.query('name') !== undefined ? { name: c.req.query('name')! } : {}),
        ...(c.req.query('subject') !== undefined ? { subject: c.req.query('subject')! } : {})
      })
      return ok(c, res)
    }),

  latest: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const list = yield* emailService.allEmailLatest(Number(c.req.query('emailId')) || 0)
      return ok(c, list)
    }),

  delete: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      yield* emailService.physicsDelete(c.req.query('emailIds') || '')
      return ok(c)
    }),

  batchDelete: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      yield* emailService.physicsDelete(c.req.query('emailIds') || '')
      return ok(c)
    })
}
