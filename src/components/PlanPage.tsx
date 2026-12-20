import { useEffect, useMemo, useState } from 'react'
import type { AppData } from '../types'
import { ALLERGENS, buildPlan, DIETS, shoppingList, STYLES, type PlanMeal } from '../planner'
import { addDays, dailyTargets, formatDay, round, toISODate, uid } from '../utils'
import { CalorieWizard } from './CalorieWizard'
import { PlanWizard } from './PlanWizard'

type Update = (fn: (d: AppData) => AppData) => void

export function PlanPage({ data, update, autoStart, onStarted }: { data: AppData; update: Update; autoStart: boolean; onStarted: () => void }) {
  const [wizard, setWizard] = useState(autoStart)
  const [calc, setCalc] = useState(false)
  const [day, setDay] = useState(0)
  const [logged, setLogged] = useState('')
  useEffect(() => {
    if (autoStart) onStarted()
  }, [autoStart, onStarted])

  const s = data.settings
  const prefs = s.plan ?? null
  const targets = dailyTargets(data)
  const auto = s.autoTargets && s.goal !== 'custom'
  const days = useMemo(() => (prefs ? buildPlan(prefs, targets) : []), [prefs, targets.kcal, targets.protein, targets.carbs, targets.fat])
  const today = toISODate()

  const logMeal = (meal: PlanMeal) => {
    update((d) => ({
      ...d,
      meals: [...d.meals, ...meal.items.map((it) => ({
        id: uid(), date: today, slot: meal.slot, name: it.name, servings: 1,
        kcal: it.kcal, protein: it.protein, carbs: it.carbs, fat: it.fat,
      }))],
    }))
    setLogged(`${meal.label} logged to today (${meal.kcal} kcal)`)
  }

  const dialogs = (
    <>
      {wizard && <PlanWizard data={data} update={update} onClose={() => setWizard(false)} />}
      {calc && <CalorieWizard data={data} update={update} onClose={() => setCalc(false)} />}
    </>
  )

  const targetNote = !auto && (
    <p className="small warn flush">
      ⓘ Your calorie target ({targets.kcal.toLocaleString()} kcal) is set by hand, so the plan uses those numbers.{' '}
      <button className="link" onClick={() => setCalc(true)}>Calculate my calories</button>
    </p>
  )

  if (!prefs) {
    return (
      <div className="stack">
        <section className="card callout">
          <h2>Build your nutrition plan</h2>
          <p>
            Answer a few questions about your diet, allergies and the foods you like. You get a 7-day meal plan with portions
            sized to your target of <strong>{targets.kcal.toLocaleString()} kcal</strong> (P {targets.protein} g · C {targets.carbs} g · F {targets.fat} g).
          </p>
          {targetNote}
          <div className="row"><button className="btn primary" onClick={() => setWizard(true)}>Start the questions</button></div>
        </section>
        {dialogs}
      </div>
    )
  }

  const d = days[Math.min(day, days.length - 1)]
  const allergyText = prefs.allergies.map((a) => ALLERGENS.find((x) => x.id === a)?.label).join(', ')
  const list = shoppingList(days)

  return (
    <div className="stack">
      <section className="card">
        <div className="card-head">
          <h2>Your nutrition plan</h2>
          <div className="row">
            <button className="btn small" onClick={() => update((x) => ({ ...x, settings: { ...x.settings, plan: { ...prefs, seed: Math.floor(Math.random() * 1e9) } } }))}>↻ Shuffle meals</button>
            <button className="btn small" onClick={() => setWizard(true)}>Change answers</button>
          </div>
        </div>
        <div><strong>{targets.kcal.toLocaleString()} kcal</strong> a day · P {targets.protein} g · C {targets.carbs} g · F {targets.fat} g</div>
        <p className="muted small flush">
          {DIETS.find((x) => x.id === prefs.diet)?.label} · {STYLES.find((x) => x.id === prefs.style)?.label}
          {allergyText && ` · No ${allergyText.toLowerCase()}`}
          {prefs.avoid.trim() && ` · Avoiding ${prefs.avoid.trim()}`}
          . Portions follow your calorie target and update when it changes.
        </p>
        {targetNote}
      </section>

      <div className="chips scroll" role="tablist" aria-label="Plan day">
        {days.map((_, i) => (
          <button key={i} role="tab" aria-selected={i === day} className={'chip' + (i === day ? ' on' : '')} onClick={() => setDay(i)}>
            {i === 0 ? 'Today' : formatDay(addDays(today, i), { weekday: 'short' })}
          </button>
        ))}
      </div>

      {logged && <p className="small added" role="status">✓ {logged}</p>}

      {d.meals.map((m, i) => (
        <section className="card" key={i}>
          <div className="card-head">
            <h2>{m.label}</h2>
            <span className="muted small">{m.kcal} kcal · P {m.protein} · C {m.carbs} · F {m.fat}</span>
          </div>
          <ul className="list">
            {m.items.map((it, j) => (
              <li key={j}>
                <div>
                  <div className="item-title">{it.label}</div>
                  <div className="muted small">{it.amount}</div>
                </div>
                <span className="muted small">{it.kcal} kcal</span>
              </li>
            ))}
            {m.items.length === 0 && <li className="muted small">Nothing fits this meal with your current choices. Try adding more foods under Change answers.</li>}
          </ul>
          {m.items.length > 0 && <button className="btn small" onClick={() => logMeal(m)}>+ Log to today's {m.slot}</button>}
        </section>
      ))}

      <section className="card">
        <h2>Day total</h2>
        <PlanTotal label="Calories" value={d.kcal} target={targets.kcal} unit="kcal" />
        <PlanTotal label="Protein" value={d.protein} target={targets.protein} unit="g" />
        <PlanTotal label="Carbs" value={d.carbs} target={targets.carbs} unit="g" />
        <PlanTotal label="Fat" value={d.fat} target={targets.fat} unit="g" />
        {d.protein < targets.protein * 0.9 && (
          <p className="muted small flush">
            Tip: the proteins you picked come with a lot of fat or carbs, so protein falls short.
            Add a few lean ones (skyr, quark, egg whites, chicken, fish, protein shake) under <button className="link" onClick={() => setWizard(true)}>Change answers</button>.
          </p>
        )}
      </section>

      <section className="card">
        <details>
          <summary><strong>Shopping list for the week</strong> <span className="muted small">({list.length} items)</span></summary>
          <ul className="list">
            {list.map((x) => (
              <li key={x.label}>
                <span>{x.label}</span>
                <span className="muted">{x.grams >= 1000 ? `${round(x.grams / 1000, 1)} kg` : `${x.grams} g`}</span>
              </li>
            ))}
          </ul>
          <p className="muted small">Cooked weights for rice, pasta, grains and meat. Drinks are in ml.</p>
        </details>
      </section>
      {dialogs}
    </div>
  )
}

function PlanTotal({ label, value, target, unit }: { label: string; value: number; target: number; unit: string }) {
  const diff = value - target
  return (
    <div className="meter-head plan-total">
      <span>{label}</span>
      <span className="meter-val">
        <strong>{value.toLocaleString()}</strong> / {target.toLocaleString()} {unit}
        {Math.abs(diff) > Math.max(5, target * 0.05) && <span className="muted"> ({diff > 0 ? '+' : ''}{diff})</span>}
      </span>
    </div>
  )
}
