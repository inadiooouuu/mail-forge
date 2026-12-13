import { Effect, Metric } from 'effect'
import { EmailMessage } from 'cloudflare:email'
import { eq } from 'drizzle-orm'
import PostalMime from 'postal-mime'
import { constant } from '../const/constant'
import { attConst, emailConst, settingConst } from '../const/entity-const'
import { AppConfig } from '../core/config'
import { Database } from '../core/database'
import { Mailer } from '../core/mailer'
import { emailsProcessedTotal } from '../core/metrics'
import { getRuntime, releaseRuntime } from '../core/runtime'
import { email as emailTable } from '../db/schema'
import { accountService } from '../services/account'
import { aiService } from '../services/ai'
import { attachmentService } from '../services/attachment'
import { emailService } from '../services/email'
import { roleService } from '../services/role'
import { settingService } from '../services/setting'
import { telegramService } from '../services/telegram'
import { userService } from '../services/user'
import { webhookService } from '../services/webhook'
import type { Bindings } from '../types'
import { sha256Hex } from '../utils/crypto'
import { emailUtils } from '../utils/email-utils'
import { forwardMime } from '../utils/forward-mime'
import { notifyNewEmail } from '../websocket/notify'

function matchCommaRule(rule: string, value: string): boolean {
  if (!rule.trim()) return false
  const target = value.toLowerCase()
  return rule
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .some((pattern) => target.includes(pattern))
}

