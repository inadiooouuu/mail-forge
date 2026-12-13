import { Effect } from 'effect'

export const webhookService = {
  sendEmail: Effect.fn('webhook.sendEmail')(function* (
    payload: unknown,
    webhookUrl: string,
    retryCount = 0,
    secret = ''
  ) {
    if (!webhookUrl) return
    const body = JSON.stringify(payload)
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(secret ? { 'X-Webhook-Secret': secret } : {})
    }

    const attempts = Math.max(1, Number(retryCount) + 1)
    for (let i = 0; i < attempts; i++) {
      const ok = yield* Effect.tryPromise({
        try: async () => {
          const resp = await fetch(webhookUrl, { method: 'POST', headers, body })
          return resp.ok
        },
        catch: () => false
      }).pipe(Effect.catch(() => Effect.succeed(false)))
      if (ok) return
    }
  })
}
