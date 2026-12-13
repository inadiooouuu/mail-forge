import { Effect } from 'effect'
import { and, eq, inArray } from 'drizzle-orm'
import { attConst } from '../const/entity-const'
import { Database } from '../core/database'
import { Storage } from '../core/storage'
import { att } from '../db/schema'
import type { AttRow } from '../types'

export const attachmentService = {
  selectByEmailIds: Effect.fn('attachment.selectByEmailIds')(function* (emailIds: ReadonlyArray<number>) {
    const db = yield* Database
    if (emailIds.length === 0) return [] as AttRow[]
    return yield* db.run(
      db.db
        .select()
        .from(att)
        .where(and(inArray(att.emailId, [...emailIds]), eq(att.type, attConst.type.ATT)))
        .all()
    )
  }),

  listByEmailId: Effect.fn('attachment.listByEmailId')(function* (emailId: number) {
    const db = yield* Database
    return yield* db.run(
      db.db
        .select()
        .from(att)
        .where(and(eq(att.emailId, emailId), eq(att.type, attConst.type.ATT)))
        .all()
    )
  }),

  saveEmailAttachments: Effect.fn('attachment.saveEmailAttachments')(function* (
    items: ReadonlyArray<{
      key: string
      filename?: string
      mimeType?: string
      size?: number
      type?: number
      disposition?: string
      related?: string
      contentId?: string
      encoding?: string
      content: Uint8Array | ArrayBuffer | string
    }>,
    userId: number,
    accountId: number,
    emailId: number
  ) {
    const db = yield* Database
    const storage = yield* Storage
    if (items.length === 0) return

    for (const item of items) {
      yield* storage.put(item.key, item.content, {
        contentType: item.mimeType || 'application/octet-stream'
      })
      yield* db.runWrite(
        db.db
          .insert(att)
          .values({
            userId,
            emailId,
            accountId,
            key: item.key,
            filename: item.filename ?? null,
            mimeType: item.mimeType ?? null,
            size: item.size ?? 0,
            type: item.type ?? attConst.type.ATT,
            disposition: item.disposition ?? null,
            related: item.related ?? null,
            contentId: item.contentId ?? null,
            encoding: item.encoding ?? null
          })
          .run()
      )
    }
  }),

  removeByEmailIds: Effect.fn('attachment.removeByEmailIds')(function* (emailIds: ReadonlyArray<number>) {
    const db = yield* Database
    const storage = yield* Storage
    if (emailIds.length === 0) return
    const rows = yield* db.run(
      db.db.select({ key: att.key }).from(att).where(inArray(att.emailId, [...emailIds])).all()
    )
    const keys = rows.map((r) => r.key).filter(Boolean)
    if (keys.length > 0) {
      yield* storage.delete(keys).pipe(Effect.catch(() => Effect.void))
    }
    yield* db.runWrite(db.db.delete(att).where(inArray(att.emailId, [...emailIds])).run())
  })
}
