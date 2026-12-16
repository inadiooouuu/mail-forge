import { Schema } from 'effect'

export const loginSchema = Schema.Struct({
  email: Schema.String,
  password: Schema.String,
  token: Schema.optional(Schema.String)
})

export const registerSchema = Schema.Struct({
  email: Schema.String,
  password: Schema.String,
  code: Schema.optional(Schema.String),
  token: Schema.optional(Schema.String)
})

export const oauthLoginSchema = Schema.Struct({
  code: Schema.String
})

export const oauthBindSchema = Schema.Struct({
  email: Schema.String,
  password: Schema.String,
  oauthUserId: Schema.String,
  platform: Schema.String
})

export const resetPasswordSchema = Schema.Struct({
  password: Schema.String
})

export const addAccountSchema = Schema.Struct({
  email: Schema.String,
  token: Schema.optional(Schema.String)
})

export const setAccountNameSchema = Schema.Struct({
  accountId: Schema.Number,
  name: Schema.String
})

export const setAllReceiveSchema = Schema.Struct({
  accountId: Schema.Number
})

export const setAsTopSchema = Schema.Struct({
  accountId: Schema.Number
})

export const sendEmailSchema = Schema.Struct({
  accountId: Schema.Number,
  name: Schema.optional(Schema.String),
  subject: Schema.String,
  text: Schema.optional(Schema.String),
  html: Schema.optional(Schema.String),
  receiveEmail: Schema.Array(Schema.String),
  ccEmail: Schema.optional(Schema.Array(Schema.String)),
  bccEmail: Schema.optional(Schema.Array(Schema.String)),
  sendType: Schema.optional(Schema.String),
  messageId: Schema.optional(Schema.String),
  emailId: Schema.optional(Schema.Number),
  manyType: Schema.optional(Schema.String),
  attachments: Schema.optional(
    Schema.Array(
      Schema.Struct({
        content: Schema.String,
        filename: Schema.String,
        type: Schema.optional(Schema.String),
        size: Schema.optional(Schema.Number)
      })
    )
  ),
  imageDataList: Schema.optional(Schema.Array(Schema.Unknown))
})

export const readEmailSchema = Schema.Struct({
  emailIds: Schema.Array(Schema.Number)
})

export const starEmailSchema = Schema.Struct({
  emailId: Schema.Number
})

export const addUserSchema = Schema.Struct({
  email: Schema.String,
  password: Schema.String,
  type: Schema.optional(Schema.Number)
})

export const setUserPwdSchema = Schema.Struct({
  userId: Schema.Number,
  password: Schema.String
})

export const setUserStatusSchema = Schema.Struct({
  userId: Schema.Number,
  status: Schema.Number
})

export const setUserTypeSchema = Schema.Struct({
  userId: Schema.Number,
  type: Schema.Number
})

export const resetUserSendCountSchema = Schema.Struct({
  userId: Schema.Number
})

export const restoreUserSchema = Schema.Struct({
  userId: Schema.Number,
  type: Schema.optional(Schema.Number)
})

export const roleUpsertSchema = Schema.Struct({
  roleId: Schema.optional(Schema.Number),
  name: Schema.String,
  key: Schema.optional(Schema.String),
  description: Schema.optional(Schema.String),
  banEmail: Schema.optional(Schema.String),
  banEmailType: Schema.optional(Schema.Number),
  availDomain: Schema.optional(Schema.String),
  sort: Schema.optional(Schema.Number),
  sendCount: Schema.optional(Schema.NullOr(Schema.Number)),
  sendType: Schema.optional(Schema.String),
  accountCount: Schema.optional(Schema.NullOr(Schema.Number)),
  permIds: Schema.optional(Schema.Array(Schema.Number))
})

export const setDefaultRoleSchema = Schema.Struct({
  roleId: Schema.Number
})

export const addRegKeySchema = Schema.Struct({
  code: Schema.String,
  count: Schema.Number,
  roleId: Schema.Number,
  expireTime: Schema.optional(Schema.NullOr(Schema.String))
})

export const setBlacklistSchema = Schema.Struct({
  blackSubject: Schema.String,
  blackContent: Schema.String,
  blackFrom: Schema.String
})

export const setBackgroundSchema = Schema.Struct({
  background: Schema.String
})

export const publicGenTokenSchema = Schema.Struct({
  email: Schema.String,
  password: Schema.String
})

export const publicAddUserSchema = Schema.Struct({
  list: Schema.Array(
    Schema.Struct({
      email: Schema.String,
      password: Schema.optional(Schema.String),
      roleName: Schema.optional(Schema.String)
    })
  )
})
