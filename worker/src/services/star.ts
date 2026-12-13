import { Effect } from 'effect'
import { and, desc, eq, lt, sql } from 'drizzle-orm'
import { isDel } from '../const/entity-const'
import { Database } from '../core/database'
import { NotFoundError } from '../core/errors'
import { t } from '../core/i18n'
import { email, star } from '../db/schema'
import { emailUtils } from '../utils/email-utils'
import { attachmentService } from './attachment'

export const starService = {
  add: Effect.fn('star.add')(function* (emailId: number, userId: number) {
    const db = yield* Database
    const row = yield* db.run(
      db.db
        .select()
        .from(email)
        .where(and(eq(email.emailId, emailId), eq(email.isDel, isDel.NORMAL)))
        .get()
    )
    if (!row || row.userId !== userId) {
      return yield* new NotFoundError({ message: t('starNotExistEmail') })
    }
    const exist = yield* db.run(
      db.db
        .select()
        .from(star)
        .where(and(eq(star.userId, userId), eq(star.emailId, emailId)))
        .get()
    )
    if (exist) return
    yield* db.runWrite(db.db.insert(star).values({ userId, emailId }).run())
  }),

  cancel: Effect.fn('star.cancel')(function* (emailId: number, userId: number) {
    const db = yield* Database
    yield* db.runWrite(
      db.db.delete(star).where(and(eq(star.userId, userId), eq(star.emailId, emailId))).run()
    )
  }),

  list: Effect.fn('star.list')(function* (
    params: { emailId?: number; size?: number; full?: number },
    userId: number
  ) {
    const db = yield* Database
    const cursor = Number(params.emailId) || 0
    const size = Math.min(Math.max(Number(params.size) || 20, 1), 50)
    const full = Number(params.full) === 1

    const list = yield* db.run(
      db.db
        .select({
          isStar: sql<number>`1`.as('isStar'),
          starId: star.starId,
          emailId: email.emailId,
          sendEmail: email.sendEmail,
          name: email.name,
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
          unread: email.unread,
          createTime: email.createTime
        })
        .from(star)
        .leftJoin(email, eq(email.emailId, star.emailId))
        .where(
          and(
            eq(star.userId, userId),
            eq(email.isDel, isDel.NORMAL),
            cursor > 0 ? lt(star.emailId, cursor) : undefined
          )
        )
        .orderBy(desc(star.emailId))
        .limit(size)
        .all()
    )

    if (full) {
      const ids = list.map((item) => item.emailId).filter((id): id is number => id !== null)
      const atts = yield* attachmentService.selectByEmailIds(ids)
      return {
        list: list.map((row) => ({
          ...row,
          attList: atts.filter((a) => a.emailId === row.emailId)
        }))
      }
    }

    return {
      list: list.map((row) => {
        const listText = row.text || emailUtils.htmlToListText(row.content || '')
        const { text: _t, content: _c, ...rest } = row
        return { ...rest, listText }
      })
    }
  })
}
