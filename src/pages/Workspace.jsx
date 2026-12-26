import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { isReading, useLibrary, useSource } from '../state'
import { api } from '../api'
import { change, load, put, stop, takePending, useTalk } from '../talks'
import Answer from '../parts/Answer'
import Composer from '../parts/Composer'
import Overview from '../parts/Overview'
import Reader from '../parts/Reader'
import Trail from '../parts/Trail'
import { Icon } from '../ui/Icon'
import { plural } from '../ui/words'

/** One source, everything at once, or a conversation about any of them. */
export default function Workspace() {
  const { kind, id } = useParams()
  const key = `${kind}/${id}`
  return <Room key={key} at={key} kind={kind} id={id} />
}

function Room({ at, kind, id }) {
  const navigate = useNavigate()
  const library = useLibrary()
  const talk = useTalk(at)
  const [problem, setProblem] = useState('')
  const here = useRef(true)

  useEffect(() => {
    here.current = true
    return () => { here.current = false }
  }, [])
  useEffect(() => {
    if (kind === 'c') load(id).catch((error) => setProblem(error.message))
  }, [kind, id])

  const everything = library.sources.filter((source) => source.searchable || isReading(source)).map((source) => source.id)
  const sourceIds = talk?.sourceIds.length ? talk.sourceIds : id === 'all' ? everything : kind === 's' ? [id] : []
  const sources = sourceIds.map((sourceId) => library.sources.find((source) => source.id === sourceId)).filter(Boolean)
  // The answer may sit in the last document reached, so a first reading is allowed to finish. Later readings aren't
  // waited for: the previous one still answers.
  const reading = sources.some((source) => isReading(source) && !source.read_at)
  const usable = sources.some((source) => source.searchable)
  const messages = talk?.messages ?? []
  const pending = talk?.pending
  const pane = talk?.pane ?? []
  const count = sources.reduce((sum, source) => sum + source.documents_read, 0)
  const open = (view) => change(at, { pane: [...pane, view] })
  const openDocument = (item) => open({ document_id: item.id, title: item.title, url: item.url, kind: item.kind })

  const send = (question) => {
    change(at, (now) => ({ sourceIds, early: reading ? now?.early ?? 0 : 0 }))
    put(at, question, (conversationId) => here.current && navigate(`/c/${conversationId}`, { replace: true })).then(() => library.refresh()).catch(() => {})
  }
  const latest = useRef(send)
  useEffect(() => { latest.current = send })

  // A question asked along with a new link waits here until the link has been read.
  useEffect(() => {
    if (!pending || reading || !usable) return
    const question = takePending(at)
    if (question) latest.current(question)
  }, [pending, reading, usable, at])
  const answerNow = () => {
    const question = takePending(at)
    if (!question) return
    change(at, { early: count })
    send(question)
  }
  const waiting = Boolean(pending) && reading
  const { refresh } = library
  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(() => refresh().catch(() => {}), 700) // someone is watching for this answer
    return () => clearInterval(timer)
  }, [waiting, refresh])
  // Each time another document has been read, see whether the answer is already there.
  const conversationId = talk?.conversationId ?? null
  const ids = sourceIds.join()
  const early = useRef(answerNow)
  useEffect(() => { early.current = answerNow })
  useEffect(() => {
    if (!pending || !reading || !usable) return
    let current = true
    api('/ask/ready', { method: 'POST', body: { question: pending, source_ids: ids.split(',').slice(0, 30), conversation_id: conversationId } })
      .then(({ ready }) => current && ready && early.current()).catch(() => {})
    return () => { current = false }
  }, [pending, reading, usable, ids, count, conversationId])

  const submit = async ({ question, ...given }) => {
    let ids = sourceIds
    if (given.links.length || given.files.length) {
      const added = await library.addAll(given)
      ids = [...new Set([...sourceIds, ...added.map((source) => source.id)])]
    }
    change(at, { sourceIds: ids, pending: question || null })
  }

  if (problem || (kind === 's' && id !== 'all' && library.loaded && !sources.length && !talk)) {
    return (
      <main className="workspace">
        <div className="gone">
          <h1>{kind === 'c' ? 'That conversation isn’t here any more' : 'That source isn’t here any more'}</h1>
          <p>It may have been removed, or it belongs to another account.</p>
          <Link className="button" to="/">Start with something new</Link>
        </div>
      </main>
    )
  }

  const talking = messages.length > 0 || pending
  // Questions the sources are known to answer, once this answer is finished.
  const asked = new Set(messages.filter((message) => message.role === 'user').map((message) => message.content))
  const next = messages.length && !messages.at(-1).streaming ? [...new Set(sources.flatMap((source) => source.questions ?? []))].filter((question) => !asked.has(question)).slice(0, 3) : []
  const view = pane.at(-1)
  return (
    <main className={view ? 'workspace workspace-split' : 'workspace'}>
      <div className="talk">
        {(talking || sourceIds.length > 1) && <SourceBar sources={sources} missing={library.loaded ? sourceIds.length - sources.length : 0} onOpen={(source) => open({ sourceId: source.id, title: source.title })} />}
        <Scroller messages={messages} pending={pending} at={at}>
          {!talking && (id === 'all'
            ? <div className="overview"><header><div><h1>Everything you’ve added</h1><p className="overview-meta">Ask one question across {plural(sources.length, 'source')}.</p></div></header></div>
            : sourceIds.map((sourceId) => <LiveOverview key={sourceId} id={sourceId} onOpen={openDocument} onAsk={send} />))}
          {messages.map((message) => message.role === 'user'
            ? <h2 key={message.id} className="question">{message.content}</h2>
            : <Answer key={message.asking ?? message.id} message={message} active={view?.document_id ? `${view.document_id}:${view.start}` : null} onCite={(item) => change(at, { pane: [item] })} />)}
          {talk?.early > 0 && !pending && !messages.at(-1)?.streaming && (reading || count > talk.early) && (
            <p className="since" role="status">
              {reading ? <><span className="pulse" />Answered from the first {plural(talk.early, 'document')}. Still reading the rest.</>
                : <>{plural(count - talk.early, 'more document has', 'more documents have')} been read since this answer. <button type="button" className="text-button" onClick={() => { change(at, { early: 0 }); send(messages.findLast((message) => message.role === 'user').content) }}>Answer again with all of them</button></>}
            </p>
          )}
          {!pending && next.length > 0 && (
            <div className="next">
              <h2>Ask next</h2>
              <ul>{next.map((question) => <li key={question}><button type="button" onClick={() => send(question)}>{question}</button></li>)}</ul>
            </div>
          )}
          {pending && (
            <>
              <h2 className="question">{pending}</h2>
              {reading || !library.loaded
                ? (<>
                  <p className="answer-status" role="status">
                    <span className="pulse" />
                    <span>Reading first, so the answer covers everything. {count > 0 && `${plural(count, 'document')} so far. `}{usable && <button type="button" className="text-button" onClick={answerNow}>Answer now</button>}</span>
                  </p>
                  {sources.filter((source) => isReading(source)).map((source) => <LiveTrail key={source.id} id={source.id} onOpen={openDocument} />)}
                </>)
                : <div className="answer"><p className="problem" role="alert">{sources.find((source) => source.error)?.error || (sources.length ? 'Nothing could be read from this, so there’s nothing to answer from.' : 'The sources for this conversation were removed. Paste a link or attach a file to carry on.')}</p>
                  {sources[0] && <button type="button" className="text-button" onClick={() => change(at, { pending: null, pane: [{ sourceId: sources[0].id, title: sources[0].title }] })}>See what happened</button>}</div>}
            </>
          )}
        </Scroller>
        <div className="talk-foot">
          <Composer onSubmit={submit} busy={messages.at(-1)?.streaming || (Boolean(pending) && reading)} onStop={() => pending ? change(at, { pending: null }) : stop(at)}
            placeholder={talking ? 'Ask a follow-up, or paste another link' : reading ? 'Ask now, and get the answer once it’s read' : 'Ask a question'} hint="" />
        </div>
      </div>
      {view && (view.sourceId
        ? <SourcePane key={view.sourceId} view={view} onOpen={openDocument} onClose={() => change(at, { pane: [] })} />
        : <Reader target={view} onBack={pane.length > 1 ? () => change(at, { pane: pane.slice(0, -1) }) : null} onClose={() => change(at, { pane: [] })} />)}
    </main>
  )
}

