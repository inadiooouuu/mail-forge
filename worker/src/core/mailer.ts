import { Context, Effect, Layer } from 'effect'
import { Resend } from 'resend'
import { AppConfig } from './config'
import { ExternalServiceError } from './errors'

export interface SendCloudflareParams {
  readonly from: { readonly email: string; readonly name: string }
  readonly to: ReadonlyArray<string>
  readonly cc?: ReadonlyArray<string>
  readonly bcc?: ReadonlyArray<string>
  readonly subject: string
  readonly text?: string
  readonly html?: string
  readonly headers?: Record<string, string>
  readonly attachments?: ReadonlyArray<{
    readonly filename: string
    readonly content: string | ArrayBuffer
    readonly type: string
    readonly disposition: 'attachment' | 'inline'
    readonly contentId?: string
  }>
}

export interface MailerShape {
  readonly sendViaCloudflare: (params: SendCloudflareParams) => Effect.Effect<{ readonly id: string }, ExternalServiceError>
  readonly sendViaResend: (
    token: string,
    payload: Parameters<Resend['emails']['send']>[0]
  ) => Effect.Effect<{ readonly id: string }, ExternalServiceError>
  readonly sendBatchViaResend: (
    token: string,
    payloads: ReadonlyArray<Parameters<Resend['emails']['send']>[0]>
  ) => Effect.Effect<ReadonlyArray<{ readonly id: string }>, ExternalServiceError>
  readonly forwardRaw: (message: EmailMessage) => Effect.Effect<void, ExternalServiceError>
}

export class Mailer extends Context.Service<Mailer, MailerShape>()('mail-forge/Mailer') {}

const msgOf = (cause: unknown): string => (cause instanceof Error ? cause.message : String(cause))

export const MailerLive: Layer.Layer<Mailer, never, AppConfig> = Layer.effect(
  Mailer,
  Effect.gen(function* () {
    const config = yield* AppConfig
    const emailBinding = config.env.email
    const forwardBinding = config.env.forward

    return {
      sendViaCloudflare: Effect.fn('Mailer.sendViaCloudflare')(function* (params) {
        if (!emailBinding) {
          return yield* new ExternalServiceError({ message: 'Cloudflare send_email binding is not configured' })
        }
        const res = yield* Effect.tryPromise({
          try: () => emailBinding.send(params as unknown as Parameters<SendEmail['send']>[0]),
          catch: (e) => new ExternalServiceError({ message: `Cloudflare email send failed: ${msgOf(e)}` })
        })
        return { id: res.messageId }
      }),

      sendViaResend: Effect.fn('Mailer.sendViaResend')(function* (token, payload) {
        const resend = new Resend(token)
        const res = yield* Effect.tryPromise({
          try: () => resend.emails.send(payload),
          catch: (e) => new ExternalServiceError({ message: `Resend send failed: ${msgOf(e)}` })
        })
        if (res.error) {
          return yield* new ExternalServiceError({ message: res.error.message })
        }
        return { id: res.data?.id ?? '' }
      }),

      sendBatchViaResend: Effect.fn('Mailer.sendBatchViaResend')(function* (token, payloads) {
        const resend = new Resend(token)
        const res = yield* Effect.tryPromise({
          try: () => resend.batch.send([...payloads], { batchValidation: 'strict' }),
          catch: (e) => new ExternalServiceError({ message: `Resend batch send failed: ${msgOf(e)}` })
        })
        if (res.error) {
          return yield* new ExternalServiceError({ message: res.error.message })
        }
        return (res.data?.data ?? []).map((item) => ({ id: item.id }))
      }),

      forwardRaw: Effect.fn('Mailer.forwardRaw')(function* (message) {
        if (!forwardBinding) {
          return yield* new ExternalServiceError({ message: 'Cloudflare forward binding is not configured' })
        }
        yield* Effect.tryPromise({
          try: () => forwardBinding.send(message),
          catch: (e) => new ExternalServiceError({ message: `Forward email failed: ${msgOf(e)}` })
        })
      })
    }
  })
)
