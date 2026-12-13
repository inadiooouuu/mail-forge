import type { Context } from 'hono'
import { Effect } from 'effect'
import type { AppError } from '../core/errors'
import { decodeBody, ok } from '../core/http'
import type { AppServices } from '../core/runtime'
import { getAuthUser } from '../middleware/auth'
import {
  addAccountSchema,
  setAccountNameSchema,
  setAllReceiveSchema,
  setAsTopSchema
} from '../schemas'
import { accountService } from '../services/account'
import { reqUtils } from '../utils/req-utils'
import { readJson } from './base'

export const accountHandlers = {
  list: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const user = getAuthUser(c)
      const list = yield* accountService.list(
        { accountId: Number(c.req.query('accountId')), size: Number(c.req.query('size')) },
        user.userId
      )
      return ok(c, list)
    }),

  add: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const user = getAuthUser(c)
      const body = yield* readJson(c)
      const data = yield* decodeBody(addAccountSchema, body)
      const created = yield* accountService.add(data, user.userId, reqUtils.getIp(c))
      return ok(c, created)
    }),

  delete: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const user = getAuthUser(c)
      const accountId = Number(c.req.query('accountId'))
      yield* accountService.delete(accountId, user.userId)
      return ok(c)
    }),

  setName: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const user = getAuthUser(c)
      const body = yield* readJson(c)
      const data = yield* decodeBody(setAccountNameSchema, body)
      yield* accountService.setName(data.accountId, data.name, user.userId)
      return ok(c)
    }),

  setAllReceive: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const user = getAuthUser(c)
      const body = yield* readJson(c)
      const data = yield* decodeBody(setAllReceiveSchema, body)
      const next = yield* accountService.setAllReceive(data.accountId, user.userId)
      return ok(c, next)
    }),

  setAsTop: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const user = getAuthUser(c)
      const body = yield* readJson(c)
      const data = yield* decodeBody(setAsTopSchema, body)
      yield* accountService.setAsTop(data.accountId, user.userId)
      return ok(c)
    })
}
