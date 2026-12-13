import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { swaggerUI } from '@hono/swagger-ui'
import { Effect } from 'effect'
import { Database } from './core/database'
import { ok, run } from './core/http'
import { handleInboundEmail } from './email/inbound'
import { accountHandlers } from './handlers/account'
import { allEmailHandlers } from './handlers/all-email'
import { authHandlers } from './handlers/auth'
import { emailHandlers } from './handlers/email'
import { integrationHandlers } from './handlers/integrations'
import { myHandlers } from './handlers/my'
import { regKeyHandlers } from './handlers/reg-key'
import { roleHandlers } from './handlers/role'
import { settingHandlers } from './handlers/setting'
import { starHandlers } from './handlers/star'
import { userHandlers } from './handlers/user'
import { authMiddleware } from './middleware/auth'
import { getOpenApiSpec } from './openapi'
import { handleScheduled } from './scheduled/cron'
import { proxyService } from './services/proxy'
import { settingService } from './services/setting'
import type { Bindings } from './types'
import { handleWsUpgrade } from './websocket/connect'

export { MailHub } from './websocket/hub'

const app = new Hono<{ Bindings: Bindings }>()

app.use('*', cors())
app.use('*', authMiddleware)

app.get('/health', (c) =>
  run(
    c,
    Effect.gen(function* () {
      const db = yield* Database
      yield* db.run(db.raw.prepare('SELECT 1').first())
      return ok(c, { status: 'healthy', database: 'connected' })
    })
  )
)

app.get('/openapi.json', (c) => c.json(getOpenApiSpec(new URL(c.req.url).origin)))
app.get('/docs', swaggerUI({ url: '/api/openapi.json' }))

// Auth & OAuth
app.post('/login', (c) => run(c, authHandlers.login(c)))
app.post('/register', (c) => run(c, authHandlers.register(c)))
app.delete('/logout', (c) => run(c, authHandlers.logout(c)))
app.post('/oauth/linuxDo/login', (c) => run(c, authHandlers.oauthLogin('linuxdo')(c)))
app.post('/oauth/github/login', (c) => run(c, authHandlers.oauthLogin('github')(c)))
app.post('/oauth/google/login', (c) => run(c, authHandlers.oauthLogin('google')(c)))
app.put('/oauth/bindUser', (c) => run(c, authHandlers.oauthBind(c)))

// My
app.get('/my/loginUserInfo', (c) => run(c, myHandlers.loginUserInfo(c)))
app.put('/my/resetPassword', (c) => run(c, myHandlers.resetPassword(c)))
app.delete('/my/delete', (c) => run(c, myHandlers.delete(c)))

// Account
app.get('/account/list', (c) => run(c, accountHandlers.list(c)))
app.post('/account/add', (c) => run(c, accountHandlers.add(c)))
app.delete('/account/delete', (c) => run(c, accountHandlers.delete(c)))
app.put('/account/setName', (c) => run(c, accountHandlers.setName(c)))
app.put('/account/setAllReceive', (c) => run(c, accountHandlers.setAllReceive(c)))
app.put('/account/setAsTop', (c) => run(c, accountHandlers.setAsTop(c)))

// Email
app.get('/email/list', (c) => run(c, emailHandlers.list(c)))
app.get('/email/latest', (c) => run(c, emailHandlers.latest(c)))
app.delete('/email/delete', (c) => run(c, emailHandlers.delete(c)))
app.get('/email/attList', (c) => run(c, emailHandlers.attList(c)))
app.post('/email/send', (c) => run(c, emailHandlers.send(c)))
app.put('/email/read', (c) => run(c, emailHandlers.read(c)))

// All Email (Admin)
app.get('/allEmail/list', (c) => run(c, allEmailHandlers.list(c)))
app.get('/allEmail/latest', (c) => run(c, allEmailHandlers.latest(c)))
app.delete('/allEmail/delete', (c) => run(c, allEmailHandlers.delete(c)))
app.delete('/allEmail/batchDelete', (c) => run(c, allEmailHandlers.batchDelete(c)))

// Star
app.post('/star/add', (c) => run(c, starHandlers.add(c)))
app.get('/star/list', (c) => run(c, starHandlers.list(c)))
app.delete('/star/cancel', (c) => run(c, starHandlers.cancel(c)))

