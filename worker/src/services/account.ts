import { Effect } from 'effect'
import { and, asc, count, desc, eq, gt, inArray, lt, sql } from 'drizzle-orm'
import { accountConst, isDel, settingConst, verifyRecordType } from '../const/entity-const'
import { AppConfig } from '../core/config'
import { Database } from '../core/database'
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../core/errors'
import { t } from '../core/i18n'
import { account, email, user } from '../db/schema'
import { emailUtils } from '../utils/email-utils'
import { verifyUtils } from '../utils/verify-utils'
import { roleService } from './role'
import { settingService } from './setting'
import { verifyRecordService } from './verify-record'

const selectById = Effect.fn('account.selectById')(function* (accountId: number) {
  const db = yield* Database
  return yield* db.run(
    db.db
      .select()
      .from(account)
      .where(and(eq(account.accountId, accountId), eq(account.isDel, isDel.NORMAL)))
      .get()
  )
})

const selectByEmailIncludeDel = Effect.fn('account.selectByEmailIncludeDel')(function* (emailAddr: string) {
  const db = yield* Database
  return yield* db.run(
    db.db
      .select()
      .from(account)
      .where(sql`${account.email} COLLATE NOCASE = ${emailAddr}`)
      .get()
  )
})

const insertAccount = Effect.fn('account.insert')(function* (params: { userId: number; email: string; name: string }) {
  const db = yield* Database
  return yield* db.runWrite(db.db.insert(account).values(params).returning().get())
})