function SourceBar({ sources, missing, onOpen }) {
  return (
    <div className="source-bar">
      <span>Answering from</span>
      <ul>
        {sources.map((source) => (
          <li key={source.id}><button type="button" onClick={() => onOpen(source)}>{isReading(source) && <span className="pulse" />}{source.title}</button></li>
        ))}
      </ul>
      {missing > 0 && <span>{plural(missing, 'source')} removed</span>}
    </div>
  )
}

function LiveOverview({ id, onOpen, onAsk, compact }) {
  const { source, error, set } = useSource(id)
  const { refresh } = useLibrary()
  const status = source?.status
  useEffect(() => {
    if (status) refresh().catch(() => {}) // keeps the shelf in step as reading starts and ends
  }, [status, refresh])
  if (error) return <p className="problem" role="alert">{error.message}</p>
  if (!source) return <p className="pane-wait" role="status">Opening</p>
  return <Overview source={source} onChange={set} onOpen={onOpen} onAsk={onAsk} compact={compact} />
}

/** The path being followed, growing while someone waits for their answer. */
function LiveTrail({ id, onOpen }) {
  const { source } = useSource(id)
  return source?.documents.length ? <div className="live-trail"><Trail source={source} onOpen={onOpen} /></div> : null
}

function SourcePane({ view, onOpen, onClose }) {
  return (
    <aside className="pane" aria-label={`About ${view.title}`}>
      <header className="pane-head">
        <Icon name="trail" />
        <div className="pane-title"><h2>{view.title}</h2></div>
        <button type="button" className="icon-button" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
      </header>
      <div className="pane-body"><LiveOverview id={view.sourceId} onOpen={onOpen} compact /></div>
    </aside>
  )
}

/** Follows an answer as it's written, unless the reader has scrolled up to look at something. */
function Scroller({ messages, pending, children }) {
  const element = useRef(null)
  const following = useRef(true)
  const last = messages.at(-1)
  const count = messages.length

  // Down to the newest words, but never so far that the question they answer is out of sight.
  const settle = () => {
    const box = element.current
    const question = [...box.querySelectorAll('.question')].at(-1)
    const top = question ? box.scrollTop + question.getBoundingClientRect().top - box.getBoundingClientRect().top - 32 : Infinity
    box.scrollTop = Math.min(top, box.scrollHeight)
  }
  useLayoutEffect(() => {
    if (!count && !pending) return
    following.current = true
    settle()
  }, [count, pending])
  useLayoutEffect(() => {
    if (last && following.current) settle()
  }, [last])

  return (
    <div className="talk-scroll" ref={element} tabIndex={-1} onScroll={({ currentTarget: box }) => { if (!last?.streaming) return
      following.current = box.scrollHeight - box.scrollTop - box.clientHeight < 80 }}>
      <div className="column">{children}</div>
    </div>
  )
}
