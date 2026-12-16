import { constant } from '../const/constant'
import { KvConst } from '../const/kv-const'
import { readKvJson } from '../core/kv'
import type { AuthSession, Bindings } from '../types'
import { verifyJwt } from '../utils/crypto'
import { ALL_EMAIL_HUB } from './notify'

const CLOSE_UNAUTHORIZED = 4401

function rejectUnauthorized(): Response {
  const pair = new WebSocketPair()
  const client = pair[0]
  const server = pair[1]
  server.accept()
  try {
    server.send(JSON.stringify({ type: 'error', code: 401 }))
  } catch {
    // ignore
  }
  server.close(CLOSE_UNAUTHORIZED, 'Unauthorized')
  return new Response(null, { status: 101, webSocket: client })
}

export async function handleWsUpgrade(request: Request, env: Bindings): Promise<Response> {
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
    return new Response('Expected WebSocket upgrade', { status: 426 })
  }
  if (!env.ws) {
    return new Response('WebSocket unavailable', { status: 503 })
  }

  const url = new URL(request.url)
  const token = url.searchParams.get('token') || request.headers.get(constant.TOKEN_HEADER) || ''
  const payload = await verifyJwt(env.jwt_secret, token)
  if (!payload || payload.gen !== constant.AUTH_GEN) {
    return rejectUnauthorized()
  }

  const authInfo = await readKvJson<AuthSession>(env, KvConst.AUTH_INFO + payload.userId)
  if (!authInfo || !authInfo.tokens.includes(payload.token)) {
    return rejectUnauthorized()
  }

  const scope = url.searchParams.get('scope') || 'inbox'
  if (scope === 'all-email' && authInfo.user.email !== env.admin) {
    // ponytail: admin check for all-email WS stream; expand to roleService perm check if needed.
    return rejectUnauthorized()
  }

  const hubName = scope === 'all-email' ? ALL_EMAIL_HUB : String(authInfo.user.userId)
  const id = env.ws.idFromName(hubName)
  const stub = env.ws.get(id)
  return stub.fetch(new Request('https://mail-ws/connect', request))
}
