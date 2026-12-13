import { Effect, Option } from 'effect'
import { and, count, eq, gte, ne, sql } from 'drizzle-orm'
import dayjs from 'dayjs'
import { emailConst, isDel } from '../const/entity-const'
import { KvConst } from '../const/kv-const'
import { AppConfig } from '../core/config'
import { Database } from '../core/database'
import { KvStore } from '../core/kv'
import { account, email, user } from '../db/schema'

const computeEcharts = Effect.fn('analysis.computeEcharts')(function* () {
  const db = yield* Database
  const kv = yield* KvStore

  const [userTotal, accountTotal, sendTotal, receiveTotal, delEmailTotal, normalUserTotal, banUserTotal] =
    yield* Effect.all([
      db.run(db.db.select({ total: count() }).from(user).where(eq(user.isDel, isDel.NORMAL)).get()),
      db.run(db.db.select({ total: count() }).from(account).where(eq(account.isDel, isDel.NORMAL)).get()),
      db.run(
        db.db
          .select({ total: count() })
          .from(email)
          .where(and(eq(email.type, emailConst.type.SEND), ne(email.status, emailConst.status.SAVING)))
          .get()
      ),
      db.run(
        db.db
          .select({ total: count() })
          .from(email)
          .where(and(eq(email.type, emailConst.type.RECEIVE), ne(email.status, emailConst.status.SAVING)))
          .get()
      ),
      db.run(db.db.select({ total: count() }).from(email).where(eq(email.isDel, isDel.DELETE)).get()),
      db.run(
        db.db
          .select({ total: count() })
          .from(user)
          .where(and(eq(user.isDel, isDel.NORMAL), eq(user.status, 0)))
          .get()
      ),
      db.run(
        db.db
          .select({ total: count() })
          .from(user)
          .where(and(eq(user.isDel, isDel.NORMAL), eq(user.status, 1)))
          .get()
      )
    ])

  const start15 = dayjs().subtract(14, 'day').format('YYYY-MM-DD')
  const userDayRows = yield* db.run(
    db.db
      .select({
        day: sql<string>`substr(${user.createTime}, 1, 10)`,
        total: count()
      })
      .from(user)
      .where(gte(user.createTime, start15))
      .groupBy(sql`substr(${user.createTime}, 1, 10)`)
      .all()
  )

  const emailDayRows = yield* db.run(
    db.db
      .select({
        day: sql<string>`substr(${email.createTime}, 1, 10)`,
        type: email.type,
        total: count()
      })
      .from(email)
      .where(gte(email.createTime, start15))
      .groupBy(sql`substr(${email.createTime}, 1, 10)`, email.type)
      .all()
  )

  const dateStr = dayjs().format('YYYY-MM-DD')
  const daySendOpt = yield* kv.getText(KvConst.SEND_DAY_COUNT + dateStr)
  const daySendTotal = Option.isSome(daySendOpt) ? Number(daySendOpt.value) || 0 : 0

  return {
    numberCount: {
      userTotal: userTotal?.total ?? 0,
      accountTotal: accountTotal?.total ?? 0,
      sendTotal: sendTotal?.total ?? 0,
      receiveTotal: receiveTotal?.total ?? 0,
      delEmailTotal: delEmailTotal?.total ?? 0,
      normalUserTotal: normalUserTotal?.total ?? 0,
      banUserTotal: banUserTotal?.total ?? 0,
      daySendTotal
    },
    userDayCount: userDayRows,
    emailDayCount: emailDayRows
  }
})

const echarts = Effect.fn('analysis.echarts')(function* () {
  const config = yield* AppConfig
  const kv = yield* KvStore
  if (config.analysisCache) {
    const cached = yield* kv.getJson<Record<string, unknown>>(KvConst.ANALYSIS_ECHARTS)
    if (Option.isSome(cached)) return cached.value
  }
  const data = yield* computeEcharts()
  if (config.analysisCache) {
    yield* kv.put(KvConst.ANALYSIS_ECHARTS, JSON.stringify(data), { expirationTtl: 1800 })
  }
  return data
})

const refreshEchartsCache = Effect.fn('analysis.refreshEchartsCache')(function* () {
  const config = yield* AppConfig
  const kv = yield* KvStore
  if (!config.analysisCache) return
  const data = yield* computeEcharts()
  yield* kv.put(KvConst.ANALYSIS_ECHARTS, JSON.stringify(data), { expirationTtl: 1800 })
})

export const analysisService = {
  computeEcharts,
  echarts,
  refreshEchartsCache
}
