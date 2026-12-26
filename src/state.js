import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from './api'

export const SessionContext = createContext(null)
export const LibraryContext = createContext(null)
export const useSession = () => useContext(SessionContext)
export const useLibrary = () => useContext(LibraryContext)

export const isReading = (source) => source?.status === 'queued' || source?.status === 'reading'

/** One source with its documents, kept fresh while it is being read. */
export function useSource(id) {
  const [state, setState] = useState({ id: null, source: null, error: null })
  const load = useCallback(async () => {
    try {
      const source = await api(`/sources/${id}`)
      setState({ id, source, error: null })
      return source
    } catch (error) {
      // A dropped request while polling shouldn't replace what is already on screen.
      setState((now) => (now.id === id && now.source && !error.status ? now : { id, source: null, error }))
      return null
    }
  }, [id])

  const source = state.id === id ? state.source : null
  const reading = isReading(source)
  const introducing = source?.status === 'ready' && !source.summary // the summary is written just after reading ends

  useEffect(() => { if (id) load() }, [id, load])
  useEffect(() => {
    if (!reading && !introducing) return
    const timer = setInterval(load, reading ? 900 : 2000)
    const giveUp = reading ? null : setTimeout(() => clearInterval(timer), 15000)
    return () => { clearInterval(timer); clearTimeout(giveUp) }
  }, [reading, introducing, load])

  return { source, error: state.id === id ? state.error : null, set: (value) => setState({ id, source: value, error: null }) }
}
