import { sql } from 'drizzle-orm'
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const role = sqliteTable('role', {
  roleId: integer('role_id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  key: text('key').notNull(),
  description: text('description'),
  banEmail: text('ban_email').notNull().default(''),
  banEmailType: integer('ban_email_type').notNull().default(0),
  availDomain: text('avail_domain').default(''),
  sort: integer('sort'),
  isDefault: integer('is_default').default(0),
  createTime: text('create_time').default(sql`CURRENT_TIMESTAMP`).notNull(),
  userId: integer('user_id'),
  sendCount: integer('send_count'),
  sendType: text('send_type').default('count'),
  accountCount: integer('account_count')
})

export const perm = sqliteTable('perm', {
  permId: integer('perm_id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  permKey: text('perm_key'),
  pid: integer('pid').notNull().default(0),
  type: integer('type').notNull().default(2),
  sort: integer('sort')
})

export const rolePerm = sqliteTable('role_perm', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  roleId: integer('role_id'),
  permId: integer('perm_id')
})
