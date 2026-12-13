import { Effect } from 'effect'
import { and, asc, eq, inArray, ne } from 'drizzle-orm'
import { roleConst } from '../const/entity-const'
import { Database } from '../core/database'
import { ConflictError, NotFoundError } from '../core/errors'
import { t } from '../core/i18n'
import { perm, role, rolePerm, user } from '../db/schema'
import type { PermRow, RoleRow } from '../types'
import { emailUtils } from '../utils/email-utils'

export interface PermTreeNode extends PermRow {
  children: PermTreeNode[]
}

const selectById = Effect.fn('role.selectById')(function* (roleId: number) {
  const db = yield* Database
  return yield* db.run(db.db.select().from(role).where(eq(role.roleId, roleId)).get())
})

const selectDefaultRole = Effect.fn('role.selectDefaultRole')(function* () {
  const db = yield* Database
  return yield* db.run(
    db.db.select().from(role).where(eq(role.isDefault, roleConst.isDefault.OPEN)).get()
  )
})

const selectByName = Effect.fn('role.selectByName')(function* (name: string) {
  const db = yield* Database
  return yield* db.run(db.db.select().from(role).where(eq(role.name, name)).get())
})

export const roleService = {
  selectById,

  selectByUserId: Effect.fn('role.selectByUserId')(function* (userId: number) {
    const db = yield* Database
    return yield* db.run(
      db.db
        .select({
          roleId: role.roleId,
          name: role.name,
          key: role.key,
          description: role.description,
          banEmail: role.banEmail,
          banEmailType: role.banEmailType,
          availDomain: role.availDomain,
          sort: role.sort,
          isDefault: role.isDefault,
          createTime: role.createTime,
          userId: role.userId,
          sendCount: role.sendCount,
          sendType: role.sendType,
          accountCount: role.accountCount
        })
        .from(user)
        .leftJoin(role, eq(role.roleId, user.type))
        .where(eq(user.userId, userId))
        .get()
    )
  }),

  selectDefaultRole,

  selectByName,

  selectByIdsAndSendType: Effect.fn('role.selectByIdsAndSendType')(function* (
    permKey: string,
    sendType: string
  ) {
    const db = yield* Database
    return yield* db.run(
      db.db
        .select({ roleId: role.roleId })
        .from(role)
        .innerJoin(rolePerm, eq(rolePerm.roleId, role.roleId))
        .innerJoin(perm, eq(perm.permId, rolePerm.permId))
        .where(and(eq(perm.permKey, permKey), eq(role.sendType, sendType)))
        .all()
    )
  }),

  userPermKeys: Effect.fn('role.userPermKeys')(function* (userId: number) {
    const db = yield* Database
    const rows = yield* db.run(
      db.db
        .select({ permKey: perm.permKey })
        .from(user)
        .innerJoin(rolePerm, eq(rolePerm.roleId, user.type))
        .innerJoin(perm, eq(perm.permId, rolePerm.permId))
        .where(eq(user.userId, userId))
        .all()
    )
    return rows.map((r) => r.permKey).filter((k): k is string => Boolean(k))
  }),

  roleList: Effect.fn('role.list')(function* () {
    const db = yield* Database
    const roles = yield* db.run(db.db.select().from(role).orderBy(asc(role.sort), asc(role.roleId)).all())
    const allRolePerms = yield* db.run(db.db.select().from(rolePerm).all())
    return roles.map((r) => ({
      ...r,
      permIds: allRolePerms.filter((rp) => rp.roleId === r.roleId).map((rp) => rp.permId)
    }))
  }),

  selectUse: Effect.fn('role.selectUse')(function* () {
    const db = yield* Database
    return yield* db.run(
      db.db
        .select({ roleId: role.roleId, name: role.name })
        .from(role)
        .orderBy(asc(role.sort), asc(role.roleId))
        .all()
    )
  }),

  permTree: Effect.fn('role.permTree')(function* () {
    const db = yield* Database
    const allPerms = yield* db.run(db.db.select().from(perm).orderBy(asc(perm.sort)).all())
    const byId = new Map<number, PermTreeNode>()
    for (const p of allPerms) {
      byId.set(p.permId, { ...p, children: [] })
    }
    const roots: PermTreeNode[] = []
    for (const node of byId.values()) {
      if (node.pid === 0) {
        roots.push(node)
      } else {
        byId.get(node.pid)?.children.push(node)
      }
    }
    return roots
  }),

  add: Effect.fn('role.add')(function* (
    params: {
      name: string
      key?: string | undefined
      description?: string | undefined
      banEmail?: string | undefined
      banEmailType?: number | undefined
      availDomain?: string | undefined
      sort?: number | undefined
      sendCount?: number | null | undefined
      sendType?: string | undefined
      accountCount?: number | null | undefined
      permIds?: ReadonlyArray<number> | undefined
    },
    userId: number
  ) {
    const db = yield* Database
    const existing = yield* selectByName(params.name)
    if (existing) {
      return yield* new ConflictError({ message: t('roleNameExist') || 'Role name already exists' })
    }
    const created = yield* db.runWrite(
      db.db
        .insert(role)
        .values({
          name: params.name,
          key: params.key ?? params.name,
          description: params.description ?? null,
          banEmail: params.banEmail ?? '',
          banEmailType: params.banEmailType ?? 0,
          availDomain: params.availDomain ?? '',
          sort: params.sort ?? 0,
          sendCount: params.sendCount ?? null,
          sendType: params.sendType ?? 'count',
          accountCount: params.accountCount ?? null,
          userId
        })
        .returning()
        .get()
    )
    if (params.permIds && params.permIds.length > 0) {
      yield* db.runWrite(
        db.db
          .insert(rolePerm)
          .values(params.permIds.map((permId) => ({ roleId: created.roleId, permId })))
          .run()
      )
    }
    return created
  }),

  set: Effect.fn('role.set')(function* (params: {
    roleId: number
    name: string
    key?: string | undefined
    description?: string | undefined
    banEmail?: string | undefined
    banEmailType?: number | undefined
    availDomain?: string | undefined
    sort?: number | undefined
    sendCount?: number | null | undefined
    sendType?: string | undefined
    accountCount?: number | null | undefined
    permIds?: ReadonlyArray<number> | undefined
  }) {
    const db = yield* Database
    const dup = yield* db.run(
      db.db
        .select()
        .from(role)
        .where(and(eq(role.name, params.name), ne(role.roleId, params.roleId)))
        .get()
    )
    if (dup) {
      return yield* new ConflictError({ message: t('roleNameExist') || 'Role name already exists' })
    }
    const updateValues: Partial<RoleRow> = {
      name: params.name,
      ...(params.key !== undefined ? { key: params.key } : {}),
      ...(params.description !== undefined ? { description: params.description } : {}),
      ...(params.banEmail !== undefined ? { banEmail: params.banEmail } : {}),
      ...(params.banEmailType !== undefined ? { banEmailType: params.banEmailType } : {}),
      ...(params.availDomain !== undefined ? { availDomain: params.availDomain } : {}),
      ...(params.sort !== undefined ? { sort: params.sort } : {}),
      ...(params.sendCount !== undefined ? { sendCount: params.sendCount } : {}),
      ...(params.sendType !== undefined ? { sendType: params.sendType } : {}),
      ...(params.accountCount !== undefined ? { accountCount: params.accountCount } : {})
    }
    yield* db.runWrite(db.db.update(role).set(updateValues).where(eq(role.roleId, params.roleId)).run())
    if (params.permIds !== undefined) {
      yield* db.runWrite(db.db.delete(rolePerm).where(eq(rolePerm.roleId, params.roleId)).run())
      if (params.permIds.length > 0) {
        yield* db.runWrite(
          db.db
            .insert(rolePerm)
            .values(params.permIds.map((permId) => ({ roleId: params.roleId, permId })))
            .run()
        )
      }
    }
  }),

  setDefault: Effect.fn('role.setDefault')(function* (roleId: number) {
    const db = yield* Database
    const target = yield* selectById(roleId)
    if (!target) return yield* new NotFoundError({ message: t('roleNotExist') })
    yield* db.runWrite(db.db.update(role).set({ isDefault: roleConst.isDefault.CLOSE }).run())
    yield* db.runWrite(
      db.db.update(role).set({ isDefault: roleConst.isDefault.OPEN }).where(eq(role.roleId, roleId)).run()
    )
  }),

  remove: Effect.fn('role.delete')(function* (roleId: number) {
    const db = yield* Database
    const target = yield* selectById(roleId)
    if (!target) return yield* new NotFoundError({ message: t('roleNotExist') })
    if (target.isDefault === roleConst.isDefault.OPEN) {
      return yield* new ConflictError({ message: t('cantDelDefaultRole') || 'Cannot delete default role' })
    }
    const defaultRole = yield* selectDefaultRole()
    if (defaultRole) {
      yield* db.runWrite(db.db.update(user).set({ type: defaultRole.roleId }).where(eq(user.type, roleId)).run())
    }
    yield* db.runWrite(db.db.delete(rolePerm).where(eq(rolePerm.roleId, roleId)).run())
    yield* db.runWrite(db.db.delete(role).where(eq(role.roleId, roleId)).run())
  }),

  hasAvailDomainPerm(availDomain: string | null | undefined, emailAddress: string): boolean {
    if (!availDomain || availDomain.trim() === '') return true
    const allowed = availDomain
      .split(',')
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean)
    if (allowed.length === 0) return true
    const domain = emailUtils.getDomain(emailAddress).toLowerCase()
    return allowed.includes(domain)
  },

  isBanEmail(banEmail: string | null | undefined, fromAddress: string): boolean {
    if (!banEmail || banEmail.trim() === '') return false
    const banned = banEmail
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean)
    const target = fromAddress.toLowerCase()
    const targetDomain = emailUtils.getDomain(target)
    return banned.some((pattern) => pattern === target || pattern === targetDomain)
  }
}
