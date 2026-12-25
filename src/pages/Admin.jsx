import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'
import { useSession } from '../state'
import { ago } from '../ui/words'

const ROLES = { user: 'Member', admin: 'Admin', super_admin: 'Super admin' }

export default function Admin() {
  const { isSuperAdmin } = useSession()
  const [stats, setStats] = useState(null)
  const [problem, setProblem] = useState('')
  useEffect(() => { api('/admin/stats').then(setStats).catch((error) => setProblem(error.message)) }, [])

  const day = (date) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })
  return (
    <main className="page-plain">
      <div className="column column-wide">
        <h1>Admin</h1>
        {problem && <p className="problem" role="alert">{problem}</p>}
        {stats && (
          <>
            <dl className="figures">
              {[['People', stats.people], ['Guests', stats.guests], ['Here now', stats.active_now], ['Questions', stats.questions], ['Questions today', stats.questions_today],
                ['Sources', stats.sources], ['Sources that failed', stats.failed_sources], ['Documents read', stats.documents], ['Passages', stats.passages],
                ['Marked helpful', stats.helpful], ['Marked not helpful', stats.not_helpful]].map(([name, value]) => (
                <div key={name}><dt>{name}</dt><dd>{value.toLocaleString()}</dd></div>
              ))}
            </dl>
            <h2>Last seven days</h2>
            <div className="table-scroll">
              <table className="numbers">
                <thead><tr><th scope="col"><span className="visually-hidden">Activity</span></th>{stats.questions_per_day.map(({ date }) => <th key={date} scope="col">{day(date)}</th>)}</tr></thead>
                <tbody>
                  {[['Questions', stats.questions_per_day], ['Sources added', stats.sources_per_day], ['People joined, with guests', stats.joined_per_day]].map(([name, days]) => (
                    <tr key={name}><th scope="row">{name}</th>{days.map(({ date, count }) => <td key={date} className={count ? '' : 'zero'}>{count.toLocaleString()}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {isSuperAdmin && <People />}
      </div>
    </main>
  )
}

function People() {
  const [unlock, setUnlock] = useState('')
  const [pin, setPin] = useState('')
  const [found, setFound] = useState(null)
  const [problem, setProblem] = useState('')
  const show = useCallback((token) => api('/admin/people', { headers: token ? { 'X-Unlock-Token': token } : {} }).then(setFound).catch((error) => setProblem(error.message)), [])
  useEffect(() => { show(unlock) }, [show, unlock])

  const open = async (event) => {
    event.preventDefault()
    setProblem('')
    try {
      setUnlock((await api('/admin/unlock', { method: 'POST', body: { pin } })).token)
    } catch (error) {
      setProblem(error.message)
    }
    setPin('')
  }
  const setRole = async (person, role) => {
    setProblem('')
    await api(`/admin/people/${person.id}/role`, { method: 'PUT', body: { role } }).catch((error) => setProblem(error.message))
    show(unlock)
  }
  return (
    <section>
      <h2>People</h2>
      {found && !found.unlocked && (
        <form className="access-row" onSubmit={open}>
          <input type="password" className="field" autoComplete="off" aria-label="PIN" placeholder="PIN to show email addresses" value={pin} onChange={(event) => setPin(event.target.value)} />
          <button className="button" disabled={!pin}>Unlock</button>
        </form>
      )}
      {problem && <p className="problem" role="alert">{problem}</p>}
      {found && (
        <div className="table-scroll">
          <table>
            <thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Questions</th><th scope="col">Last here</th><th scope="col">Role</th></tr></thead>
            <tbody>
              {found.people.map((person) => (
                <tr key={person.id}>
                  <td>{person.name}</td><td>{person.email}</td><td>{person.questions}</td><td>{person.last_seen_at ? ago(person.last_seen_at) : 'Never'}</td>
                  <td>{person.role === 'super_admin' ? ROLES.super_admin : (
                    <select aria-label={`Role for ${person.name}`} value={person.role} onChange={(event) => setRole(person, event.target.value)}>
                      <option value="user">Member</option><option value="admin">Admin</option>
                    </select>
                  )}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {found && !found.people.length && <p>Nobody has signed in yet.</p>}
    </section>
  )
}