// User (Admin)
app.get('/user/list', (c) => run(c, userHandlers.list(c)))
app.post('/user/add', (c) => run(c, userHandlers.add(c)))
app.delete('/user/delete', (c) => run(c, userHandlers.delete(c)))
app.put('/user/setPwd', (c) => run(c, userHandlers.setPwd(c)))
app.put('/user/setStatus', (c) => run(c, userHandlers.setStatus(c)))
app.put('/user/setType', (c) => run(c, userHandlers.setType(c)))
app.put('/user/resetSendCount', (c) => run(c, userHandlers.resetSendCount(c)))
app.put('/user/restore', (c) => run(c, userHandlers.restore(c)))
app.get('/user/allAccount', (c) => run(c, userHandlers.allAccount(c)))
app.delete('/user/deleteAccount', (c) => run(c, userHandlers.deleteAccount(c)))

// Role (Admin)
app.post('/role/add', (c) => run(c, roleHandlers.add(c)))
app.put('/role/set', (c) => run(c, roleHandlers.set(c)))
app.put('/role/setDefault', (c) => run(c, roleHandlers.setDefault(c)))
app.get('/role/tree', (c) => run(c, roleHandlers.tree(c)))
app.get('/role/list', (c) => run(c, roleHandlers.list(c)))
app.get('/role/selectUse', (c) => run(c, roleHandlers.selectUse(c)))
app.delete('/role/delete', (c) => run(c, roleHandlers.delete(c)))

// RegKey (Admin)
app.post('/regKey/add', (c) => run(c, regKeyHandlers.add(c)))
app.get('/regKey/list', (c) => run(c, regKeyHandlers.list(c)))
app.delete('/regKey/delete', (c) => run(c, regKeyHandlers.delete(c)))
app.delete('/regKey/clearNotUse', (c) => run(c, regKeyHandlers.clearNotUse(c)))
app.get('/regKey/history', (c) => run(c, regKeyHandlers.history(c)))

// Setting
app.get('/setting/query', (c) => run(c, settingHandlers.query(c)))
app.get('/setting/websiteConfig', (c) => run(c, settingHandlers.websiteConfig(c)))
app.put('/setting/set', (c) => run(c, settingHandlers.set(c)))
app.put('/setting/setBackground', (c) => run(c, settingHandlers.setBackground(c)))
app.delete('/setting/deleteBackground', (c) => run(c, settingHandlers.deleteBackground(c)))
app.put('/setting/setBlacklist', (c) => run(c, settingHandlers.setBlacklist(c)))

// Integrations & Media
app.get('/analysis/echarts', (c) => run(c, integrationHandlers.analysisEcharts(c)))
app.post('/webhooks', (c) => run(c, integrationHandlers.resendWebhook(c)))
app.get('/telegram/getEmail/:token', (c) => run(c, integrationHandlers.telegramGetEmail(c)))
app.post('/public/genToken', (c) => run(c, integrationHandlers.publicGenToken(c)))
app.post('/public/emailList', (c) => run(c, integrationHandlers.publicEmailList(c)))
app.post('/public/addUser', (c) => run(c, integrationHandlers.publicAddUser(c)))
app.get('/oss/*', (c) => run(c, integrationHandlers.serveOss(c)))

// Init endpoint
app.get('/init/:secret', (c) =>
  run(
    c,
    Effect.gen(function* () {
      yield* settingService.query()
      return ok(c, { initialized: true })
    })
  )
)

export { app }

export default {
  async fetch(req: Request, env: Bindings, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url)

    if (url.pathname === '/realtime') {
      return handleWsUpgrade(req, env)
    }

    if (url.pathname === '/proxy') {
      const fakeCtx = { env } as never
      return run(fakeCtx, proxyService.fetchImage(url.searchParams))
    }

    if (url.pathname.startsWith('/api/')) {
      url.pathname = url.pathname.replace('/api', '')
      const rewritten = new Request(url.toString(), req)
      return app.fetch(rewritten, env, ctx)
    }

    if (['/oss/', '/static/', '/attachments/'].some((p) => url.pathname.startsWith(p))) {
      const rewritten = new Request(
        `${url.origin}/oss/${url.pathname.replace(/^\/(oss\/)?/, '')}`,
        req
      )
      return app.fetch(rewritten, env, ctx)
    }

    return env.assets.fetch(req)
  },

  email: handleInboundEmail,
  scheduled: handleScheduled
}
