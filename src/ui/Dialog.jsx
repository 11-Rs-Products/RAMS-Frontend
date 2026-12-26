import { useEffect, useRef } from 'react'
import { Icon } from './Icon'

export default function Dialog({ title, onClose, children }) {
  const element = useRef(null)
  useEffect(() => {
    const dialog = element.current
    dialog.showModal()
    ;(dialog.querySelector('[data-focus]') ?? dialog).focus() // rather than on the close button
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={element} className="dialog" tabIndex={-1} aria-label={title} onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => event.target === element.current && onClose()}>
      <div className="dialog-body">
        <header>
          <h2>{title}</h2>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
