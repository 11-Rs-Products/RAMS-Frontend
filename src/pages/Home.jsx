import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLibrary, useSession } from '../state'
import { change } from '../talks'
import Composer from '../parts/Composer'
import Trail from '../parts/Trail'
import { KindIcon, Mark } from '../ui/Icon'

// Public documents for someone who wants to see it work before bringing their own.
const TRY = [
  { name: 'UK holiday entitlement', kind: 'web', url: 'https://www.gov.uk/holiday-entitlement-rights', question: 'How much leave does someone working 3 days a week get?' },
  { name: 'The Bitcoin paper', kind: 'pdf', url: 'https://bitcoin.org/bitcoin.pdf', question: 'What are the steps to run the network?', reach: 'page' },
  { name: 'Python’s style guide', kind: 'web', url: 'https://peps.python.org/pep-0008/', question: 'What is the maximum line length?', reach: 'page' },
]

export default function Home() {
  const { user, config, enter, setSigningIn } = useSession()
  const library = useLibrary()
  const navigate = useNavigate()
  const returning = library.sources.length > 0
  const [trying, setTrying] = useState('')
  const [problem, setProblem] = useState('')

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

  const attempt = async ({ name, url, question, reach = 'docs' }) => {
    setTrying(name)
    setProblem('')
    try {
      await submit({ question, links: [url], files: [], reach, siteToken: '' })
    } catch (error) {
      setProblem(error.message)
      setTrying('')
    }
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
        {!returning && (
          <div className="try">
            <h2>No link to hand? Try one of these</h2>
            <ul>
              {TRY.map((item) => (
                <li key={item.name}>
                  <button type="button" disabled={Boolean(trying)} onClick={() => attempt(item)}>
                    <span className="try-name">{trying === item.name ? <span className="pulse" /> : <KindIcon kind={item.kind} />}{item.name}</span>
                    <span className="try-question">{item.question}</span>
                  </button>
                </li>
              ))}
            </ul>
            {problem && <p className="problem" role="alert">{problem}</p>}
          </div>
        )}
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
        <p className="example-reply">Daily rate for Lisbon: <strong>€74</strong> <span className="cite cite-on">1</span></p>
        <figure>
          <table>
            <thead><tr><th>City</th><th>Daily rate</th><th>Hotel limit</th></tr></thead>
            <tbody><tr><td>Hanoi</td><td>€48</td><td>€85</td></tr><tr className="example-found"><td>Lisbon</td><td>€74</td><td>€140</td></tr><tr><td>Oslo</td><td>€96</td><td>€190</td></tr></tbody>
          </table>
          <figcaption>Daily rates by city, 2 links from Field research handbook</figcaption>
        </figure>
        <p className="example-note">An illustration, not a real document.</p>
      </div>
    </section>
  )
}
