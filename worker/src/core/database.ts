import { Context, Effect, Layer, Metric, Schedule } from 'effect'
import { drizzle as drizzleD1, type DrizzleD1Database } from 'drizzle-orm/d1'
import { drizzle as drizzleProxy } from 'drizzle-orm/sqlite-proxy'
import { schema } from '../db/schema'
import { AppConfig } from './config'
import { DatabaseError } from './errors'
import { dbQueriesTotal } from './metrics'
import { translateSqliteToPg, withPgClient } from './pg-client'

export type DrizzleDb = DrizzleD1Database<typeof schema>

export interface DatabaseShape {
  readonly db: DrizzleDb
  readonly raw: D1Database
  readonly run: <A>(query: PromiseLike<A>) => Effect.Effect<A, DatabaseError>
  readonly runWrite: <A>(query: PromiseLike<A>) => Effect.Effect<A, DatabaseError>
  readonly batch: (statements: ReadonlyArray<D1PreparedStatement>) => Effect.Effect<ReadonlyArray<D1Result>, DatabaseError>
}

export class Database extends Context.Service<Database, DatabaseShape>()('mail-forge/Database') {}

const QUERY_TIMEOUT = '15 seconds'

const errorMessage = (cause: unknown): string => (cause instanceof Error ? cause.message : String(cause))

const statementOf = (query: unknown): string => {
  const candidate = query as { toSQL?: () => { sql: string } }
  if (typeof candidate.toSQL === 'function') {
    try {
      return candidate.toSQL().sql
    } catch {
      // ignore
    }
  }
  return 'd1 query'
}

const readRetrySchedule = Schedule.max([
  Schedule.exponential('50 millis'),
  Schedule.recurs(2)
])

const execute = <A>(query: PromiseLike<A>, system: 'd1' | 'postgres'): Effect.Effect<A, DatabaseError> => {
  const statement = statementOf(query)
  return Effect.tryPromise({
    try: () => Promise.resolve(query),
    catch: (cause) => new DatabaseError({ message: errorMessage(cause), retryable: true })
  }).pipe(
    Effect.timeout(QUERY_TIMEOUT),
    Effect.catchTag('TimeoutError', () =>
      Effect.fail(new DatabaseError({ message: `${system} query timed out: ${statement.slice(0, 120)}`, retryable: false }))
    ),
    Effect.withSpan('db.query', {
      attributes: { 'db.system': system, 'db.statement': statement.trim().slice(0, 500) }
    }),
    Effect.tap(() => Metric.update(dbQueriesTotal, 1))
  )
}

function createPgDatabase(connectionString: string, ormLog: boolean): { db: DrizzleDb; raw: D1Database } {
  const execQuery = async (sql: string, params: unknown[], method: 'run' | 'all' | 'values' | 'get') => {
    const pgSql = translateSqliteToPg(sql)
    return withPgClient(connectionString, async (client) => {
      const useArrayMode = method !== 'run'
      const result = await client.query({
        text: pgSql,
        values: params,
        ...(useArrayMode ? { rowMode: 'array' as const } : {})
      })
      if (method === 'get') {
        return { rows: (result.rows[0] ?? undefined) as unknown[] }
      }
      if (method === 'run') {
        return { rows: [] as unknown[] }
      }
      return { rows: result.rows as unknown[] }
    })
  }

  const db = drizzleProxy(
    (sql, params, method) => execQuery(sql, params, method),
    { schema, logger: ormLog }
  ) as unknown as DrizzleDb

  const raw = {
    prepare(sql: string) {
      let bound: unknown[] = []
      const stmt = {
        bind(...values: unknown[]) {
          bound = values
          return stmt
        },
        async first<T = Record<string, unknown>>() {
          const res = await execQuery(sql, bound, 'get')
          return (res.rows as unknown as T) ?? null
        },
        async all<T = Record<string, unknown>>() {
          const res = await execQuery(sql, bound, 'all')
          return { results: (res.rows ?? []) as T[], success: true, meta: {} }
        },
        async run() {
          await execQuery(sql, bound, 'run')
          return { results: [], success: true, meta: {} }
        },
        _sql: sql,
        _params: bound
      }
      return stmt
    },
    async batch(statements: Array<{ _sql?: string; _params?: unknown[] }>) {
      return withPgClient(connectionString, async (client) => {
        const results: D1Result[] = []
        await client.query('BEGIN')
        try {
          for (const s of statements) {
            const pgSql = translateSqliteToPg(s._sql ?? '')
            const r = await client.query(pgSql, s._params ?? [])
            results.push({ results: r.rows, success: true, meta: {} } as unknown as D1Result)
          }
          await client.query('COMMIT')
        } catch (err) {
          await client.query('ROLLBACK')
          throw err
        }
        return results
      })
    }
  } as unknown as D1Database

  return { db, raw }
}

// ponytail: D1 is RPC-bound per isolate; DB_DRIVER=postgres connects directly via pg + sqlite-proxy.
export const DatabaseLive: Layer.Layer<Database, never, AppConfig> = Layer.effect(
  Database,
  Effect.gen(function* () {
    const config = yield* AppConfig

    if (config.dbDriver === 'postgres') {
      if (!config.databaseUrl) {
        throw new Error('DATABASE_URL is required when DB_DRIVER=postgres')
      }
      const { db, raw } = createPgDatabase(config.databaseUrl, config.ormLog)
      return {
        db,
        raw,
        run: <A>(query: PromiseLike<A>) => Effect.retry(execute(query, 'postgres'), readRetrySchedule),
        runWrite: <A>(query: PromiseLike<A>) => execute(query, 'postgres'),
        batch: (statements) =>
          Effect.tryPromise({
            try: () => raw.batch([...statements]),
            catch: (cause) => new DatabaseError({ message: errorMessage(cause), retryable: false })
          }).pipe(
            Effect.withSpan('db.batch'),
            Effect.tap(() => Metric.update(dbQueriesTotal, statements.length))
          )
      }
    }

    const raw = config.env.db
    if (!raw) {
      throw new Error('D1 binding "db" is not configured in wrangler.jsonc')
    }
    const db = drizzleD1(raw, { schema, logger: config.ormLog })

    return {
      db,
      raw,
      run: <A>(query: PromiseLike<A>) => Effect.retry(execute(query, 'd1'), readRetrySchedule),
      runWrite: <A>(query: PromiseLike<A>) => execute(query, 'd1'),
      batch: (statements) =>
        Effect.tryPromise({
          try: () => raw.batch([...statements]),
          catch: (cause) => new DatabaseError({ message: errorMessage(cause), retryable: false })
        }).pipe(
          Effect.withSpan('db.batch'),
          Effect.tap(() => Metric.update(dbQueriesTotal, statements.length))
        )
    }
  })
)
