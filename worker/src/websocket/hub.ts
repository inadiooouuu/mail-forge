import { DurableObject } from 'cloudflare:workers'

export class MailHub extends DurableObject {
  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 })
    }
    const pair = new WebSocketPair()
    this.ctx.acceptWebSocket(pair[1])
    return new Response(null, { status: 101, webSocket: pair[0] })
  }

  async notify(payload: unknown): Promise<void> {
    const message = JSON.stringify(payload)
    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.send(message)
      } catch {
        socket.close(1011, 'Delivery failed')
      }
    }
  }

  override async webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (message === 'ping') {
      socket.send('pong')
      return
    }
    if (typeof message !== 'string') return
    try {
      const parsed = JSON.parse(message) as { type?: string }
      if (parsed?.type === 'ping') socket.send('pong')
    } catch {
      // ignore malformed frames
    }
  }

  override async webSocketClose(socket: WebSocket): Promise<void> {
    socket.close()
  }
}
