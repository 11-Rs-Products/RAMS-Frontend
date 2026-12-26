import { useEffect, useRef, useState } from 'react'

/** A small popover menu. `items` are { label, onSelect, danger, checked } or null for a divider. */
export default function Menu({ label, trigger, items, className = '', align = 'end' }) {
  const [open, setOpen] = useState(false)
  const root = useRef(null)

  useEffect(() => {
    if (!open) return
    const outside = (event) => !root.current?.contains(event.target) && setOpen(false)
    document.addEventListener('pointerdown', outside)
    root.current?.querySelector('[role^=menuitem]')?.focus()
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  const onKeyDown = (event) => {
    if (!open) return
    const choices = [...root.current.querySelectorAll('[role^=menuitem]')]
    const at = choices.indexOf(document.activeElement)
    if (event.key === 'Escape') {
      event.stopPropagation()
      setOpen(false)
      root.current.querySelector('button').focus()
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      choices.at((at + (event.key === 'ArrowDown' ? 1 : -1)) % choices.length)?.focus()
    } else if (event.key === 'Tab') setOpen(false)
  }

  return (
    <div className={`menu ${className}`} ref={root} onKeyDown={onKeyDown}>
      <button type="button" className="menu-trigger" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>{trigger}</button>
      {open && (
        <div className={`menu-list menu-${align}`} role="menu">
          {items.map((item, index) => item ? (
            <button key={item.label} type="button" role={item.checked === undefined ? 'menuitem' : 'menuitemradio'} aria-checked={item.checked}
              className={item.danger ? 'danger' : ''} onClick={() => { setOpen(false); item.onSelect() }}>
              {item.label}
            </button>
          ) : <hr key={index} />)}
        </div>
      )}
    </div>
  )
}
