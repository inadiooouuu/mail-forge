import type { Context } from 'hono'
import { UAParser } from 'ua-parser-js'

export const reqUtils = {
  getIp(c: Context): string {
    return (
      c.req.header('cf-connecting-ip') ||
      c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
      c.req.header('x-real-ip') ||
      '0.0.0.0'
    )
  },

  getUserAgent(c: Context): { os: string; browser: string; device: string } {
    const ua = c.req.header('user-agent') || ''
    const parsed = UAParser(ua)
    return {
      os: [parsed.os.name, parsed.os.version].filter(Boolean).join(' ') || 'Unknown',
      browser: [parsed.browser.name, parsed.browser.version].filter(Boolean).join(' ') || 'Unknown',
      device: parsed.device.model || parsed.device.type || 'Desktop'
    }
  }
}
