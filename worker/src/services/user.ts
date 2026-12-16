import { Effect } from 'effect'
import { and, count, desc, eq, inArray, sql } from 'drizzle-orm'
import dayjs from 'dayjs'
import { constant } from '../const/constant'
import { emailConst, isDel, roleConst } from '../const/entity-const'
import { KvConst } from '../const/kv-const'
import { AppConfig } from '../core/config'
import { Database } from '../core/database'
import { ConflictError, NotFoundError, UnauthorizedError, ValidationError } from '../core/errors'
import { t } from '../core/i18n'
import { KvStore } from '../core/kv'
import { email, oauth, star, user } from '../db/schema'
import type { AuthSession, UserRow } from '../types'
import { hashPassword } from '../utils/crypto'
import { emailUtils } from '../utils/email-utils'
import { accountService } from './account'
import { roleService } from './role'
import { settingService } from './setting'

const selectById = Effect.fn('user.selectById')(function* (userId: number) {
  const db = yield* Database
  return yield* db.run(
    db.db
      .select()
      .from(user)
      .where(and(eq(user.userId, userId), eq(user.isDel, isDel.NORMAL)))
      .get()
  )
})

const insertUser = Effect.fn('user.insert')(function* (values: {
  email: string
  password: string
  salt: string
  type: number
  regKeyId?: number
}) {
  const db = yield* Database
  const inserted = yield* db.runWrite(db.db.insert(user).values(values).returning().get())
  return inserted.userId
})

const updateUserInfo = Effect.fn('user.updateUserInfo')(function* (
  userId: number,
  clientMeta: { ip: string; os: string; browser: string; device: string },
  recordCreateIp = false
) {
  const db = yield* Database
  const patch: Partial<UserRow> = {
    os: clientMeta.os,
    browser: clientMeta.browser,
    device: clientMeta.device,
    activeIp: clientMeta.ip,
    activeTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    ...(recordCreateIp ? { createIp: clientMeta.ip } : {})
  }
  yield* db.runWrite(db.db.update(user).set(patch).where(eq(user.userId, userId)).run())
})

