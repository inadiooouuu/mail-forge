import { Effect } from 'effect'
import { desc, eq } from 'drizzle-orm'
import { isDel } from '../const/entity-const'
import { Database } from '../core/database'
import { email } from '../db/schema'
import { settingService } from './setting'

export const telegramService = {
  sendEmailToBot: Effect.fn('telegram.sendEmailToBot')(function* (emailRow: {
    sendEmail?: string | null
    name?: string | null
    toEmail?: string | null
    subject?: string | null
    text?: string | null
    code?: string | null
  }) {
    const s = yield* settingService.query()
    if (!s.tgBotToken || !s.tgChatId) return

    const lines: string[] = []
    if (s.tgMsgFrom !== 'hide') {
      lines.push(`From: ${s.tgMsgFrom === 'only-name' ? emailRow.name || emailRow.sendEmail : emailRow.sendEmail}`)
    }
    if (s.tgMsgTo === 'show' && emailRow.toEmail) {
      lines.push(`To: ${emailRow.toEmail}`)
    }
    if (emailRow.subject) lines.push(`Subject: ${emailRow.subject}`)
    if (emailRow.code) lines.push(`Code: ${emailRow.code}`)
    if (s.tgMsgText === 'show' && emailRow.text) {
      lines.push(`\n${emailRow.text.slice(0, 500)}`)
    }

    const chatIds = s.tgChatId.split(',').map((id: string) => id.trim()).filter(Boolean)
    yield* Effect.forEach(
      chatIds,
      (chatId) =>
        Effect.tryPromise({
          try: () =>
            fetch(`https://api.telegram.org/bot${s.tgBotToken}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ chat_id: chatId, text: lines.join('\n') })
            }),
          catch: () => undefined
        }).pipe(Effect.catch(() => Effect.void)),
      { discard: true }
    )
  }),

  getEmailByToken: Effect.fn('telegram.getEmailByToken')(function* (token: string) {
    const db = yield* Database
    const s = yield* settingService.query()
    if (!s.tgBotToken || token !== s.tgBotToken) {
      return []
    }
    return yield* db.run(
      db.db
        .select({
          emailId: email.emailId,
          sendEmail: email.sendEmail,
          toEmail: email.toEmail,
          subject: email.subject,
          code: email.code,
          createTime: email.createTime
        })
        .from(email)
        .where(eq(email.isDel, isDel.NORMAL))
        .orderBy(desc(email.emailId))
        .limit(20)
        .all()
    )
  })
}
