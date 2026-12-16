import type { Context } from 'hono'
import { Effect } from 'effect'
import { ValidationError, type AppError } from '../core/errors'
import { decodeBody, ok } from '../core/http'
import type { AppServices } from '../core/runtime'
import { getSessionUser } from '../middleware/auth'
import { roleUpsertSchema, setDefaultRoleSchema } from '../schemas'
import { roleService } from '../services/role'
import { readJson } from './base'

export const roleHandlers = {
  add: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const user = getSessionUser(c)
      const body = yield* readJson(c)
      const data = yield* decodeBody(roleUpsertSchema, body)
      yield* roleService.add(data, user.userId)
      return ok(c)
    }),

  set: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const body = yield* readJson(c)
      const data = yield* decodeBody(roleUpsertSchema, body)
      if (data.roleId === undefined) {
        return yield* new ValidationError({ message: 'roleId is required' })
      }
      yield* roleService.set({ ...data, roleId: data.roleId })
      return ok(c)
    }),

  setDefault: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const body = yield* readJson(c)
      const data = yield* decodeBody(setDefaultRoleSchema, body)
      yield* roleService.setDefault(data.roleId)
      return ok(c)
    }),

  tree: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const tree = yield* roleService.permTree()
      return ok(c, tree)
    }),

  list: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const list = yield* roleService.roleList()
      return ok(c, list)
    }),

  selectUse: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const list = yield* roleService.selectUse()
      return ok(c, list)
    }),

  delete: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      yield* roleService.remove(Number(c.req.query('roleId')))
      return ok(c)
    })
}
