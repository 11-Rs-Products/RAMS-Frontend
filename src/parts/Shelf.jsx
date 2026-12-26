import { lazy, Suspense, useState } from 'react'
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom'
import { isReading, useLibrary, useSession } from '../state'
import { Icon, KindIcon, Mark } from '../ui/Icon'
import Menu from '../ui/Menu'
import Dialog from '../ui/Dialog'
import { canSpeak } from '../speech'
import { plural } from '../ui/words'

const VoiceDialog = lazy(() => import('./VoiceDialog'))
const MANY = 8 // from here on, a box to narrow the list down

const kindOf = (source) => source.kind === 'file' ? 'pdf' : /docs\.google\.com\/document/.test(source.url) ? 'gdoc'
  : /spreadsheets/.test(source.url) ? 'gsheet' : /presentation/.test(source.url) ? 'gslides'
    : /drive\.google\.com\/drive/.test(source.url) ? 'gfolder' : /\.pdf($|\?)/i.test(source.url) ? 'pdf' : 'web'

function setTheme(theme) {
  if (theme) {
    localStorage.setItem('rams.theme', theme)
    document.documentElement.dataset.theme = theme
  } else {
    localStorage.removeItem('rams.theme')
    delete document.documentElement.dataset.theme
  }
}

export default function Shelf({ open, onClose }) {
  const { sources, conversations, loaded, removeSource, removeConversation } = useLibrary()
  const { kind, id } = useParams()
  const navigate = useNavigate()
  const [removing, setRemoving] = useState(null)
  const [wanted, setWanted] = useState('')
  const matches = (item) => item.title.toLowerCase().includes(wanted.trim().toLowerCase())
  const many = sources.length + conversations.length > MANY
  const shownSources = many ? sources.filter(matches) : sources
  const shownTalks = many ? conversations.filter(matches) : conversations

  const remove = async () => {
    const { what, item } = removing
    setRemoving(null)
    await (what === 'source' ? removeSource(item.id) : removeConversation(item.id))
    if (id === item.id && kind === (what === 'source' ? 's' : 'c')) navigate('/')
  }

  return (
    <>
      <div className={open ? 'scrim scrim-on' : 'scrim'} onClick={onClose} />
      <nav className={open ? 'shelf shelf-open' : 'shelf'} aria-label="Your sources and conversations">
        <header className="shelf-head">
          <Link to="/" className="wordmark"><Mark size={26} />RAMS</Link>
          <button type="button" className="icon-button shelf-close" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
        </header>
        <Link to="/" className="shelf-new"><Icon name="plus" size={18} />Add a source</Link>

        {many && (
          <label className="shelf-find">
            <Icon name="find" size={16} /><span className="visually-hidden">Find a source or conversation</span>
            <input type="search" placeholder="Find" value={wanted} onChange={(event) => setWanted(event.target.value)} />
          </label>
        )}
        <div className="shelf-scroll">
          {many && wanted.trim() && !shownSources.length && !shownTalks.length && <p className="shelf-empty shelf-none">Nothing here is called that.</p>}
          {(shownSources.length > 0 || !wanted) && <h2>Sources</h2>}
          {loaded && !sources.length && <p className="shelf-empty">Links and files you add are kept here.</p>}
          <ul>
            {sources.length > 1 && !wanted && (
              <li><NavLink to="/s/all" className="shelf-item"><Icon name="trail" size={18} /><span className="shelf-text"><span className="shelf-title">Everything together</span></span></NavLink></li>
            )}
            {shownSources.map((source) => (
              <li key={source.id}>
                <NavLink to={`/s/${source.id}`} className="shelf-item">
                  <KindIcon kind={kindOf(source)} />
                  <span className="shelf-text">
                    <span className="shelf-title">{source.title}</span>
                    <span className={source.status === 'failed' ? 'shelf-meta shelf-failed' : 'shelf-meta'}>
                      {isReading(source) ? (source.documents_read ? `Reading, ${plural(source.documents_read, 'document')} so far` : 'Reading')
                        : source.status === 'failed' ? 'Couldn’t be read' : plural(source.documents_read, 'document')}
                      {source.shared && !source.mine && ', shared with everyone'}
                    </span>
                  </span>
                </NavLink>
                {source.mine && (
                  <Menu label={`More for ${source.title}`} className="shelf-more" trigger={<Icon name="more" size={18} />}
                    items={[{ label: 'Remove source', danger: true, onSelect: () => setRemoving({ what: 'source', item: source }) }]} />
                )}
              </li>
            ))}
          </ul>
          {shownTalks.length > 0 && <h2>Conversations</h2>}
          <ul>
            {shownTalks.map((item) => (
              <li key={item.id}>
                <NavLink to={`/c/${item.id}`} className="shelf-item shelf-talk"><span className="shelf-title">{item.title}</span></NavLink>
                <Menu label={`More for ${item.title}`} className="shelf-more" trigger={<Icon name="more" size={18} />}
                  items={[{ label: 'Delete conversation', danger: true, onSelect: () => setRemoving({ what: 'conversation', item }) }]} />
              </li>
            ))}
          </ul>
        </div>
        <Account />
      </nav>
      {removing && (
        <Dialog title={removing.what === 'source' ? 'Remove this source?' : 'Delete this conversation?'} onClose={() => setRemoving(null)}>
          <p>{removing.what === 'source'
            ? <>“{removing.item.title}” and everything read from it will be deleted. Conversations about it stay, but their passages won’t open.</>
            : <>“{removing.item.title}” will be deleted for good.</>}</p>
          <footer>
            <button type="button" className="button button-quiet" onClick={() => setRemoving(null)}>Keep it</button>
            <button type="button" className="button button-danger" onClick={remove}>{removing.what === 'source' ? 'Remove source' : 'Delete conversation'}</button>
          </footer>
        </Dialog>
      )}
    </>
  )
}

