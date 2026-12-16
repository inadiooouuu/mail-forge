import { describe, expect, it } from 'vitest'
import { normalizeAddressList, splitRecipients } from '../src/services/email'

describe('email recipient partitioning', () => {
  it('dedupes and trims addresses case-insensitively', () => {
    expect(normalizeAddressList([' A@example.com ', 'a@example.com', '', 'b@example.com'])).toEqual([
      'A@example.com',
      'b@example.com'
    ])
  })

  it('splits local-domain recipients from external ones', () => {
    const split = splitRecipients(
      {
        receiveEmail: ['alice@example.com', 'outside@other.com'],
        ccEmail: ['bob@EXAMPLE.com', 'cc@other.com'],
        bccEmail: ['secret@other.com', 'bob@example.com']
      },
      ['example.com']
    )
    expect(split.to).toEqual(['alice@example.com', 'outside@other.com'])
    expect(split.cc).toEqual(['bob@EXAMPLE.com', 'cc@other.com'])
    expect(split.bcc).toEqual(['secret@other.com', 'bob@example.com'])
    expect(split.internal).toEqual(['alice@example.com', 'bob@EXAMPLE.com'])
    expect(split.externalTo).toEqual(['outside@other.com'])
    expect(split.externalCc).toEqual(['cc@other.com'])
    expect(split.externalBcc).toEqual(['secret@other.com'])
  })
})
