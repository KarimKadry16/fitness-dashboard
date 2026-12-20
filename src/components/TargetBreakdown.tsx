import type { AppData } from '../types'
import { adaptiveMaintenance, dailyTargets, formatPace, goalAdjust, MIN_KCAL, MIN_LOGGED_DAYS, MIN_WEIGH_INS, MIN_WEIGHT_SPAN } from '../utils'

/** Explains where the calorie target comes from. */
export function TargetBreakdown({ data }: { data: AppData }) {
  const s = data.settings
  const target = dailyTargets(data)
  if (!s.autoTargets || s.goal === 'custom') {
    return <p className="muted small flush">You set {target.kcal.toLocaleString()} kcal yourself. Answer the questions to have it calculated for your goal.</p>
  }

  const m = adaptiveMaintenance(data)
  const adjust = goalAdjust(s.goal, s.pace)
  const why = s.goal === 'maintain' ? 'to maintain' : `to ${s.goal === 'lose' ? 'lose' : 'gain'} ${formatPace(s.pace, s.weightUnit)} a week`
  return (
    <>
      <div>
        {m.kcal.toLocaleString()} maintenance {adjust !== 0 && `${adjust < 0 ? '−' : '+'} ${Math.abs(adjust)} `}{why} → <strong>{target.kcal.toLocaleString()} kcal a day</strong>
      </div>
      {m.kcal + adjust < MIN_KCAL && <p className="small warn flush">ⓘ Held at the {MIN_KCAL.toLocaleString()} kcal minimum. Eating less than this is not recommended without medical supervision.</p>}
      <p className="muted small flush">
        {m.measured !== null
          ? `Fine-tuned from ${m.loggedDays} logged days and your weight trend (formula alone: ${m.formula.toLocaleString()} kcal maintenance). New logs are taken into account every Monday.`
          : `Calculated from your answers. Once the last 4 full weeks (Monday to Sunday) include ${MIN_LOGGED_DAYS} fully logged days (now ${m.loggedDays}) and ${MIN_WEIGH_INS} weigh-ins (now ${m.weighIns}) covering at least ${MIN_WEIGHT_SPAN} days, it fine-tunes itself from your results.`}
      </p>
    </>
  )
}
