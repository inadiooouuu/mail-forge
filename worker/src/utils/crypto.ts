const encoder = new TextEncoder()
const decoder = new TextDecoder()

const base64url = (input: ArrayBuffer | Uint8Array): string => {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  const str = btoa(String.fromCharCode(...bytes))
  return str.replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')
}

const base64urlDecode = (str: string): Uint8Array => {
  let padded = str.replace(/-/g, '+').replace(/_/g, '/')
  while (padded.length % 4) padded += '='
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))
}

export const generateSalt = (length = 16): string => {
  const array = new Uint8Array(length)
  crypto.getRandomValues(array)
  return btoa(String.fromCharCode(...array))
}

export const genHashPassword = async (password: string, salt: string): Promise<string> => {
  const data = encoder.encode(salt + password)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  return btoa(String.fromCharCode(...new Uint8Array(hashBuffer)))
}

export const hashPassword = async (password: string): Promise<{ salt: string; hash: string }> => {
  const salt = generateSalt()
  const hash = await genHashPassword(password, salt)
  return { salt, hash }
}

export const verifyPassword = async (
  inputPassword: string,
  salt: string,
  storedHash: string
): Promise<boolean> => {
  const hash = await genHashPassword(inputPassword, salt)
  return hash === storedHash
}

export const genRandomPwd = (length = 8): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  let result = ''
  for (let i = 0; i < length; i++) {
    result += chars.charAt(bytes[i]! % chars.length)
  }
  return result
}

export interface JwtPayload {
  readonly userId: number
  readonly token: string
  readonly gen: number
  readonly iat?: number
  readonly exp?: number
}

export const generateJwt = async (
  secret: string,
  payload: Omit<JwtPayload, 'iat' | 'exp'>,
  expiresInSeconds?: number
): Promise<string> => {
  const now = Math.floor(Date.now() / 1000)
  const fullPayload = {
    ...payload,
    iat: now,
    ...(expiresInSeconds ? { exp: now + expiresInSeconds } : {})
  }
  const headerStr = base64url(encoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })))
  const payloadStr = base64url(encoder.encode(JSON.stringify(fullPayload)))
  const data = `${headerStr}.${payloadStr}`

  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(data))
  return `${data}.${base64url(signature)}`
}

export const verifyJwt = async (secret: string, token: string): Promise<JwtPayload | null> => {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const [headerB64, payloadB64, signatureB64] = parts
    if (!headerB64 || !payloadB64 || !signatureB64) return null

    const data = `${headerB64}.${payloadB64}`
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    )
    const sigBytes = base64urlDecode(signatureB64)
    const valid = await crypto.subtle.verify('HMAC', key, sigBytes.buffer as ArrayBuffer, encoder.encode(data))
    if (!valid) return null

    const payload = JSON.parse(decoder.decode(base64urlDecode(payloadB64))) as JwtPayload
    const now = Math.floor(Date.now() / 1000)
    if (payload.exp && payload.exp < now) return null
    return payload
  } catch {
    return null
  }
}

export const sha256Hex = async (data: Uint8Array | ArrayBuffer): Promise<string> => {
  const buf = data instanceof Uint8Array ? (data.buffer as ArrayBuffer) : data
  const hashBuffer = await crypto.subtle.digest('SHA-256', buf)
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}
