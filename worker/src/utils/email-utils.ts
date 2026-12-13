import { parseHTML } from 'linkedom'

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  copy: '©',
  reg: '®',
  trade: '™'
}

export const emailUtils = {
  getDomain(email: string): string {
    if (typeof email !== 'string') return ''
    const parts = email.split('@')
    return parts.length === 2 ? (parts[1] ?? '') : ''
  },

  getName(email: string): string {
    if (typeof email !== 'string') return ''
    const parts = email.trim().split('@')
    return parts.length === 2 ? (parts[0] ?? '') : ''
  },

  getBaseEmail(email: string): string {
    const parts = email.split('@')
    if (parts.length !== 2) return ''
    const localPart = (parts[0] ?? '').split('+')[0] ?? ''
    return `${localPart}@${parts[1]}`
  },

  formatText(text: string): string {
    if (!text) return ''
    return text
      .split('\n')
      .map((line) =>
        line
          .replace(/[\u200B-\u200F\uFEFF\u034F\u00A0\u3000\u00AD]/g, '')
          .replace(/\s+/g, ' ')
          .trim()
      )
      .join('\n')
      .replace(/\n{3,}/g, '\n')
      .trim()
  },

  htmlToText(content: string): string {
    if (!content) return ''
    try {
      const wrapped = content.includes('<body')
        ? content
        : `<!DOCTYPE html><html><body>${content}</body></html>`
      const { document } = parseHTML(wrapped)
      document.querySelectorAll('style, script, title').forEach((el: { remove: () => void }) => el.remove())
      return this.formatText(document.body?.innerText ?? '')
    } catch {
      return ''
    }
  },

  htmlToListText(content: string): string {
    if (!content) return ''
    const text = String(content)
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style|title|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
      .replace(/<\/?(?:br|p|div|li|tr|td|th|h[1-6]|blockquote|section|article|table|ul|ol)\b[^>]*>/gi, ' ')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&(#(?:x[\da-f]+|\d+)|amp|lt|gt|quot|apos|nbsp|ndash|mdash|hellip|copy|reg|trade);/gi, (entity, name: string) => {
        if (!name.startsWith('#')) return NAMED_ENTITIES[name.toLowerCase()] || entity
        const codePoint =
          name[1]?.toLowerCase() === 'x'
            ? Number.parseInt(name.slice(2), 16)
            : Number.parseInt(name.slice(1), 10)
        try {
          return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : entity
        } catch {
          return entity
        }
      })
    return this.formatText(text)
  }
}
