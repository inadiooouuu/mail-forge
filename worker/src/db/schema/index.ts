import { account } from './accounts'
import { att } from './attachments'
import { email } from './emails'
import { oauth } from './oauths'
import { regKey } from './reg-keys'
import { perm, role, rolePerm } from './roles'
import { setting } from './settings'
import { star } from './stars'
import { user } from './users'
import { verifyRecord } from './verify-records'

export {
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
}

export const schema = {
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
}
