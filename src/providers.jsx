import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api, tokens, whenSessionEnds } from './api'
import { isReading, LibraryContext, SessionContext } from './state'
import { forget } from './talks'

export function SessionProvider({ children }) {
  const [config, setConfig] = useState(null)
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  const [offline, setOffline] = useState(false)
  const [signingIn, setSigningIn] = useState(false)
  const entering = useRef(null)

  const begin = useCallback(async () => {
    try {
      const [settings, me] = await Promise.all([api('/config'), tokens.access ? api('/me').catch((error) => {
        if (!error.status) throw error
        return null
      }) : null])
      setConfig(settings)
      setUser(me)
      setOffline(false)
    } catch {
      setOffline(true)
    }
    setReady(true)
  }, [])

  useEffect(() => {
    whenSessionEnds(() => { forget(); setUser(null) })
    begin()
  }, [begin])

  useEffect(() => {
    if (!offline) return
    const timer = setInterval(begin, 4000)
    return () => clearInterval(timer)
  }, [offline, begin])

  /** Makes sure there is an account before something is saved. New visitors become guests without noticing. */
  const enter = useCallback(async () => {
    if (user) return user
    if (!config?.guests) {
      setSigningIn(true)
      throw new Error('Sign in to continue.')
    }
    entering.current ??= api('/auth/guest', { method: 'POST' }).finally(() => { entering.current = null })
    const session = await entering.current
    tokens.save(session)
    setUser(session.user)
    return session.user
  }, [user, config])

  const signIn = useCallback(async (credential) => {
    const session = await api('/auth/google', { method: 'POST', body: { credential } })
    tokens.save(session)
    setUser(session.user)
    setSigningIn(false)
  }, [])

  const signOut = useCallback(async () => {
    const refresh = tokens.refresh
    // The server needs the session to end it, so this goes out before the tokens are dropped.
    const leaving = refresh && api('/auth/logout', { method: 'POST', body: { refresh_token: refresh } }).catch(() => {})
    tokens.clear()
    forget()
    setUser(null)
    await leaving
  }, [])

  const deleteAccount = useCallback(async () => {
    await api('/me', { method: 'DELETE' })
    tokens.clear()
    forget()
    setUser(null)
  }, [])

  const value = useMemo(() => ({
    config, user, ready, offline, retry: begin, enter, signIn, signOut, deleteAccount, signingIn, setSigningIn,
    isAdmin: user?.role === 'admin' || user?.role === 'super_admin', isSuperAdmin: user?.role === 'super_admin',
  }), [config, user, ready, offline, begin, enter, signIn, signOut, deleteAccount, signingIn])
  return <SessionContext value={value}>{children}</SessionContext>
}

const NOTHING = { sources: [], conversations: [], loaded: false, lost: false }

export function LibraryProvider({ user, children }) {
  const [shelf, setShelf] = useState(NOTHING)
  const userId = user?.id

  const refresh = useCallback(async () => {
    if (!userId) return
    try {
      const [sources, conversations] = await Promise.all([api('/sources'), api('/conversations')])
      setShelf({ sources, conversations, loaded: true, lost: false })
    } catch (error) {
      setShelf((now) => ({ ...now, loaded: true, lost: !error.status || error.status >= 500 }))
      throw error
    }
  }, [userId])

  useEffect(() => {
    refresh().catch(() => {})
  }, [refresh])

  const reading = shelf.sources.some(isReading)
  const watching = reading || shelf.lost
  useEffect(() => {
    if (!watching) return
    const timer = setInterval(() => refresh().catch(() => {}), 2500)
    return () => clearInterval(timer)
  }, [watching, refresh])

  const value = useMemo(() => ({
    ...shelf,
    refresh,
    async addLink({ url, reach, siteToken = '', googleToken = '' }) {
      const source = await api('/sources', { method: 'POST', body: { url, reach, site_token: siteToken, google_token: googleToken } })
      refresh().catch(() => {})
      return source
    },
    async addFile(file, reach) {
      const form = new FormData()
      form.append('file', file)
      form.append('reach', reach)
      const source = await api('/sources/file', { method: 'POST', body: form })
      refresh().catch(() => {})
      return source
    },
    /** Adds everything given to the composer and returns the new sources. */
    async addAll({ links, files, reach, siteToken }) {
      const added = []
      const host = links.length && new URL(links[0]).host
      for (const url of links) {
        // The token was entered for one site and never goes to another.
        added.push(await this.addLink({ url, reach, siteToken: new URL(url).host === host ? siteToken : '' }))
      }
      for (const file of files) added.push(await this.addFile(file, reach))
      await refresh().catch(() => {})
      return added
    },
    async removeSource(id) {
      await api(`/sources/${id}`, { method: 'DELETE' })
      setShelf((now) => ({ ...now, sources: now.sources.filter((source) => source.id !== id) }))
    },
    async removeConversation(id) {
      await api(`/conversations/${id}`, { method: 'DELETE' })
      forget(`c/${id}`)
      setShelf((now) => ({ ...now, conversations: now.conversations.filter((item) => item.id !== id) }))
    },
  }), [shelf, refresh])
  return <LibraryContext value={value}>{children}</LibraryContext>
}