export const accountService = {
  selectById,
  selectByEmailIncludeDel,
  insert: insertAccount,

  list: Effect.fn('account.list')(function* (
    params: { accountId?: number; size?: number },
    userId: number
  ) {
    const db = yield* Database
    const size = Math.min(Math.max(Number(params.size) || 20, 1), 100)
    const cursor = Number(params.accountId) || 0
    return yield* db.run(
      db.db
        .select()
        .from(account)
        .where(
          and(
            eq(account.userId, userId),
            eq(account.isDel, isDel.NORMAL),
            cursor > 0 ? lt(account.accountId, cursor) : undefined
          )
        )
        .orderBy(desc(account.sort), desc(account.accountId))
        .limit(size)
        .all()
    )
  }),

  add: Effect.fn('account.add')(function* (
    params: { email: string; token?: string | undefined },
    userId: number,
    ip: string
  ) {
    const db = yield* Database
    const config = yield* AppConfig
    const s = yield* settingService.query()
    const userRow = yield* db.run(
      db.db.select().from(user).where(and(eq(user.userId, userId), eq(user.isDel, isDel.NORMAL))).get()
    )
    if (!userRow) return yield* new NotFoundError({ message: t('userNotExist') })

    const isAdmin = userRow.email === config.adminEmail
    if (!isAdmin && (s.addEmail === settingConst.addEmail.CLOSE || s.manyEmail === settingConst.manyEmail.CLOSE)) {
      return yield* new ForbiddenError({ message: t('addAccountDisabled') })
    }

    const emailAddr = params.email.trim().toLowerCase()
    if (!verifyUtils.isEmail(emailAddr)) {
      return yield* new ValidationError({ message: t('notEmail') })
    }
    const domain = emailUtils.getDomain(emailAddr)
    if (!config.domains.includes(domain)) {
      return yield* new ValidationError({ message: t('notExistDomain') })
    }

    if (!isAdmin) {
      const prefix = emailUtils.getName(emailAddr)
      if (s.minEmailPrefix > 0 && prefix.length < s.minEmailPrefix) {
        return yield* new ValidationError({ message: t('emailPrefixMinLength', { count: s.minEmailPrefix }) })
      }
      if (s.emailPrefixFilter.some((f: string) => prefix.toLowerCase().includes(f.toLowerCase()))) {
        return yield* new ValidationError({ message: t('banEmailPrefix') })
      }
      const roleRow = yield* roleService.selectById(userRow.type)
      if (roleRow) {
        if (!roleService.hasAvailDomainPerm(roleRow.availDomain, emailAddr)) {
          return yield* new ForbiddenError({ message: t('noDomainPerm') })
        }
        if (roleRow.accountCount !== null && roleRow.accountCount > 0) {
          const cntRow = yield* db.run(
            db.db
              .select({ total: count() })
              .from(account)
              .where(and(eq(account.userId, userId), eq(account.isDel, isDel.NORMAL)))
              .get()
          )
          if ((cntRow?.total ?? 0) >= roleRow.accountCount) {
            return yield* new ForbiddenError({ message: t('accountLimit') })
          }
        }
      }

      if (s.addEmailVerify === settingConst.addEmailVerify.OPEN) {
        yield* settingService.verifyTurnstile(params.token)
      } else if (s.addEmailVerify === settingConst.addEmailVerify.COUNT) {
        const needVerify = yield* verifyRecordService.isOpenTurnstile(ip, verifyRecordType.ADD, s.addVerifyCount)
        if (needVerify) yield* settingService.verifyTurnstile(params.token)
        yield* verifyRecordService.increase(ip, verifyRecordType.ADD)
      }
    }

    const existing = yield* selectByEmailIncludeDel(emailAddr)
    if (existing) {
      return yield* new ConflictError({ message: t('isRegAccount') })
    }

    return yield* insertAccount({
      userId,
      email: emailAddr,
      name: emailUtils.getName(emailAddr)
    })
  }),

  delete: Effect.fn('account.delete')(function* (accountId: number, userId: number) {
    const db = yield* Database
    const row = yield* selectById(accountId)
    if (!row || row.userId !== userId) {
      return yield* new NotFoundError({ message: t('accountNotExist') || 'Account not found' })
    }
    const userRow = yield* db.run(db.db.select().from(user).where(eq(user.userId, userId)).get())
    if (userRow && userRow.email.toLowerCase() === row.email.toLowerCase()) {
      return yield* new ForbiddenError({ message: t('cantDelMainAccount') || 'Cannot delete primary account' })
    }
    yield* db.runWrite(
      db.db
        .update(account)
        .set({ isDel: isDel.DELETE })
        .where(and(eq(account.accountId, accountId), eq(account.userId, userId)))
        .run()
    )
    yield* db.runWrite(
      db.db
        .update(email)
        .set({ isDel: isDel.DELETE })
        .where(and(eq(email.accountId, accountId), eq(email.userId, userId)))
        .run()
    )
  }),

  setName: Effect.fn('account.setName')(function* (accountId: number, name: string, userId: number) {
    const db = yield* Database
    yield* db.runWrite(
      db.db
        .update(account)
        .set({ name })
        .where(and(eq(account.accountId, accountId), eq(account.userId, userId)))
        .run()
    )
  }),

  setAllReceive: Effect.fn('account.setAllReceive')(function* (accountId: number, userId: number) {
    const db = yield* Database
    const row = yield* selectById(accountId)
    if (!row || row.userId !== userId) return
    const nextVal =
      row.allReceive === accountConst.allReceive.OPEN
        ? accountConst.allReceive.CLOSE
        : accountConst.allReceive.OPEN
    yield* db.runWrite(
      db.db
        .update(account)
        .set({ allReceive: nextVal })
        .where(and(eq(account.accountId, accountId), eq(account.userId, userId)))
        .run()
    )
    return nextVal
  }),

  setAsTop: Effect.fn('account.setAsTop')(function* (accountId: number, userId: number) {
    const db = yield* Database
    const maxRow = yield* db.run(
      db.db
        .select({ maxSort: sql<number>`COALESCE(MAX(${account.sort}), 0)` })
        .from(account)
        .where(eq(account.userId, userId))
        .get()
    )
    const nextSort = Number(maxRow?.maxSort ?? 0) + 1
    yield* db.runWrite(
      db.db
        .update(account)
        .set({ sort: nextSort })
        .where(and(eq(account.accountId, accountId), eq(account.userId, userId)))
        .run()
    )
  }),

  restoreByEmail: Effect.fn('account.restoreByEmail')(function* (emailAddr: string) {
    const db = yield* Database
    yield* db.runWrite(
      db.db.update(account).set({ isDel: isDel.NORMAL }).where(sql`${account.email} COLLATE NOCASE = ${emailAddr}`).run()
    )
  }),

  restoreByUserId: Effect.fn('account.restoreByUserId')(function* (userId: number) {
    const db = yield* Database
    yield* db.runWrite(db.db.update(account).set({ isDel: isDel.NORMAL }).where(eq(account.userId, userId)).run())
  }),

  allAccountList: Effect.fn('account.allAccountList')(function* (userId: number, num = 1, size = 20) {
    const db = yield* Database
    const offset = (Math.max(num, 1) - 1) * size
    const list = yield* db.run(
      db.db
        .select()
        .from(account)
        .where(and(eq(account.userId, userId), eq(account.isDel, isDel.NORMAL)))
        .orderBy(asc(account.accountId))
        .limit(size)
        .offset(offset)
        .all()
    )
    const totalRow = yield* db.run(
      db.db
        .select({ total: count() })
        .from(account)
        .where(and(eq(account.userId, userId), eq(account.isDel, isDel.NORMAL)))
        .get()
    )
    return { list, total: totalRow?.total ?? 0 }
  }),

  physicsDeleteByUserIds: Effect.fn('account.physicsDeleteByUserIds')(function* (userIds: ReadonlyArray<number>) {
    const db = yield* Database
    if (userIds.length === 0) return
    yield* db.runWrite(db.db.delete(email).where(inArray(email.userId, [...userIds])).run())
    yield* db.runWrite(db.db.delete(account).where(inArray(account.userId, [...userIds])).run())
  }),

  physicsDelete: Effect.fn('account.physicsDelete')(function* (accountId: number) {
    const db = yield* Database
    yield* db.runWrite(db.db.delete(email).where(eq(email.accountId, accountId)).run())
    yield* db.runWrite(db.db.delete(account).where(eq(account.accountId, accountId)).run())
  }),

  selectUserAccountCountList: Effect.fn('account.selectUserAccountCountList')(function* (
    userIds: ReadonlyArray<number>,
    del: number = isDel.NORMAL
  ) {
    const db = yield* Database
    if (userIds.length === 0) return []
    return yield* db.run(
      db.db
        .select({ userId: account.userId, count: count(account.accountId) })
        .from(account)
        .where(and(inArray(account.userId, [...userIds]), eq(account.isDel, del)))
        .groupBy(account.userId)
        .all()
    )
  })
}
