import type { AppData } from '../types'
import { adaptiveMaintenance, dailyTargets, GOAL_ADJUST, MIN_KCAL, MIN_LOGGED_DAYS, MIN_WEIGH_INS, MIN_WEIGHT_SPAN } from '../utils'

const GOAL_TEXT = { lose: 'to lose fat', maintain: 'to maintain', gain: 'to build muscle' }

/** Explains where today's calorie target comes from. */
export function TargetBreakdown({ data }: { data: AppData }) {
  const s = data.settings
  const target = dailyTargets(data)
  if (!s.autoTargets || s.goal === 'custom') {
    return <p className="muted small flush">Fixed at {target.kcal.toLocaleString()} kcal. Pick lose, maintain or build under Goals to have it calculated and adjusted for you.</p>
  }

  const m = adaptiveMaintenance(data)
  const adjust = GOAL_ADJUST[s.goal]
  return (
    <>
      <div>
        {m.kcal.toLocaleString()} maintenance {adjust !== 0 && `${adjust < 0 ? '−' : '+'} ${Math.abs(adjust)} `}{GOAL_TEXT[s.goal]} → <strong>{target.kcal.toLocaleString()} kcal/day</strong>
      </div>
      {m.kcal + adjust < MIN_KCAL && <p className="small warn flush">ⓘ Held at the {MIN_KCAL.toLocaleString()} kcal minimum.</p>}
      <p className="muted small flush">
        {m.measured !== null
          ? `Adjusted from ${m.loggedDays} logged days and your weight trend (formula alone: ${m.formula.toLocaleString()} kcal maintenance). New logs are taken into account every Monday.`
          : `Based on your profile for now. It adjusts to your results once the last 4 full weeks (Monday to Sunday) include ${MIN_LOGGED_DAYS} fully logged days (now ${m.loggedDays}) and ${MIN_WEIGH_INS} weigh-ins (now ${m.weighIns}) covering at least ${MIN_WEIGHT_SPAN} days.`}
      </p>
    </>
  )
}
