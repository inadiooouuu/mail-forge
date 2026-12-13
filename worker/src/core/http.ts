import type { Context } from 'hono'
import { Effect, Metric, Result, Schema } from 'effect'
import type { Bindings } from '../types'
import { AppError, ValidationError, messageOf, statusOf } from './errors'
import { httpRequestDuration, httpRequestsTotal } from './metrics'
import { type AppServices, getRuntime, releaseRuntime } from './runtime'

export type AppProgram<A> = Effect.Effect<A, AppError, AppServices>

const firstLine = (message: string): string => message.split('\n')[0] ?? message

export const decodeBody = <S extends Schema.Top>(
  schema: S,
  input: unknown
): Effect.Effect<S['Type'], ValidationError, S['DecodingServices']> =>
  Schema.decodeUnknownEffect(schema)(input).pipe(
    Effect.mapError((error) => new ValidationError({ message: firstLine(error.message) }))
  )

export const ok = (c: Context, data: unknown = null): Response =>
  c.json({ code: 200, message: 'success', data: data ?? null })

// mail-vue reads res.data.code on HTTP 200 responses
const errorResponse = (c: Context, error: AppError): Response =>
  c.json({ code: statusOf(error), message: messageOf(error) })

const defectResponse = (c: Context, defect: unknown): Response => {
  console.error('Unhandled API error:', defect)
  const err = defect instanceof Error ? defect : null
  return c.json({ code: 500, message: err ? err.message : String(defect) })
}

const unwrapFiberFailure = (defect: unknown): unknown => {
  if (defect instanceof Error) {
    const cause = (defect as { cause?: unknown }).cause
    if (cause instanceof Error) return cause
  }
  return defect
}

const instrument = (c: Context, program: AppProgram<Response>) =>
  Effect.gen(function* () {
    const startedAt = Date.now()
    const route = c.req.path
    const result = yield* Effect.result(program)
    const status = Result.isSuccess(result) ? result.success.status : statusOf(result.failure)
    const attributes = {
      'http.method': c.req.method,
      'http.route': route,
      'http.status_code': String(status)
    }
    yield* Metric.update(httpRequestsTotal.pipe(Metric.withAttributes(attributes)), 1)
    yield* Metric.update(httpRequestDuration.pipe(Metric.withAttributes(attributes)), Date.now() - startedAt)
    return result
  }).pipe(
    Effect.withSpan('http.request', {
      attributes: { 'http.method': c.req.method, 'http.route': c.req.path }
    })
  )

export const run = (c: Context, program: AppProgram<Response>): Promise<Response> => {
  const env = c.env as Bindings
  let runtime
  try {
    runtime = getRuntime(env)
  } catch (err) {
    return Promise.resolve(defectResponse(c, err))
  }

  return runtime.runPromise(instrument(c, program)).then(
    (result) =>
      releaseRuntime(runtime).then(() => {
        if (Result.isSuccess(result)) return result.success
        return errorResponse(c, result.failure)
      }),
    (defect) =>
      releaseRuntime(runtime).then(() => defectResponse(c, unwrapFiberFailure(defect)))
  )
}

export const runForResult = <A>(
  c: Context,
  program: Effect.Effect<A, AppError, AppServices>
): Promise<{ ok: true; value: A } | { ok: false; response: Response }> => {
  const env = c.env as Bindings
  let runtime
  try {
    runtime = getRuntime(env)
  } catch (err) {
    return Promise.resolve({ ok: false as const, response: defectResponse(c, err) })
  }

  return runtime.runPromise(Effect.result(program)).then(
    (result) =>
      releaseRuntime(runtime).then(() =>
        Result.isSuccess(result)
          ? ({ ok: true as const, value: result.success })
          : ({ ok: false as const, response: errorResponse(c, result.failure) })
      ),
    (defect) =>
      releaseRuntime(runtime).then(() => ({
        ok: false as const,
        response: defectResponse(c, unwrapFiberFailure(defect))
      }))
  )
}
