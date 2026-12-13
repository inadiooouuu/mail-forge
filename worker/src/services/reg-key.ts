import { Effect } from 'effect'
import { desc, eq, inArray, lt, sql } from 'drizzle-orm'
import dayjs from 'dayjs'
import { Database } from '../core/database'
import { ConflictError, NotFoundError, ValidationError } from '../core/errors'
import { t } from '../core/i18n'
import { regKey, role, user } from '../db/schema'

const selectByCode = Effect.fn('regKey.selectByCode')(function* (code: string) {
  const db = yield* Database
  return yield* db.run(db.db.select().from(regKey).where(eq(regKey.code, code)).get())
})

const add = Effect.fn('regKey.add')(function* (
  params: { code: string; count: number; roleId: number; expireTime?: string | null | undefined },
  userId: number
) {
  const db = yield* Database
  if (!params.code.trim()) {
    return yield* new ValidationError({ message: t('emptyRegKey') || 'Code required' })
  }
  const existing = yield* selectByCode(params.code.trim())
  if (existing) {
    return yield* new ConflictError({ message: t('regKeyExist') || 'Registration key exists' })
  }
  return yield* db.runWrite(
    db.db
      .insert(regKey)
      .values({
        code: params.code.trim(),
        count: params.count,
        roleId: params.roleId,
        userId,
        expireTime: params.expireTime ?? null
      })
      .returning()
      .get()
  )
})

const list = Effect.fn('regKey.list')(function* (params: { code?: string }) {
  const db = yield* Database
  const query = db.db
    .select({
      regKeyId: regKey.regKeyId,
      code: regKey.code,
      count: regKey.count,
      roleId: regKey.roleId,
      userId: regKey.userId,
      expireTime: regKey.expireTime,
      createTime: regKey.createTime,
      roleName: role.name
    })
    .from(regKey)
    .leftJoin(role, eq(role.roleId, regKey.roleId))
    .orderBy(desc(regKey.regKeyId))

  if (params.code?.trim()) {
    return yield* db.run(
      query.where(sql`${regKey.code} LIKE ${`%${params.code.trim()}%`}`).all()
    )
  }
  return yield* db.run(query.all())
})

const remove = Effect.fn('regKey.delete')(function* (ids: ReadonlyArray<number>) {
  const db = yield* Database
  if (ids.length === 0) return
  yield* db.runWrite(db.db.delete(regKey).where(inArray(regKey.regKeyId, [...ids])).run())
})

const clearNotUse = Effect.fn('regKey.clearNotUse')(function* () {
  const db = yield* Database
  const now = dayjs().format('YYYY-MM-DD HH:mm:ss')
  yield* db.runWrite(db.db.delete(regKey).where(eq(regKey.count, 0)).run())
  yield* db.runWrite(db.db.delete(regKey).where(lt(regKey.expireTime, now)).run())
})

const history = Effect.fn('regKey.history')(function* (regKeyId: number) {
  const db = yield* Database
  return yield* db.run(
    db.db
      .select({ email: user.email, createTime: user.createTime })
      .from(user)
      .where(eq(user.regKeyId, regKeyId))
      .orderBy(desc(user.userId))
      .all()
  )
})

const reduceCount = Effect.fn('regKey.reduceCount')(function* (code: string) {
  const db = yield* Database
  const row = yield* selectByCode(code)
  if (!row) return yield* new NotFoundError({ message: t('notExistRegKey') || 'Invalid invite code' })
  if (row.count <= 0) {
    return yield* new ValidationError({ message: t('regKeyUseCountZero') || 'Invite code exhausted' })
  }
  if (row.expireTime && dayjs(row.expireTime).isBefore(dayjs())) {
    return yield* new ValidationError({ message: t('regKeyExpire') || 'Invite code expired' })
  }
  yield* db.runWrite(
    db.db
      .update(regKey)
      .set({ count: sql`${regKey.count} - 1` })
      .where(eq(regKey.regKeyId, row.regKeyId))
      .run()
  )
  return row
})

export const regKeyService = {
  selectByCode,
  add,
  list,
  delete: remove,
  clearNotUse,
  history,
  reduceCount
}
