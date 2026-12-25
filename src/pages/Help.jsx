import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useSession } from '../state'
import { Icon, Mark } from '../ui/Icon'
import { plural } from '../ui/words'

export default function Help() {
  const { user, isAdmin } = useSession()
  const [entries, setEntries] = useState([])
  const [draft, setDraft] = useState(null)
  const [problem, setProblem] = useState('')
  const allowance = user?.allowance

  useEffect(() => { api('/help').then(setEntries).catch(() => {}) }, [])

  const add = async (event) => {
    event.preventDefault()
    try {
      const entry = await api('/admin/help', { method: 'POST', body: draft })
      setEntries([...entries, entry])
      setDraft(null)
      setProblem('')
    } catch (error) {
      setProblem(error.message)
    }
  }
  const remove = async (id) => {
    await api(`/admin/help/${id}`, { method: 'DELETE' })
    setEntries(entries.filter((entry) => entry.id !== id))
  }

  return (
    <main className="page-plain">
      {!user && <header className="topbar"><Link to="/" className="wordmark"><Mark size={28} />RAMS</Link></header>}
      <div className="column">
        <h1>Help</h1>
        <dl className="help">
          <dt>What can I give it?</dt>
          <dd>A link to a web page, a PDF, or a Google Doc, Sheet, presentation or Drive folder. Or a file: PDF, Word, Excel, PowerPoint, CSV, text or HTML.</dd>
          <dt>How far does it follow links?</dt>
          <dd>You choose when you add something. “Read only this” stays on the one page. “Follow its documents” opens the documents and pages its text links to, then what those link to, and so on. “Follow every link” also wanders further into other websites. It never reads the same document twice, so links that go in circles end by themselves.{allowance && ` Your account reads up to ${plural(allowance.pages, 'document')} per source.`}</dd>
          <dt>Can it read private documents?</dt>
          <dd>Yes, when you can. For Google files, connect Google Drive when RAMS asks. For sites that give out access tokens, choose “Private site?” when you add the link. Access is used for that reading and isn’t saved. If neither works, download the document and attach it.</dd>
          <dt>Who can see what I add?</dt>
          <dd>Only you, unless an admin of this server shares a source of their own with everyone. To answer you, passages are sent to the language model this server uses.</dd>
          <dt>How do I check an answer?</dt>
          <dd>Select a number in the answer. The document opens at that passage, with the words it used highlighted.</dd>
          <dt>Why did it say it couldn’t find something?</dt>
          <dd>RAMS answers only from what it has read. Open the source to see what it read, what was private and where it stopped, then add the missing document or read further.</dd>
          {entries.map((entry) => (
            <div key={entry.id}>
              <dt>{entry.question}{isAdmin && <button type="button" className="icon-button" aria-label={`Delete “${entry.question}”`} onClick={() => remove(entry.id)}><Icon name="trash" size={18} /></button>}</dt>
              <dd>{entry.answer}</dd>
            </div>
          ))}
        </dl>
        {isAdmin && (draft ? (
          <form className="help-form" onSubmit={add}>
            <input className="field" autoFocus placeholder="Question" aria-label="Question" required minLength={3} maxLength={300} value={draft.question} onChange={(event) => setDraft({ ...draft, question: event.target.value })} />
            <textarea className="field" rows={4} placeholder="Answer" aria-label="Answer" required minLength={3} maxLength={5000} value={draft.answer} onChange={(event) => setDraft({ ...draft, answer: event.target.value })} />
            {problem && <p className="problem" role="alert">{problem}</p>}
            <div className="access-row"><button className="button">Add to help</button><button type="button" className="button button-quiet" onClick={() => setDraft(null)}>Cancel</button></div>
          </form>
        ) : <button type="button" className="button button-quiet" onClick={() => setDraft({ question: '', answer: '' })}>Add a question for everyone</button>)}
      </div>
    </main>
  )
}
