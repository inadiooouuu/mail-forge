import { Context, Effect, Layer, Redacted } from 'effect'
import type { Bindings } from '../types'

export interface AppConfigShape {
  readonly domains: ReadonlyArray<string>
  readonly adminEmail: string
  readonly adminPassword: string | undefined
  readonly jwtSecret: Redacted.Redacted<string>
  readonly aiModel: string
  readonly analysisCache: boolean
  readonly ormLog: boolean
  readonly projectLink: boolean
  readonly dbDriver: 'd1' | 'postgres'
  readonly databaseUrl: string | undefined
  readonly env: Bindings
}

const parseDomains = (raw: string | ReadonlyArray<string> | undefined): ReadonlyArray<string> => {
  if (!raw) throw new Error('domain env var is not configured')
  if (Array.isArray(raw)) return raw
  const parsed: unknown = JSON.parse(raw as string)
  if (!Array.isArray(parsed) || !parsed.every((item): item is string => typeof item === 'string')) {
    throw new Error('domain env var must be a JSON string array')
  }
  return parsed
}

export class AppConfig extends Context.Service<AppConfig, AppConfigShape>()('mail-forge/AppConfig') {
  static fromEnv(env: Bindings): AppConfigShape {
    if (!env.jwt_secret) throw new Error('jwt_secret is not configured')
    return {
      domains: parseDomains(env.domain),
      adminEmail: env.admin || '',
      adminPassword: env.password,
      jwtSecret: Redacted.make(env.jwt_secret),
      aiModel: env.ai_model || '@cf/meta/llama-3.1-8b-instruct-fast',
      analysisCache: env.analysis_cache === true || env.analysis_cache === 'true',
      ormLog: env.orm_log === true || env.orm_log === 'true',
      projectLink: env.project_link !== false && env.project_link !== 'false',
      dbDriver: env.DB_DRIVER === 'postgres' || (!env.db && Boolean(env.DATABASE_URL)) ? 'postgres' : 'd1',
      databaseUrl: env.DATABASE_URL,
      env
    }
  }

  static live(env: Bindings): Layer.Layer<AppConfig> {
    return Layer.effect(
      AppConfig,
      Effect.sync(() => AppConfig.fromEnv(env))
    )
  }
}
