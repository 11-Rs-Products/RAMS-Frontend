// Conversations live outside the page showing them, so an answer keeps arriving while you look at something else.
import { useSyncExternalStore } from 'react'
import { api, ask } from './api'

const talks = new Map()
const listeners = new Set()
const running = new Map()
let count = 0

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
const tell = () => listeners.forEach((listener) => listener())

export const useTalk = (key) => useSyncExternalStore(subscribe, () => talks.get(key))

export function change(key, values) {
  const now = talks.get(key)
  talks.set(key, { conversationId: null, sourceIds: [], messages: [], pending: null, pane: [], ...now, ...(typeof values === 'function' ? values(now) : values) })
  tell()
}

export function forget(key) {
  if (key === undefined) {
    running.forEach((controller) => controller.abort())
    talks.clear()
  } else talks.delete(key)
  tell()
}

export async function load(id) {
  const key = `c/${id}`
  if (talks.get(key)?.messages.length) return
  const found = await api(`/conversations/${id}`)
  if (!talks.get(key)?.messages.length) change(key, { conversationId: id, title: found.title, sourceIds: found.source_ids, messages: found.messages })
}

/** Hands over a question that was waiting for its sources, once. */
export function takePending(key) {
  const question = talks.get(key)?.pending
  if (question) change(key, { pending: null })
  return question
}

export function stop(key) {
  running.get(key)?.abort()
}

export async function put(key, question, onStart) {
  const { conversationId, sourceIds } = talks.get(key)
  const mine = `new-${++count}`
  const controller = new AbortController()
  let at = key
  const edit = (values) => change(at, (talk) => ({
    messages: talk.messages.map((message) => message.id === mine || message.asking === mine
      ? { ...message, ...(typeof values === 'function' ? values(message) : values) } : message),
  }))
  running.set(at, controller)
  change(at, (talk) => ({
    messages: [...talk.messages, { id: `${mine}-question`, role: 'user', content: question },
      { id: mine, asking: mine, role: 'assistant', content: '', citations: [], streaming: true, status: 'Looking through the documents' }],
  }))
  try {
    await ask({ question, source_ids: sourceIds.slice(0, 30), conversation_id: conversationId }, (kind, data) => {
      if (kind === 'start') {
        if (!conversationId) {
          const talk = talks.get(at)
          talks.delete(at)
          running.delete(at)
          at = `c/${data.conversation_id}`
          running.set(at, controller)
          change(at, { ...talk, conversationId: data.conversation_id, title: question })
          onStart?.(data.conversation_id)
        }
        edit({ id: data.message_id })
      } else if (kind === 'status') edit({ status: data.text })
      else if (kind === 'delta') edit((message) => ({ content: message.content + data.text, status: null }))
      else if (kind === 'done') edit({ citations: data.citations })
      else if (kind === 'error') edit({ error: data.message })
    }, controller.signal)
    edit((message) => ({ streaming: false, status: null, error: message.error ?? (message.content ? null : 'No answer came back. Please try again.') }))
  } catch (error) {
    if (error.name === 'AbortError') {
      if (talks.has(at)) edit((message) => ({ streaming: false, status: null, stopped: true, error: message.content ? null : 'Stopped.' }))
    } else edit({ streaming: false, status: null, error: error.message })
  } finally {
    running.delete(at)
  }
}
