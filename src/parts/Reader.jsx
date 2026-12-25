import { useEffect, useMemo, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { api } from '../api'
import { Icon, KindIcon } from '../ui/Icon'
import { about } from '../ui/words'
import { rehypeMark, withMarkers } from './marks'

const PART = 7000

/** Cuts a document into pages, or into even parts at blank lines, so long ones open quickly. */
function partsOf({ text, pages }) {
  if (pages?.length) return pages.map(([start, page], index) => ({ start, end: pages[index + 1]?.[0] ?? text.length, page }))
  const parts = []
  for (let start = 0; start < text.length;) {
    let end = start + PART
    if (end >= text.length) end = text.length
    else {
      const gap = text.indexOf('\n\n', end)
      end = gap < 0 || gap - end > PART ? end : gap + 2
    }
    parts.push({ start, end })
    start = end
  }
  return parts
}

/** Shows what was read from a document, with the cited passage highlighted. */
export default function Reader({ target, onBack, onClose }) {
  const [loaded, setLoaded] = useState({})
  const id = target.document_id
  const document = loaded.id === id ? loaded.document : null
  const problem = loaded.id === id ? loaded.problem : null

  useEffect(() => {
    let current = true
    api(`/documents/${id}`)
      .then((found) => current && setLoaded({ id, document: found }))
      .catch((error) => current && setLoaded({ id, problem: error.message }))
    return () => { current = false }
  }, [id])

  const url = document?.url ?? target.url
  const original = url && (target.page && (document?.kind === 'pdf') ? `${url}#page=${target.page}` : url)
  return (
    <aside className="pane reader" aria-label={`Reading ${target.title}`}>
      <header className="pane-head">
        {onBack ? <button type="button" className="icon-button" aria-label="Back" onClick={onBack}><Icon name="back" /></button> : <KindIcon kind={document?.kind ?? target.kind} />}
        <div className="pane-title">
          <h2>{document?.title ?? target.title}</h2>
          <p>{[about(document ?? target), target.page && `page ${target.page}`].filter(Boolean).join(', ')}</p>
        </div>
        {original && <a className="icon-button" href={original} target="_blank" rel="noreferrer noopener" aria-label="Open the original" title="Open the original"><Icon name="external" /></a>}
        <button type="button" className="icon-button" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
      </header>
      {problem && (
        <div className="reader-gone">
          <p>{problem}</p>
          {target.quote && <><p>This is the passage as it was when the answer was written:</p><blockquote>{target.quote}</blockquote></>}
        </div>
      )}
      {document && <Pages key={`${id}:${target.start}`} document={document} target={target} />}
      {!document && !problem && <p className="pane-wait" role="status">Opening the document</p>}
    </aside>
  )
}

function Pages({ document, target }) {
  const parts = useMemo(() => partsOf(document), [document])
  const cited = target.start !== undefined
  const at = cited ? Math.max(0, parts.findIndex((part) => target.start < part.end)) : 0
  const [range, setRange] = useState([Math.max(0, at - 1), Math.min(parts.length - 1, at + 1)])
  const scroller = useRef(null)

  useEffect(() => {
    if (cited) scroller.current?.querySelector('mark')?.scrollIntoView({ block: 'center' })
  }, [cited])

  return (
    <div className="pages" ref={scroller} tabIndex={0}>
      {range[0] > 0 && <button type="button" className="text-button pages-more" onClick={() => setRange([Math.max(0, range[0] - 3), range[1]])}>Show earlier text</button>}
      {parts.slice(range[0], range[1] + 1).map((part) => {
        const start = Math.max(part.start, target.start ?? Infinity), end = Math.min(part.end, target.end ?? 0)
        const text = document.text.slice(part.start, part.end)
        return (
          <section key={part.start} className={document.kind === 'pdf' ? 'page page-pdf' : 'page'}>
            {part.page && <p className="page-number">Page {part.page}</p>}
            <Markdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeMark]} components={COMPONENTS}>
              {start < end ? withMarkers(text, start - part.start, end - part.start) : text}
            </Markdown>
          </section>
        )
      })}
      {range[1] < parts.length - 1 && <button type="button" className="text-button pages-more" onClick={() => setRange([range[0], Math.min(parts.length - 1, range[1] + 3)])}>Show more text</button>}
    </div>
  )
}

const COMPONENTS = {
  a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer noopener">{children}</a>,
  table: ({ children }) => <div className="table-scroll"><table>{children}</table></div>,
  img: () => null,
}
