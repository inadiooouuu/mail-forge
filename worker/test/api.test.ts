import { afterEach, describe, expect, it } from 'vitest'
import { Effect } from 'effect'
import { app } from '../src/index'
import { setRuntimeOverride } from '../src/core/runtime'
import { KvConst } from '../src/const/kv-const'
import { constant } from '../src/const/constant'
import { generateJwt } from '../src/utils/crypto'
import { installTestRuntime, makeInMemoryKv, makeInMemoryStorage, makeMockConfig, makeNoopDatabase } from './helpers'

afterEach(() => {
  setRuntimeOverride(null)
})

function seedSetting(kv: ReturnType<typeof makeInMemoryKv>) {
  kv.store.set(KvConst.SETTING, {
    register: 0,
    receive: 0,
    title: 'Cloud Mail Test',
    manyEmail: 0,
    addEmail: 0,
    autoRefresh: 2,
    addEmailVerify: 1,
    registerVerify: 1,
    regVerifyCount: 1,
    loginVerify: 1,
    loginVerifyCount: 1,
    addVerifyCount: 1,
    send: 0,
    regKey: 1,
    resendTokens: {},
    emailPrefixFilter: '',
    aiCode: 1,
    aiCodeFilter: '',
    syncDelete: 1,
    minEmailPrefix: 0,
    version: constant.SETTING_VERSION
  })
}

describe('worker HTTP API', () => {
  it('returns OpenAPI 3.1 spec on /openapi.json', async () => {
    const kv = makeInMemoryKv()
    seedSetting(kv)
    installTestRuntime({ kv })

    const res = await app.request('http://localhost/openapi.json', {}, makeMockConfig().env)
    expect(res.status).toBe(200)
    const json = (await res.json()) as { openapi: string; paths: Record<string, unknown> }
    expect(json.openapi).toBe('3.1.0')
    expect(json.paths['/api/login']).toBeDefined()
  })

  it('returns public websiteConfig without auth', async () => {
    const kv = makeInMemoryKv()
    seedSetting(kv)
    installTestRuntime({ kv })

    const res = await app.request('http://localhost/setting/websiteConfig', {}, makeMockConfig().env)
    const json = (await res.json()) as { code: number; data: { title: string; domainList: string[] } }
    expect(json.code).toBe(200)
    expect(json.data.title).toBe('Cloud Mail Test')
    expect(json.data.domainList).toEqual(['@example.com'])
  })

  it('rejects unauthenticated protected route with code 401', async () => {
    const kv = makeInMemoryKv()
    seedSetting(kv)
    installTestRuntime({ kv })

    const res = await app.request('http://localhost/account/list', {}, makeMockConfig().env)
    const json = (await res.json()) as { code: number }
    expect(json.code).toBe(401)
  })

  it('rejects non-admin user lacking RBAC perm with code 403', async () => {
    const kv = makeInMemoryKv()
    seedSetting(kv)
    kv.store.set(`${KvConst.AUTH_INFO}2`, {
      user: { userId: 2, email: 'user@example.com', type: 1 },
      tokens: ['sess-1'],
      refreshTime: new Date().toISOString()
    })
    const db = { ...makeNoopDatabase(), run: () => Effect.succeed([]) as never }
    installTestRuntime({ kv, db })

    const token = await generateJwt('test-jwt-secret', { userId: 2, token: 'sess-1', gen: constant.AUTH_GEN }, 60)
    const res = await app.request(
      'http://localhost/account/list',
      { headers: { Authorization: token } },
      makeMockConfig().env
    )
    const json = (await res.json()) as { code: number }
    expect(json.code).toBe(403)
  })

  it('serves stored objects on /oss/*', async () => {
    const kv = makeInMemoryKv()
    seedSetting(kv)
    const storage = makeInMemoryStorage()
    storage.objects.set('attachments/hello.txt', {
      body: new TextEncoder().encode('hello-file'),
      contentType: 'text/plain'
    })
    installTestRuntime({ kv, storage })

    const res = await app.request('http://localhost/oss/attachments/hello.txt', {}, makeMockConfig().env)
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('hello-file')
  })
})
