import { createServer } from 'node:http'
import { Readable } from 'node:stream'
import { WebSocketServer, WebSocket } from 'ws'

const PORT = Number(process.env.PORT || 10000)
const MAX_MESSAGE_BYTES = 16 * 1024
const MAX_MESSAGES_PER_WINDOW = 90
const RATE_WINDOW_MS = 60_000
const PEER_TTL_MS = 2 * 60 * 60 * 1000
const SIGNAL_ASSET_BASE = process.env.SIGNAL_ASSET_BASE || 'https://github.com/jadeking5128-beep/Chromedisk/releases/download/signal-wasm-runtime'
const ID_PATTERN = /^CD[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{12}$/
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

// This map contains live socket references only. It is never serialized or persisted.
const onlinePeers = new Map()
const groupRooms = new Map() // room code -> Set of live Satellite IDs; memory only
const MAX_GROUP_MEMBERS = 8
const MAX_PUBLIC_ROOM_MEMBERS = 2000
const GLOBAL_ROOM_ID = '22222222' // Reserved public room; address never expires.
const GROUP_CODE_PATTERN = /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/
groupRooms.set(GLOBAL_ROOM_ID, new Set())

const httpServer = createServer(async (request, response) => {
  const pathname = new URL(request.url || '/', 'http://localhost').pathname
  if (pathname.startsWith('/signal/')) {
    const origin = request.headers.origin
    if (origin && allowedOrigins.length && !allowedOrigins.includes(origin)) {
      response.writeHead(403, { 'cache-control': 'no-store' })
      response.end('forbidden')
      return
    }
    const filename = pathname.slice('/signal/'.length)
    const mime = filename === 'libsignal_wasm.js' ? 'text/javascript; charset=utf-8'
      : filename === 'libsignal_wasm_bg.wasm' ? 'application/wasm' : null
    if (!mime || filename.includes('/') || filename.includes('..')) {
      response.writeHead(404, { 'cache-control': 'no-store' })
      response.end('not_found')
      return
    }
    try {
      const upstream = await fetch(`${SIGNAL_ASSET_BASE}/${filename}`, { redirect: 'follow' })
      if (!upstream.ok || !upstream.body) {
        response.writeHead(503, { 'cache-control': 'no-store' })
        response.end('signal_runtime_not_published')
        return
      }
      response.writeHead(200, {
        'content-type': mime,
        'access-control-allow-origin': origin || '*',
        'cross-origin-resource-policy': 'cross-origin',
        'cache-control': 'public, max-age=60',
        'x-content-type-options': 'nosniff',
      })
      Readable.fromWeb(upstream.body).pipe(response)
    } catch {
      response.writeHead(502, { 'cache-control': 'no-store' })
      response.end('signal_runtime_unavailable')
    }
    return
  }

  if (pathname === '/healthz') {
    response.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
    response.end(JSON.stringify({
      status: 'ok',
      service: 'chromedisk-signaling',
      onlinePeers: onlinePeers.size,
      persistence: 'none',
    }))
    return
  }

  response.writeHead(404, { 'content-type': 'application/json', 'cache-control': 'no-store' })
  response.end(JSON.stringify({ error: 'not_found' }))
})

const wss = new WebSocketServer({
  noServer: true,
  maxPayload: MAX_MESSAGE_BYTES,
  perMessageDeflate: false,
})

httpServer.on('upgrade', (request, socket, head) => {
  const origin = request.headers.origin
  if (allowedOrigins.length && (!origin || !allowedOrigins.includes(origin))) {
    socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
    socket.destroy()
    return
  }

  if (request.url !== '/signal') {
    socket.write('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n')
    socket.destroy()
    return
  }

  wss.handleUpgrade(request, socket, head, (client) => {
    wss.emit('connection', client, request)
  })
})

function send(socket, payload) {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(payload))
  }
}

function detach(socket) {
  const satelliteId = socket.satelliteId
  if (!satelliteId) return
  for (const [roomId, members] of groupRooms) {
    if (members.delete(satelliteId)) {
      for (const memberId of members) send(onlinePeers.get(memberId), { type: 'group-member-left', roomId, satelliteId })
      if (members.size === 0 && roomId !== GLOBAL_ROOM_ID) groupRooms.delete(roomId)
    }
  }
  if (onlinePeers.get(satelliteId) === socket) {
    onlinePeers.delete(satelliteId)
  }
  socket.satelliteId = undefined
}

function reject(socket, code, message) {
  send(socket, { type: 'error', code, message })
}

