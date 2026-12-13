import type { Context } from 'hono'
import { Effect } from 'effect'
import type { AppError } from '../core/errors'
import { decodeBody, ok } from '../core/http'
import type { AppServices } from '../core/runtime'
import { setBackgroundSchema, setBlacklistSchema } from '../schemas'
import { settingService } from '../services/setting'
import { readJson } from './base'

export const settingHandlers = {
  query: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const res = yield* settingService.get(true)
      return ok(c, res)
    }),

  websiteConfig: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const res = yield* settingService.websiteConfig()
      return ok(c, res)
    }),

  set: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const body = (yield* readJson(c)) as Record<string, unknown>
      yield* settingService.set(body)
      return ok(c)
    }),

  setBackground: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const body = yield* readJson(c)
      const data = yield* decodeBody(setBackgroundSchema, body)
      const key = yield* settingService.setBackground(data.background)
      return ok(c, key)
    }),

  deleteBackground: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      yield* settingService.deleteBackground()
      return ok(c)
    }),

  setBlacklist: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const body = yield* readJson(c)
      const data = yield* decodeBody(setBlacklistSchema, body)
      const res = yield* settingService.setBlacklist(data)
      return ok(c, res)
    })
}
