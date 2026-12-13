import { Effect } from 'effect'
import { and, eq, lt, sql } from 'drizzle-orm'
import dayjs from 'dayjs'
import { Database } from '../core/database'
import { verifyRecord } from '../db/schema'

const selectByIpAndType = Effect.fn('verifyRecord.selectByIpAndType')(function* (ip: string, type: number) {
  const db = yield* Database
  return yield* db.run(
    db.db
      .select()
      .from(verifyRecord)
      .where(and(eq(verifyRecord.ip, ip), eq(verifyRecord.type, type)))
      .get()
  )
})

const isOpenTurnstile = Effect.fn('verifyRecord.isOpenTurnstile')(function* (
  ip: string,
  type: number,
  threshold: number
) {
  const row = yield* selectByIpAndType(ip, type)
  if (!row) return false
  return row.count >= threshold
})

const increase = Effect.fn('verifyRecord.increase')(function* (ip: string, type: number) {
  const db = yield* Database
  const existing = yield* selectByIpAndType(ip, type)
  if (existing) {
    yield* db.runWrite(
      db.db
        .update(verifyRecord)
        .set({ count: sql`${verifyRecord.count} + 1`, updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') })
        .where(eq(verifyRecord.vrId, existing.vrId))
        .run()
    )
  } else {
    yield* db.runWrite(db.db.insert(verifyRecord).values({ ip, type, count: 1 }).run())
  }
})

const clearRecord = Effect.fn('verifyRecord.clearRecord')(function* () {
  const db = yield* Database
  const cutoff = dayjs().subtract(1, 'day').format('YYYY-MM-DD HH:mm:ss')
  yield* db.runWrite(db.db.delete(verifyRecord).where(lt(verifyRecord.updateTime, cutoff)).run())
})

export const verifyRecordService = {
  selectByIpAndType,
  isOpenTurnstile,
  increase,
  clearRecord
}