function Account() {
  const { user, isAdmin, signOut, setSigningIn, deleteAccount } = useSession()
  const navigate = useNavigate()
  const [deleting, setDeleting] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const guest = user.role === 'guest'
  const theme = document.documentElement.dataset.theme

  return (
    <footer className="shelf-foot">
      {guest && (
        <p className="shelf-guest">
          You’re browsing as a guest. <button type="button" className="text-button" onClick={() => setSigningIn(true)}>Sign in</button> to keep your work and read more pages.
        </p>
      )}
      <Menu label="Account and settings" className="account" align="top" trigger={
        <><Icon name="person" /><span className="account-name">{guest ? 'Guest' : user.name}</span><Icon name="chevron" size={16} /></>
      } items={[
        { label: 'Match my device', checked: !theme, onSelect: () => setTheme(null) },
        { label: 'Light', checked: theme === 'light', onSelect: () => setTheme('light') },
        { label: 'Dark', checked: theme === 'dark', onSelect: () => setTheme('dark') },
        null,
        ...(canSpeak ? [{ label: 'Reading voice', onSelect: () => setChoosing(true) }] : []),
        { label: 'Help', onSelect: () => navigate('/help') },
        ...(isAdmin ? [{ label: 'Admin', onSelect: () => navigate('/admin') }] : []),
        null,
        ...(guest ? [{ label: 'Sign in', onSelect: () => setSigningIn(true) }] : [{ label: 'Sign out', onSelect: signOut }]),
        { label: guest ? 'Delete everything' : 'Delete account', danger: true, onSelect: () => setDeleting(true) },
      ]} />
      {choosing && <Suspense fallback={null}><VoiceDialog onClose={() => setChoosing(false)} /></Suspense>}
      {deleting && (
        <Dialog title={guest ? 'Delete everything?' : 'Delete your account?'} onClose={() => setDeleting(false)}>
          <p>All your sources, everything read from them, and all your conversations will be deleted. This can’t be undone.</p>
          <footer>
            <button type="button" className="button button-quiet" onClick={() => setDeleting(false)}>Keep it</button>
            <button type="button" className="button button-danger" onClick={deleteAccount}>{guest ? 'Delete everything' : 'Delete account'}</button>
          </footer>
        </Dialog>
      )}
    </footer>
  )
}
