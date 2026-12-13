import { Cause, Exit, Layer, Option, Tracer } from 'effect'

const formatSpanLog = (
  span: Tracer.Span,
  startedAtMs: number,
  exit: Exit.Exit<unknown, unknown>
): string => {
  const parentSpan = Option.getOrUndefined(span.parent)
  return JSON.stringify({
    traceId: span.traceId,
    spanId: span.spanId,
    parentSpanId: parentSpan ? parentSpan.spanId : undefined,
    span: span.name,
    durationMs: Math.round((Date.now() - startedAtMs) * 1000) / 1000,
    status: Exit.isSuccess(exit) ? 'ok' : Cause.hasInterruptsOnly(exit.cause) ? 'interrupted' : 'error'
  })
}

export const consoleTracer = Tracer.make({
  span(options) {
    const inner = new Tracer.NativeSpan(options)
    const startedAtMs = Date.now()
    return new Proxy(inner, {
      get(target, property) {
        if (property === 'end') {
          return (end: bigint, exit: Exit.Exit<unknown, unknown>) => {
            target.end(end, exit)
            try {
              console.debug(formatSpanLog(target, startedAtMs, exit))
            } catch {
              // never let span logging break the span itself
            }
          }
        }
        return Reflect.get(target, property)
      }
    }) as Tracer.Span
  }
})

export const TracingLive = Layer.succeed(Tracer.Tracer, consoleTracer)
