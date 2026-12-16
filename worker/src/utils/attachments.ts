import { sha256Hex } from './crypto'

export interface ParsedAttachment {
  readonly filename: string
  readonly mimeType: string
  readonly size: number
  readonly content: Uint8Array
  readonly key: string
}

const MAX_ATTACHMENTS = 10
const DEFAULT_MIME_TYPE = 'application/octet-stream'

export function decodeBase64(input: string): Uint8Array {
  const data = input.replace(/^data:[^;,]*;base64,/, '')
  const binary = atob(data)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

function extensionOf(filename: string): string {
  const idx = filename.lastIndexOf('.')
  if (idx <= 0) return ''
  const ext = filename.slice(idx).toLowerCase()
  return /^\.[a-z0-9]{1,16}$/.test(ext) ? ext : ''
}

export async function attachmentKey(bytes: Uint8Array, filename: string): Promise<string> {
  const hash = await sha256Hex(bytes)
  return `attachments/${hash}${extensionOf(filename)}`
}

export async function parseSendAttachments(raw: unknown): Promise<ParsedAttachment[]> {
  if (!Array.isArray(raw)) return []
  const out: ParsedAttachment[] = []
  for (const item of raw) {
    if (out.length >= MAX_ATTACHMENTS) break
    if (!item || typeof item !== 'object') continue
    const { content, filename, type } = item as Record<string, unknown>
    if (typeof content !== 'string' || content.length === 0) continue
    if (typeof filename !== 'string' || filename.length === 0) continue
    try {
      const bytes = decodeBase64(content)
      out.push({
        filename,
        mimeType: typeof type === 'string' && type ? type : DEFAULT_MIME_TYPE,
        size: bytes.length,
        content: bytes,
        key: await attachmentKey(bytes, filename)
      })
    } catch {
      continue
    }
  }
  return out
}
