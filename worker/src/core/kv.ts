import { Context, Effect, Layer, Option } from 'effect'
import { AppConfig } from './config'
import { DatabaseError } from './errors'
import { withPgClient } from './pg-client'

export interface KvStoreShape {
  readonly getText: (key: string) => Effect.Effect<Option.Option<string>, DatabaseError>
  readonly getJson: <A>(key: string) => Effect.Effect<Option.Option<A>, DatabaseError>
  readonly getBytes: (key: string) => Effect.Effect<Option.Option<{ data: ArrayBuffer; metadata: unknown }>, DatabaseError>
  readonly put: (
    key: string,
    value: string | ArrayBuffer | ArrayBufferView,
    options?: { expirationTtl?: number; metadata?: Record<string, unknown> }
  ) => Effect.Effect<void, DatabaseError>
  readonly delete: (key: string) => Effect.Effect<void, DatabaseError>
}

export class KvStore extends Context.Service<KvStore, KvStoreShape>()('mail-forge/KvStore') {}

const msgOf = (cause: unknown): string => (cause instanceof Error ? cause.message : String(cause))

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]!)
  }
  return btoa(binary)
}

function fromBase64(b64: string): ArrayBuffer {
  const binary = atob(b64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes.buffer
}

interface PgKvRow {
  value: string
  is_binary: boolean
  metadata: unknown
}

async function fetchPgKvRow(connectionString: string, key: string): Promise<PgKvRow | null> {
  return withPgClient(connectionString, async (client) => {
    const res = await client.query<PgKvRow>(
      `SELECT value, is_binary, metadata
       FROM public.kv_store
       WHERE key = $1 AND (expires_at IS NULL OR expires_at > NOW())
       LIMIT 1`,
      [key]
    )
    return res.rows[0] ?? null
  })
}

export async function readKvJson<A>(
  env: { DATABASE_URL?: string; kv?: KVNamespace },
  key: string
): Promise<A | null> {
  if (env.DATABASE_URL) {
    const row = await fetchPgKvRow(env.DATABASE_URL, key)
    return row ? (JSON.parse(row.value) as A) : null
  }
  return env.kv ? env.kv.get<A>(key, 'json') : null
}

function createPostgresKv(connectionString: string): KvStoreShape {
  return {
    getText: (key) =>
      Effect.tryPromise({
        try: async () => {
          const row = await fetchPgKvRow(connectionString, key)
          return row ? row.value : null
        },
        catch: (e) => new DatabaseError({ message: `PG KV get failed: ${msgOf(e)}`, retryable: true })
      }).pipe(Effect.map(Option.fromNullishOr)),

    getJson: <A>(key: string) =>
      Effect.tryPromise({
        try: async () => {
          const row = await fetchPgKvRow(connectionString, key)
          return row ? (JSON.parse(row.value) as A) : null
        },
        catch: (e) => new DatabaseError({ message: `PG KV getJson failed: ${msgOf(e)}`, retryable: true })
      }).pipe(Effect.map(Option.fromNullishOr)),

    getBytes: (key) =>
      Effect.tryPromise({
        try: async () => {
          const row = await fetchPgKvRow(connectionString, key)
          if (!row) return null
          const data = row.is_binary
            ? fromBase64(row.value)
            : (new TextEncoder().encode(row.value).buffer as ArrayBuffer)
          return { data, metadata: row.metadata ?? null }
        },
        catch: (e) => new DatabaseError({ message: `PG KV getBytes failed: ${msgOf(e)}`, retryable: true })
      }).pipe(Effect.map(Option.fromNullishOr)),

    put: (key, value, options) =>
      Effect.tryPromise({
        try: async () => {
          let serialized: string
          let isBinary = false
          if (typeof value === 'string') {
            serialized = value
          } else if (value instanceof ArrayBuffer) {
            serialized = toBase64(new Uint8Array(value))
            isBinary = true
          } else {
            serialized = toBase64(new Uint8Array(value.buffer, value.byteOffset, value.byteLength))
            isBinary = true
          }

          const expiresAt = options?.expirationTtl
            ? new Date(Date.now() + options.expirationTtl * 1000).toISOString()
            : null

          await withPgClient(connectionString, (client) =>
            client.query(
              `INSERT INTO public.kv_store (key, value, is_binary, metadata, expires_at)
               VALUES ($1, $2, $3, $4::jsonb, $5)
               ON CONFLICT (key) DO UPDATE SET
                 value = EXCLUDED.value,
                 is_binary = EXCLUDED.is_binary,
                 metadata = EXCLUDED.metadata,
                 expires_at = EXCLUDED.expires_at`,
              [key, serialized, isBinary, options?.metadata ? JSON.stringify(options.metadata) : null, expiresAt]
            )
          )
        },
        catch: (e) => new DatabaseError({ message: `PG KV put failed: ${msgOf(e)}`, retryable: false })
      }),

    delete: (key) =>
      Effect.tryPromise({
        try: () =>
          withPgClient(connectionString, (client) =>
            client.query('DELETE FROM public.kv_store WHERE key = $1', [key])
          ).then(() => undefined),
        catch: (e) => new DatabaseError({ message: `PG KV delete failed: ${msgOf(e)}`, retryable: false })
      })
  }
}

export const KvStoreLive: Layer.Layer<KvStore, never, AppConfig> = Layer.effect(
  KvStore,
  Effect.gen(function* () {
    const config = yield* AppConfig
    if (config.env.DATABASE_URL) {
      return createPostgresKv(config.env.DATABASE_URL)
    }

    const kv = config.env.kv
    if (!kv) {
      return {
        getText: () => Effect.fail(new DatabaseError({ message: 'Neither DATABASE_URL nor kv binding configured', retryable: false })),
        getJson: () => Effect.fail(new DatabaseError({ message: 'Neither DATABASE_URL nor kv binding configured', retryable: false })),
        getBytes: () => Effect.fail(new DatabaseError({ message: 'Neither DATABASE_URL nor kv binding configured', retryable: false })),
        put: () => Effect.fail(new DatabaseError({ message: 'Neither DATABASE_URL nor kv binding configured', retryable: false })),
        delete: () => Effect.fail(new DatabaseError({ message: 'Neither DATABASE_URL nor kv binding configured', retryable: false }))
      }
    }

    return {
      getText: (key) =>
        Effect.tryPromise({
          try: () => kv.get(key, 'text'),
          catch: (e) => new DatabaseError({ message: `KV get failed: ${msgOf(e)}`, retryable: true })
        }).pipe(Effect.map(Option.fromNullishOr)),

      getJson: <A>(key: string) =>
        Effect.tryPromise({
          try: () => kv.get<A>(key, 'json'),
          catch: (e) => new DatabaseError({ message: `KV getJson failed: ${msgOf(e)}`, retryable: true })
        }).pipe(Effect.map(Option.fromNullishOr)),

      getBytes: (key) =>
        Effect.tryPromise({
          try: async () => {
            const res = await kv.getWithMetadata(key, 'arrayBuffer')
            return res.value ? { data: res.value, metadata: res.metadata } : null
          },
          catch: (e) => new DatabaseError({ message: `KV getBytes failed: ${msgOf(e)}`, retryable: true })
        }).pipe(Effect.map(Option.fromNullishOr)),

      put: (key, value, options) =>
        Effect.tryPromise({
          try: () => kv.put(key, value, options),
          catch: (e) => new DatabaseError({ message: `KV put failed: ${msgOf(e)}`, retryable: false })
        }),

      delete: (key) =>
        Effect.tryPromise({
          try: () => kv.delete(key),
          catch: (e) => new DatabaseError({ message: `KV delete failed: ${msgOf(e)}`, retryable: false })
        })
    }
  })
)
