import { useState } from 'react'
import type { AppData } from '../types'
import { dailyTargets, formatDay, lastNDays, movingAverage, sumMacros, toDisplayWeight, toISODate } from '../utils'
import { BarChart, Meter, TrendChart } from './Charts'
import { TargetBreakdown } from './TargetBreakdown'
import { CalorieWizard } from './CalorieWizard'

export function Dashboard({ data, update, onNavigate }: { data: AppData; update: (fn: (d: AppData) => AppData) => void; onNavigate: (tab: string) => void }) {
  const [wizard, setWizard] = useState(false)
  const s = data.settings
  const target = dailyTargets(data)
  const today = toISODate()
  const todayMeals = data.meals.filter((m) => m.date === today)
  const eaten = sumMacros(todayMeals)
  const burned = data.activities.filter((a) => a.date === today).reduce((a, b) => a + b.kcal, 0)
  const budget = target.kcal + (s.addExerciseCalories ? burned : 0)
  const remaining = budget - eaten.kcal

  const week = lastNDays(today, 7)
  const weekMinutes = data.activities.filter((a) => week.includes(a.date)).reduce((a, b) => a + b.minutes, 0)

  const days14 = lastNDays(today, 14)
  const kcal14 = days14.map((d) => data.meals.filter((m) => m.date === d).reduce((a, b) => a + b.kcal, 0))
  const loggedDays = kcal14.filter((k) => k > 0)
  const avgKcal = loggedDays.length ? Math.round(loggedDays.reduce((a, b) => a + b, 0) / loggedDays.length) : 0

  // Weight: one value per day (last entry of the day), 30 days.
  const days30 = lastNDays(today, 30)
  const byDay = new Map<string, number>()
  ;[...data.weights].sort((a, b) => a.date.localeCompare(b.date)).forEach((w) => byDay.set(w.date, w.kg))
  const raw = days30.map((d) => (byDay.has(d) ? toDisplayWeight(byDay.get(d)!, s.weightUnit) : null))
  // Trend: carry forward between weigh-ins, then smooth; hide before first weigh-in.
  let last: number | null = null
  const filled = raw.map((v) => (v !== null ? (last = v) : last))
  const firstIdx = filled.findIndex((v) => v !== null)
  const smooth = firstIdx < 0 ? [] : movingAverage(filled.slice(firstIdx) as number[], 7)
  const trend = filled.map((_, i) => (i < firstIdx || firstIdx < 0 ? null : smooth[i - firstIdx]))
  const latestTrend = trend.filter((v) => v !== null).pop() ?? null
  const weekAgoTrend = trend[trend.length - 8] ?? null

  const hasAnything = data.meals.length + data.activities.length + data.weights.length > 0

  return (
    <div className="stack">
      <section className="hero card">
        <div>
          <div className="eyebrow">{formatDay(today, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
          <div className="hero-num">
            {Math.abs(Math.round(remaining)).toLocaleString()}
            <span className="hero-unit"> kcal {remaining >= 0 ? 'left' : 'over'}</span>
          </div>
          <div className="muted">
            {target.kcal.toLocaleString()} target{s.addExerciseCalories && burned > 0 ? ` + ${burned} from exercise` : ''} − {Math.round(eaten.kcal).toLocaleString()} eaten
          </div>
        </div>
        <div className="hero-actions">
          <button className="btn primary" onClick={() => onNavigate('food')}>+ Log meal</button>
          <button className="btn" onClick={() => onNavigate('activity')}>+ Log activity</button>
        </div>
      </section>

      <section className="tiles">
        <Tile label="Eaten today" value={Math.round(eaten.kcal).toLocaleString()} unit="kcal" />
        <Tile label="Burned today" value={burned.toLocaleString()} unit="kcal" />
        <Tile label="Active this week" value={`${weekMinutes}`} unit={`/ ${s.weeklyActiveMinutes} min`} />
        <Tile
          label="Weight trend"
          value={latestTrend === null ? '—' : latestTrend.toFixed(1)}
          unit={s.weightUnit}
          sub={latestTrend !== null && weekAgoTrend !== null ? `${latestTrend - weekAgoTrend >= 0 ? '+' : ''}${(latestTrend - weekAgoTrend).toFixed(1)} vs last week` : undefined}
        />
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Your calorie target</h2>
          <button className={s.autoTargets ? 'link' : 'btn primary small'} onClick={() => setWizard(true)}>{s.autoTargets ? 'Recalculate' : 'Calculate my calories'}</button>
        </div>
        <TargetBreakdown data={data} />
        <button className="link plan-link" onClick={() => onNavigate(s.plan ? 'plan' : 'plan-new')}>{s.plan ? 'See my meal plan →' : 'Build a meal plan for this target →'}</button>
      </section>
      {wizard && <CalorieWizard data={data} update={update} onClose={() => setWizard(false)} onPlan={() => onNavigate(s.plan ? 'plan' : 'plan-new')} />}

      <section className="card">
        <h2>Today's macros</h2>
        <Meter label="Protein" value={eaten.protein} target={target.protein} unit="g" />
        <Meter label="Carbs" value={eaten.carbs} target={target.carbs} unit="g" />
        <Meter label="Fat" value={eaten.fat} target={target.fat} unit="g" />
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Calories, last 14 days</h2>
          {avgKcal > 0 && <span className="muted">avg {avgKcal.toLocaleString()} kcal on logged days</span>}
        </div>
        <BarChart
          ariaLabel="Calories eaten per day over the last 14 days"
          labels={days14.map((d) => formatDay(d, { day: 'numeric' }))}
          titles={days14.map((d) => formatDay(d))}
          values={kcal14}
          target={target.kcal}
          unit="kcal"
        />
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Weight, last 30 days</h2>
          <button className="link" onClick={() => onNavigate('body')}>Log weight →</button>
        </div>
        <TrendChart
          ariaLabel="Daily weight and 7-day average over the last 30 days"
          labels={days30.map((d) => formatDay(d, { day: 'numeric', month: 'short' }))}
          titles={days30.map((d) => formatDay(d))}
          values={raw}
          trend={trend}
          unit={s.weightUnit}
        />
      </section>

      {!hasAnything && (
        <section className="card callout">
          <strong>Start here:</strong> <button className="link" onClick={() => setWizard(true)}>calculate your calories</button>, then log your first meal
          in <button className="link" onClick={() => onNavigate('food')}>Food</button>.
        </section>
      )}
    </div>
  )
}

function Tile({ label, value, unit, sub }: { label: string; value: string; unit: string; sub?: string }) {
  return (
    <div className="tile card">
      <div className="tile-label">{label}</div>
      <div className="tile-value">
        {value} <span className="tile-unit">{unit}</span>
      </div>
      {sub && <div className="tile-sub">{sub}</div>}
    </div>
  )
}
