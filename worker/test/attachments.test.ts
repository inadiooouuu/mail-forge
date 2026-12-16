import { describe, expect, it } from 'vitest'
import { attachmentKey, decodeBase64, parseSendAttachments } from '../src/utils/attachments'

const toBase64 = (text: string) => btoa(text)

describe('attachments utils', () => {
  it('decodes plain base64 and data-URL base64 to the same bytes', () => {
    const plain = decodeBase64(toBase64('hello world'))
    const prefixed = decodeBase64(`data:text/plain;base64,${toBase64('hello world')}`)
    expect(new TextDecoder().decode(plain)).toBe('hello world')
    expect(prefixed).toEqual(plain)
  })

  it('keys keep the extension and are deterministic per content', async () => {
    const a = new TextEncoder().encode('abc')
    const b = new TextEncoder().encode('abd')
    const keyA = await attachmentKey(a, 'Report.PDF')
    expect(keyA).toMatch(/^attachments\/[0-9a-f]{64}\.pdf$/)
    expect(await attachmentKey(a, 'other.pdf')).toBe(keyA.replace(/\.pdf$/, '') + '.pdf')
    expect(await attachmentKey(b, 'Report.PDF')).not.toBe(keyA)
    expect(await attachmentKey(a, 'README')).toMatch(/^attachments\/[0-9a-f]{64}$/)
  })

  it('skips malformed items, caps at 10, and defaults mimeType and size', async () => {
    const valid = { content: toBase64('xyz'), filename: 'a.jpeg' }
    const parsed = await parseSendAttachments([
      null,
      'nope',
      { content: '', filename: 'empty.txt' },
      { content: toBase64('x'), filename: '' },
      { content: 42, filename: 'bad.txt' },
      { ...valid, type: 'image/jpeg', size: 9999 },
      valid
    ])
    expect(parsed).toHaveLength(2)
    expect(parsed[0]!.filename).toBe('a.jpeg')
    expect(parsed[0]!.mimeType).toBe('image/jpeg')
    expect(parsed[0]!.size).toBe(3)
    expect(parsed[1]!.mimeType).toBe('application/octet-stream')
    expect(parsed[1]!.size).toBe(3)
    expect(parsed[1]!.key.endsWith('.jpeg')).toBe(true)

    const many = Array.from({ length: 15 }, (_, i) => ({ content: toBase64(`f${i}`), filename: `f${i}.txt` }))
    expect(await parseSendAttachments(many)).toHaveLength(10)
    expect(await parseSendAttachments(undefined)).toEqual([])
  })
})
