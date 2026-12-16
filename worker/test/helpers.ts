import { Effect, Layer, ManagedRuntime, Option, Redacted } from 'effect'
import { AppConfig, type AppConfigShape } from '../src/core/config'
import { Database, type DatabaseShape } from '../src/core/database'
import { KvStore, type KvStoreShape } from '../src/core/kv'
import { Mailer, type MailerShape } from '../src/core/mailer'
import { Storage, type StorageShape, type StoredObject } from '../src/core/storage'
import { TracingLive } from '../src/core/tracing'
import { type AppRuntime, type AppServices, setRuntimeOverride } from '../src/core/runtime'
import type { Bindings } from '../src/types'

export function makeMockConfig(overrides: Partial<AppConfigShape> = {}): AppConfigShape {
  return {
    domains: ['example.com'],
    adminEmail: 'admin@example.com',
    adminPassword: 'adminpassword',
    jwtSecret: Redacted.make('test-jwt-secret'),
    aiModel: '@cf/meta/llama-3.1-8b-instruct-fast',
    analysisCache: false,
    ormLog: false,
    projectLink: true,
    dbDriver: 'd1',
    databaseUrl: undefined,
    env: {
      db: {} as D1Database,
      kv: {} as KVNamespace,
      assets: { fetch: async () => new Response('ok') } as unknown as Fetcher,
      domain: ['example.com'],
      admin: 'admin@example.com',
      jwt_secret: 'test-jwt-secret'
    } as Bindings,
    ...overrides
  }
}

export function makeInMemoryKv(): KvStoreShape & { readonly store: Map<string, unknown> } {
  const store = new Map<string, unknown>()
  return {
    store,
    getText: (key) => Effect.succeed(Option.fromNullishOr(store.get(key) as string | undefined)),
    getJson: <A>(key: string) => Effect.succeed(Option.fromNullishOr(store.get(key) as A | undefined)),
    getBytes: (key) =>
      Effect.succeed(
        Option.fromNullishOr(store.get(key) as { data: ArrayBuffer; metadata: unknown } | undefined)
      ),
    put: (key, value, options) =>
      Effect.sync(() => {
        if (typeof value === 'string') {
          try {
            store.set(key, JSON.parse(value))
          } catch {
            store.set(key, value)
          }
        } else {
          store.set(key, { data: value, metadata: options?.metadata })
        }
      }),
    delete: (key) =>
      Effect.sync(() => {
        store.delete(key)
      })
  }
}

export function makeInMemoryStorage(): StorageShape & { readonly objects: Map<string, StoredObject> } {
  const objects = new Map<string, StoredObject>()
  return {
    objects,
    put: (key, body, options) =>
      Effect.sync(() => {
        const bytes =
          typeof body === 'string'
            ? new TextEncoder().encode(body)
            : body instanceof ArrayBuffer
              ? new Uint8Array(body)
              : body
        objects.set(key, {
          body: bytes,
          contentType: options?.contentType || 'application/octet-stream',
          ...(options?.contentDisposition ? { contentDisposition: options.contentDisposition } : {})
        })
      }),
    get: (key) => Effect.succeed(Option.fromNullishOr(objects.get(key))),
    delete: (keys) =>
      Effect.sync(() => {
        for (const k of Array.isArray(keys) ? keys : [keys]) objects.delete(k)
      })
  }
}

export function makeMockMailer(): MailerShape & { readonly sent: unknown[] } {
  const sent: unknown[] = []
  return {
    sent,
    sendViaCloudflare: (params) =>
      Effect.sync(() => {
        sent.push(params)
        return { id: 'cf-msg-1' }
      }),
    sendViaResend: (_token, payload) =>
      Effect.sync(() => {
        sent.push(payload)
        return { id: 'resend-msg-1' }
      }),
    sendBatchViaResend: (_token, payloads) =>
      Effect.sync(() => {
        sent.push(...payloads)
        return payloads.map((_, i) => ({ id: `resend-batch-${i}` }))
      }),
    forwardRaw: (msg) =>
      Effect.sync(() => {
        sent.push(msg)
      })
  }
}

const makeChainableDb = (): DatabaseShape['db'] => {
  const proxy: unknown = new Proxy(
    () => proxy,
    {
      get: (_t, prop) => (prop === 'then' ? undefined : proxy),
      apply: () => proxy
    }
  )
  return proxy as DatabaseShape['db']
}

export function makeNoopDatabase(): DatabaseShape {
  return {
    db: makeChainableDb(),
    raw: {} as D1Database,
    run: (q) => Effect.promise(() => Promise.resolve(q)),
    runWrite: (q) => Effect.promise(() => Promise.resolve(q)),
    batch: () => Effect.succeed([])
  }
}

export function installTestRuntime(overrides: {
  config?: AppConfigShape
  db?: DatabaseShape
  kv?: KvStoreShape
  storage?: StorageShape
  mailer?: MailerShape
} = {}): AppRuntime {
  const layer: Layer.Layer<AppServices> = Layer.mergeAll(
    Layer.succeed(AppConfig, overrides.config ?? makeMockConfig()),
    Layer.succeed(Database, overrides.db ?? makeNoopDatabase()),
    Layer.succeed(KvStore, overrides.kv ?? makeInMemoryKv()),
    Layer.succeed(Storage, overrides.storage ?? makeInMemoryStorage()),
    Layer.succeed(Mailer, overrides.mailer ?? makeMockMailer()),
    TracingLive
  )
  const runtime = ManagedRuntime.make(layer)
  setRuntimeOverride(runtime)
  return runtime
}
