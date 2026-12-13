export interface ForwardAttachment {
  readonly filename?: string
  readonly content: string | ArrayBuffer | Uint8Array
  readonly type?: string
  readonly disposition?: 'attachment' | 'inline'
  readonly contentId?: string
}

export interface ForwardMimeParams {
  readonly accountEmail: string
  readonly name?: string
  readonly receiveEmail: ReadonlyArray<string | { readonly address?: string; readonly email?: string; readonly name?: string }>
  readonly ccEmail?: ReadonlyArray<string | { readonly address?: string; readonly email?: string; readonly name?: string }>
  readonly subject?: string
  readonly text?: string
  readonly html?: string
  readonly sendType?: string
  readonly messageId?: string
  readonly attachments?: ReadonlyArray<ForwardAttachment>
}

function encodeMimeWord(value = ''): string {
  const text = String(value).replace(/[\r\n]+/g, ' ')
  if (!text || /^[\x20-\x7E]*$/.test(text)) return text
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return `=?UTF-8?B?${btoa(binary)}?=`
}

function formatMailbox(address?: string, name?: string): string {
  if (!address) return ''
  if (!name || name === address) return address
  const encoded = encodeMimeWord(name)
  if (encoded.startsWith('=?')) return `${encoded} <${address}>`
  if (/[()<>[\]:;@\\,"]/.test(name)) {
    return `"${name.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}" <${address}>`
  }
  return `${encoded} <${address}>`
}

function formatAddressList(
  list: ReadonlyArray<string | { readonly address?: string; readonly email?: string; readonly name?: string }> = []
): string[] {
  return list
    .map((item) => (typeof item === 'string' ? item : formatMailbox(item.address || item.email, item.name)))
    .filter(Boolean)
}

function toBase64Body(content: string | ArrayBuffer | Uint8Array): string {
  const bytes =
    typeof content === 'string'
      ? new TextEncoder().encode(content)
      : content instanceof Uint8Array
        ? content
        : new Uint8Array(content)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  }
  return btoa(binary).replace(/.{1,76}/g, '$&\r\n').replace(/\r\n$/, '')
}

function mimePart(contentType: string, body: string | ArrayBuffer | Uint8Array, extraHeaders: string[] = []): string {
  return [`Content-Type: ${contentType}`, 'Content-Transfer-Encoding: base64', ...extraHeaders, '', toBase64Body(body)].join(
    '\r\n'
  )
}

function filenameParam(filename = 'file'): string {
  if (/^[\x20-\x7E]*$/.test(filename) && !/["\\]/.test(filename)) {
    return `filename="${filename}"`
  }
  return `filename*=UTF-8''${encodeURIComponent(filename)}`
}

export const forwardMime = {
  build(params: ForwardMimeParams): string {
    const recipients = formatAddressList(params.receiveEmail)
    const cc = formatAddressList(params.ccEmail)
    const headers = [
      `From: ${formatMailbox(params.accountEmail, params.name)}`,
      `To: ${recipients.join(', ')}`,
      ...(cc.length > 0 ? [`Cc: ${cc.join(', ')}`] : []),
      `Subject: ${encodeMimeWord(params.subject || '')}`,
      'MIME-Version: 1.0'
    ]
    if (params.sendType === 'reply' && params.messageId) {
      headers.push(`In-Reply-To: ${params.messageId}`, `References: ${params.messageId}`)
    }

    const alt = `alt_${crypto.randomUUID().replace(/-/g, '')}`
    const alternative = [
      `--${alt}`,
      mimePart('text/plain; charset=UTF-8', params.text || ''),
      ...(params.html ? [`--${alt}`, mimePart('text/html; charset=UTF-8', params.html)] : []),
      `--${alt}--`,
      ''
    ].join('\r\n')

    const attachments = params.attachments ?? []
    if (attachments.length === 0) {
      headers.push(`Content-Type: multipart/alternative; boundary="${alt}"`)
      return `${headers.join('\r\n')}\r\n\r\n${alternative}`
    }

    const mixed = `mix_${crypto.randomUUID().replace(/-/g, '')}`
    headers.push(`Content-Type: multipart/mixed; boundary="${mixed}"`)
    const parts = [
      `--${mixed}`,
      `Content-Type: multipart/alternative; boundary="${alt}"`,
      '',
      alternative,
      ...attachments.map((att) => {
        const fname = att.filename || 'attachment'
        const disp = att.disposition || 'attachment'
        const extra = [
          `Content-Disposition: ${disp}; ${filenameParam(fname)}`,
          ...(att.contentId ? [`Content-ID: <${att.contentId.replace(/^<|>$/g, '')}>`] : [])
        ]
        return `--${mixed}\r\n${mimePart(att.type || 'application/octet-stream', att.content, extra)}`
      }),
      `--${mixed}--`,
      ''
    ]
    return `${headers.join('\r\n')}\r\n\r\n${parts.join('\r\n')}`
  }
}
