import { Link, useNavigate } from 'react-router-dom'
import { useLibrary, useSession } from '../state'
import { change } from '../talks'
import Composer from '../parts/Composer'
import Trail from '../parts/Trail'
import { Mark } from '../ui/Icon'

export default function Home() {
  const { user, config, enter, setSigningIn } = useSession()
  const library = useLibrary()
  const navigate = useNavigate()
  const returning = library.sources.length > 0

  const submit = async ({ question, ...given }) => {
    if (!given.links.length && !given.files.length) {
      if (!returning) throw new Error('Add a link or a file first, then ask about it.')
      change('s/all', { sourceIds: [], messages: [], conversationId: null, pending: question })
      return navigate('/s/all')
    }
    await enter()
    const added = await library.addAll(given)
    change(`s/${added[0].id}`, { sourceIds: added.map((source) => source.id), messages: [], conversationId: null, pending: question || null })
    navigate(`/s/${added[0].id}`)
  }

  return (
    <main className="home">
      {!user && (
        <header className="topbar">
          <span className="wordmark"><Mark size={28} />RAMS</span>
          <span className="grow" />
          <Link to="/help" className="button button-quiet">Help</Link>
          {config.google_client_id && <button type="button" className="button button-quiet" onClick={() => setSigningIn(true)}>Sign in</button>}
        </header>
      )}
      <div className="home-body">
        <h1>{returning ? 'What should it read next?' : 'Ask a document, and everything it links to.'}</h1>
        <p className="lede">
          {returning
            ? 'Add another link or file, or ask across everything you’ve added so far.'
            : 'Give RAMS a link or a file. It reads it, opens the documents linked inside, and keeps going until they lead back to something it has already read. Then it answers, and shows you the passage.'}
        </p>
        <Composer large autoFocus onSubmit={submit} placeholder={returning ? 'Paste a link, or ask a question' : 'Paste a link to a document or page'} hint={<>Attach a file<span className="with-mouse">, or drop one anywhere</span></>} />
        <p className="home-kinds">Reads PDF, Word, Excel, PowerPoint, CSV, web pages, and Google Docs, Sheets, Slides and Drive folders.</p>
        {!config.model_connected && <p className="note">No language model is connected to this server, so answers will be the closest passages, quoted as they are.</p>}
      </div>
      {!returning && <Example />}
    </main>
  )
}

const doc = (id, parent_id, depth, kind, title, more) => ({ id, parent_id, depth, kind, title, url: '', status: 'read', links: {}, ...more })
const EXAMPLE = {
  documents: [
    doc('a', null, 0, 'gdoc', 'Field research handbook'),
    doc('b', 'a', 1, 'pdf', 'Travel and expenses policy'),
    doc('c', 'b', 2, 'gsheet', 'Daily rates by city'),
    doc('d', 'c', 3, 'gdoc', 'Field research handbook', { status: 'duplicate' }),
    doc('e', 'a', 1, 'pdf', 'Equipment loan form'),
  ],
}

function Example() {
  return (
    <section className="example" aria-label="An example">
      <div className="example-trail">
        <h2>One link in, four documents read</h2>
        <Trail source={EXAMPLE} />
      </div>
      <div className="example-answer">
        <p className="example-question">How much can I claim for a day in Lisbon?</p>
        <p>Up to €74 a day for meals and local travel. You need receipts for anything over €25. <span className="cite cite-on">1</span> <span className="cite">2</span></p>
        <figure>
          <blockquote>Lisbon, Portugal: <mark>daily rate €74, covering meals and local transport.</mark></blockquote>
          <figcaption>Daily rates by city, two links away from the handbook</figcaption>
        </figure>
        <p className="example-note">An illustration, not a real document.</p>
      </div>
    </section>
  )
}
