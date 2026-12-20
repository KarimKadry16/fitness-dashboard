import { useState } from 'react'
import type { AppData, CustomIngredient, PlanPrefs, PlanRole } from '../types'
import { FOOD_DB } from '../foodDatabase'
import { ALLERGENS, buildPlan, DIETS, norm, optionsFor, POOL, STYLES } from '../planner'
import { dailyTargets } from '../utils'
import { NumField } from './FoodPage'
import { MultiChips, Options, Question, WizardFrame } from './WizardParts'

type Step = 'style' | 'diet' | 'allergies' | PlanRole | 'meals' | 'result'

const stepsFor = (p: PlanPrefs): Step[] =>
  ['style', 'diet', 'allergies', 'protein', ...(p.diet === 'keto' ? [] : ['carb' as const]), 'fat', 'meals', 'result']

export const defaultPrefs = (): PlanPrefs => ({
  style: 'everything', diet: 'balanced', allergies: [], avoid: '',
  picks: { protein: [], carb: [], fat: [] }, custom: [], mealsPerDay: 4,
  seed: Math.floor(Math.random() * 1e9),
})

const ROLE_TEXT: Record<PlanRole, { title: string; hint: string }> = {
  protein: { title: 'Which proteins do you like?', hint: 'Pick as many as you like. Pick none and the plan uses all of them.' },
  carb: { title: 'Which carbs do you like?', hint: 'Pick as many as you like. Pick none and the plan uses all of them.' },
  fat: { title: 'Which fats do you like?', hint: 'Pick as many as you like. Pick none and the plan uses all of them.' },
}

/** Questions for the nutrition plan, one at a time, like the calorie calculator. */
export function PlanWizard({ data, update, onClose }: { data: AppData; update: (fn: (d: AppData) => AppData) => void; onClose: () => void }) {
  const [p, setP] = useState<PlanPrefs>(data.settings.plan ?? defaultPrefs())
  const [step, setStep] = useState<Step>('style')
  const steps = stepsFor(p)
  const i = steps.indexOf(step)

  const choose = (patch: Partial<PlanPrefs>) => {
    const np = { ...p, ...patch }
    const st = stepsFor(np)
    setP(np)
    setStep(st[st.indexOf(step) + 1])
  }
  const next = (e: React.FormEvent) => {
    e.preventDefault()
    setStep(steps[i + 1])
  }
  const save = () => {
    update((d) => ({ ...d, settings: { ...d.settings, plan: p } }))
    onClose()
  }

  const togglePick = (role: PlanRole, id: string) => {
    const list = p.picks[role]
    setP({ ...p, picks: { ...p.picks, [role]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] } })
  }
  const targetsFor = (diet: PlanPrefs['diet']) => dailyTargets({ ...data, settings: { ...data.settings, plan: { ...p, diet } } })
  const targets = targetsFor(p.diet)
  const auto = data.settings.autoTargets && data.settings.goal !== 'custom'

  return (
    <WizardFrame
      label={step === 'result' ? 'Your plan' : `Question ${i + 1} of ${steps.length - 1}`}
      progress={i / (steps.length - 1)}
      onClose={onClose}
      onSubmit={next}
      footer={
        <>
          {i > 0 && <button type="button" className="btn" onClick={() => setStep(steps[i - 1])}>Back</button>}
          {step === 'result'
            ? <button type="button" className="btn primary" onClick={save}>Save my plan</button>
            : <button type="submit" className="btn primary">Next</button>}
        </>
      }
    >
      {step === 'style' && (
        <Question title="How do you eat?">
          <Options value={p.style} onPick={(style) => choose({ style })} items={STYLES.map((s) => ({ value: s.id, label: s.label, hint: s.hint }))} />
        </Question>
      )}
      {step === 'diet' && (
        <Question title="What type of diet plan do you want?" hint={auto ? 'Your daily protein, carbs and fat follow this choice.' : 'Your macros are set by hand, so this only changes which foods are used.'}>
          <Options
            value={p.diet}
            onPick={(diet) => choose({ diet })}
            items={DIETS.map((d) => {
              const t = targetsFor(d.id)
              return { value: d.id, label: d.label, hint: auto ? `${d.hint} · P ${t.protein} g · C ${t.carbs} g · F ${t.fat} g` : d.hint }
            })}
          />
        </Question>
      )}
      {step === 'allergies' && (
        <Question title="Do you have any allergies or intolerances?" hint="Pick all that apply, or none. Foods containing them are left out.">
          <MultiChips
            label="Allergies"
            items={ALLERGENS}
            selected={p.allergies}
            onToggle={(id) => setP({ ...p, allergies: p.allergies.includes(id as never) ? p.allergies.filter((a) => a !== id) : [...p.allergies, id as PlanPrefs['allergies'][number]] })}
          />
          <label className="field avoid">
            <span>Anything else you don't eat? Separate with commas.</span>
            <input placeholder="e.g. mushrooms, pork, coriander" value={p.avoid} onChange={(e) => setP({ ...p, avoid: e.target.value })} />
          </label>
        </Question>
      )}
      {(step === 'protein' || step === 'carb' || step === 'fat') && (
        <RoleStep role={step} prefs={p} onToggle={(id) => togglePick(step, id)}
          onAdd={(c) => setP({ ...p, custom: [...p.custom.filter((x) => !(x.role === c.role && x.name === c.name)), c] })}
          onRemove={(c) => setP({ ...p, custom: p.custom.filter((x) => x !== c) })} />
      )}
      {step === 'meals' && (
        <Question title="How many meals should your plan include?" hint="Snacks count as meals. Your daily calories are split across them.">
          <Options
            value={p.mealsPerDay}
            onPick={(mealsPerDay) => choose({ mealsPerDay })}
            items={[
              { value: 3, label: '3 meals a day', hint: 'Breakfast, lunch and dinner' },
              { value: 4, label: '4 meals a day', hint: 'Breakfast, lunch, afternoon snack and dinner' },
              { value: 5, label: '5 meals a day', hint: 'Adds a morning snack' },
              { value: 6, label: '6 meals a day', hint: 'Adds an evening snack too; smaller meals, more often' },
            ]}
          />
        </Question>
      )}
      {step === 'result' && <PlanPreview prefs={p} targets={targets} />}
    </WizardFrame>
  )
}

