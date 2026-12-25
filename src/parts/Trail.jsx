import { useMemo, useState } from 'react'
import { Icon, KindIcon } from '../ui/Icon'
import { about, plural } from '../ui/words'

const FEW = 8

/** The path taken from document to document, and why each branch ended. */
export default function Trail({ source, onOpen }) {
  const tree = useMemo(() => {
    const children = new Map()
    const known = new Set(source.documents.map((item) => item.id))
    for (const item of source.documents) {
      const parent = known.has(item.parent_id) ? item.parent_id : null
      children.set(parent, [...(children.get(parent) ?? []), item])
    }
    return children
  }, [source.documents])
  const names = useMemo(() => new Map(source.documents.map((item) => [item.id, item.title])), [source.documents])
  return <Branch tree={tree} names={names} parent={null} onOpen={onOpen} depth={0} />
}

function Branch({ tree, names, parent, onOpen, depth }) {
  const everything = tree.get(parent) ?? []
  const [all, setAll] = useState(false)
  const [closed, setClosed] = useState(false)
  if (!everything.length) return null
  // Pages that couldn't be opened are worth knowing about, but not worth wading through.
  const unread = everything.filter((item) => ['refused', 'failed', 'empty'].includes(item.status))
  const folded = depth > 0 && unread.length > 2
  const items = folded ? everything.filter((item) => !unread.includes(item)) : everything
  const shown = all || items.length <= FEW + 2 ? items : items.slice(0, FEW)
  return (
    <ul className={depth ? 'trail' : 'trail trail-root'}>
      {shown.map((item) => (
        <li key={item.id}>
          <Stop item={item} names={names} onOpen={onOpen} />
          <Branch tree={tree} names={names} parent={item.id} onOpen={onOpen} depth={depth + 1} />
        </li>
      ))}
      {folded && (
        <li>
          <button type="button" className="text-button trail-more" aria-expanded={closed} onClick={() => setClosed(!closed)}>{closed ? 'Hide' : 'Show'} {unread.length} that couldn’t be opened</button>
          {closed && <ul>{unread.map((item) => <li key={item.id}><Stop item={item} names={names} onOpen={onOpen} /></li>)}</ul>}
        </li>
      )}
      {shown.length < items.length && (
        <li><button type="button" className="text-button trail-more" onClick={() => setAll(true)}>Show {items.length - shown.length} more</button></li>
      )}
    </ul>
  )
}

function Stop({ item, names, onOpen }) {
  const { status, links } = item
  if (status === 'read') {
    const loops = links.loop ?? 0
    const Row = onOpen ? 'button' : 'div'
    return (
      <Row className="stop" {...(onOpen && { type: 'button', onClick: () => onOpen(item) })}>
        <KindIcon kind={item.kind} />
        <span className="stop-text">
          <span className="stop-title">{item.title}</span>
          <span className="stop-meta">{about(item)}{loops > 0 && <span className="stop-loop"><Icon name="loop" size={14} />{plural(loops, 'link')} back to something already read</span>}</span>
        </span>
      </Row>
    )
  }
  const note = {
    reading: 'Reading',
    duplicate: `Already read${names.has(item.duplicate_of) ? ` as “${names.get(item.duplicate_of)}”` : ''}`,
  }[status] ?? item.reason
  return (
    <div className={`stop stop-${status}`}>
      {status === 'reading' ? <span className="pulse" /> : <Icon size={18} name={{ duplicate: 'loop', needs_access: 'lock' }[status] ?? 'alert'} />}
      <span className="stop-text">
        <span className="stop-title">{item.title}</span>
        <span className="stop-meta">{note}{item.url && !['reading', 'duplicate'].includes(status) && <a href={item.url} target="_blank" rel="noreferrer noopener">Open it yourself</a>}</span>
      </span>
    </div>
  )
}
