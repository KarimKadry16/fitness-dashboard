import { useMemo, useState } from 'react'
import type { Activity, AppData } from '../types'
import { formatDay, lastNDays, toISODate, uid } from '../utils'
import { DateBar, NumField } from './FoodPage'

// Rough MET values, used only to pre-fill an estimate you can overwrite.
const MET: Record<string, Record<Activity['intensity'], number>> = {
  Walk: { easy: 2.8, moderate: 3.5, hard: 5 },
  Run: { easy: 7, moderate: 9.8, hard: 11.5 },
  Cycling: { easy: 4, moderate: 6.8, hard: 10 },
  Strength: { easy: 3.5, moderate: 5, hard: 6 },
  Swim: { easy: 5, moderate: 7, hard: 9.8 },
  Yoga: { easy: 2.5, moderate: 3, hard: 4 },
  HIIT: { easy: 6, moderate: 8, hard: 10 },
}

type Update = (fn: (d: AppData) => AppData) => void

export function ActivityPage({ data, update }: { data: AppData; update: Update }) {
  const [date, setDate] = useState(toISODate())
  const [type, setType] = useState('Walk')
  const [minutes, setMinutes] = useState('30')
  const [kcal, setKcal] = useState('')
  const [intensity, setIntensity] = useState<Activity['intensity']>('moderate')
  const [notes, setNotes] = useState('')

  const customTypes = useMemo(
    () => [...new Set(data.activities.map((a) => a.type))].filter((t) => !(t in MET)),
    [data.activities],
  )
  const estimate = MET[type]
    ? Math.round(MET[type][intensity] * data.settings.profile.weightKg * ((+minutes || 0) / 60))
    : null

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!type.trim() || !(+minutes > 0)) return
    update((d) => ({
      ...d,
      activities: [...d.activities, {
        id: uid(), date, type: type.trim(), minutes: +minutes, intensity, notes: notes.trim(),
        kcal: kcal === '' ? estimate ?? 0 : +kcal,
      }],
    }))
    setKcal('')
    setNotes('')
  }

  const dayActs = data.activities.filter((a) => a.date === date)
  const week = lastNDays(toISODate(), 7)
  const weekActs = data.activities.filter((a) => week.includes(a.date))
  const weekMin = weekActs.reduce((a, b) => a + b.minutes, 0)
  const goal = data.settings.weeklyActiveMinutes

  return (
    <div className="stack">
      <DateBar date={date} setDate={setDate} />

      <section className="card">
        <h2>Log activity</h2>
        <form onSubmit={submit} className="stack">
          <div className="chips">
            {[...Object.keys(MET), ...customTypes].map((t) => (
              <button type="button" key={t} className={'chip' + (type === t ? ' on' : '')} onClick={() => setType(t)}>{t}</button>
            ))}
          </div>
          <div className="grid-form">
            <label className="field span2">
              <span>Activity (pick above or type your own)</span>
              <input value={type} onChange={(e) => setType(e.target.value)} required />
            </label>
            <NumField label="Minutes" value={minutes} onChange={setMinutes} required />
            <NumField label={estimate !== null ? `kcal burned (est. ${estimate})` : 'kcal burned'} value={kcal} onChange={setKcal} />
            <div className="field span2">
              <span>Intensity</span>
              <div className="seg">
                {(['easy', 'moderate', 'hard'] as const).map((i) => (
                  <button type="button" key={i} className={intensity === i ? 'on' : ''} onClick={() => setIntensity(i)}>{i}</button>
                ))}
              </div>
            </div>
            <input className="span2" placeholder="Notes (optional): route, sets × reps, how it felt…" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div><button className="btn primary" type="submit">Log activity</button></div>
        </form>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>{formatDay(date)}</h2>
          <span className="muted">{dayActs.reduce((a, b) => a + b.minutes, 0)} min · {dayActs.reduce((a, b) => a + b.kcal, 0)} kcal</span>
        </div>
        <ActList items={dayActs} update={update} />
        {dayActs.length === 0 && <p className="muted">No activity logged for this day.</p>}
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Last 7 days</h2>
          <span className="muted">{weekMin} / {goal} min</span>
        </div>
        <div className="meter-track"><div className="meter-fill" style={{ width: `${Math.min(100, (weekMin / Math.max(1, goal)) * 100)}%` }} /></div>
        <ActList items={[...weekActs].sort((a, b) => b.date.localeCompare(a.date))} update={update} showDate />
      </section>
    </div>
  )
}

function ActList({ items, update, showDate }: { items: Activity[]; update: Update; showDate?: boolean }) {
  return (
    <ul className="list">
      {items.map((a) => (
        <li key={a.id}>
          <div>
            <div className="item-title">{a.type} <span className="tag">{a.intensity}</span></div>
            <div className="muted small">
              {showDate && `${formatDay(a.date)} · `}{a.minutes} min · {a.kcal} kcal{a.notes && ` · ${a.notes}`}
            </div>
          </div>
          <button className="icon-btn" aria-label={`Remove ${a.type}`} onClick={() => update((d) => ({ ...d, activities: d.activities.filter((x) => x.id !== a.id) }))}>✕</button>
        </li>
      ))}
    </ul>
  )
}
