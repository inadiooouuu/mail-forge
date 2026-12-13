import { Context, Effect, Layer, Metric, Option } from 'effect'
import { DeleteObjectCommand, DeleteObjectsCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { AppConfig } from './config'
import { KvStore } from './kv'
import { DatabaseError, StorageError } from './errors'
import { storageUploadsTotal } from './metrics'

export interface StoredObject {
  readonly body: Uint8Array
  readonly contentType: string
  readonly contentDisposition?: string
  readonly cacheControl?: string
}

export interface StoragePutOptions {
  readonly contentType?: string
  readonly contentDisposition?: string
  readonly cacheControl?: string
  readonly s3Config?: {
    readonly bucket: string
    readonly region: string
    readonly endpoint: string
    readonly accessKey: string
    readonly secretKey: string
    readonly forcePathStyle: boolean
  }
}

export interface StorageShape {
  readonly put: (
    key: string,
    body: Uint8Array | ArrayBuffer | string,
    options?: StoragePutOptions
  ) => Effect.Effect<void, StorageError | DatabaseError>
  readonly get: (
    key: string,
    s3Config?: StoragePutOptions['s3Config']
  ) => Effect.Effect<Option.Option<StoredObject>, StorageError | DatabaseError>
  readonly delete: (
    key: string | ReadonlyArray<string>,
    s3Config?: StoragePutOptions['s3Config']
  ) => Effect.Effect<void, StorageError | DatabaseError>
}

export class Storage extends Context.Service<Storage, StorageShape>()('mail-forge/Storage') {}

const msgOf = (cause: unknown): string => (cause instanceof Error ? cause.message : String(cause))

const toBytes = (input: Uint8Array | ArrayBuffer | string): Uint8Array => {
  if (typeof input === 'string') return new TextEncoder().encode(input)
  if (input instanceof ArrayBuffer) return new Uint8Array(input)
  return input
}

const makeS3Client = (cfg: NonNullable<StoragePutOptions['s3Config']>): S3Client =>
  new S3Client({
    region: cfg.region || 'auto',
    endpoint: cfg.endpoint,
    credentials: { accessKeyId: cfg.accessKey, secretAccessKey: cfg.secretKey },
    forcePathStyle: cfg.forcePathStyle
  })

export const StorageLive: Layer.Layer<Storage, never, AppConfig | KvStore> = Layer.effect(
  Storage,
  Effect.gen(function* () {
    const config = yield* AppConfig
    const kv = yield* KvStore
    const r2 = config.env.r2

    return {
      put: Effect.fn('Storage.put')(function* (key, body, options) {
        const bytes = toBytes(body)
        const contentType = options?.contentType || 'application/octet-stream'

        if (options?.s3Config?.bucket && options.s3Config.accessKey && options.s3Config.secretKey) {
          const s3 = makeS3Client(options.s3Config)
          yield* Effect.tryPromise({
            try: () =>
              s3.send(
                new PutObjectCommand({
                  Bucket: options.s3Config!.bucket,
                  Key: key,
                  Body: bytes,
                  ContentType: contentType,
                  ContentDisposition: options.contentDisposition,
                  CacheControl: options.cacheControl
                })
              ),
            catch: (e) => new StorageError({ message: `S3 put failed: ${msgOf(e)}` })
          })
          yield* Metric.update(storageUploadsTotal, 1)
          return
        }

        if (r2) {
          yield* Effect.tryPromise({
            try: () =>
              r2.put(key, bytes, {
                httpMetadata: {
                  contentType,
                  ...(options?.contentDisposition ? { contentDisposition: options.contentDisposition } : {}),
                  ...(options?.cacheControl ? { cacheControl: options.cacheControl } : {})
                }
              }),
            catch: (e) => new StorageError({ message: `R2 put failed: ${msgOf(e)}` })
          })
          yield* Metric.update(storageUploadsTotal, 1)
          return
        }

        yield* kv.put(key, bytes, {
          metadata: {
            contentType,
            ...(options?.contentDisposition ? { contentDisposition: options.contentDisposition } : {})
          }
        })
        yield* Metric.update(storageUploadsTotal, 1)
      }),

      get: Effect.fn('Storage.get')(function* (key, s3Config) {
        if (s3Config?.bucket && s3Config.accessKey && s3Config.secretKey) {
          const s3 = makeS3Client(s3Config)
          const res = yield* Effect.tryPromise({
            try: () => s3.send(new GetObjectCommand({ Bucket: s3Config.bucket, Key: key })),
            catch: () => null
          }).pipe(Effect.catch(() => Effect.succeed(null)))
          if (res?.Body) {
            const bytes = yield* Effect.promise<Uint8Array>(() => res.Body!.transformToByteArray())
            return Option.some<StoredObject>({
              body: bytes,
              contentType: res.ContentType || 'application/octet-stream',
              ...(res.ContentDisposition ? { contentDisposition: res.ContentDisposition } : {})
            })
          }
        }

        if (r2) {
          const obj = yield* Effect.tryPromise({
            try: () => r2.get(key),
            catch: (e) => new StorageError({ message: `R2 get failed: ${msgOf(e)}` })
          })
          if (obj) {
            const buf = yield* Effect.promise(() => obj.arrayBuffer())
            return Option.some<StoredObject>({
              body: new Uint8Array(buf),
              contentType: obj.httpMetadata?.contentType || 'application/octet-stream',
              ...(obj.httpMetadata?.contentDisposition ? { contentDisposition: obj.httpMetadata.contentDisposition } : {})
            })
          }
        }

        const kvObj = yield* kv.getBytes(key)
        return Option.map(kvObj, ({ data, metadata }) => {
          const meta = (metadata ?? {}) as Record<string, string>
          return {
            body: new Uint8Array(data),
            contentType: meta.contentType || 'application/octet-stream',
            ...(meta.contentDisposition ? { contentDisposition: meta.contentDisposition } : {})
          }
        })
      }),

      delete: Effect.fn('Storage.delete')(function* (keys, s3Config) {
        const keyList = Array.isArray(keys) ? keys : [keys]
        if (keyList.length === 0) return

        if (s3Config?.bucket && s3Config.accessKey && s3Config.secretKey) {
          const s3 = makeS3Client(s3Config)
          if (keyList.length === 1) {
            yield* Effect.tryPromise({
              try: () => s3.send(new DeleteObjectCommand({ Bucket: s3Config.bucket, Key: keyList[0]! })),
              catch: (e) => new StorageError({ message: `S3 delete failed: ${msgOf(e)}` })
            })
          } else {
            yield* Effect.tryPromise({
              try: () =>
                s3.send(
                  new DeleteObjectsCommand({
                    Bucket: s3Config.bucket,
                    Delete: { Objects: keyList.map((Key) => ({ Key })) }
                  })
                ),
              catch: (e) => new StorageError({ message: `S3 batch delete failed: ${msgOf(e)}` })
            })
          }
          return
        }

        if (r2) {
          yield* Effect.tryPromise({
            try: () => r2.delete([...keyList]),
            catch: (e) => new StorageError({ message: `R2 delete failed: ${msgOf(e)}` })
          })
          return
        }

        yield* Effect.forEach(keyList, (k) => kv.delete(k), { discard: true })
      })
    }
  })
)
