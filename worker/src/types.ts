import type { Brand } from 'effect'
import type {
  account,
  att,
  email,
  oauth,
  perm,
  regKey,
  role,
  rolePerm,
  setting,
  star,
  user,
  verifyRecord
} from './db/schema'

export type UserId = number & Brand.Brand<'UserId'>
export type AccountId = number & Brand.Brand<'AccountId'>
export type EmailId = number & Brand.Brand<'EmailId'>
export type AttId = number & Brand.Brand<'AttId'>
export type RoleId = number & Brand.Brand<'RoleId'>
export type PermId = number & Brand.Brand<'PermId'>
export type RegKeyId = number & Brand.Brand<'RegKeyId'>
export type StarId = number & Brand.Brand<'StarId'>
export type OauthId = number & Brand.Brand<'OauthId'>

export const UserId = (n: number): UserId => n as UserId
export const AccountId = (n: number): AccountId => n as AccountId
export const EmailId = (n: number): EmailId => n as EmailId
export const AttId = (n: number): AttId => n as AttId
export const RoleId = (n: number): RoleId => n as RoleId
export const PermId = (n: number): PermId => n as PermId
export const RegKeyId = (n: number): RegKeyId => n as RegKeyId
export const StarId = (n: number): StarId => n as StarId
export const OauthId = (n: number): OauthId => n as OauthId

export interface MailHubStub extends DurableObjectStub {
  notify(payload: unknown): Promise<void>
}

export type Bindings = {
  db?: D1Database
  DB_DRIVER?: 'd1' | 'postgres'
  DATABASE_URL?: string
  kv?: KVNamespace
  r2?: R2Bucket
  email?: SendEmail
  forward?: SendEmail
  ai?: Ai
  assets: Fetcher
  ws?: DurableObjectNamespace
  domain: string | ReadonlyArray<string>
  admin: string
  password?: string
  jwt_secret: string
  ai_model?: string
  analysis_cache?: string | boolean
  orm_log?: string | boolean
  project_link?: string | boolean
  Turnstile_Secret?: string
}

export type UserRow = typeof user.$inferSelect
export type AccountRow = typeof account.$inferSelect
export type EmailRow = typeof email.$inferSelect
export type AttRow = typeof att.$inferSelect
export type SettingRow = typeof setting.$inferSelect
export type RoleRow = typeof role.$inferSelect
export type PermRow = typeof perm.$inferSelect
export type RolePermRow = typeof rolePerm.$inferSelect
export type RegKeyRow = typeof regKey.$inferSelect
export type StarRow = typeof star.$inferSelect
export type OauthRow = typeof oauth.$inferSelect
export type VerifyRecordRow = typeof verifyRecord.$inferSelect

export interface AuthUser {
  readonly userId: number
  readonly email: string
  readonly type: number
}

export interface AuthSession {
  readonly user: AuthUser
  readonly tokens: ReadonlyArray<string>
  readonly refreshTime: string
}

export interface LoadedSetting extends Omit<SettingRow, 'resendTokens' | 'emailPrefixFilter'> {
  readonly resendTokens: Record<string, string>
  readonly emailPrefixFilter: ReadonlyArray<string>
  readonly domainList: ReadonlyArray<string>
  readonly projectLink: boolean
  readonly version: number
}
