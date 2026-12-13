import type { Context } from 'hono'
import { Effect } from 'effect'
import type { AppError } from '../core/errors'
import { decodeBody, ok } from '../core/http'
import type { AppServices } from '../core/runtime'
import { getAuthUser } from '../middleware/auth'
import { readEmailSchema, sendEmailSchema } from '../schemas'
import { attachmentService } from '../services/attachment'
import { emailService } from '../services/email'
import { readJson } from './base'

export const emailHandlers = {
  list: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const user = getAuthUser(c)
      const res = yield* emailService.list(
        {
          accountId: Number(c.req.query('accountId')),
          emailId: Number(c.req.query('emailId')),
          size: Number(c.req.query('size')),
          type: c.req.query('type') !== undefined ? Number(c.req.query('type')) : 0,
          allReceive: Number(c.req.query('allReceive')),
          timeSort: Number(c.req.query('timeSort')),
          full: c.req.query('full') !== undefined ? Number(c.req.query('full')) : 1
        },
        user.userId
      )
      return ok(c, res)
    }),

  latest: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const user = getAuthUser(c)
      const list = yield* emailService.latest(
        {
          emailId: Number(c.req.query('emailId')),
          accountId: Number(c.req.query('accountId')),
          allReceive: Number(c.req.query('allReceive'))
        },
        user.userId
      )
      return ok(c, list)
    }),

  delete: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const user = getAuthUser(c)
      yield* emailService.delete(c.req.query('emailIds') || '', user.userId)
      return ok(c)
    }),

  attList: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const list = yield* attachmentService.listByEmailId(Number(c.req.query('emailId')))
      return ok(c, list)
    }),

  send: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const user = getAuthUser(c)
      const body = yield* readJson(c)
      const data = yield* decodeBody(sendEmailSchema, body)
      const res = yield* emailService.send(data, user.userId)
      return ok(c, res)
    }),

  read: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const user = getAuthUser(c)
      const body = yield* readJson(c)
      const data = yield* decodeBody(readEmailSchema, body)
      yield* emailService.read(data.emailIds, user.userId)
      return ok(c)
    })
}
