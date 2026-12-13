import { Effect } from 'effect'

export const proxyService = {
  fetchImage: Effect.fn('proxy.fetchImage')(function* (searchParams: URLSearchParams) {
    const targetUrl = searchParams.get('url')
    if (!targetUrl) {
      return new Response('Missing url parameter', { status: 400 })
    }
    let parsed: URL
    try {
      parsed = new URL(targetUrl)
    } catch {
      return new Response('Invalid url', { status: 400 })
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return new Response('Unsupported protocol', { status: 400 })
    }

    const resp = yield* Effect.tryPromise({
      try: () =>
        fetch(parsed.toString(), {
          headers: { 'User-Agent': 'cloud-mail-proxy/1.0' }
        }),
      catch: () => null
    }).pipe(Effect.catch(() => Effect.succeed(null)))

    if (!resp || !resp.ok) {
      return new Response('Upstream fetch failed', { status: 502 })
    }

    const headers = new Headers()
    headers.set('Content-Type', resp.headers.get('Content-Type') || 'application/octet-stream')
    headers.set('Cache-Control', 'public, max-age=86400')
    return new Response(resp.body, { status: 200, headers })
  })
}
