import { useEffect } from 'react'

/** Modal shell shared by the question-by-question flows. */
export function WizardFrame({ label, progress, onClose, onSubmit, footer, children }: {
  label: string
  progress: number // 0…1
  onClose: () => void
  onSubmit: (e: React.FormEvent) => void
  footer: React.ReactNode
  children: React.ReactNode
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="modal-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal card" role="dialog" aria-modal="true" aria-labelledby="wiz-title" onSubmit={onSubmit}>
        <div className="card-head">
          <span className="muted small">{label}</span>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>✕</button>
        </div>
        <div className="meter-track"><div className="meter-fill" style={{ width: `${progress * 100}%` }} /></div>
        {children}
        <div className="row wiz-nav">{footer}</div>
      </form>
    </div>
  )
}

export function Question({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <>
      <h2 id="wiz-title" className="wiz-title">{title}</h2>
      {hint && <p className="muted small">{hint}</p>}
      {children}
    </>
  )
}

/** Single choice: picking an option answers the question. */
export function Options<T extends string | number>({ items, value, onPick }: { items: { value: T; label: string; hint?: string; disabled?: boolean }[]; value: T; onPick: (v: T) => void }) {
  return (
    <div className="options">
      {items.map((o) => (
        <button key={o.value} type="button" className={'goal' + (o.value === value ? ' on' : '')} disabled={o.disabled} onClick={() => onPick(o.value)}>
          <strong>{o.label}</strong>
          {o.hint && <span className="muted small">{o.hint}</span>}
        </button>
      ))}
    </div>
  )
}

/** Multiple choice as toggle chips. */
export function MultiChips({ items, selected, onToggle, label }: { items: { id: string; label: string }[]; selected: string[]; onToggle: (id: string) => void; label: string }) {
  return (
    <div className="chips pick-chips" role="group" aria-label={label}>
      {items.map((o) => {
        const on = selected.includes(o.id)
        return (
          <button key={o.id} type="button" className={'chip' + (on ? ' on' : '')} aria-pressed={on} onClick={() => onToggle(o.id)}>
            {on && '✓ '}{o.label}
          </button>
        )
      })}
    </div>
  )
}

export function NumberAnswer({ value, suffix, step = '1', onChange }: { value: string; suffix: string; step?: string; onChange: (v: string) => void }) {
  return (
    <label className="big-answer">
      <input type="number" inputMode="decimal" step={step} min={0} value={value} autoFocus onFocus={(e) => e.target.select()} onChange={(e) => onChange(e.target.value)} />
      <span>{suffix}</span>
    </label>
  )
}