export async function handleInboundEmail(
  message: ForwardableEmailMessage,
  env: Bindings,
  _ctx: ExecutionContext
): Promise<void> {
  const runtime = getRuntime(env)
  try {
    await runtime.runPromise(
      Effect.gen(function* () {
        const db = yield* Database
        const config = yield* AppConfig
        const mailer = yield* Mailer

        const s = yield* settingService.query()
        if (s.receive === settingConst.receive.CLOSE) {
          message.setReject('Service suspended')
          return
        }

        const rawBytes = yield* Effect.promise(() => new Response(message.raw).arrayBuffer())
        const parsed = yield* Effect.promise(() => new PostalMime().parse(rawBytes))

        const fromAddr = parsed.from?.address || message.from || ''
        const subject = parsed.subject || ''
        const textBody = parsed.text || emailUtils.htmlToText(parsed.html || '')

        if (
          matchCommaRule(s.blackSubject, subject) ||
          matchCommaRule(s.blackContent, textBody) ||
          matchCommaRule(s.blackFrom, fromAddr)
        ) {
          message.setReject('Message rejected')
          return
        }

        let accountRow = yield* accountService.selectByEmailIncludeDel(message.to)
        if (!accountRow) {
          const base = emailUtils.getBaseEmail(message.to)
          if (base && base !== message.to) {
            accountRow = yield* accountService.selectByEmailIncludeDel(base)
          }
        }

        if (!accountRow && s.noRecipient === settingConst.noRecipient.CLOSE) {
          message.setReject('Recipient not found')
          return
        }

        if (accountRow) {
          const owner = yield* userService.selectByIdIncludeDel(accountRow.userId)
          if (owner && owner.email !== config.adminEmail) {
            const roleRow = yield* roleService.selectByUserId(accountRow.userId)
            if (roleRow && !roleService.hasAvailDomainPerm(roleRow.availDomain, message.to)) {
              message.setReject('The recipient is not authorized to use this domain.')
              return
            }
            if (roleRow && roleService.isBanEmail(roleRow.banEmail, fromAddr)) {
              message.setReject('The recipient is disabled from receiving emails.')
              return
            }
          }
        }

        const code = yield* aiService.extractCode(
          { subject, text: textBody, ...(parsed.html ? { html: parsed.html } : {}) },
          { aiCode: s.aiCode, aiCodeFilter: s.aiCodeFilter }
        )

        const toList = parsed.to?.length
          ? parsed.to
          : [{ address: message.to, name: emailUtils.getName(message.to) }]
        const toName = toList.find((item) => 'address' in item && item.address === message.to)?.name || ''

        const preparedAtts: Array<{
          key: string
          filename: string
          mimeType: string
          size: number
          type: number
          disposition: string
          contentId: string
          content: Uint8Array
        }> = []

        for (const item of parsed.attachments ?? []) {
          const bytes =
            typeof item.content === 'string'
              ? new TextEncoder().encode(item.content)
              : new Uint8Array(item.content)
          const hash = yield* Effect.promise(() => sha256Hex(bytes))
          const ext = item.filename?.includes('.') ? `.${item.filename.split('.').pop()}` : ''
          preparedAtts.push({
            key: `${constant.ATTACHMENT_PREFIX}${hash}${ext}`,
            filename: item.filename || 'attachment',
            mimeType: item.mimeType || 'application/octet-stream',
            size: bytes.byteLength,
            type: item.contentId ? attConst.type.EMBED : attConst.type.ATT,
            disposition: item.disposition || 'attachment',
            contentId: item.contentId || '',
            content: bytes
          })
        }

        const cidAtts = preparedAtts.filter((a) => a.contentId)
        const htmlReplaced = emailService.imgReplace(parsed.html || '', cidAtts, s.r2Domain || '')

        const saved = yield* db.runWrite(
          db.db
            .insert(emailTable)
            .values({
              sendEmail: fromAddr,
              name: parsed.from?.name || emailUtils.getName(fromAddr),
              senderEmail: message.from || '',
              accountId: accountRow?.accountId ?? 0,
              userId: accountRow?.userId ?? 0,
              subject,
              code,
              text: textBody,
              content: htmlReplaced,
              toEmail: message.to,
              toName,
              cc: JSON.stringify(parsed.cc ?? []),
              bcc: JSON.stringify(parsed.bcc ?? []),
              recipient: JSON.stringify(toList),
              inReplyTo: parsed.inReplyTo || '',
              messageId: parsed.messageId || '',
              type: emailConst.type.RECEIVE,
              status: accountRow ? emailConst.status.RECEIVE : emailConst.status.NOONE
            })
            .returning()
            .get()
        )

        if (preparedAtts.length > 0) {
          yield* attachmentService.saveEmailAttachments(
            preparedAtts,
            accountRow?.userId ?? 0,
            accountRow?.accountId ?? 0,
            saved.emailId
          )
        }

        if (s.tgBotStatus === settingConst.tgBotStatus.OPEN && s.tgChatId) {
          yield* telegramService.sendEmailToBot(saved)
        }

        if (s.webhookStatus === settingConst.webhookStatus.OPEN && s.webhookUrl) {
          yield* webhookService.sendEmail(saved, s.webhookUrl, s.webhookRetry, s.webhookSecret)
        }

        if (s.forwardStatus === settingConst.forwardStatus.OPEN && s.forwardEmail) {
          const targets = s.forwardEmail.split(',').map((a) => a.trim()).filter(Boolean)
          const rawMime = forwardMime.build({
            accountEmail: message.to,
            name: saved.name || fromAddr,
            receiveEmail: [{ address: message.to, name: toName }],
            subject,
            text: textBody,
            ...(parsed.html ? { html: parsed.html } : {})
          })
          yield* Effect.forEach(
            targets,
            (target) =>
              mailer
                .forwardRaw(new EmailMessage(message.to, target, rawMime))
                .pipe(Effect.catch(() => Effect.void)),
            { discard: true }
          )
        }

        yield* Effect.promise(() =>
          notifyNewEmail(env, accountRow?.userId, {
            type: 'email',
            emailId: saved.emailId,
            accountId: saved.accountId,
            userId: saved.userId
          })
        )
        yield* Metric.update(emailsProcessedTotal, 1)
        // Ensure status is finalized
        if (accountRow && saved.status === emailConst.status.SAVING) {
          yield* db.runWrite(
            db.db
              .update(emailTable)
              .set({ status: emailConst.status.RECEIVE })
              .where(eq(emailTable.emailId, saved.emailId))
              .run()
          )
        }
      })
    )
  } finally {
    await releaseRuntime(runtime)
  }
}
