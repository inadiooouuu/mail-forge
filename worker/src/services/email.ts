import { Effect, Option } from 'effect'
import { and, asc, count, desc, eq, gt, inArray, lt, lte, ne, or, sql } from 'drizzle-orm'
import dayjs from 'dayjs'
import { parseHTML } from 'linkedom'
import { constant } from '../const/constant'
import { attConst, emailConst, isDel, settingConst, userConst } from '../const/entity-const'
import { KvConst } from '../const/kv-const'
import { AppConfig } from '../core/config'
import { Database } from '../core/database'
import { ForbiddenError, NotFoundError, ValidationError } from '../core/errors'
import { t } from '../core/i18n'
import { KvStore } from '../core/kv'
import { Mailer } from '../core/mailer'
import { account, email, star, user } from '../db/schema'
import { emailUtils } from '../utils/email-utils'
import { parseSendAttachments } from '../utils/attachments'
import { accountService } from './account'
import { attachmentService } from './attachment'
import { roleService } from './role'
import { settingService } from './setting'
import { userService } from './user'
import { notifyNewEmail } from '../websocket/notify'

const emailListColumns = {
  emailId: email.emailId,
  sendEmail: email.sendEmail,
  name: email.name,
  senderEmail: email.senderEmail,
  accountId: email.accountId,
  userId: email.userId,
  subject: email.subject,
  code: email.code,
  text: email.text,
  content: email.content,
  cc: email.cc,
  bcc: email.bcc,
  recipient: email.recipient,
  toEmail: email.toEmail,
  toName: email.toName,
  inReplyTo: email.inReplyTo,
  relation: email.relation,
  messageId: email.messageId,
  type: email.type,
  status: email.status,
  resendEmailId: email.resendEmailId,
  message: email.message,
  unread: email.unread,
  createTime: email.createTime,
  isDel: email.isDel
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!)
  return btoa(binary)
}

function toListText(item: { text?: string | null; content?: string | null }): string {
  return item.text || emailUtils.htmlToListText(item.content || '')
}

export function normalizeAddressList(list: ReadonlyArray<string> | undefined): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of list ?? []) {
    const address = item.trim()
    if (!address) continue
    const key = address.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(address)
  }
  return out
}

export function splitRecipients(
  params: {
    receiveEmail: ReadonlyArray<string>
    ccEmail?: ReadonlyArray<string> | undefined
    bccEmail?: ReadonlyArray<string> | undefined
  },
  domains: ReadonlyArray<string>
) {
  const normalizedDomains = domains.map((d) => d.toLowerCase())
  const isInternal = (address: string) =>
    normalizedDomains.includes(emailUtils.getDomain(address).toLowerCase())
  const to = normalizeAddressList(params.receiveEmail)
  const cc = normalizeAddressList(params.ccEmail)
  const bcc = normalizeAddressList(params.bccEmail)
  return {
    to,
    cc,
    bcc,
    internal: normalizeAddressList([...to, ...cc, ...bcc]).filter(isInternal),
    externalTo: to.filter((a) => !isInternal(a)),
    externalCc: cc.filter((a) => !isInternal(a)),
    externalBcc: bcc.filter((a) => !isInternal(a))
  }
}

