import { Context, Effect, Layer, Option } from 'effect'
import { AppConfig } from './config'
import { DatabaseError } from './errors'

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

export const KvStoreLive: Layer.Layer<KvStore, never, AppConfig> = Layer.effect(
  KvStore,
  Effect.gen(function* () {
    const config = yield* AppConfig
    const kv = config.env.kv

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
