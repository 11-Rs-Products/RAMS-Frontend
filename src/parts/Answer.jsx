import { useEffect, useMemo, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { api } from '../api'
import { Icon, KindIcon } from '../ui/Icon'
import { remarkCitations } from './marks'

/** An answer, its citations, and what can be done with it. */
export default function Answer({ message, active, onCite }) {
  const { content, citations, streaming, status, error } = message

  // Passages keep the numbers they had in the search; people see them renumbered in order of appearance.
  const { shown, documents } = useMemo(() => {
    const known = new Map((citations ?? []).map((item) => [String(item.number), item]))
    const order = new Map()
    for (const [, number] of content.matchAll(/\[(\d{1,3})\]/g)) {
      if (known.has(number) && !order.has(number)) order.set(number, order.size + 1)
    }
    const grouped = new Map()
    for (const [number, label] of order) {
      const item = known.get(number)
      const entry = grouped.get(item.document_id) ?? { ...item, passages: [] }
      entry.passages.push({ ...item, label })
      grouped.set(item.document_id, entry)
    }
    return { shown: new Map([...order].map(([number, label]) => [number, { ...known.get(number), label }])), documents: [...grouped.values()] }
  }, [content, citations])

  const components = useMemo(() => ({
    a: ({ href, children }) => {
      const number = href?.match(/^#cite-(\d+)$/)?.[1]
      if (!number) return <a href={href} target="_blank" rel="noreferrer noopener">{children}</a>
      const item = shown.get(number)
      if (!item) return streaming ? <span className="cite cite-wait" /> : null
      return (
        <button type="button" className={active === `${item.document_id}:${item.start}` ? 'cite cite-on' : 'cite'} onClick={() => onCite(item)}
          aria-label={`Passage ${item.label}, from ${item.title}`} title={item.title}>{item.label}</button>
      )
    },
    table: ({ children }) => <div className="table-scroll"><table>{children}</table></div>,
    img: () => null,
  }), [shown, streaming, active, onCite])

  return (
    <article className="answer">
      {status && <p className="answer-status" role="status"><span className="pulse" />{status}</p>}
      {content && <div className="prose"><Markdown remarkPlugins={[remarkGfm, remarkCitations]} components={components}>{content}</Markdown></div>}
      {error && <p className="problem" role="alert">{error}</p>}
      {documents.length > 0 && (
        <ul className="evidence" aria-label="Where this came from">
          {documents.map((item) => (
            <li key={item.document_id}>
              <KindIcon kind={item.kind} size={16} />
              <span className="evidence-title">{item.title}</span>
              <span className="evidence-passages">
                {item.passages.map((passage) => (
                  <button key={passage.label} type="button" className={active === `${passage.document_id}:${passage.start}` ? 'cite cite-on' : 'cite'} onClick={() => onCite(passage)}
                    aria-label={`Open passage ${passage.label}`} title={passage.page ? `Page ${passage.page}` : passage.heading || undefined}>{passage.label}</button>
                ))}
              </span>
            </li>
          ))}
        </ul>
      )}
      {!streaming && content && <Actions message={message} />}
    </article>
  )
}

function Actions({ message }) {
  const [copied, setCopied] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [rating, setRating] = useState(message.rating ?? 0)
  const plain = message.content.replace(/\s?\[\d{1,3}\]/g, '')

  useEffect(() => () => window.speechSynthesis?.cancel(), [])

  const copy = async () => {
    await navigator.clipboard.writeText(plain)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }
  const speak = () => {
    window.speechSynthesis.cancel()
    if (speaking) return setSpeaking(false)
    const voice = new SpeechSynthesisUtterance(plain.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*#`>|_]/g, ' '))
    voice.onend = voice.onerror = () => setSpeaking(false)
    window.speechSynthesis.speak(voice)
    setSpeaking(true)
  }
  const rate = (value) => {
    const next = rating === value ? 0 : value
    setRating(next)
    api(`/messages/${message.id}/rating`, { method: 'PUT', body: { rating: next } }).catch(() => setRating(rating))
  }
  return (
    <div className="actions">
      <button type="button" className="icon-button" aria-label={copied ? 'Copied' : 'Copy answer'} title="Copy answer" onClick={copy}><Icon name={copied ? 'check' : 'copy'} size={18} /></button>
      {'speechSynthesis' in window && <button type="button" className="icon-button" aria-label={speaking ? 'Stop reading aloud' : 'Read aloud'} title={speaking ? 'Stop reading aloud' : 'Read aloud'} aria-pressed={speaking} onClick={speak}><Icon name={speaking ? 'stop' : 'speak'} size={18} /></button>}
      <button type="button" className="icon-button" aria-label="This helped" title="This helped" aria-pressed={rating === 1} onClick={() => rate(1)}><Icon name="up" size={18} /></button>
      <button type="button" className="icon-button" aria-label="This didn’t help" title="This didn’t help" aria-pressed={rating === -1} onClick={() => rate(-1)}><Icon name="down" size={18} /></button>
    </div>
  )
}