export const emailService = {
  imgReplace(content: string | null | undefined, cidAttList: ReadonlyArray<{ contentId?: string | null; key: string }>, r2Domain?: string): string {
    if (!content) return ''
    if (cidAttList.length === 0) return content
    try {
      const { document } = parseHTML(content)
      const images = document.querySelectorAll('img')
      for (const img of images) {
        const src = img.getAttribute('src')
        if (!src?.startsWith('cid:')) continue
        const cid = src.slice(4).replace(/^<|>$/g, '')
        const matched = cidAttList.find((a) => (a.contentId || '').replace(/^<|>$/g, '') === cid)
        if (matched) {
          const prefix = r2Domain ? `${r2Domain.replace(/\/$/, '')}/` : '/oss/'
          img.setAttribute('src', `${prefix}${matched.key}`)
        }
      }
      return document.toString()
    } catch {
      return content
    }
  },

  toListText,

  list: Effect.fn('email.list')(function* (
    params: {
      accountId?: number
      emailId?: number
      size?: number
      type?: number
      allReceive?: number
      timeSort?: number
      full?: number
    },
    userId: number
  ) {
    const db = yield* Database
    const accountId = Number(params.accountId) || 0
    const cursor = Number(params.emailId) || 0
    const size = Math.min(Math.max(Number(params.size) || 20, 1), 50)
    const type = Number(params.type ?? emailConst.type.RECEIVE)
    const timeSort = Number(params.timeSort) || 0
    const full = params.full === undefined ? true : Number(params.full) === 1

    let allReceive = Number(params.allReceive)
    if (Number.isNaN(allReceive) && accountId > 0) {
      const acc = yield* accountService.selectById(accountId)
      allReceive = acc?.allReceive ?? 0
    }

    const conditions = [
      eq(email.userId, userId),
      eq(email.isDel, isDel.NORMAL),
      eq(email.type, type),
      ne(email.status, emailConst.status.SAVING),
      !allReceive && accountId > 0 ? eq(email.accountId, accountId) : undefined,
      cursor > 0 ? (timeSort ? gt(email.emailId, cursor) : lt(email.emailId, cursor)) : undefined
    ].filter(Boolean)

    const rows = yield* db.run(
      db.db
        .select({
          ...emailListColumns,
          isStar: sql<number>`CASE WHEN ${star.starId} IS NOT NULL THEN 1 ELSE 0 END`.as('isStar')
        })
        .from(email)
        .leftJoin(star, and(eq(star.emailId, email.emailId), eq(star.userId, userId)))
        .where(and(...conditions))
        .orderBy(timeSort ? asc(email.emailId) : desc(email.emailId))
        .limit(size)
        .all()
    )

    const totalRow = yield* db.run(
      db.db
        .select({ total: count() })
        .from(email)
        .where(
          and(
            eq(email.userId, userId),
            eq(email.isDel, isDel.NORMAL),
            eq(email.type, type),
            ne(email.status, emailConst.status.SAVING),
            !allReceive && accountId > 0 ? eq(email.accountId, accountId) : undefined
          )
        )
        .get()
    )

    if (full) {
      const atts = yield* attachmentService.selectByEmailIds(rows.map((r) => r.emailId))
      return {
        list: rows.map((r) => ({ ...r, attList: atts.filter((a) => a.emailId === r.emailId) })),
        total: totalRow?.total ?? 0
      }
    }

    return {
      list: rows.map((r) => {
        const listText = toListText(r)
        const { text: _t, content: _c, ...rest } = r
        return { ...rest, listText }
      }),
      total: totalRow?.total ?? 0
    }
  }),

  latest: Effect.fn('email.latest')(function* (
    params: { emailId?: number; accountId?: number; allReceive?: number },
    userId: number
  ) {
    const db = yield* Database
    const cursor = Number(params.emailId) || 0
    const accountId = Number(params.accountId) || 0
    let allReceive = Number(params.allReceive)
    if (Number.isNaN(allReceive) && accountId > 0) {
      const acc = yield* accountService.selectById(accountId)
      allReceive = acc?.allReceive ?? 0
    }

    const list = yield* db.run(
      db.db
        .select(emailListColumns)
        .from(email)
        .innerJoin(account, eq(account.accountId, email.accountId))
        .where(
          and(
            gt(email.emailId, cursor),
            eq(email.userId, userId),
            eq(email.isDel, isDel.NORMAL),
            eq(account.isDel, isDel.NORMAL),
            allReceive ? undefined : eq(email.accountId, accountId),
            eq(email.type, emailConst.type.RECEIVE)
          )
        )
        .orderBy(desc(email.emailId))
        .limit(50)
        .all()
    )

    const atts = yield* attachmentService.selectByEmailIds(list.map((r) => r.emailId))
    return list.map((r) => ({
      ...r,
      listText: toListText(r),
      attList: atts.filter((a) => a.emailId === r.emailId)
    }))
  }),

  delete: Effect.fn('email.delete')(function* (emailIdsStr: string, userId: number) {
    const db = yield* Database
    const ids = emailIdsStr
      .split(',')
      .map(Number)
      .filter((n) => !Number.isNaN(n))
    if (ids.length === 0) return
    yield* db.runWrite(
      db.db
        .update(email)
        .set({ isDel: isDel.DELETE })
        .where(and(inArray(email.emailId, ids), eq(email.userId, userId)))
        .run()
    )
  }),

  read: Effect.fn('email.read')(function* (emailIds: ReadonlyArray<number>, userId: number) {
    const db = yield* Database
    if (emailIds.length === 0) return
    yield* db.runWrite(
      db.db
        .update(email)
        .set({ unread: emailConst.unread.READ })
        .where(and(inArray(email.emailId, [...emailIds]), eq(email.userId, userId)))
        .run()
    )
  }),

  send: Effect.fn('email.send')(function* (
    params: {
      accountId: number
      name?: string | undefined
      subject: string
      text?: string | undefined
      html?: string | undefined
      receiveEmail: ReadonlyArray<string>
      ccEmail?: ReadonlyArray<string> | undefined
      bccEmail?: ReadonlyArray<string> | undefined
      sendType?: string | undefined
      messageId?: string | undefined
      attachments?: ReadonlyArray<{ content: string; filename: string; type?: string | undefined; size?: number | undefined }> | undefined
    },
    userId: number
  ) {
    const db = yield* Database
    const kv = yield* KvStore
    const config = yield* AppConfig
    const mailer = yield* Mailer
    const s = yield* settingService.query()

    if (s.send === settingConst.send.CLOSE) {
      return yield* new ForbiddenError({ message: t('sendDisabled') })
    }

    const userRow = yield* userService.selectById(userId)
    if (!userRow) return yield* new NotFoundError({ message: t('userNotExist') })

    const accountRow = yield* accountService.selectById(params.accountId)
    if (!accountRow || accountRow.userId !== userId) {
      return yield* new NotFoundError({ message: t('accountNotExist') || 'Account not found' })
    }

    const isAdmin = userRow.email === config.adminEmail
    const roleRow = isAdmin ? constant.ADMIN_ROLE : yield* roleService.selectById(userRow.type)

    const { to, cc, bcc, internal, externalTo, externalCc, externalBcc } = splitRecipients(
      params,
      config.domains
    )
    if (to.length === 0) return yield* new ValidationError({ message: t('emptyEmail') })
    const externalCount = externalTo.length + externalCc.length + externalBcc.length

    const rawAttachmentCount = params.attachments?.length ?? 0
    const sendAttachments = yield* Effect.promise(() => parseSendAttachments(params.attachments))
    if (rawAttachmentCount > 10) {
      return yield* new ValidationError({ message: t('attLimit') })
    }

    const deliveredCount = to.length + cc.length + bcc.length
    if (!isAdmin && roleRow && roleRow.sendCount && Number(userRow.sendCount) + deliveredCount > roleRow.sendCount) {
      return yield* new ForbiddenError({ message: t('sendLimit') })
    }

    type InternalRecipient = {
      address: string
      accountRow: { accountId: number; userId: number; email: string } | null
      status: number
      message: string
    }
    const internalRecipients: InternalRecipient[] = []
    for (const address of normalizeAddressList(internal)) {
      let acc = yield* accountService.selectByEmailIncludeDel(address)
      if (!acc) {
        const base = emailUtils.getBaseEmail(address)
        if (base && base.toLowerCase() !== address.toLowerCase()) {
          acc = yield* accountService.selectByEmailIncludeDel(base)
        }
      }
      let status: number = emailConst.status.NOONE
      let message = ''
      if (acc) {
        status = emailConst.status.RECEIVE
        const owner = yield* userService.selectByIdIncludeDel(acc.userId)
        if (owner && owner.status === userConst.status.BAN) {
          status = emailConst.status.BOUNCED
          message = `Recipient is banned: <${address}>`
        } else if (owner && owner.email !== config.adminEmail) {
          const recipientRole = yield* roleService.selectByUserId(acc.userId)
          if (recipientRole && !roleService.hasAvailDomainPerm(recipientRole.availDomain, address)) {
            status = emailConst.status.BOUNCED
            message = `The recipient <${address}> is not authorized to use this domain.`
          } else if (recipientRole && roleService.isBanEmail(recipientRole.banEmail, accountRow.email)) {
            status = emailConst.status.BOUNCED
            message = `The recipient <${address}> is disabled from receiving emails.`
          }
        }
      } else if (s.noRecipient === settingConst.noRecipient.CLOSE) {
        status = emailConst.status.BOUNCED
        message = `Recipient not found: <${address}>`
      }
      internalRecipients.push({
        address,
        accountRow: acc ? { accountId: acc.accountId, userId: acc.userId, email: acc.email } : null,
        status,
        message
      })
    }

    const domain = emailUtils.getDomain(accountRow.email).toLowerCase()
    const resendToken = s.resendTokens[domain]
    const useCloudflareEmail = Boolean(config.env.email) && !resendToken

    if (externalCount > 0 && !useCloudflareEmail && !resendToken) {
      return yield* new ValidationError({ message: t('noSendProvider') || 'Email sending service is not configured' })
    }

    let providerId = ''
    if (externalCount > 0) {
      if (useCloudflareEmail) {
        const res = yield* mailer.sendViaCloudflare({
          from: { email: accountRow.email, name: params.name || accountRow.name },
          to: externalTo,
          ...(externalCc.length ? { cc: externalCc } : {}),
          ...(externalBcc.length ? { bcc: externalBcc } : {}),
          subject: params.subject,
          ...(params.text ? { text: params.text } : {}),
          ...(params.html ? { html: params.html } : {}),
          ...(params.sendType === 'reply' && params.messageId
            ? { headers: { 'in-reply-to': params.messageId, references: params.messageId } }
            : {}),
          ...(sendAttachments.length
            ? {
                attachments: sendAttachments.map((a) => ({
                  filename: a.filename,
                  content: bytesToBase64(a.content),
                  type: a.mimeType,
                  disposition: 'attachment' as const
                }))
              }
            : {})
        })
        providerId = res.id
      } else {
        const fromName = params.name || accountRow.name
        const res = yield* mailer.sendViaResend(resendToken!, {
          from: fromName ? `${fromName} <${accountRow.email}>` : accountRow.email,
          to: [...externalTo],
          ...(externalCc.length ? { cc: [...externalCc] } : {}),
          ...(externalBcc.length ? { bcc: [...externalBcc] } : {}),
          subject: params.subject,
          text: params.text || '',
          html: params.html || '',
          ...(sendAttachments.length
            ? {
                attachments: sendAttachments.map((a) => ({
                  filename: a.filename,
                  content: bytesToBase64(a.content),
                  contentType: a.mimeType
                }))
              }
            : {})
        })
        providerId = res.id
      }
    }

    const bounced = internalRecipients.find((r) => r.status === emailConst.status.BOUNCED)
    const senderStatus =
      externalCount === 0
        ? bounced
          ? emailConst.status.BOUNCED
          : emailConst.status.DELIVERED
        : bounced
          ? emailConst.status.BOUNCED
          : useCloudflareEmail
            ? emailConst.status.DELIVERED
            : emailConst.status.SENT

    const inserted = yield* db.runWrite(
      db.db
        .insert(email)
        .values({
          sendEmail: accountRow.email,
          name: params.name || accountRow.name,
          senderEmail: accountRow.email,
          subject: params.subject,
          text: params.text ?? '',
          content: params.html ?? '',
          accountId: accountRow.accountId,
          userId,
          status: senderStatus,
          type: emailConst.type.SEND,
          resendEmailId: providerId || null,
          recipient: JSON.stringify(to.map((address) => ({ address, name: '' }))),
          cc: JSON.stringify(cc.map((address) => ({ address, name: '' }))),
          bcc: JSON.stringify(bcc.map((address) => ({ address, name: '' }))),
          message: bounced?.message ?? '',
          ...(params.sendType === 'reply' && params.messageId
            ? { inReplyTo: params.messageId, relation: params.messageId }
            : {})
        })
        .returning()
        .get()
    )

    for (const recipient of internalRecipients) {
      if (recipient.status === emailConst.status.BOUNCED) continue
      const row = yield* db.runWrite(
        db.db
          .insert(email)
          .values({
            sendEmail: accountRow.email,
            name: params.name || accountRow.name,
            senderEmail: accountRow.email,
            accountId: recipient.accountRow?.accountId ?? 0,
            userId: recipient.accountRow?.userId ?? 0,
            subject: params.subject,
            text: params.text ?? '',
            content: params.html ?? '',
            cc: JSON.stringify(cc.map((address) => ({ address, name: '' }))),
            bcc: '[]',
            recipient: JSON.stringify(to.map((address) => ({ address, name: '' }))),
            toEmail: recipient.address,
            toName: emailUtils.getName(recipient.address),
            type: emailConst.type.RECEIVE,
            status: recipient.status,
            message: recipient.message,
            unread: emailConst.unread.UNREAD,
            ...(params.sendType === 'reply' && params.messageId
              ? { inReplyTo: params.messageId, relation: params.messageId }
              : {})
          })
          .returning()
          .get()
      )
      if (sendAttachments.length > 0 && recipient.accountRow) {
        yield* attachmentService.saveEmailAttachments(
          sendAttachments.map((a) => ({
            key: a.key,
            filename: a.filename,
            mimeType: a.mimeType,
            size: a.size,
            type: attConst.type.ATT,
            disposition: 'attachment',
            content: a.content
          })),
          row.userId,
          row.accountId,
          row.emailId
        )
      }
      yield* Effect.promise(() =>
        notifyNewEmail(config.env, recipient.accountRow?.userId, {
          type: 'email',
          emailId: row.emailId,
          accountId: row.accountId,
          userId: row.userId
        })
      )
    }

    if (sendAttachments.length > 0) {
      yield* attachmentService.saveEmailAttachments(
        sendAttachments.map((a) => ({
          key: a.key,
          filename: a.filename,
          mimeType: a.mimeType,
          size: a.size,
          type: attConst.type.ATT,
          disposition: 'attachment',
          content: a.content
        })),
        userId,
        accountRow.accountId,
        inserted.emailId
      )
    }

    if (!isAdmin && roleRow && roleRow.sendCount) {
      yield* userService.incrUserSendCount(deliveredCount, userId)
    }
    const dateStr = dayjs().format('YYYY-MM-DD')
    const curOpt = yield* kv.getText(KvConst.SEND_DAY_COUNT + dateStr)
    const nextTotal = (Option.isSome(curOpt) ? Number(curOpt.value) || 0 : 0) + deliveredCount
    yield* kv.put(KvConst.SEND_DAY_COUNT + dateStr, JSON.stringify(nextTotal), {
      expirationTtl: 86400
    })

    return [inserted]
  }),

  updateEmailStatus: Effect.fn('email.updateEmailStatus')(function* (params: {
    status: number
    resendEmailId: string
    message: string
  }) {
    const db = yield* Database
    return yield* db.runWrite(
      db.db
        .update(email)
        .set({ status: params.status, message: params.message })
        .where(eq(email.resendEmailId, params.resendEmailId))
        .returning()
        .get()
    )
  }),

  allList: Effect.fn('email.allList')(function* (params: {
    emailId?: number
    size?: number
    type?: string
    timeSort?: number
    full?: number
    text?: string
    searchType?: string
    userEmail?: string
    accountEmail?: string
    name?: string
    subject?: string
  }) {
    const db = yield* Database
    const cursor = Number(params.emailId) || 0
    const size = Math.min(Math.max(Number(params.size) || 10, 1), 50)
    const timeSort = Number(params.timeSort) || 0
    const full = params.full === undefined ? true : Number(params.full) === 1
    const type = params.type ?? 'receive'

    const conditions = [ne(email.status, emailConst.status.SAVING)]
    if (type === 'send') conditions.push(eq(email.type, emailConst.type.SEND))
    if (type === 'receive') conditions.push(eq(email.type, emailConst.type.RECEIVE))
    if (type === 'delete') conditions.push(eq(email.isDel, isDel.DELETE))
    if (type === 'noone') conditions.push(eq(email.status, emailConst.status.NOONE))
    if (params.userEmail) {
      conditions.push(sql`${user.email} COLLATE NOCASE LIKE ${`${params.userEmail}%`}`)
    }
    if (params.accountEmail) {
      conditions.push(
        or(
          sql`${email.toEmail} COLLATE NOCASE LIKE ${`${params.accountEmail}%`}`,
          sql`${email.sendEmail} COLLATE NOCASE LIKE ${`${params.accountEmail}%`}`
        )!
      )
    }
    if (params.name) conditions.push(sql`${email.name} COLLATE NOCASE LIKE ${`${params.name}%`}`)
    if (params.subject) conditions.push(sql`${email.subject} COLLATE NOCASE LIKE ${`${params.subject}%`}`)
    if (params.text?.trim() && params.searchType) {
      const pattern = `%${params.text.trim()}%`
      if (params.searchType === 'subject') conditions.push(sql`${email.subject} COLLATE NOCASE LIKE ${pattern}`)
      if (params.searchType === 'sender') conditions.push(sql`${email.name} COLLATE NOCASE LIKE ${pattern}`)
      if (params.searchType === 'senderAddress') conditions.push(sql`${email.sendEmail} COLLATE NOCASE LIKE ${pattern}`)
      if (params.searchType === 'user') conditions.push(sql`${user.email} COLLATE NOCASE LIKE ${pattern}`)
    }

    const listConditions = [
      ...conditions,
      ...(cursor > 0 ? [timeSort ? gt(email.emailId, cursor) : lt(email.emailId, cursor)] : [])
    ]

    const rows = yield* db.run(
      db.db
        .select({ ...emailListColumns, userEmail: user.email })
        .from(email)
        .leftJoin(user, eq(email.userId, user.userId))
        .where(and(...listConditions))
        .orderBy(timeSort ? asc(email.emailId) : desc(email.emailId))
        .limit(size)
        .all()
    )

    const totalRow = yield* db.run(
      db.db
        .select({ total: count() })
        .from(email)
        .leftJoin(user, eq(email.userId, user.userId))
        .where(and(...conditions))
        .get()
    )

    const latestEmail =
      (yield* db.run(
        db.db
          .select({ emailId: email.emailId, accountId: email.accountId, userId: email.userId })
          .from(email)
          .where(eq(email.type, emailConst.type.RECEIVE))
          .orderBy(desc(email.emailId))
          .limit(1)
          .get()
      )) ?? { emailId: 0, accountId: 0, userId: 0 }

    if (full) {
      const atts = yield* attachmentService.selectByEmailIds(rows.map((r) => r.emailId))
      return {
        list: rows.map((r) => ({ ...r, attList: atts.filter((a) => a.emailId === r.emailId) })),
        total: totalRow?.total ?? 0,
        latestEmail
      }
    }

    return {
      list: rows.map((r) => {
        const listText = toListText(r)
        const { text: _t, content: _c, ...rest } = r
        return { ...rest, listText }
      }),
      total: totalRow?.total ?? 0,
      latestEmail
    }
  }),

  allEmailLatest: Effect.fn('email.allEmailLatest')(function* (emailId: number) {
    const db = yield* Database
    const list = yield* db.run(
      db.db
        .select({ ...emailListColumns, userEmail: user.email })
        .from(email)
        .leftJoin(user, eq(email.userId, user.userId))
        .where(
          and(
            gt(email.emailId, emailId),
            eq(email.type, emailConst.type.RECEIVE),
            ne(email.status, emailConst.status.SAVING)
          )
        )
        .orderBy(desc(email.emailId))
        .limit(50)
        .all()
    )
    const atts = yield* attachmentService.selectByEmailIds(list.map((r) => r.emailId))
    return list.map((r) => ({
      ...r,
      listText: toListText(r),
      attList: atts.filter((a) => a.emailId === r.emailId)
    }))
  }),

  physicsDelete: Effect.fn('email.physicsDelete')(function* (emailIdsStr: string) {
    const db = yield* Database
    const ids = emailIdsStr
      .split(',')
      .map(Number)
      .filter((n) => !Number.isNaN(n))
    if (ids.length === 0) return
    yield* attachmentService.removeByEmailIds(ids)
    yield* db.runWrite(db.db.delete(star).where(inArray(star.emailId, ids)).run())
    yield* db.runWrite(db.db.delete(email).where(inArray(email.emailId, ids)).run())
  }),

  completeReceiveAll: Effect.fn('email.completeReceiveAll')(function* () {
    const db = yield* Database
    const cutoff = dayjs().subtract(5, 'minute').format('YYYY-MM-DD HH:mm:ss')
    yield* db.runWrite(
      db.db
        .update(email)
        .set({ status: emailConst.status.RECEIVE })
        .where(and(eq(email.status, emailConst.status.SAVING), lte(email.createTime, cutoff)))
        .run()
    )
  }),

  autoClean: Effect.fn('email.autoClean')(function* () {
    const db = yield* Database
    const s = yield* settingService.query()
    if (!s.autoCleanDays || s.autoCleanDays <= 0) return
    const cutoff = dayjs().subtract(s.autoCleanDays, 'day').format('YYYY-MM-DD HH:mm:ss')
    const rows = yield* db.run(
      db.db
        .select({ emailId: email.emailId })
        .from(email)
        .where(lte(email.createTime, cutoff))
        .limit(200)
        .all()
    )
    if (rows.length === 0) return
    const ids = rows.map((r) => r.emailId)
    yield* attachmentService.removeByEmailIds(ids)
    yield* db.runWrite(db.db.delete(star).where(inArray(star.emailId, ids)).run())
    yield* db.runWrite(db.db.delete(email).where(inArray(email.emailId, ids)).run())
  })
}
