import { useState } from 'react'
import type { AppData } from '../types'
import { formatDay, fromDisplayWeight, toDisplayWeight, toISODate, uid } from '../utils'
import { NumField } from './FoodPage'

type Update = (fn: (d: AppData) => AppData) => void

export function BodyPage({ data, update }: { data: AppData; update: Update }) {
  const unit = data.settings.weightUnit
  const [date, setDate] = useState(toISODate())
  const [value, setValue] = useState('')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const v = +value
    if (!(v > 0)) return
    const kg = fromDisplayWeight(v, unit)
    update((d) => ({
      ...d,
      // One weigh-in per day: replace an existing entry for the same date.
      weights: [...d.weights.filter((w) => w.date !== date), { id: uid(), date, kg }],
      // Keep the calculator's body weight current with the latest entry.
      settings: date >= (d.weights.map((w) => w.date).sort().pop() ?? '')
        ? { ...d.settings, profile: { ...d.settings.profile, weightKg: Math.round(kg * 10) / 10 } }
        : d.settings,
    }))
    setValue('')
  }

  const sorted = [...data.weights].sort((a, b) => b.date.localeCompare(a.date))

  return (
    <div className="stack">
      <section className="card">
        <h2>Log weight</h2>
        <form className="grid-form" onSubmit={submit}>
          <label className="field">
            <span>Date</span>
            <input type="date" value={date} max={toISODate()} onChange={(e) => e.target.value && setDate(e.target.value)} />
          </label>
          <NumField label={`Weight (${unit})`} value={value} onChange={setValue} required />
          <div className="span2"><button className="btn primary" type="submit">Save</button></div>
        </form>
        <p className="muted small">Tip: weigh in at the same time of day. The dashboard smooths daily noise with a 7-day average.</p>
      </section>

      <section className="card">
        <h2>History</h2>
        <ul className="list">
          {sorted.map((w, i) => {
            const prev = sorted[i + 1]
            const diff = prev ? toDisplayWeight(w.kg, unit) - toDisplayWeight(prev.kg, unit) : null
            return (
              <li key={w.id}>
                <div>
                  <div className="item-title">{toDisplayWeight(w.kg, unit)} {unit}</div>
                  <div className="muted small">
                    {formatDay(w.date)}{diff !== null && ` · ${diff >= 0 ? '+' : ''}${diff.toFixed(1)} since previous`}
                  </div>
                </div>
                <button className="icon-btn" aria-label="Remove weigh-in" onClick={() => update((d) => ({ ...d, weights: d.weights.filter((x) => x.id !== w.id) }))}>✕</button>
              </li>
            )
          })}
          {sorted.length === 0 && <li className="muted">No weigh-ins yet.</li>}
        </ul>
      </section>
    </div>
  )
}