export const userService = {
  selectById,

  selectByIdIncludeDel: Effect.fn('user.selectByIdIncludeDel')(function* (userId: number) {
    const db = yield* Database
    return yield* db.run(db.db.select().from(user).where(eq(user.userId, userId)).get())
  }),

  selectByEmail: Effect.fn('user.selectByEmail')(function* (emailAddr: string) {
    const db = yield* Database
    return yield* db.run(
      db.db
        .select()
        .from(user)
        .where(and(sql`${user.email} COLLATE NOCASE = ${emailAddr}`, eq(user.isDel, isDel.NORMAL)))
        .get()
    )
  }),

  selectByEmailIncludeDel: Effect.fn('user.selectByEmailIncludeDel')(function* (emailAddr: string) {
    const db = yield* Database
    return yield* db.run(
      db.db
        .select()
        .from(user)
        .where(sql`${user.email} COLLATE NOCASE = ${emailAddr}`)
        .get()
    )
  }),

  insert: insertUser,

  loginUserInfo: Effect.fn('user.loginUserInfo')(function* (userId: number) {
    const config = yield* AppConfig
    const userRow = yield* selectById(userId)
    if (!userRow) return yield* new UnauthorizedError({ message: t('authExpired') })

    const [accountRow, roleRow, permKeys] = yield* Effect.all([
      accountService.selectByEmailIncludeDel(userRow.email),
      roleService.selectById(userRow.type),
      userRow.email === config.adminEmail
        ? Effect.succeed(['*'])
        : roleService.userPermKeys(userId)
    ])

    const isAdmin = config.adminEmail === userRow.email
    return {
      userId: userRow.userId,
      sendCount: userRow.sendCount,
      email: userRow.email,
      account: accountRow,
      name: accountRow?.name ?? emailUtils.getName(userRow.email),
      permKeys,
      role: isAdmin ? constant.ADMIN_ROLE : roleRow,
      type: isAdmin ? 0 : userRow.type
    }
  }),

  resetPassword: Effect.fn('user.resetPassword')(function* (
    password: string,
    userId: number,
    currentUserId: number,
    currentSessionToken: string | undefined
  ) {
    const db = yield* Database
    const kv = yield* KvStore
    if (password.length < 6) {
      return yield* new ValidationError({ message: t('pwdMinLength') })
    }
    const { salt, hash } = yield* Effect.promise(() => hashPassword(password))
    yield* db.runWrite(db.db.update(user).set({ password: hash, salt }).where(eq(user.userId, userId)).run())

    if (currentUserId !== userId) return
    const authOpt = yield* kv.getJson<AuthSession>(KvConst.AUTH_INFO + userId)
    if (authOpt._tag === 'Some') {
      const updated: AuthSession = {
        ...authOpt.value,
        tokens: currentSessionToken ? [currentSessionToken] : []
      }
      yield* kv.put(KvConst.AUTH_INFO + userId, JSON.stringify(updated), {
        expirationTtl: constant.TOKEN_EXPIRE
      })
    }
  }),

  updateUserInfo,

  delete: Effect.fn('user.delete')(function* (userId: number) {
    const db = yield* Database
    const kv = yield* KvStore
    const s = yield* settingService.query()
    yield* db.runWrite(db.db.update(user).set({ isDel: isDel.DELETE }).where(eq(user.userId, userId)).run())
    if (s.syncDelete === 0) {
      yield* db.runWrite(
        db.db.update(email).set({ isDel: isDel.DELETE }).where(eq(email.userId, userId)).run()
      )
    }
    yield* kv.delete(KvConst.AUTH_INFO + userId)
  }),

  physicsDelete: Effect.fn('user.physicsDelete')(function* (userIds: ReadonlyArray<number>) {
    const db = yield* Database
    const kv = yield* KvStore
    if (userIds.length === 0) return
    yield* db.runWrite(db.db.delete(star).where(inArray(star.userId, [...userIds])).run())
    yield* accountService.physicsDeleteByUserIds(userIds)
    yield* db.runWrite(db.db.delete(oauth).where(inArray(oauth.userId, [...userIds])).run())
    yield* db.runWrite(db.db.delete(user).where(inArray(user.userId, [...userIds])).run())
    yield* Effect.forEach(userIds, (id) => kv.delete(KvConst.AUTH_INFO + id), { discard: true })
  }),

  list: Effect.fn('user.list')(function* (params: {
    email?: string
    num?: number
    size?: number
    status?: number
    type?: number
    isDel?: number
  }) {
    const db = yield* Database
    const page = Math.max(Number(params.num) || 1, 1)
    const size = Math.min(Math.max(Number(params.size) || 20, 1), 100)
    const offset = (page - 1) * size
    const delFlag = params.isDel ?? isDel.NORMAL

    const conditions = [eq(user.isDel, delFlag)]
    if (params.email?.trim()) {
      conditions.push(sql`${user.email} COLLATE NOCASE LIKE ${`%${params.email.trim()}%`}`)
    }
    if (params.status !== undefined && !Number.isNaN(Number(params.status))) {
      conditions.push(eq(user.status, Number(params.status)))
    }
    if (params.type !== undefined && !Number.isNaN(Number(params.type))) {
      conditions.push(eq(user.type, Number(params.type)))
    }

    const whereClause = and(...conditions)
    const list = yield* db.run(
      db.db
        .select({
          userId: user.userId,
          email: user.email,
          type: user.type,
          status: user.status,
          createTime: user.createTime,
          activeTime: user.activeTime,
          createIp: user.createIp,
          activeIp: user.activeIp,
          os: user.os,
          browser: user.browser,
          device: user.device,
          sendCount: user.sendCount,
          isDel: user.isDel
        })
        .from(user)
        .where(whereClause)
        .orderBy(desc(user.userId))
        .limit(size)
        .offset(offset)
        .all()
    )

    const totalRow = yield* db.run(
      db.db.select({ total: count() }).from(user).where(whereClause).get()
    )

    const userIds = list.map((u) => u.userId)
    const [accountCounts, sendCounts, receiveCounts] = yield* Effect.all([
      accountService.selectUserAccountCountList(userIds, delFlag),
      userIds.length > 0
        ? db.run(
            db.db
              .select({ userId: email.userId, count: count(email.emailId) })
              .from(email)
              .where(and(inArray(email.userId, userIds), eq(email.type, emailConst.type.SEND)))
              .groupBy(email.userId)
              .all()
          )
        : Effect.succeed([]),
      userIds.length > 0
        ? db.run(
            db.db
              .select({ userId: email.userId, count: count(email.emailId) })
              .from(email)
              .where(and(inArray(email.userId, userIds), eq(email.type, emailConst.type.RECEIVE)))
              .groupBy(email.userId)
              .all()
          )
        : Effect.succeed([])
    ])

    const accMap = new Map(accountCounts.map((r) => [r.userId, r.count]))
    const sendMap = new Map(sendCounts.map((r) => [r.userId, r.count]))
    const recvMap = new Map(receiveCounts.map((r) => [r.userId, r.count]))
    const roles = yield* roleService.selectUse()
    const roleMap = new Map(roles.map((r) => [r.roleId, r]))

    return {
      list: list.map((u) => ({
        ...u,
        role: roleMap.get(u.type) ?? null,
        accountCount: accMap.get(u.userId) ?? 0,
        sendEmailCount: sendMap.get(u.userId) ?? 0,
        receiveEmailCount: recvMap.get(u.userId) ?? 0
      })),
      total: totalRow?.total ?? 0
    }
  }),

  setPwd: Effect.fn('user.setPwd')(function* (userId: number, password: string) {
    const db = yield* Database
    if (password.length < 6) return yield* new ValidationError({ message: t('pwdMinLength') })
    const { salt, hash } = yield* Effect.promise(() => hashPassword(password))
    yield* db.runWrite(db.db.update(user).set({ password: hash, salt }).where(eq(user.userId, userId)).run())
  }),

  setStatus: Effect.fn('user.setStatus')(function* (userId: number, status: number) {
    const db = yield* Database
    const kv = yield* KvStore
    yield* db.runWrite(db.db.update(user).set({ status }).where(eq(user.userId, userId)).run())
    if (status === 1) yield* kv.delete(KvConst.AUTH_INFO + userId)
  }),

  setType: Effect.fn('user.setType')(function* (userId: number, type: number) {
    const db = yield* Database
    yield* db.runWrite(db.db.update(user).set({ type }).where(eq(user.userId, userId)).run())
  }),

  resetSendCount: Effect.fn('user.resetSendCount')(function* (userId: number) {
    const db = yield* Database
    yield* db.runWrite(db.db.update(user).set({ sendCount: '0' }).where(eq(user.userId, userId)).run())
  }),

  incrUserSendCount: Effect.fn('user.incrUserSendCount')(function* (quantity: number, userId: number) {
    const db = yield* Database
    yield* db.runWrite(
      db.db
        .update(user)
        .set({ sendCount: sql`CAST(COALESCE(${user.sendCount}, '0') AS INTEGER) + ${quantity}` })
        .where(eq(user.userId, userId))
        .run()
    )
  }),

  resetDaySendCount: Effect.fn('user.resetDaySendCount')(function* () {
    if (new Date().getUTCHours() !== 0) return
    const db = yield* Database
    const roleList = yield* roleService.selectByIdsAndSendType('email:send', roleConst.sendType.DAY)
    const roleIds = roleList.map((r) => r.roleId)
    if (roleIds.length === 0) return
    yield* db.runWrite(db.db.update(user).set({ sendCount: '0' }).where(inArray(user.type, roleIds)).run())
  }),

  restore: Effect.fn('user.restore')(function* (userId: number, type?: number) {
    const db = yield* Database
    yield* db.runWrite(db.db.update(user).set({ isDel: isDel.NORMAL }).where(eq(user.userId, userId)).run())
    const row = yield* selectById(userId)
    if (row) {
      yield* accountService.restoreByEmail(row.email)
    }
    if (type) {
      yield* db.runWrite(db.db.update(email).set({ isDel: isDel.NORMAL }).where(eq(email.userId, userId)).run())
      yield* accountService.restoreByUserId(userId)
    }
  }),

  add: Effect.fn('user.add')(function* (
    params: { email: string; password: string; type?: number | undefined },
    clientMeta: { ip: string; os: string; browser: string; device: string }
  ) {
    const config = yield* AppConfig
    const emailAddr = params.email.trim().toLowerCase()
    if (!config.domains.includes(emailUtils.getDomain(emailAddr))) {
      return yield* new ValidationError({ message: t('notEmailDomain') })
    }
    if (params.password.length < 6) {
      return yield* new ValidationError({ message: t('pwdMinLength') })
    }

    const existing = yield* accountService.selectByEmailIncludeDel(emailAddr)
    if (existing && existing.isDel === isDel.DELETE) {
      return yield* new ConflictError({ message: t('isDelUser') })
    }
    if (existing) {
      return yield* new ConflictError({ message: t('isRegAccount') })
    }

    const roleRow =
      params.type === undefined
        ? yield* roleService.selectDefaultRole()
        : yield* roleService.selectById(params.type)
    if (!roleRow) {
      return yield* new NotFoundError({ message: t('roleNotExist') })
    }

    const { salt, hash } = yield* Effect.promise(() => hashPassword(params.password))
    const userId = yield* insertUser({ email: emailAddr, password: hash, salt, type: roleRow.roleId })
    yield* updateUserInfo(userId, clientMeta, true)
    yield* accountService.insert({ userId, email: emailAddr, name: emailUtils.getName(emailAddr) })
    return userId
  })
}