function RoleStep({ role, prefs, onToggle, onAdd, onRemove }: {
  role: PlanRole
  prefs: PlanPrefs
  onToggle: (id: string) => void
  onAdd: (c: CustomIngredient) => void
  onRemove: (c: CustomIngredient) => void
}) {
  const options = optionsFor(role, prefs)
  const hidden = POOL.filter((x) => x.role === role).length - options.length
  const custom = prefs.custom.filter((c) => c.role === role)
  return (
    <Question title={ROLE_TEXT[role].title} hint={ROLE_TEXT[role].hint}>
      <MultiChips label={ROLE_TEXT[role].title} items={options} selected={prefs.picks[role]} onToggle={onToggle} />
      {custom.length > 0 && (
        <div className="chips pick-chips">
          {custom.map((c) => (
            <button key={c.name} type="button" className="chip on" aria-label={`Remove ${c.name}`} onClick={() => onRemove(c)}>✓ {c.name} ✕</button>
          ))}
        </div>
      )}
      {hidden > 0 && <p className="muted small flush">{hidden} more left out because of your eating style or allergies.</p>}
      <AddOwn role={role} onAdd={onAdd} />
    </Question>
  )
}

/** Add a food that isn't in the list: search the whole library, or type in the label values. */
function AddOwn({ role, onAdd }: { role: PlanRole; onAdd: (c: CustomIngredient) => void }) {
  const blank = { kcal: '', protein: '', carbs: '', fat: '' }
  const [q, setQ] = useState('')
  const [manual, setManual] = useState(false)
  const [f, setF] = useState(blank)
  const words = norm(q).split(/\s+/).filter((w) => w.length > 1)
  const matches = words.length ? FOOD_DB.filter((x) => words.every((w) => norm(x.name).includes(w))).slice(0, 6) : []

  const add = (c: CustomIngredient) => {
    onAdd(c)
    setQ('')
    setF(blank)
    setManual(false)
  }

  return (
    <div className="add-own" onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}>
      <input type="search" placeholder={manual ? 'Food name' : 'Something else? Search the food library…'} aria-label="Food name" value={q} onChange={(e) => setQ(e.target.value)} />
      {!manual && matches.length > 0 && (
        <div className="chips">
          {matches.map((m) => (
            <button key={m.name} type="button" className="chip" onClick={() => add({ name: m.name, role, kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat })}>+ {m.name}</button>
          ))}
        </div>
      )}
      {!manual ? (
        <button type="button" className="link small" onClick={() => setManual(true)}>Not there? Enter it yourself</button>
      ) : (
        <div className="grid-form manual">
          <p className="muted small span2 flush">Per 100 g, from the package label:</p>
          <NumField label="kcal" value={f.kcal} onChange={(v) => setF({ ...f, kcal: v })} />
          <NumField label="Protein g" value={f.protein} onChange={(v) => setF({ ...f, protein: v })} />
          <NumField label="Carbs g" value={f.carbs} onChange={(v) => setF({ ...f, carbs: v })} />
          <NumField label="Fat g" value={f.fat} onChange={(v) => setF({ ...f, fat: v })} />
          <div className="span2 row">
            <button type="button" className="btn small primary" disabled={!q.trim() || f.kcal === ''}
              onClick={() => add({ name: q.trim(), role, kcal: +f.kcal || 0, protein: +f.protein || 0, carbs: +f.carbs || 0, fat: +f.fat || 0 })}>
              Add to my choices
            </button>
            <button type="button" className="btn small" onClick={() => setManual(false)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}

function PlanPreview({ prefs, targets }: { prefs: PlanPrefs; targets: ReturnType<typeof dailyTargets> }) {
  const day = buildPlan(prefs, targets, 1)[0]
  return (
    <>
      <h2 id="wiz-title" className="wiz-title">Here's a day from your plan</h2>
      <p className="muted small">
        {targets.kcal.toLocaleString()} kcal · P {targets.protein} g · C {targets.carbs} g · F {targets.fat} g a day.
        You get 7 days of different meals, and can shuffle them any time.
      </p>
      <div className="preview-meals">
        {day.meals.map((m, i) => (
          <div key={i} className="preview-meal">
            <div className="slot-title">{m.label} <span className="muted small">{m.kcal} kcal</span></div>
            <div className="small">{m.items.map((it) => `${it.label} ${it.amount}`).join(' · ')}</div>
          </div>
        ))}
      </div>
      <p className="muted small">Day total: {day.kcal.toLocaleString()} kcal · P {day.protein} g · C {day.carbs} g · F {day.fat} g</p>
    </>
  )
}
