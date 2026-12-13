import { Effect } from 'effect'
import { settingConst } from '../const/entity-const'
import { AppConfig } from '../core/config'
import { emailUtils } from '../utils/email-utils'

export const aiService = {
  extractCode: Effect.fn('ai.extractCode')(function* (
    parsed: { subject?: string; text?: string; html?: string },
    opts: { aiCode: number; aiCodeFilter: string }
  ) {
    const config = yield* AppConfig
    if (opts.aiCode !== settingConst.aiCode.OPEN || !config.env.ai) return ''

    const text = parsed.text || emailUtils.htmlToText(parsed.html || '')
    const combined = `${parsed.subject || ''}\n${text}`.slice(0, 2000)

    if (opts.aiCodeFilter) {
      const filters = opts.aiCodeFilter
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
      if (filters.length > 0 && !filters.some((f) => combined.toLowerCase().includes(f))) {
        return ''
      }
    }

    const res = yield* Effect.tryPromise({
      try: () =>
        config.env.ai!.run(config.aiModel as keyof AiModels, {
          messages: [
            {
              role: 'system',
              content:
                'Extract the verification/OTP code from the email. Reply with ONLY the code string, or NONE if there is no verification code.'
            },
            { role: 'user', content: combined }
          ]
        }),
      catch: () => null
    }).pipe(Effect.catch(() => Effect.succeed(null)))

    const response = (res as { response?: string } | null)?.response?.trim() ?? ''
    if (!response || response.toUpperCase() === 'NONE' || response.length > 32) return ''
    return response
  })
}
