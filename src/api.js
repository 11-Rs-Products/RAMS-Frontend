// Everything that talks to the server.

const BASE = import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? 'https://rams-kgmh.onrender.com' : '')
const KEYS = { access: 'rams.access', refresh: 'rams.refresh' }

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

export const tokens = {
  get access() { return localStorage.getItem(KEYS.access) },
  get refresh() { return localStorage.getItem(KEYS.refresh) },
  save(session) {
    localStorage.setItem(KEYS.access, session.access_token)
    localStorage.setItem(KEYS.refresh, session.refresh_token)
  },
  clear() {
    localStorage.removeItem(KEYS.access)
    localStorage.removeItem(KEYS.refresh)
  },
}

let onSessionEnd = () => {}
export const whenSessionEnds = (callback) => { onSessionEnd = callback }

let renewing = null
function renew() {
  // Several requests can find the token expired at once; they share one renewal.
  renewing ??= fetch(`${BASE}/api/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: tokens.refresh }),
  }).then(async (reply) => {
    if (reply.ok) tokens.save(await reply.json())
    else if (reply.status === 401) {
      tokens.clear()
      onSessionEnd()
    }
    return reply.ok
  }).catch(() => false).finally(() => { renewing = null })
  return renewing
}

async function send(path, { method = 'GET', body, headers = {}, signal } = {}, retry = true) {
  const form = body instanceof FormData
  let reply
  try {
    reply = await fetch(`${BASE}/api${path}`, {
      method,
      signal,
      headers: {
        ...(body && !form ? { 'Content-Type': 'application/json' } : {}),
        ...(tokens.access ? { Authorization: `Bearer ${tokens.access}` } : {}),
        ...headers,
      },
      body: form ? body : body && JSON.stringify(body),
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new ApiError("Can't reach RAMS. Check your connection and try again.", 0)
  }
  if (reply.status === 401 && retry && tokens.refresh && await renew()) {
    return send(path, { method, body, headers, signal }, false)
  }
  if (!reply.ok) {
    const problem = await reply.json().catch(() => ({}))
    throw new ApiError(problem.detail || 'Something went wrong. Please try again.', reply.status)
  }
  return reply
}

export async function api(path, options) {
  const reply = await send(path, options)
  return reply.status === 204 ? null : reply.json()
}

/** Asks a question and calls `on(kind, data)` as each part of the answer arrives. */
export async function ask(body, on, signal) {
  const reply = await send('/ask', { method: 'POST', body, signal })
  const reader = reply.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return
    buffer += value
    const events = buffer.split('\n\n')
    buffer = events.pop()
    for (const event of events) {
      const kind = event.match(/^event: (.+)$/m)?.[1]
      const data = event.match(/^data: (.+)$/m)?.[1]
      if (kind && data) on(kind, JSON.parse(data))
    }
  }
}
