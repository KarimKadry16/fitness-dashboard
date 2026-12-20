import { useMemo, useState } from 'react'
import type { AppData, Food, Macros, MealEntry, MealSlot } from '../types'
import { CATEGORY_LABEL, FOOD_CATEGORIES, FOOD_DB, type DbFood, type FoodCategory } from '../foodDatabase'
import { addDays, dailyTargets, formatDay, round, sumMacros, toISODate, uid } from '../utils'

const SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack']
const defaultSlot = (): MealSlot => {
  const h = new Date().getHours()
  return h < 11 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snack'
}

type Update = (fn: (d: AppData) => AppData) => void
type Pick = { kind: 'mine'; food: Food } | { kind: 'db'; food: DbFood }
type Unit = 'serving' | 'g'
type Filter = 'all' | 'mine' | FoodCategory

const PAGE = 30
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const keyOf = (p: Pick) => (p.kind === 'mine' ? `m:${p.food.id}` : `d:${p.food.name}`)
const blankNew = { name: '', serving: '1 serving', kcal: '', protein: '', carbs: '', fat: '', save: true }

/** What gets logged for an amount of a food: servings of it, or (database foods only) grams/ml. */
function portion(p: Pick, amount: number, unit: Unit): Omit<MealEntry, 'id' | 'date' | 'slot'> {
  const scale = (f: Macros, k: number) => ({ kcal: round(f.kcal * k), protein: round(f.protein * k, 1), carbs: round(f.carbs * k, 1), fat: round(f.fat * k, 1) })
  if (p.kind === 'mine') return { name: p.food.name, servings: amount, foodId: p.food.id, ...scale(p.food, amount) }
  const f = p.food
  const grams = unit === 'g' ? amount : amount * f.grams
  return {
    name: unit === 'g' ? `${f.name} (${round(grams)} ${f.unit})` : f.name,
    servings: unit === 'g' ? 1 : amount,
    ...scale(f, grams / 100),
  }
}

