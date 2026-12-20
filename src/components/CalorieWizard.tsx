import { useEffect, useState } from 'react'
import type { AppData, GoalType, Settings, Sex } from '../types'
import { ACTIVITY_LEVELS, dailyTargets, DEFAULT_PACE, formatPace, fromDisplayWeight, goalAdjust, PACES, round, toDisplayWeight } from '../utils'
import { TargetBreakdown } from './TargetBreakdown'

type Goal = Exclude<GoalType, 'custom'>
type Step = 'sex' | 'age' | 'height' | 'weight' | 'activity' | 'goal' | 'pace' | 'result'
interface Answers { sex: Sex; age: string; height: string; weight: string; activity: number; goal: Goal; pace: number }

const stepsFor = (a: Answers): Step[] =>
  ['sex', 'age', 'height', 'weight', 'activity', 'goal', ...(a.goal === 'maintain' ? [] : ['pace' as const]), 'result']

/** Asks a few questions, one at a time, and works out a calorie target on the spot. */
export function CalorieWizard({ data, update, onClose }: { data: AppData; update: (fn: (d: AppData) => AppData) => void; onClose: () => void }) {
  const s = data.settings
  const unit = s.weightUnit
  const [step, setStep] = useState<Step>('sex')
  const [showError, setShowError] = useState(false)
  const [a, setA] = useState<Answers>({
    sex: s.profile.sex,
    age: String(s.profile.age),
    height: String(s.profile.heightCm),
    weight: String(toDisplayWeight(s.profile.weightKg, unit)),
    activity: s.profile.activityFactor,
    goal: s.goal === 'custom' ? 'maintain' : s.goal,
    pace: s.pace,
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const steps = stepsFor(a)
  const i = steps.indexOf(step)
  const kg = fromDisplayWeight(+a.weight, unit)
  const bmi = kg / (+a.height / 100) ** 2
  const underweight = bmi > 0 && bmi < 18.5

  const error =
    step === 'age' && !(+a.age >= 18 && +a.age <= 100) ? 'This calculator is made for adults, so enter an age from 18 to 100.'
    : step === 'height' && !(+a.height >= 120 && +a.height <= 230) ? 'Enter your height in centimetres, between 120 and 230.'
    : step === 'weight' && !(kg >= 35 && kg <= 300) ? `Enter your weight in ${unit}.`
    : null

  const next = (e?: React.FormEvent) => {
    e?.preventDefault()
    if (error) return setShowError(true)
    setShowError(false)
    setStep(steps[i + 1])
  }
  const back = () => {
    setShowError(false)
    setStep(steps[i - 1])
  }
  // Picking an option answers the question and moves on.
  const choose = (patch: Partial<Answers>) => {
    const nextA = { ...a, ...patch }
    if (patch.goal && patch.goal !== 'maintain' && !PACES[patch.goal].some((p) => p.kg === nextA.pace)) nextA.pace = DEFAULT_PACE[patch.goal]
    const nextSteps = stepsFor(nextA)
    setA(nextA)
    setStep(nextSteps[nextSteps.indexOf(step) + 1])
  }

  const draft: Settings = {
    ...s,
    goal: a.goal,
    pace: a.pace,
    autoTargets: true,
    profile: { sex: a.sex, age: +a.age, heightCm: +a.height, weightKg: round(kg, 1), activityFactor: a.activity },
  }
  const draftData = { ...data, settings: draft }
  const target = dailyTargets(draftData)

  const save = () => {
    update((d) => ({ ...d, settings: { ...d.settings, goal: draft.goal, pace: draft.pace, autoTargets: true, profile: draft.profile } }))
    onClose()
  }

  return (
    <div className="modal-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal card" role="dialog" aria-modal="true" aria-labelledby="wiz-title" onSubmit={next}>
        <div className="card-head">
          <span className="muted small">{step === 'result' ? 'Your result' : `Question ${i + 1} of ${steps.length - 1}`}</span>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>✕</button>
        </div>
        <div className="meter-track"><div className="meter-fill" style={{ width: `${(i / (steps.length - 1)) * 100}%` }} /></div>

        {step === 'sex' && (
          <Question title="What's your sex?" hint="Men and women burn energy at different rates, so the formula needs it.">
            <Options value={a.sex} onPick={(sex) => choose({ sex })} items={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }]} />
          </Question>
        )}
        {step === 'age' && (
          <Question title="How old are you?" hint="We burn a little less energy each decade.">
            <NumberAnswer value={a.age} suffix="years" onChange={(age) => setA({ ...a, age })} />
          </Question>
        )}
        {step === 'height' && (
          <Question title="How tall are you?">
            <NumberAnswer value={a.height} suffix="cm" onChange={(height) => setA({ ...a, height })} />
          </Question>
        )}
        {step === 'weight' && (
          <Question title="What do you weigh right now?" hint="Morning weight is the most consistent.">
            <NumberAnswer value={a.weight} suffix={unit} step="0.1" onChange={(weight) => setA({ ...a, weight })} />
          </Question>
        )}
        {step === 'activity' && (
          <Question title="How active are you on a normal week?" hint="Count both your job and your workouts.">
            <Options value={a.activity} onPick={(activity) => choose({ activity })} items={ACTIVITY_LEVELS.map((l) => ({ value: l.v, label: l.label, hint: l.hint }))} />
          </Question>
        )}
        {step === 'goal' && (
          <Question title="What's your goal?">
            <Options
              value={a.goal}
              onPick={(goal) => choose({ goal })}
              items={[
                { value: 'lose', label: 'Lose fat', hint: underweight ? `Not offered: your BMI is ${bmi.toFixed(1)}, below the healthy range. Talk to a doctor before losing weight.` : 'Eat less than you burn', disabled: underweight },
                { value: 'maintain', label: 'Maintain my weight', hint: 'Eat what you burn' },
                { value: 'gain', label: 'Build muscle', hint: 'Eat a bit more than you burn, and train' },
              ]}
            />
          </Question>
        )}
        {step === 'pace' && a.goal !== 'maintain' && (
          <Question title={a.goal === 'lose' ? 'How fast do you want to lose weight?' : 'How fast do you want to gain weight?'} hint="Slower is easier to stick to.">
            <Options
              value={a.pace}
              onPick={(pace) => choose({ pace })}
              items={PACES[a.goal].map((p) => {
                const adj = goalAdjust(a.goal, p.kg)
                return { value: p.kg, label: `${p.label}: ${formatPace(p.kg, unit)} a week`, hint: `${p.hint} · ${adj < 0 ? '−' : '+'}${Math.abs(adj)} kcal a day` }
              })}
            />
          </Question>
        )}
        {step === 'result' && (
          <>
            <h2 id="wiz-title" className="wiz-title">Your daily target</h2>
            <div className="result-num">{target.kcal.toLocaleString()} <span className="hero-unit">kcal a day</span></div>
            <p className="muted">Protein {target.protein} g · Carbs {target.carbs} g · Fat {target.fat} g</p>
            <div className="suggest"><TargetBreakdown data={draftData} /></div>
          </>
        )}

        {showError && error && <p className="small warn">{error}</p>}
        <div className="row wiz-nav">
          {i > 0 && <button type="button" className="btn" onClick={back}>Back</button>}
          {step === 'result'
            ? <button type="button" className="btn primary" onClick={save}>Use this target</button>
            : <button type="submit" className="btn primary">Next</button>}
        </div>
      </form>
    </div>
  )
}

function Question({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <>
      <h2 id="wiz-title" className="wiz-title">{title}</h2>
      {hint && <p className="muted small">{hint}</p>}
      {children}
    </>
  )
}

function Options<T extends string | number>({ items, value, onPick }: { items: { value: T; label: string; hint?: string; disabled?: boolean }[]; value: T; onPick: (v: T) => void }) {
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

function NumberAnswer({ value, suffix, step = '1', onChange }: { value: string; suffix: string; step?: string; onChange: (v: string) => void }) {
  return (
    <label className="big-answer">
      <input type="number" inputMode="decimal" step={step} min={0} value={value} autoFocus onFocus={(e) => e.target.select()} onChange={(e) => onChange(e.target.value)} />
      <span>{suffix}</span>
    </label>
  )
}
