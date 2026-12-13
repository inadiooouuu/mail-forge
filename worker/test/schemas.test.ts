import { describe, expect, it } from 'vitest'
import { Schema } from 'effect'
import { loginSchema, sendEmailSchema } from '../src/schemas'
import { emailUtils } from '../src/utils/email-utils'
import { generateJwt, hashPassword, verifyJwt, verifyPassword } from '../src/utils/crypto'

describe('schemas & utils', () => {
  it('decodes valid login payload and rejects missing password', () => {
    const decode = Schema.decodeUnknownSync(loginSchema)
    expect(decode({ email: 'a@example.com', password: 'secret' })).toEqual({
      email: 'a@example.com',
      password: 'secret'
    })
    expect(() => decode({ email: 'a@example.com' })).toThrow()
  })

  it('decodes sendEmailSchema with recipients', () => {
    const decode = Schema.decodeUnknownSync(sendEmailSchema)
    const parsed = decode({
      accountId: 1,
      subject: 'Hello',
      receiveEmail: ['b@example.com']
    })
    expect(parsed.accountId).toBe(1)
    expect(parsed.receiveEmail).toEqual(['b@example.com'])
  })

  it('extracts base email, domain, and list text', () => {
    expect(emailUtils.getDomain('user+tag@example.com')).toBe('example.com')
    expect(emailUtils.getBaseEmail('user+tag@example.com')).toBe('user@example.com')
    expect(emailUtils.htmlToListText('<p>Hello <b>World</b>&nbsp;!</p>')).toBe('Hello World !')
  })

  it('hashes/verifies password and signs/verifies JWT', async () => {
    const { salt, hash } = await hashPassword('hunter2')
    expect(await verifyPassword('hunter2', salt, hash)).toBe(true)
    expect(await verifyPassword('wrong', salt, hash)).toBe(false)

    const token = await generateJwt('secret-key', { userId: 7, token: 'tok-1', gen: 1 }, 60)
    const payload = await verifyJwt('secret-key', token)
    expect(payload?.userId).toBe(7)
    expect(payload?.token).toBe('tok-1')
    expect(await verifyJwt('bad-secret', token)).toBeNull()
  })
})