wss.on('connection', (socket) => {
  socket.isAlive = true
  socket.rateWindowStartedAt = Date.now()
  socket.rateCount = 0
  socket.lastSeenAt = Date.now()

  socket.on('pong', () => {
    socket.isAlive = true
    socket.lastSeenAt = Date.now()
  })

  socket.on('message', (raw) => {
    const now = Date.now()
    if (now - socket.rateWindowStartedAt >= RATE_WINDOW_MS) {
      socket.rateWindowStartedAt = now
      socket.rateCount = 0
    }
    socket.rateCount += 1
    if (socket.rateCount > MAX_MESSAGES_PER_WINDOW) {
      reject(socket, 'rate_limited', 'Too many signaling messages.')
      socket.close(1008, 'rate limited')
      return
    }

    let message
    try {
      message = JSON.parse(raw.toString())
    } catch {
      reject(socket, 'invalid_json', 'Message must be valid JSON.')
      return
    }

    if (!message || typeof message !== 'object' || typeof message.type !== 'string') {
      reject(socket, 'invalid_message', 'Invalid signaling message.')
      return
    }

    socket.lastSeenAt = now

    if (message.type === 'join') {
      if (socket.satelliteId) {
        reject(socket, 'already_joined', 'This connection already has a Satellite ID.')
        return
      }

      const satelliteId = typeof message.satelliteId === 'string'
        ? message.satelliteId.toUpperCase().replace(/[^A-Z0-9]/g, '')
        : ''

      if (!ID_PATTERN.test(satelliteId)) {
        reject(socket, 'invalid_satellite_id', 'Invalid Satellite ID.')
        return
      }

      const existing = onlinePeers.get(satelliteId)
      if (existing && existing.readyState === WebSocket.OPEN) {
        reject(socket, 'id_in_use', 'This Satellite ID is already connected.')
        return
      }

      socket.satelliteId = satelliteId
      onlinePeers.set(satelliteId, socket)
      send(socket, { type: 'joined', satelliteId, expiresInMs: PEER_TTL_MS })
      return
    }

    if (!socket.satelliteId) {
      reject(socket, 'not_joined', 'Join with a Satellite ID before signaling.')
      return
    }

    if (['group-create', 'group-join', 'group-leave', 'group-packet', 'group-key-bundle'].includes(message.type)) {
      const roomId = typeof message.roomId === 'string' ? message.roomId.toUpperCase() : ''
      if (!GROUP_CODE_PATTERN.test(roomId)) { reject(socket, 'invalid_group', 'Invalid temporary group code.'); return }
      if (message.type === 'group-create') {
        if (groupRooms.has(roomId)) { reject(socket, 'group_exists', 'That temporary group code is already in use.'); return }
        groupRooms.set(roomId, new Set([socket.satelliteId]))
        send(socket, { type: 'group-created', roomId, members: [socket.satelliteId], maxMembers: MAX_GROUP_MEMBERS })
        return
      }
      const members = groupRooms.get(roomId)
      if (message.type === 'group-join') {
        if (!members) { reject(socket, 'group_not_found', 'That temporary group is not active.'); return }
        if (members.has(socket.satelliteId)) { send(socket, { type: 'group-joined', roomId, members: [...members] }); return }
        const roomLimit = roomId === GLOBAL_ROOM_ID ? MAX_PUBLIC_ROOM_MEMBERS : MAX_GROUP_MEMBERS
        if (members.size >= roomLimit) { reject(socket, 'group_full', roomId === GLOBAL_ROOM_ID ? 'The public room is at capacity.' : 'Temporary groups are limited to eight online members.'); return }
        const existing = [...members]
        members.add(socket.satelliteId)
        send(socket, { type: 'group-joined', roomId, members: [...members], maxMembers: roomLimit })
        for (const memberId of existing) send(onlinePeers.get(memberId), { type: 'group-member-joined', roomId, satelliteId: socket.satelliteId })
        return
      }
      if (!members || !members.has(socket.satelliteId)) { reject(socket, 'not_group_member', 'You are not a member of that temporary group.'); return }
      if (message.type === 'group-leave') {
        members.delete(socket.satelliteId)
        for (const memberId of members) send(onlinePeers.get(memberId), { type: 'group-member-left', roomId, satelliteId: socket.satelliteId })
        if (members.size === 0 && roomId !== GLOBAL_ROOM_ID) groupRooms.delete(roomId)
        send(socket, { type: 'group-left', roomId })
        return
      }
      if (message.type === 'group-key-bundle') {
        const targetId = typeof message.targetId === 'string' ? message.targetId.toUpperCase().replace(/[^A-Z0-9]/g, '') : ''
        if (!members.has(targetId) || targetId === socket.satelliteId || !message.bundle || typeof message.bundle !== 'object' || JSON.stringify(message.bundle).length > 12_000) { reject(socket, 'invalid_group_bundle', 'Invalid group pre-key bundle target or payload.'); return }
        send(onlinePeers.get(targetId), { type: 'group-key-bundle', roomId, from: socket.satelliteId, bundle: message.bundle })
        return
      }
      if (message.type === 'group-packet') {
        const targetId = typeof message.targetId === 'string' ? message.targetId.toUpperCase().replace(/[^A-Z0-9]/g, '') : ''
        if (!members.has(targetId) || targetId === socket.satelliteId) { reject(socket, 'invalid_group_target', 'Target is not another member of this group.'); return }
        const packet = message.packet
        if (!packet || !Number.isInteger(packet.type) || typeof packet.data !== 'string' || packet.data.length > 12_000) { reject(socket, 'invalid_packet', 'Invalid encrypted group packet.'); return }
        send(onlinePeers.get(targetId), { type: 'group-packet', roomId, from: socket.satelliteId, packet })
        send(socket, { type: 'relayed', targetId, signalType: 'group-packet' })
        return
      }
    }

    if (!['connect', 'key-bundle', 'offer', 'answer', 'ice-candidate', 'encrypted-packet', 'reject', 'leave'].includes(message.type)) {
      reject(socket, 'unsupported_type', 'Unsupported signaling message type.')
      return
    }

    if (message.type === 'leave') {
      detach(socket)
      send(socket, { type: 'left' })
      return
    }

    const targetId = typeof message.targetId === 'string'
      ? message.targetId.toUpperCase().replace(/[^A-Z0-9]/g, '')
      : ''

    if (!ID_PATTERN.test(targetId) || targetId === socket.satelliteId) {
      reject(socket, 'invalid_target', 'Invalid target Satellite ID.')
      return
    }

    const target = onlinePeers.get(targetId)
    if (!target || target.readyState !== WebSocket.OPEN) {
      reject(socket, 'peer_offline', 'That Satellite ID is not online.')
      return
    }

    const payload = { type: message.type, from: socket.satelliteId }
    if (message.type === 'encrypted-packet') {
      if (!message.packet || typeof message.packet !== 'object' ||
          !Number.isInteger(message.packet.type) || typeof message.packet.data !== 'string' ||
          message.packet.data.length > 12_000) {
        reject(socket, 'invalid_packet', 'Invalid encrypted packet.')
        return
      }
      payload.packet = message.packet
    } else if (message.type === 'key-bundle') {
      if (!message.bundle || typeof message.bundle !== 'object' || JSON.stringify(message.bundle).length > 12_000) {
        reject(socket, 'invalid_bundle', 'Invalid pre-key bundle.');
        return;
      }
      payload.bundle = message.bundle;
    } else if (message.type === 'offer' || message.type === 'answer') {
      if (typeof message.sdp !== 'string' || message.sdp.length > 12_000) {
        reject(socket, 'invalid_sdp', 'Invalid session description.')
        return
      }
      payload.sdp = message.sdp
    } else if (message.type === 'ice-candidate') {
      if (typeof message.candidate !== 'object' || message.candidate === null) {
        reject(socket, 'invalid_candidate', 'Invalid ICE candidate.')
        return
      }
      const candidateText = JSON.stringify(message.candidate)
      if (candidateText.length > 4_000) {
        reject(socket, 'invalid_candidate', 'ICE candidate is too large.')
        return
      }
      payload.candidate = message.candidate
    }

    // Forward signaling data and encrypted packets only. Nothing is queued or persisted.
    send(target, payload)
    send(socket, { type: 'relayed', targetId, signalType: message.type })
  })

  socket.on('close', () => detach(socket))
  socket.on('error', () => detach(socket))
})

const heartbeat = setInterval(() => {
  const now = Date.now()
  for (const [satelliteId, socket] of onlinePeers) {
    if (now - socket.lastSeenAt > PEER_TTL_MS || !socket.isAlive) {
      detach(socket)
      if (socket.readyState === WebSocket.OPEN) socket.terminate()
      continue
    }
    socket.isAlive = false
    if (socket.readyState === WebSocket.OPEN) socket.ping()
  }
}, 30_000)

httpServer.listen(PORT, '0.0.0.0', () => {
  process.stdout.write(`Chromedisk signaling listening on port ${PORT}\n`)
})

function shutdown() {
  clearInterval(heartbeat)
  for (const socket of wss.clients) socket.close(1001, 'server shutting down')
  onlinePeers.clear()
  httpServer.close(() => process.exit(0))
  setTimeout(() => process.exit(1), 5_000).unref()
}

process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
