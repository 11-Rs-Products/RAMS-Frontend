// Turns speech into typing, with the speech recognition built into the browser. No key, and nothing to download.
import { useCallback, useEffect, useRef, useState } from 'react'
import { hush } from './speech'

const recogniser = () => window.SpeechRecognition ?? window.webkitSpeechRecognition
export const canListen = Boolean(recogniser())

// Phones repeat themselves when asked to keep listening, so there each tap takes one sentence.
const PHONE = /android|iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const QUIET = 6000 // a microphone nobody is talking to is switched off after this long

const PROBLEMS = {
  'not-allowed': 'The microphone is blocked for this site. Allow it in your browser’s settings, then try again.',
  'service-not-allowed': 'Speech typing is switched off in this browser. You can still type your question.',
  'audio-capture': 'No microphone was found. Connect one, or type your question.',
  'no-speech': 'Nothing was heard. Try again, a little closer to the microphone.',
  network: 'This browser couldn’t reach its speech service. Check your connection, or try Chrome, Edge or Safari.',
  'language-not-supported': 'This browser can’t type speech in your language yet.',
}

/** What was there already, then what has been said, as one line of typing. */
export function joined(before, said) {
  const words = said.replace(/\s+/g, ' ').trim()
  const start = before.trimEnd()
  if (!words) return before
  return start ? `${start}${/[.?!]$/.test(start) ? ` ${words[0].toUpperCase()}${words.slice(1)}` : ` ${words}`}` : words[0].toUpperCase() + words.slice(1)
}

/** `onWords` gets the whole text each time more is heard. `onProblem` gets a sentence to show. */
export function useListening({ onWords, onProblem }) {
  const [listening, setListening] = useState(false)
  const session = useRef(null)
  const tell = useRef({ onWords, onProblem })
  useEffect(() => { tell.current = { onWords, onProblem } })

  /** Ends at once and keeps what has been typed so far. Anything still on its way is dropped. */
  const drop = useCallback(() => {
    const { ear, timer } = session.current ?? {}
    session.current = null
    clearTimeout(timer)
    ear?.abort()
    setListening(false)
  }, [])
  /** Ends, but waits for the last words to be worked out. */
  const stop = useCallback(() => session.current?.ear.stop(), [])

  const start = useCallback((before) => {
    drop()
    hush() // or it would write down its own reading voice
    const ear = new (recogniser())()
    const mine = { ear, timer: 0 }
    const wait = () => {
      clearTimeout(mine.timer)
      mine.timer = setTimeout(() => ear.stop(), QUIET)
    }
    session.current = mine
    ear.lang = navigator.language || 'en-US'
    ear.interimResults = true
    ear.continuous = !PHONE
    ear.onstart = wait
    ear.onresult = (event) => {
      if (session.current !== mine) return
      wait()
      tell.current.onWords(joined(before, [...event.results].map((result) => result[0].transcript).join(' ')))
    }
    ear.onerror = (event) => {
      if (session.current === mine && event.error !== 'aborted') tell.current.onProblem(PROBLEMS[event.error] ?? 'Speech typing stopped. Try again, or type your question.')
    }
    ear.onend = () => {
      clearTimeout(mine.timer)
      if (session.current !== mine) return
      session.current = null
      setListening(false)
    }
    try {
      ear.start()
      setListening(true)
    } catch {
      drop()
      tell.current.onProblem('Speech typing couldn’t start. Try again, or type your question.')
    }
  }, [drop])

  useEffect(() => {
    // Never left on behind someone's back: leaving the page or the tab ends it.
    const away = () => document.hidden && drop()
    document.addEventListener('visibilitychange', away)
    return () => {
      document.removeEventListener('visibilitychange', away)
      drop()
    }
  }, [drop])

  return { listening, start, stop, drop }
}
