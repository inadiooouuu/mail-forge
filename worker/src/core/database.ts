import { Context, Effect, Layer, Metric, Schedule } from 'effect'
import { drizzle, type DrizzleD1Database } from 'drizzle-orm/d1'
import { schema } from '../db/schema'
import { AppConfig } from './config'
import { DatabaseError } from './errors'
import { dbQueriesTotal } from './metrics'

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

const execute = <A>(query: PromiseLike<A>): Effect.Effect<A, DatabaseError> => {
  const statement = statementOf(query)
  return Effect.tryPromise({
    try: () => Promise.resolve(query),
    catch: (cause) => new DatabaseError({ message: errorMessage(cause), retryable: true })
  }).pipe(
    Effect.timeout(QUERY_TIMEOUT),
    Effect.catchTag('TimeoutError', () =>
      Effect.fail(new DatabaseError({ message: `D1 query timed out: ${statement.slice(0, 120)}`, retryable: false }))
    ),
    Effect.withSpan('db.query', {
      attributes: { 'db.system': 'd1', 'db.statement': statement.trim().slice(0, 500) }
    }),
    Effect.tap(() => Metric.update(dbQueriesTotal, 1))
  )
}

// ponytail: D1 is RPC-bound per isolate, so no pg.Pool or Semaphore pooling is needed.
export const DatabaseLive: Layer.Layer<Database, never, AppConfig> = Layer.effect(
  Database,
  Effect.gen(function* () {
    const config = yield* AppConfig
    const raw = config.env.db
    const db = drizzle(raw, { schema, logger: config.ormLog })

    return {
      db,
      raw,
      run: <A>(query: PromiseLike<A>) => Effect.retry(execute(query), readRetrySchedule),
      runWrite: <A>(query: PromiseLike<A>) => execute(query),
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
