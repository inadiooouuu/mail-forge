import type { Bindings, MailHubStub } from '../types'

export const ALL_EMAIL_HUB = 'all-email'

export async function notifyNewEmail(
  env: Bindings,
  userId: number | undefined,
  payload: unknown
): Promise<void> {
  if (!env.ws) return
  const targets: string[] = [ALL_EMAIL_HUB]
  if (userId && userId > 0) targets.push(String(userId))

  await Promise.all(
    targets.map(async (hubName) => {
      try {
        const id = env.ws!.idFromName(hubName)
        const stub = env.ws!.get(id) as unknown as MailHubStub
        await stub.notify(payload)
      } catch {
        // non-fatal WS notification failure
      }
    })
  )
}
