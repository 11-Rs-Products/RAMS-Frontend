import { useState } from 'react'
import { api } from '../api'
import { driveToken } from '../google'
import { isReading, useLibrary, useSession } from '../state'
import { Icon } from '../ui/Icon'
import Dialog from '../ui/Dialog'
import Menu from '../ui/Menu'
import { ago, place, shortLink } from '../ui/words'
import Trail from './Trail'
import trailSummary from './trailSummary'

const isGoogle = (url) => /^https:\/\/(docs|drive|sheets|slides)\.google\.com\//.test(url ?? '')

/** What a source is, how far it was followed, and what can be asked of it. */
export default function Overview({ source, onChange, onOpen, onAsk, compact }) {
  const { user, isAdmin, setSigningIn } = useSession()
  const { refresh } = useLibrary()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [renaming, setRenaming] = useState(false)
  const reading = isReading(source)
  const guest = user.role === 'guest'

  const act = async (path, options) => {
    setBusy(true)
    setProblem('')
    try {
      onChange(await api(`/sources/${source.id}${path}`, options))
      refresh().catch(() => {})
    } catch (error) {
      setProblem(error.message)
    }
    setBusy(false)
  }
  const again = (body = {}) => act('/refresh', { method: 'POST', body })
  // Offered only where access can actually be given: any Google file, or the link this source starts from.
  const locked = source.documents.filter((item) => (item.status === 'needs_access' && (isGoogle(item.url) || item.depth === 0))
    || (item.status === 'refused' && item.depth === 0))

  return (
    <section className={compact ? 'overview overview-compact' : 'overview'}>
      <header>
        <div>
          {!compact && <h1>{source.title}</h1>}
          <p className="overview-meta">
            {source.url ? <a href={source.url} target="_blank" rel="noreferrer noopener">{shortLink(source.url)}</a> : 'Uploaded file'}
            {source.read_at && !reading && <span>Read {ago(source.read_at)}</span>}
            {source.shared && <span>Shared with everyone</span>}
          </p>
        </div>
        {source.mine && !reading && (
          <Menu label="Source options" trigger={<Icon name="more" />} items={[
            ...(source.url ? [{ label: 'Check for changes', onSelect: () => again() }] : []),
            ...(isAdmin && !source.private_access ? [{ label: source.shared ? 'Stop sharing with everyone' : 'Share with everyone', onSelect: () => act('', { method: 'PATCH', body: { shared: !source.shared } }) }] : []),
            { label: 'Rename', onSelect: () => setRenaming(true) },
          ]} />
        )}
      </header>

      {source.status === 'failed' && <p className="problem" role="alert">{source.error || 'This couldn’t be read.'}</p>}
      {source.summary && !reading && <p className="overview-summary">{source.summary}</p>}
      {source.mine && !reading && locked.length > 0 && (
        <Access documents={locked} busy={busy} onAccess={(body) => again(body)} onProblem={setProblem} />
      )}
      {source.status === 'failed' && source.mine && !locked.length && source.url && (
        <button type="button" className="button" disabled={busy} onClick={() => again()}>Try again</button>
      )}
      {problem && <p className="problem" role="alert">{problem}</p>}

      {!compact && source.questions?.length > 0 && !reading && (
        <div className="suggestions">
          <h2>Good places to start</h2>
          <ul>{source.questions.map((question) => <li key={question}><button type="button" onClick={() => onAsk(question)}>{question}</button></li>)}</ul>
        </div>
      )}

      {source.documents.length > 0 && (
        <div className="overview-trail">
          <h2>What it read</h2>
          <p className="trail-summary" role={reading ? 'status' : undefined}>{reading && <span className="pulse" />}{trailSummary(source)}
            {source.waiting > 0 && !reading && source.mine && (guest
              ? <> <button type="button" className="text-button" onClick={() => setSigningIn(true)}>Sign in to read further</button></>
              : <> <button type="button" className="text-button" disabled={busy} onClick={() => act('/more', { method: 'POST', body: {} })}>Read further</button></>)}
          </p>
          <Trail source={source} onOpen={onOpen} />
        </div>
      )}
      {!source.documents.length && reading && <p className="trail-summary" role="status"><span className="pulse" />Opening it</p>}
      {renaming && <Rename title={source.title} onClose={() => setRenaming(false)}
        onSave={(title) => { setRenaming(false); act('', { method: 'PATCH', body: { title } }) }} />}
    </section>
  )
}

function Rename({ title: current, onSave, onClose }) {
  const [title, setTitle] = useState(current)
  return (
    <Dialog title="Rename source" onClose={onClose}>
      <form onSubmit={(event) => { event.preventDefault(); onSave(title.trim()) }}>
        <input className="field" aria-label="Name" value={title} maxLength={200} data-focus onFocus={(event) => event.target.select()} onChange={(event) => setTitle(event.target.value)} />
        <footer>
          <button type="button" className="button button-quiet" onClick={onClose}>Cancel</button>
          <button className="button" disabled={!title.trim()}>Rename</button>
        </footer>
      </form>
    </Dialog>
  )
}

/** Offers the right way in when something the reading reached is private. */
function Access({ documents, busy, onAccess, onProblem }) {
  const { config } = useSession()
  const [token, setToken] = useState('')
  const google = documents.some((item) => isGoogle(item.url))
  const site = documents.find((item) => item.url && !isGoogle(item.url))
  const count = documents.length === 1 ? 'One document needs access' : `${documents.length} documents need access`

  const connect = async () => {
    try {
      onAccess({ google_token: await driveToken(config.google_client_id) })
    } catch (error) {
      onProblem(error.message)
    }
  }
  return (
    <div className="access">
      <Icon name="lock" />
      <div>
        <h2>{count}</h2>
        {google && (config.google_client_id ? (
          <>
            <p>Connect Google Drive and RAMS will read what your account can open. Access is read-only, lasts about an hour, and isn’t saved.</p>
            <button type="button" className="button" disabled={busy} onClick={connect}>Connect Google Drive</button>
          </>
        ) : <p>To let RAMS read it, set its sharing to “Anyone with the link”, then check for changes. Or download it and attach the file.</p>)}
        {!google && site && (
          <form onSubmit={(event) => { event.preventDefault(); onAccess({ site_token: token }) }}>
            <p>If {place(site.url)} gives out access tokens, paste one here. It’s sent only to {place(site.url)} and isn’t saved. You can also download the document and attach it.</p>
            <div className="access-row">
              <input type="password" autoComplete="off" aria-label={`Access token for ${place(site.url)}`} placeholder="Access token" value={token} onChange={(event) => setToken(event.target.value)} />
              <button className="button" disabled={busy || !token.trim()}>Read with access</button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
