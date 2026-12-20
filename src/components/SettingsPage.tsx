import { useRef, useState } from 'react'
import type { AppData, GoalType, Settings } from '../types'
import { ACTIVITY_LEVELS, dailyTargets, DEFAULT_PACE, formatPace, fromDisplayWeight, goalAdjust, PACES, toDisplayWeight, toISODate } from '../utils'
import { TargetBreakdown } from './TargetBreakdown'
import { CalorieWizard } from './CalorieWizard'
import { defaultData, isAppData } from '../store'

type Update = (fn: (d: AppData) => AppData) => void

const GOALS: { id: GoalType; label: string; hint: string }[] = [
  { id: 'lose', label: 'Lose fat', hint: 'Eat less than you burn' },
  { id: 'maintain', label: 'Maintain', hint: 'Eat at maintenance' },
  { id: 'gain', label: 'Build muscle', hint: 'Eat a bit more than you burn' },
  { id: 'custom', label: 'Custom', hint: 'Set your own numbers' },
]

export function SettingsPage({ data, update, replace, onNavigate }: { data: AppData; update: Update; replace: (d: AppData) => void; onNavigate: (tab: string) => void }) {
  const s = data.settings
  const p = s.profile
  const fileRef = useRef<HTMLInputElement>(null)
  const [wizard, setWizard] = useState(false)
  const set = (patch: Partial<Settings>) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } }))
  const setProfile = (patch: Partial<Settings['profile']>) => set({ profile: { ...p, ...patch } })

  const target = dailyTargets(data)
  const macroKcal = target.protein * 4 + target.carbs * 4 + target.fat * 9

  // Switch to fixed numbers, starting from whatever is in effect now.
  const setManual = (patch: Partial<Settings> = {}) =>
    set({ autoTargets: false, calorieTarget: target.kcal, proteinTarget: target.protein, carbsTarget: target.carbs, fatTarget: target.fat, ...patch })

  const exportData = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `fuel-move-backup-${toISODate()}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const importData = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text())
      if (!isAppData(parsed)) throw new Error('bad file')
      if (confirm('Replace all current data with this backup?')) replace(parsed)
    } catch {
      alert('That file is not a Fuel & Move backup.')
    }
  }

  return (
    <div className="stack">
      <section className="card">
        <h2>Your goal</h2>
        <div className="row wizard-cta">
          <button className="btn primary" onClick={() => setWizard(true)}>Calculate my calories</button>
          <span className="muted small">Answer a few quick questions and get your target on the spot.</span>
        </div>
        <div className="goal-grid">
          {GOALS.map((g) => (
            <button key={g.id} className={'goal' + (s.goal === g.id ? ' on' : '')} onClick={() => (g.id === 'custom' ? setManual({ goal: 'custom' }) : set({ goal: g.id, autoTargets: true, pace: g.id !== s.goal && g.id !== 'maintain' ? DEFAULT_PACE[g.id] : s.pace }))}>
              <strong>{g.label}</strong>
              <span className="muted small">{g.hint}</span>
            </button>
          ))}
        </div>
        {(s.goal === 'lose' || s.goal === 'gain') && (
          <label className="field pace">
            <span>How fast?</span>
            <select value={s.pace} onChange={(e) => set({ pace: +e.target.value, autoTargets: true })}>
              {PACES[s.goal].map((o) => {
                const adj = goalAdjust(s.goal, o.kg)
                return <option key={o.kg} value={o.kg}>{o.label}: {formatPace(o.kg, s.weightUnit)} a week ({adj < 0 ? '−' : '+'}{Math.abs(adj)} kcal a day)</option>
              })}
            </select>
          </label>
        )}
      </section>
      {wizard && <CalorieWizard data={data} update={update} onClose={() => setWizard(false)} onPlan={() => onNavigate(s.plan ? 'plan' : 'plan-new')} />}

      <section className="card">
        <h2>Target calculator</h2>
        <p className="muted small">Starts from the Mifflin–St Jeor formula, then corrects itself using the meals and weights you log. Fill this in so the starting point fits you.</p>
        <div className="grid-form">
          <label className="field">
            <span>Sex</span>
            <select value={p.sex} onChange={(e) => setProfile({ sex: e.target.value as 'female' | 'male' })}>
              <option value="female">Female</option>
              <option value="male">Male</option>
            </select>
          </label>
          <label className="field"><span>Age</span><input type="number" value={p.age} onChange={(e) => setProfile({ age: +e.target.value || 0 })} /></label>
          <label className="field"><span>Height (cm)</span><input type="number" value={p.heightCm} onChange={(e) => setProfile({ heightCm: +e.target.value || 0 })} /></label>
          <label className="field">
            <span>Weight ({s.weightUnit})</span>
            <input type="number" step="0.1" value={toDisplayWeight(p.weightKg, s.weightUnit)} onChange={(e) => setProfile({ weightKg: fromDisplayWeight(+e.target.value || 0, s.weightUnit) })} />
          </label>
          <label className="field span2">
            <span>Activity level</span>
            <select value={p.activityFactor} onChange={(e) => setProfile({ activityFactor: +e.target.value })}>
              {ACTIVITY_LEVELS.map((l) => <option key={l.v} value={l.v}>{l.label}: {l.hint}</option>)}
            </select>
          </label>
        </div>
        <div className="suggest">
          <TargetBreakdown data={data} />
        </div>
      </section>

      <section className="card">
        <h2>Daily targets</h2>
        <label className="check">
          <input type="checkbox" checked={s.autoTargets && s.goal !== 'custom'} disabled={s.goal === 'custom'} onChange={(e) => (e.target.checked ? set({ autoTargets: true }) : setManual())} />
          Calculate and adjust these for my goal
        </label>
        <p className="muted small">{s.goal === 'custom' ? 'Pick another goal above to use automatic targets.' : 'Editing calories or macros switches to your own fixed numbers.'}</p>
        <div className="grid-form">
          <label className="field"><span>Calories</span><input type="number" value={target.kcal} onChange={(e) => setManual({ calorieTarget: +e.target.value || 0 })} /></label>
          <label className="field"><span>Protein (g)</span><input type="number" value={target.protein} onChange={(e) => setManual({ proteinTarget: +e.target.value || 0 })} /></label>
          <label className="field"><span>Carbs (g)</span><input type="number" value={target.carbs} onChange={(e) => setManual({ carbsTarget: +e.target.value || 0 })} /></label>
          <label className="field"><span>Fat (g)</span><input type="number" value={target.fat} onChange={(e) => setManual({ fatTarget: +e.target.value || 0 })} /></label>
          <label className="field"><span>Active minutes / week</span><input type="number" value={s.weeklyActiveMinutes} onChange={(e) => set({ weeklyActiveMinutes: +e.target.value || 0 })} /></label>
          <label className="field"><span>Weight unit</span>
            <select value={s.weightUnit} onChange={(e) => set({ weightUnit: e.target.value as 'kg' | 'lb' })}>
              <option value="kg">kg</option><option value="lb">lb</option>
            </select>
          </label>
        </div>
        {Math.abs(macroKcal - target.kcal) > 100 && (
          <p className="small warn">ⓘ Your macros add up to {macroKcal.toLocaleString()} kcal, which is {macroKcal > target.kcal ? 'more' : 'less'} than your calorie target.</p>
        )}
        <label className="check">
          <input type="checkbox" checked={s.addExerciseCalories} onChange={(e) => set({ addExerciseCalories: e.target.checked })} />
          Add exercise calories to my daily budget
        </label>
      </section>

      <section className="card">
        <h2>Your data</h2>
        <p className="muted small">Everything is stored in this browser only. Export a backup now and then, and import it to move to another device.</p>
        <div className="row">
          <button className="btn" onClick={exportData}>Export backup</button>
          <button className="btn" onClick={() => fileRef.current?.click()}>Import backup</button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && importData(e.target.files[0])} />
          <button className="btn danger" onClick={() => confirm('Delete ALL data in this browser? This cannot be undone.') && replace(defaultData())}>Reset everything</button>
        </div>
      </section>
    </div>
  )
}
