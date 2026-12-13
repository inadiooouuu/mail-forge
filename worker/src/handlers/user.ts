import type { Context } from 'hono'
import { Effect } from 'effect'
import type { AppError } from '../core/errors'
import { decodeBody, ok } from '../core/http'
import type { AppServices } from '../core/runtime'
import {
  addUserSchema,
  resetUserSendCountSchema,
  restoreUserSchema,
  setUserPwdSchema,
  setUserStatusSchema,
  setUserTypeSchema
} from '../schemas'
import { accountService } from '../services/account'
import { userService } from '../services/user'
import { reqUtils } from '../utils/req-utils'
import { readJson } from './base'

export const userHandlers = {
  list: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const res = yield* userService.list({
        ...(c.req.query('email') !== undefined ? { email: c.req.query('email')! } : {}),
        num: Number(c.req.query('num')),
        size: Number(c.req.query('size')),
        ...(c.req.query('status') !== undefined ? { status: Number(c.req.query('status')) } : {}),
        ...(c.req.query('type') !== undefined ? { type: Number(c.req.query('type')) } : {}),
        ...(c.req.query('isDel') !== undefined ? { isDel: Number(c.req.query('isDel')) } : {})
      })
      return ok(c, res)
    }),

  add: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const body = yield* readJson(c)
      const data = yield* decodeBody(addUserSchema, body)
      yield* userService.add(data, { ip: reqUtils.getIp(c), ...reqUtils.getUserAgent(c) })
      return ok(c)
    }),

  delete: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const ids = (c.req.query('userIds') || '').split(',').map(Number).filter((n) => !Number.isNaN(n))
      yield* userService.physicsDelete(ids)
      return ok(c)
    }),

  setPwd: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const body = yield* readJson(c)
      const data = yield* decodeBody(setUserPwdSchema, body)
      yield* userService.setPwd(data.userId, data.password)
      return ok(c)
    }),

  setStatus: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const body = yield* readJson(c)
      const data = yield* decodeBody(setUserStatusSchema, body)
      yield* userService.setStatus(data.userId, data.status)
      return ok(c)
    }),

  setType: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const body = yield* readJson(c)
      const data = yield* decodeBody(setUserTypeSchema, body)
      yield* userService.setType(data.userId, data.type)
      return ok(c)
    }),

  resetSendCount: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const body = yield* readJson(c)
      const data = yield* decodeBody(resetUserSendCountSchema, body)
      yield* userService.resetSendCount(data.userId)
      return ok(c)
    }),

  restore: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const body = yield* readJson(c)
      const data = yield* decodeBody(restoreUserSchema, body)
      yield* userService.restore(data.userId, data.type)
      return ok(c)
    }),

  allAccount: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const res = yield* accountService.allAccountList(
        Number(c.req.query('userId')),
        Number(c.req.query('num')) || 1,
        Number(c.req.query('size')) || 20
      )
      return ok(c, res)
    }),

  deleteAccount: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      yield* accountService.physicsDelete(Number(c.req.query('accountId')))
      return ok(c)
    })
}