export function FoodPage({ data, update }: { data: AppData; update: Update }) {
  const [date, setDate] = useState(toISODate())
  const [slot, setSlot] = useState<MealSlot>(defaultSlot())
  const [mode, setMode] = useState<'search' | 'new'>('search')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [limit, setLimit] = useState(PAGE)
  const [picked, setPicked] = useState<Pick | null>(null)
  const [amount, setAmount] = useState('1')
  const [unit, setUnit] = useState<Unit>('serving')
  const [added, setAdded] = useState('')
  const [form, setForm] = useState(blankNew)

  const dayMeals = data.meals.filter((m) => m.date === date)
  const total = sumMacros(dayMeals)

  const results = useMemo(() => {
    const words = norm(query).split(/\s+/).filter(Boolean)
    const matches = (text: string) => words.every((w) => norm(text).includes(w))
    const first = words[0] ?? ''
    const relevance = (a: string, b: string) => Number(!norm(a).startsWith(first)) - Number(!norm(b).startsWith(first)) || a.localeCompare(b)
    const mine: Pick[] = filter === 'all' || filter === 'mine'
      ? data.foods
          .filter((f) => matches(`${f.name} ${f.tags.join(' ')}`))
          .sort((a, b) => Number(b.favorite) - Number(a.favorite) || relevance(a.name, b.name))
          .map((food) => ({ kind: 'mine', food }))
      : []
    const db: Pick[] = filter === 'mine'
      ? []
      : FOOD_DB
          .filter((f) => (filter === 'all' || f.category === filter) && matches(`${f.name} ${CATEGORY_LABEL[f.category]}`))
          .sort((a, b) => relevance(a.name, b.name))
          .map((food) => ({ kind: 'db', food }))
    return [...mine, ...db]
  }, [data.foods, query, filter])

  const search = (q: string) => {
    setQuery(q)
    setLimit(PAGE)
    setPicked(null)
  }

  const pick = (p: Pick) => {
    setPicked(picked && keyOf(picked) === keyOf(p) ? null : p)
    setAmount('1')
    setUnit('serving')
  }

  const switchUnit = (u: Unit) => {
    if (picked?.kind !== 'db') return
    setUnit(u)
    setAmount(u === 'g' ? String(picked.food.grams) : '1')
  }

  const logEntry = (entry: Omit<MealEntry, 'id' | 'date' | 'slot'>, extra?: Food) => {
    update((d) => ({
      ...d,
      foods: extra ? [...d.foods, extra] : d.foods,
      meals: [...d.meals, { ...entry, id: uid(), date, slot }],
    }))
    setAdded(`Added ${entry.name} to ${cap(slot)} (${entry.kcal} kcal)`)
  }

  const logPicked = () => {
    if (!picked || !(+amount > 0)) return
    logEntry(portion(picked, +amount, unit))
    setPicked(null)
  }

  const saveToMine = (f: DbFood) => {
    const k = f.grams / 100
    update((d) => ({
      ...d,
      foods: [...d.foods, {
        id: uid(), name: f.name, serving: `${f.serving} (${f.grams} ${f.unit})`, tags: [CATEGORY_LABEL[f.category].toLowerCase()], favorite: false,
        kcal: round(f.kcal * k), protein: round(f.protein * k, 1), carbs: round(f.carbs * k, 1), fat: round(f.fat * k, 1),
      }],
    }))
  }

  const startNew = () => {
    setForm({ ...blankNew, name: query.trim() })
    setMode('new')
    setPicked(null)
  }

  const submitNew = (e: React.FormEvent) => {
    e.preventDefault()
    const name = form.name.trim()
    if (!name || form.kcal === '') return
    const food: Food = {
      id: uid(), name, serving: form.serving.trim() || '1 serving', tags: [], favorite: false,
      kcal: +form.kcal || 0, protein: +form.protein || 0, carbs: +form.carbs || 0, fat: +form.fat || 0,
    }
    const { id: _id, serving: _serving, tags: _tags, favorite: _favorite, ...macros } = food
    logEntry({ ...macros, name, servings: 1, ...(form.save ? { foodId: food.id } : {}) }, form.save ? food : undefined)
    setForm(blankNew)
    setQuery('')
    setMode('search')
  }

  const shown = results.slice(0, limit)
  const preview = picked && +amount > 0 ? portion(picked, +amount, unit) : null

  return (
    <div className="stack">
      <DateBar date={date} setDate={setDate} />

      <section className="card">
        <div className="card-head">
          <h2>Log food</h2>
          <div className="seg">
            <button className={mode === 'search' ? 'on' : ''} onClick={() => setMode('search')}>Find food</button>
            <button className={mode === 'new' ? 'on' : ''} onClick={startNew}>Add new food</button>
          </div>
        </div>
        <div className="chips">
          {SLOTS.map((s) => (
            <button key={s} className={'chip' + (slot === s ? ' on' : '')} onClick={() => setSlot(s)}>{cap(s)}</button>
          ))}
        </div>
        {added && <p className="small added" role="status">✓ {added}</p>}

        {mode === 'search' ? (
          <>
            <input type="search" placeholder={`Search ${FOOD_DB.length + data.foods.length} foods: banana, chicken, pizza…`} value={query} onChange={(e) => search(e.target.value)} />
            <div className="chips scroll" role="group" aria-label="Food category">
              {(['all', 'mine', ...FOOD_CATEGORIES] as Filter[]).map((c) => (
                <button key={c} className={'chip' + (filter === c ? ' on' : '')} onClick={() => { setFilter(c); setLimit(PAGE); setPicked(null) }}>
                  {c === 'all' ? 'All' : c === 'mine' ? 'My foods' : CATEGORY_LABEL[c]}
                </button>
              ))}
            </div>
            <ul className="list">
              {shown.map((p) => {
                const isPicked = picked !== null && keyOf(picked) === keyOf(p)
                return (
                  <li key={keyOf(p)} className={'food-row' + (isPicked ? ' picked' : '')}>
                    <button className="row-btn" aria-expanded={isPicked} onClick={() => pick(p)}>
                      <span className="item-title">{p.kind === 'mine' && p.food.favorite && '★ '}{p.food.name}</span>
                      <span className="muted small">
                        {p.kind === 'mine'
                          ? <>{p.food.serving} · {p.food.kcal} kcal · <span className="tag">my food</span></>
                          : <>{p.food.serving} ({p.food.grams} {p.food.unit}) · {round((p.food.kcal * p.food.grams) / 100)} kcal · {p.food.kcal} kcal/100 {p.food.unit}</>}
                      </span>
                    </button>
                    {isPicked && (
                      <div className="pick-panel">
                        <div className="row">
                          <input type="number" inputMode="decimal" min={0} step="any" aria-label="Amount" value={amount} autoFocus onFocus={(e) => e.target.select()} onChange={(e) => setAmount(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && logPicked()} style={{ width: 90, flex: 'none', minWidth: 0 }} />
                          {p.kind === 'db' ? (
                            <div className="seg">
                              <button className={unit === 'serving' ? 'on' : ''} onClick={() => switchUnit('serving')}>× {p.food.serving}</button>
                              <button className={unit === 'g' ? 'on' : ''} onClick={() => switchUnit('g')}>{p.food.unit}</button>
                            </div>
                          ) : (
                            <span className="muted small">× {p.food.serving}</span>
                          )}
                        </div>
                        <div className="small">
                          {preview ? <>= <strong>{preview.kcal} kcal</strong> · P {preview.protein} g · C {preview.carbs} g · F {preview.fat} g</> : <span className="muted">Enter an amount</span>}
                        </div>
                        <div className="row">
                          <button className="btn primary small" disabled={!preview} onClick={logPicked}>Add to {cap(slot)}</button>
                          {p.kind === 'db' && (data.foods.some((f) => f.name === p.food.name)
                            ? <span className="muted small">In my foods</span>
                            : <button className="btn small" onClick={() => saveToMine(p.food)}>☆ Save to my foods</button>)}
                        </div>
                      </div>
                    )}
                  </li>
                )
              })}
              {results.length > limit && (
                <li><button className="link" onClick={() => setLimit(limit + PAGE)}>Show more ({results.length - limit} left)</button></li>
              )}
              <li className="muted small not-found">
                {results.length === 0 ? `No food matches “${query}”. ` : 'Can’t find it? '}
                <button className="link" onClick={startNew}>Add {query.trim() ? `“${query.trim()}”` : 'your own food'}</button>
              </li>
            </ul>
          </>
        ) : (
          <form className="grid-form" onSubmit={submitNew}>
            <p className="muted small span2 flush">Find the numbers on the package label. Enter them for the amount you ate (or one serving).</p>
            <input className="span2" placeholder="Food name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required autoFocus />
            <input className="span2" placeholder="Serving (e.g. 1 bowl, 100 g)" value={form.serving} onChange={(e) => setForm({ ...form, serving: e.target.value })} />
            <NumField label="kcal" value={form.kcal} onChange={(v) => setForm({ ...form, kcal: v })} required />
            <NumField label="Protein g" value={form.protein} onChange={(v) => setForm({ ...form, protein: v })} />
            <NumField label="Carbs g" value={form.carbs} onChange={(v) => setForm({ ...form, carbs: v })} />
            <NumField label="Fat g" value={form.fat} onChange={(v) => setForm({ ...form, fat: v })} />
            <label className="check span2">
              <input type="checkbox" checked={form.save} onChange={(e) => setForm({ ...form, save: e.target.checked })} />
              Save to my foods so I can find it next time
            </label>
            <div className="span2 row">
              <button className="btn primary" type="submit">Add to {cap(slot)}</button>
              <button className="btn" type="button" onClick={() => setMode('search')}>Cancel</button>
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
                    <button className="icon-btn" aria-label={`Remove ${m.name}`} onClick={() => update((d) => ({ ...d, meals: d.meals.filter((x) => x.id !== m.id) }))}>✕</button>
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
        <h2>My foods <span className="muted small">({data.foods.length})</span></h2>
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
