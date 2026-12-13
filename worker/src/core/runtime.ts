import { Layer, ManagedRuntime } from 'effect'
import type { Bindings } from '../types'
import { AppConfig } from './config'
import { Database, DatabaseLive } from './database'
import { KvStore, KvStoreLive } from './kv'
import { Mailer, MailerLive } from './mailer'
import { Storage, StorageLive } from './storage'
import { TracingLive } from './tracing'

export type AppServices = AppConfig | Database | KvStore | Storage | Mailer

export type AppRuntime = ManagedRuntime.ManagedRuntime<AppServices, never>

let runtimeOverride: AppRuntime | null = null

export const setRuntimeOverride = (runtime: AppRuntime | null): void => {
  runtimeOverride = runtime
}

export const getRuntime = (env: Bindings): AppRuntime => {
  if (runtimeOverride) return runtimeOverride

  const configLayer = AppConfig.live(env)
  const kvLayer = KvStoreLive.pipe(Layer.provide(configLayer))
  const dbLayer = DatabaseLive.pipe(Layer.provide(configLayer))
  const storageLayer = StorageLive.pipe(Layer.provide(Layer.mergeAll(configLayer, kvLayer)))
  const mailerLayer = MailerLive.pipe(Layer.provide(configLayer))

  const appLayer = Layer.mergeAll(
    configLayer,
    dbLayer,
    kvLayer,
    storageLayer,
    mailerLayer,
    TracingLive
  )

  return ManagedRuntime.make(appLayer, { memoMap: Layer.makeMemoMapUnsafe() })
}

export const releaseRuntime = (runtime: AppRuntime): Promise<void> => {
  if (runtimeOverride && runtime === runtimeOverride) return Promise.resolve()
  return runtime.dispose().catch(() => undefined)
}
