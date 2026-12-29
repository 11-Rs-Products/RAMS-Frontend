import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { api } from '../api'
import { canSpeak, hush, say, spoken, useSpeaking } from '../speech'
import { Icon, KindIcon } from '../ui/Icon'
import { remarkCitations } from './marks'

const VoiceDialog = lazy(() => import('./VoiceDialog'))

/** An answer, its citations, and what can be done with it. */
export default function Answer({ message, active, onCite }) {
  const { citations, streaming, status, error } = message
  // The answer itself, then whatever else the documents say about it, which stays folded away.
  const [content, extra] = message.content.split('<!--more-->').map((part) => part.trim())
  const [open, setOpen] = useState(false)

  // Passages keep the numbers they had in the search; people see them renumbered in order of appearance.
  const { shown, documents } = useMemo(() => {
    const known = new Map((citations ?? []).map((item) => [String(item.number), item]))
    const order = new Map()
    for (const [, number] of `${content} ${open && extra ? extra : ''}`.matchAll(/\[(\d{1,3})\]/g)) {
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
  }, [content, extra, open, citations])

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

  const opening = content.split('\n\n')[0]
  const brief = opening.length < 110 && opening.includes('**') // one fact, worth seeing at a glance
  return (
    <article className={brief ? 'answer answer-brief' : 'answer'}>
      <div className="answer-main">
        {status && <p className="answer-status" role="status"><span className="pulse" />{status}</p>}
        {content && <div className="prose"><Markdown remarkPlugins={[remarkGfm, remarkCitations]} components={components}>{content}</Markdown></div>}
        {extra && (
          <div className="more">
            <button type="button" className="text-button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Show less' : 'More from the document'}</button>
            {open && <div className="prose prose-more"><Markdown remarkPlugins={[remarkGfm, remarkCitations]} components={components}>{extra}</Markdown></div>}
          </div>
        )}
        {error && <p className="problem" role="alert">{error}</p>}
        {!streaming && content && <Actions message={message} content={content} />}
      </div>
      {documents.length > 0 && (
        <ul className="notes" aria-label="Where this came from">
          {documents.map((item) => <Note key={item.document_id} item={item} active={active} onCite={onCite} />)}
        </ul>
      )}
    </article>
  )
}

/** A note in the margin: the document, the place in it, and the documents that led there. */
function Note({ item, active, onCite }) {
  const [first] = item.passages
  const places = [...new Set(item.passages.map((passage) => passage.page ? `Page ${passage.page}` : passage.heading?.split(' › ').at(-1)).filter((name) => name && name !== item.title))]
  const path = item.path ?? []
  return (
    <li className={item.passages.length > 3 ? 'note-slip note-many' : 'note-slip'}>
      <div className="note-marks">
        {item.passages.map((passage) => (
          <button key={passage.label} type="button" className={active === `${passage.document_id}:${passage.start}` ? 'cite cite-on' : 'cite'} onClick={() => onCite(passage)}
            aria-label={`Open passage ${passage.label}`}>{passage.label}</button>
        ))}
      </div>
      <button type="button" className="note-open" onClick={() => onCite(first)}>
        <span className="note-title"><KindIcon kind={item.kind} size={16} />{item.title}</span>
        {places.length > 0 && <span className="note-place">{places.slice(0, 2).join(', ')}</span>}
        {path.length > 0 && <span className="note-path"><Icon name="path" size={14} />{path.length === 1 ? `Linked from ${path[0]}` : `${path.length} links from ${path[0]}`}</span>}
      </button>
    </li>
  )
}

function Actions({ message, content }) {
  const [copied, setCopied] = useState(false)
  const speaking = useSpeaking() === message.id
  const [choosing, setChoosing] = useState(false)
  const [rating, setRating] = useState(message.rating ?? 0)
  const plain = content.replace(/\s?\[\d{1,3}\]/g, '')

  useEffect(() => () => hush(), [])

  const copy = async () => {
    await navigator.clipboard.writeText(plain)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }
  const rate = (value) => {
    const next = rating === value ? 0 : value
    setRating(next)
    api(`/messages/${message.id}/rating`, { method: 'PUT', body: { rating: next } }).catch(() => setRating(rating))
  }
  return (
    <div className="actions">
      <button type="button" className="icon-button" aria-label={copied ? 'Copied' : 'Copy answer'} title="Copy answer" onClick={copy}><Icon name={copied ? 'check' : 'copy'} size={18} /></button>
      {canSpeak && (
        <span className="speak">
          <button type="button" className="icon-button" aria-label={speaking ? 'Stop reading aloud' : 'Read aloud'} title={speaking ? 'Stop reading aloud' : 'Read aloud'} aria-pressed={speaking}
            onClick={() => speaking ? hush() : say(message.id, spoken(content))}><Icon name={speaking ? 'stop' : 'speak'} size={18} /></button>
          <button type="button" className="icon-button speak-voice" aria-label="Choose a voice" title="Choose a voice" onClick={() => setChoosing(true)}><Icon name="chevron" size={14} /></button>
        </span>
      )}
      <button type="button" className="icon-button" aria-label="This helped" title="This helped" aria-pressed={rating === 1} onClick={() => rate(1)}><Icon name="up" size={18} /></button>
      <button type="button" className="icon-button" aria-label="This didn’t help" title="This didn’t help" aria-pressed={rating === -1} onClick={() => rate(-1)}><Icon name="down" size={18} /></button>
      {choosing && <Suspense fallback={null}><VoiceDialog onClose={() => setChoosing(false)} /></Suspense>}
    </div>
  )
}
