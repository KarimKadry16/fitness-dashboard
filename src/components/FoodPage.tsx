import { useMemo, useState } from 'react'
import type { AppData, Food, MealSlot } from '../types'
import { addDays, dailyTargets, formatDay, round, sumMacros, toISODate, uid } from '../utils'

const SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack']
const defaultSlot = (): MealSlot => {
  const h = new Date().getHours()
  return h < 11 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snack'
}

type Update = (fn: (d: AppData) => AppData) => void

export function FoodPage({ data, update }: { data: AppData; update: Update }) {
  const [date, setDate] = useState(toISODate())
  const [slot, setSlot] = useState<MealSlot>(defaultSlot())
  const [query, setQuery] = useState('')
  const [servings, setServings] = useState(1)
  const [mode, setMode] = useState<'library' | 'quick'>('library')
  const [quick, setQuick] = useState({ name: '', kcal: '', protein: '', carbs: '', fat: '' })

  const dayMeals = data.meals.filter((m) => m.date === date)
  const total = sumMacros(dayMeals)

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    return [...data.foods]
      .filter((f) => !q || f.name.toLowerCase().includes(q) || f.tags.some((t) => t.toLowerCase().includes(q)))
      .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.name.localeCompare(b.name))
  }, [data.foods, query])

  const logFood = (f: Food) => {
    update((d) => ({
      ...d,
      meals: [
        ...d.meals,
        {
          id: uid(), date, slot, name: f.name, servings, foodId: f.id,
          kcal: round(f.kcal * servings), protein: round(f.protein * servings, 1),
          carbs: round(f.carbs * servings, 1), fat: round(f.fat * servings, 1),
        },
      ],
    }))
    setServings(1)
  }

  const logQuick = (e: React.FormEvent) => {
    e.preventDefault()
    if (!quick.name.trim() || !quick.kcal) return
    update((d) => ({
      ...d,
      meals: [...d.meals, {
        id: uid(), date, slot, name: quick.name.trim(), servings: 1,
        kcal: +quick.kcal || 0, protein: +quick.protein || 0, carbs: +quick.carbs || 0, fat: +quick.fat || 0,
      }],
    }))
    setQuick({ name: '', kcal: '', protein: '', carbs: '', fat: '' })
  }

  const saveQuickToLibrary = () => {
    if (!quick.name.trim() || !quick.kcal) return
    update((d) => ({
      ...d,
      foods: [...d.foods, {
        id: uid(), name: quick.name.trim(), serving: '1 serving', tags: [], favorite: false,
        kcal: +quick.kcal || 0, protein: +quick.protein || 0, carbs: +quick.carbs || 0, fat: +quick.fat || 0,
      }],
    }))
  }

  const remove = (id: string) => update((d) => ({ ...d, meals: d.meals.filter((m) => m.id !== id) }))

  return (
    <div className="stack">
      <DateBar date={date} setDate={setDate} />

      <section className="card">
        <div className="card-head">
          <h2>Log food</h2>
          <div className="seg">
            <button className={mode === 'library' ? 'on' : ''} onClick={() => setMode('library')}>My foods</button>
            <button className={mode === 'quick' ? 'on' : ''} onClick={() => setMode('quick')}>Quick add</button>
          </div>
        </div>
        <div className="chips">
          {SLOTS.map((s) => (
            <button key={s} className={'chip' + (slot === s ? ' on' : '')} onClick={() => setSlot(s)}>{cap(s)}</button>
          ))}
        </div>

        {mode === 'library' ? (
          <>
            <div className="row">
              <input placeholder="Search your foods or tags…" value={query} onChange={(e) => setQuery(e.target.value)} />
              <label className="inline">
                Servings
                <input type="number" min={0.25} step={0.25} value={servings} onChange={(e) => setServings(Math.max(0.25, +e.target.value || 1))} style={{ width: 80 }} />
              </label>
            </div>
            <ul className="list">
              {results.map((f) => (
                <li key={f.id}>
                  <div>
                    <div className="item-title">{f.favorite && <span title="Favorite">★ </span>}{f.name}</div>
                    <div className="muted small">
                      {f.serving} · {f.kcal} kcal · P {f.protein} · C {f.carbs} · F {f.fat}
                    </div>
                  </div>
                  <button className="btn small primary" onClick={() => logFood(f)}>Add{servings !== 1 ? ` ×${servings}` : ''}</button>
                </li>
              ))}
              {results.length === 0 && <li className="muted">No matches. Add it under “Food library” below, or use Quick add.</li>}
            </ul>
          </>
        ) : (
          <form className="grid-form" onSubmit={logQuick}>
            <input className="span2" placeholder="What did you eat?" value={quick.name} onChange={(e) => setQuick({ ...quick, name: e.target.value })} required />
            <NumField label="kcal" value={quick.kcal} onChange={(v) => setQuick({ ...quick, kcal: v })} required />
            <NumField label="Protein g" value={quick.protein} onChange={(v) => setQuick({ ...quick, protein: v })} />
            <NumField label="Carbs g" value={quick.carbs} onChange={(v) => setQuick({ ...quick, carbs: v })} />
            <NumField label="Fat g" value={quick.fat} onChange={(v) => setQuick({ ...quick, fat: v })} />
            <div className="span2 row">
              <button className="btn primary" type="submit">Log it</button>
              <button className="btn" type="button" onClick={saveQuickToLibrary}>Save to my foods</button>
            </div>
          </form>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h2>{formatDay(date)}</h2>
          <span className="muted">{Math.round(total.kcal)} / {dailyTargets(data).kcal} kcal · P {Math.round(total.protein)} · C {Math.round(total.carbs)} · F {Math.round(total.fat)}</span>
        </div>
        {SLOTS.map((s) => {
          const items = dayMeals.filter((m) => m.slot === s)
          if (!items.length) return null
          return (
            <div key={s} className="slot-group">
              <div className="slot-title">{cap(s)} <span className="muted small">{Math.round(sumMacros(items).kcal)} kcal</span></div>
              <ul className="list">
                {items.map((m) => (
                  <li key={m.id}>
                    <div>
                      <div className="item-title">{m.name}{m.servings !== 1 ? ` ×${m.servings}` : ''}</div>
                      <div className="muted small">{m.kcal} kcal · P {m.protein} · C {m.carbs} · F {m.fat}</div>
                    </div>
                    <button className="icon-btn" aria-label={`Remove ${m.name}`} onClick={() => remove(m.id)}>✕</button>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
        {dayMeals.length === 0 && <p className="muted">Nothing logged for this day yet.</p>}
      </section>

      <FoodLibrary data={data} update={update} />
    </div>
  )
}

function FoodLibrary({ data, update }: { data: AppData; update: Update }) {
  const blank = { name: '', serving: '1 serving', kcal: '', protein: '', carbs: '', fat: '', tags: '' }
  const [form, setForm] = useState(blank)
  const [editing, setEditing] = useState<string | null>(null)
  const [open, setOpen] = useState(false)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const food: Omit<Food, 'id' | 'favorite'> = {
      name: form.name.trim(), serving: form.serving.trim() || '1 serving',
      kcal: +form.kcal || 0, protein: +form.protein || 0, carbs: +form.carbs || 0, fat: +form.fat || 0,
      tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
    }
    if (!food.name) return
    update((d) => ({
      ...d,
      foods: editing
        ? d.foods.map((f) => (f.id === editing ? { ...f, ...food } : f))
        : [...d.foods, { ...food, id: uid(), favorite: false }],
    }))
    setForm(blank)
    setEditing(null)
  }

  const edit = (f: Food) => {
    setOpen(true)
    setEditing(f.id)
    setForm({ name: f.name, serving: f.serving, kcal: String(f.kcal), protein: String(f.protein), carbs: String(f.carbs), fat: String(f.fat), tags: f.tags.join(', ') })
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2>Food library <span className="muted small">({data.foods.length})</span></h2>
        <button className="link" onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Manage'}</button>
      </div>
      {open && (
        <>
          <form className="grid-form" onSubmit={submit}>
            <input className="span2" placeholder="Food or meal name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <input placeholder="Serving (e.g. 1 bowl, 100 g)" value={form.serving} onChange={(e) => setForm({ ...form, serving: e.target.value })} />
            <NumField label="kcal / serving" value={form.kcal} onChange={(v) => setForm({ ...form, kcal: v })} required />
            <NumField label="Protein g" value={form.protein} onChange={(v) => setForm({ ...form, protein: v })} />
            <NumField label="Carbs g" value={form.carbs} onChange={(v) => setForm({ ...form, carbs: v })} />
            <NumField label="Fat g" value={form.fat} onChange={(v) => setForm({ ...form, fat: v })} />
            <input placeholder="Tags, comma separated (veggie, breakfast…)" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
            <div className="span2 row">
              <button className="btn primary" type="submit">{editing ? 'Save changes' : 'Add to library'}</button>
              {editing && <button className="btn" type="button" onClick={() => { setEditing(null); setForm(blank) }}>Cancel</button>}
            </div>
          </form>
          <ul className="list">
            {[...data.foods].sort((a, b) => a.name.localeCompare(b.name)).map((f) => (
              <li key={f.id}>
                <div>
                  <div className="item-title">{f.name}</div>
                  <div className="muted small">
                    {f.serving} · {f.kcal} kcal · P {f.protein} · C {f.carbs} · F {f.fat}
                    {f.tags.length > 0 && <> · {f.tags.map((t) => <span key={t} className="tag">{t}</span>)}</>}
                  </div>
                </div>
                <div className="row tight">
                  <button className="icon-btn" aria-label={f.favorite ? 'Unfavorite' : 'Favorite'} title="Favorite" onClick={() => update((d) => ({ ...d, foods: d.foods.map((x) => (x.id === f.id ? { ...x, favorite: !x.favorite } : x)) }))}>
                    {f.favorite ? '★' : '☆'}
                  </button>
                  <button className="icon-btn" aria-label={`Edit ${f.name}`} onClick={() => edit(f)}>✎</button>
                  <button className="icon-btn" aria-label={`Delete ${f.name}`} onClick={() => confirm(`Delete “${f.name}” from your library? Past logs stay.`) && update((d) => ({ ...d, foods: d.foods.filter((x) => x.id !== f.id) }))}>✕</button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

export function DateBar({ date, setDate }: { date: string; setDate: (d: string) => void }) {
  const today = toISODate()
  return (
    <div className="datebar">
      <button className="icon-btn" aria-label="Previous day" onClick={() => setDate(addDays(date, -1))}>‹</button>
      <input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} />
      <button className="icon-btn" aria-label="Next day" disabled={date >= today} onClick={() => setDate(addDays(date, 1))}>›</button>
      {date !== today && <button className="link" onClick={() => setDate(today)}>Today</button>}
    </div>
  )
}

export function NumField({ label, value, onChange, required }: { label: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input type="number" inputMode="decimal" min={0} step="any" value={value} onChange={(e) => onChange(e.target.value)} required={required} />
    </label>
  )
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
