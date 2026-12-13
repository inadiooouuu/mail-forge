import type { Context } from 'hono'
import { Effect, Option } from 'effect'
import { emailConst } from '../const/entity-const'
import { KvConst } from '../const/kv-const'
import { AppConfig } from '../core/config'
import { ForbiddenError, UnauthorizedError, type AppError } from '../core/errors'
import { decodeBody, ok } from '../core/http'
import { t } from '../core/i18n'
import { KvStore } from '../core/kv'
import type { AppServices } from '../core/runtime'
import { Storage } from '../core/storage'
import { publicAddUserSchema, publicGenTokenSchema } from '../schemas'
import { analysisService } from '../services/analysis'
import { emailService } from '../services/email'
import { telegramService } from '../services/telegram'
import { userService } from '../services/user'
import { verifyPassword } from '../utils/crypto'
import { reqUtils } from '../utils/req-utils'
import { readJson } from './base'

const RESEND_STATUS_MAP: Record<string, number> = {
  'email.sent': emailConst.status.SENT,
  'email.delivered': emailConst.status.DELIVERED,
  'email.bounced': emailConst.status.BOUNCED,
  'email.complained': emailConst.status.COMPLAINED,
  'email.delivery_delayed': emailConst.status.DELAYED,
  'email.failed': emailConst.status.FAILED
}

export const integrationHandlers = {
  analysisEcharts: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const res = yield* analysisService.echarts()
      return ok(c, res)
    }),

  resendWebhook: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const body = (yield* readJson(c)) as {
        type?: string
        data?: { email_id?: string; bounce?: { message?: string } }
      }
      const status = body.type ? RESEND_STATUS_MAP[body.type] : undefined
      if (status !== undefined && body.data?.email_id) {
        yield* emailService.updateEmailStatus({
          status,
          resendEmailId: body.data.email_id,
          message: body.data.bounce?.message || ''
        })
      }
      return ok(c)
    }),

  telegramGetEmail: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const token = c.req.param('token') || ''
      const list = yield* telegramService.getEmailByToken(token)
      return ok(c, list)
    }),

  publicGenToken: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const config = yield* AppConfig
      const kv = yield* KvStore
      const body = yield* readJson(c)
      const data = yield* decodeBody(publicGenTokenSchema, body)
      if (data.email.toLowerCase() !== config.adminEmail.toLowerCase()) {
        return yield* new ForbiddenError({ message: t('unauthorized') })
      }
      const adminRow = yield* userService.selectByEmail(data.email)
      if (!adminRow) return yield* new UnauthorizedError({ message: t('notExistUser') })
      const valid = yield* Effect.promise(() =>
        verifyPassword(data.password, adminRow.salt, adminRow.password)
      )
      if (!valid) return yield* new UnauthorizedError({ message: t('IncorrectPwd') })

      const existing = yield* kv.getText(KvConst.PUBLIC_KEY)
      if (Option.isSome(existing)) return ok(c, { token: existing.value })
      const token = crypto.randomUUID()
      yield* kv.put(KvConst.PUBLIC_KEY, token)
      return ok(c, { token })
    }),

  publicEmailList: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const body = (yield* readJson(c)) as {
        email?: string
        size?: number
        type?: string
      }
      const res = yield* emailService.allList({
        size: body.size ?? 20,
        ...(body.email !== undefined ? { accountEmail: body.email } : {}),
        ...(body.type !== undefined ? { type: body.type } : {})
      })
      return ok(c, res.list)
    }),

  publicAddUser: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const body = yield* readJson(c)
      const data = yield* decodeBody(publicAddUserSchema, body)
      const meta = { ip: reqUtils.getIp(c), ...reqUtils.getUserAgent(c) }
      for (const item of data.list) {
        yield* userService.add({ email: item.email, password: item.password || '123456' }, meta)
      }
      return ok(c)
    }),

  serveOss: (c: Context): Effect.Effect<Response, AppError, AppServices> =>
    Effect.gen(function* () {
      const storage = yield* Storage
      const key = c.req.path.replace(/^\/(oss\/)?/, '')
      const obj = yield* storage.get(key)
      if (Option.isNone(obj)) return c.text('Not Found', 404)
      return new Response(obj.value.body.buffer as ArrayBuffer, {
        status: 200,
        headers: {
          'Content-Type': obj.value.contentType,
          'Cache-Control': 'public, max-age=31536000',
          ...(obj.value.contentDisposition ? { 'Content-Disposition': obj.value.contentDisposition } : {})
        }
      })
    })
}
