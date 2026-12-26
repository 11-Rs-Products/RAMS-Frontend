import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { canListen, useListening } from '../listen'
import { Icon, KindIcon } from '../ui/Icon'
import { place, shortLink } from '../ui/words'

const URLS = /https?:\/\/[^\s<>"']+/g
const BARE = /^(?:[\w-]+\.)+[a-z]{2,}(?:\/\S*)?$/i
const ACCEPT = '.pdf,.docx,.xlsx,.pptx,.csv,.tsv,.txt,.md,.html,.htm'

/** Takes a question, links and files together, in any order. */
export default function Composer({ onSubmit, onStop, busy, placeholder, hint, large, autoFocus }) {
  const [text, setText] = useState('')
  const [links, setLinks] = useState([])
  const [files, setFiles] = useState([])
  const [reach, setReach] = useState('docs')
  const [token, setToken] = useState(null) // null until someone asks for the field
  const [dropping, setDropping] = useState(false)
  const [sending, setSending] = useState(false)
  const [problem, setProblem] = useState('')
  const area = useRef(null)
  const picker = useRef(null)
  const { listening, start, stop, drop } = useListening({
    onWords: (words) => { setText(words); setProblem('') },
    onProblem: setProblem,
  })
  const speak = () => {
    if (listening) return stop()
    setProblem('')
    start(text)
  }

  useLayoutEffect(() => {
    if (CSS.supports('field-sizing', 'content')) return // the browser grows the box by itself
    area.current.style.height = 'auto'
    area.current.style.height = `${Math.min(area.current.scrollHeight, 220)}px`
  }, [text])
  useEffect(() => {
    if (listening) area.current.scrollTop = area.current.scrollHeight // keeps the newest words in view
  }, [text, listening])
  const wasListening = useRef(false)
  useEffect(() => {
    // Ready for a correction, or Enter. Not on a phone, where this would throw the keyboard up.
    if (wasListening.current && !listening && matchMedia('(hover: hover)').matches) area.current.focus()
    wasListening.current = listening
  }, [listening])

  useEffect(() => {
    // Files can be dropped anywhere on the page.
    let depth = 0
    const has = (event) => event.dataTransfer?.types.includes('Files')
    const enter = (event) => { if (has(event)) { depth++; setDropping(true) } }
    const leave = (event) => { if (has(event) && --depth <= 0) { depth = 0; setDropping(false) } }
    const over = (event) => { if (has(event)) event.preventDefault() }
    const drop = (event) => {
      if (!has(event)) return
      event.preventDefault()
      depth = 0
      setDropping(false)
      setFiles((now) => [...now, ...event.dataTransfer.files])
    }
    const pairs = [['dragenter', enter], ['dragleave', leave], ['dragover', over], ['drop', drop]]
    pairs.forEach(([name, handler]) => window.addEventListener(name, handler))
    return () => pairs.forEach(([name, handler]) => window.removeEventListener(name, handler))
  }, [])

  const take = (value) => {
    const found = value.match(URLS) ?? []
    if (found.length) setLinks((now) => [...new Set([...now, ...found.map((url) => url.replace(/[.,;)]+$/, ''))])])
    return value.replace(URLS, '').replace(/ {2,}/g, ' ')
  }
  const onChange = (event) => {
    const value = event.target.value
    if (listening) drop() // typing takes over
    setProblem('')
    setText(/https?:\/\/\S+\s$/.test(value) ? take(value) : value)
  }
  const onPaste = (event) => {
    const pasted = event.clipboardData.getData('text')
    if (event.clipboardData.files.length) {
      event.preventDefault()
      setFiles((now) => [...now, ...event.clipboardData.files])
    } else if (pasted.match(URLS) && pasted.length < 2000) {
      event.preventDefault()
      const { selectionStart, selectionEnd } = event.target
      setText(take(text.slice(0, selectionStart) + pasted + text.slice(selectionEnd)).trimStart())
    }
  }

  useEffect(() => {
    // "/" goes straight to the question box from anywhere that isn't already taking typing.
    const jump = (event) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey || event.target.closest?.('input, textarea, select, dialog')) return
      event.preventDefault()
      area.current?.focus()
    }
    window.addEventListener('keydown', jump)
    return () => window.removeEventListener('keydown', jump)
  }, [])

  const typed = text.trim()
  const ready = typed || links.length || files.length
  const submit = async (event) => {
    event?.preventDefault()
    if (!ready || busy || sending) return
    drop()
    const all = [...new Set([...links, ...(typed.match(URLS) ?? [])])]
    let question = typed.replace(URLS, '').trim()
    if (!all.length && BARE.test(question)) {
      all.push(`https://${question}`)
      question = ''
    }
    setSending(true)
    setProblem('')
    try {
      await onSubmit({ question, links: all, files, reach, siteToken: token?.trim() ?? '' })
      setText('')
      setLinks([])
      setFiles([])
      setToken(null)
    } catch (error) {
      setProblem(error.message)
    } finally {
      setSending(false)
      area.current?.focus()
    }
  }

  return (
    <form className={`composer ${large ? 'composer-large' : ''} ${dropping ? 'composer-drop' : ''}`} onSubmit={submit}
      onClick={(event) => { if (!event.target.closest('button, input, select, label, textarea')) area.current.focus() }}>
      {(links.length > 0 || files.length > 0) && (
        <ul className="attachments">
          {links.map((url) => (
            <li key={url}>
              <KindIcon kind={/docs\.google\.com\/document/.test(url) ? 'gdoc' : 'web'} size={16} />
              <span title={url}>{shortLink(url)}</span>
              <button type="button" aria-label={`Remove ${shortLink(url)}`} onClick={() => setLinks(links.filter((item) => item !== url))}><Icon name="close" size={14} /></button>
            </li>
          ))}
          {files.map((file, index) => (
            <li key={`${file.name}${index}`}>
              <KindIcon kind="pdf" size={16} /><span>{file.name}</span>
              <button type="button" aria-label={`Remove ${file.name}`} onClick={() => setFiles(files.filter((item) => item !== file))}><Icon name="close" size={14} /></button>
            </li>
          ))}
        </ul>
      )}
      <textarea ref={area} rows={1} value={text} onChange={onChange} onPaste={onPaste} autoFocus={autoFocus}
        aria-label={placeholder} placeholder={dropping ? 'Drop it here' : listening ? 'Say your question' : links.length || files.length ? 'Add a question, or leave this empty' : placeholder}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) submit(event)
          else if (event.key === 'Escape' && listening) stop()
        }} />
      <div className="composer-row">
        <button type="button" className="icon-button" aria-label="Attach a file" title="Attach a file" onClick={() => picker.current.click()}><Icon name="clip" /></button>
        <input ref={picker} type="file" multiple hidden accept={ACCEPT} onChange={(event) => { setFiles([...files, ...event.target.files]); event.target.value = '' }} />
        {listening ? <span className="composer-hint listening" role="status"><span className="pulse" />Listening<span className="with-mouse">. Select the microphone when you’re done</span></span> : links.length > 0 || files.length > 0 ? (
          <label className="reach">
            <span className="visually-hidden">How far to follow links</span>
            <select value={reach} onChange={(event) => setReach(event.target.value)}>
              <option value="page">Read only this</option>
              <option value="docs">Follow its documents</option>
              <option value="wide">Follow every link</option>
            </select>
            <Icon name="chevron" size={16} />
          </label>
        ) : <span className="composer-hint">{hint}</span>}
        {links.length > 0 && token === null && !listening && <button type="button" className="text-button" onClick={() => setToken('')}>Private site?</button>}
        <span className="grow" />
        {canListen && (
          <button type="button" className={listening ? 'icon-button mic mic-on' : 'icon-button mic'} aria-pressed={listening}
            aria-label={listening ? 'Stop listening' : 'Speak your question'} title={listening ? 'Stop listening' : 'Speak your question'} onClick={speak}><Icon name="voice" /></button>
        )}
        {busy
          ? <button type="button" className="send" aria-label="Stop answering" onClick={onStop}><Icon name="stop" /></button>
          : <button type="submit" className="send" aria-label={typed ? 'Ask' : 'Read it'} disabled={!ready || sending}><Icon name="send" /></button>}
      </div>
      {token !== null && links.length > 0 && (
        <label className="token">
          <span>Access token for {place(links[0])}</span>
          <input type="password" autoComplete="off" value={token} onChange={(event) => setToken(event.target.value)} placeholder="Paste a token this site accepts" />
          <small>Sent only to {place(links[0])} while reading, and never saved. Google files don’t need one: RAMS asks to connect Drive if a file is private.</small>
        </label>
      )}
      {problem && <p className="problem" role="alert">{problem}</p>}
    </form>
  )
}
