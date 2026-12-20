import type { AppData, DietType, GoalType, Macros, Profile } from './types'

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

/** Local calendar date as YYYY-MM-DD (not UTC, so late-evening logs land on the right day). */
export function toISODate(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  return toISODate(new Date(y, m - 1, d + n))
}

/** The last `n` dates ending at `end`, oldest first. */
export function lastNDays(end: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(end, i - (n - 1)))
}

export function formatDay(iso: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, opts)
}

export const round = (n: number, dp = 0) => {
  const f = 10 ** dp
  return Math.round(n * f) / f
}

export function sumMacros(items: Macros[]): Macros {
  return items.reduce(
    (a, b) => ({
      kcal: a.kcal + b.kcal,
      protein: a.protein + b.protein,
      carbs: a.carbs + b.carbs,
      fat: a.fat + b.fat,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  )
}

export const KG_PER_LB = 0.45359237
export const toDisplayWeight = (kg: number, unit: 'kg' | 'lb') =>
  unit === 'kg' ? round(kg, 1) : round(kg / KG_PER_LB, 1)
export const fromDisplayWeight = (v: number, unit: 'kg' | 'lb') =>
  unit === 'kg' ? v : v * KG_PER_LB

/** Mifflin–St Jeor resting energy, times an activity factor. */
export function estimateMaintenance(p: Profile): number {
  const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : -161)
  return Math.round(bmr * p.activityFactor)
}

const KCAL_PER_KG = 7700 // approximate energy in 1 kg of body weight change

export const ACTIVITY_LEVELS = [
  { v: 1.2, label: 'Mostly sitting', hint: 'Desk job, little or no exercise' },
  { v: 1.375, label: 'Lightly active', hint: '1–3 workouts a week, or on your feet part of the day' },
  { v: 1.55, label: 'Moderately active', hint: '3–5 workouts a week' },
  { v: 1.725, label: 'Very active', hint: '6–7 workouts a week' },
  { v: 1.9, label: 'Extremely active', hint: 'Physical job plus training, or athlete' },
]

export const PACES: Record<'lose' | 'gain', { kg: number; label: string; hint: string }[]> = {
  lose: [
    { kg: 0.25, label: 'Gentle', hint: 'Easiest to stick to' },
    { kg: 0.5, label: 'Steady', hint: 'Recommended for most people' },
    { kg: 0.75, label: 'Faster', hint: 'You will feel hungrier' },
    { kg: 1, label: 'Aggressive', hint: 'Only if you have a lot to lose; hard to sustain' },
  ],
  gain: [
    { kg: 0.1, label: 'Slow', hint: 'Leanest gain' },
    { kg: 0.25, label: 'Steady', hint: 'Recommended for most people' },
    { kg: 0.5, label: 'Faster', hint: 'More of the gain will be fat' },
  ],
}
export const DEFAULT_PACE = { lose: 0.5, gain: 0.25 }

export const formatPace = (kg: number, unit: 'kg' | 'lb') => (unit === 'kg' ? `${kg} kg` : `${round(kg / KG_PER_LB, 1)} lb`)

/** Daily calories above or below maintenance needed to change weight at `pace` kg a week. */
export function goalAdjust(goal: GoalType, pace: number): number {
  if (goal !== 'lose' && goal !== 'gain') return 0
  const kcal = Math.round((pace * KCAL_PER_KG) / 7 / 10) * 10
  return goal === 'lose' ? -kcal : kcal
}

export const MIN_KCAL = 1200

/**
 * Suggested daily targets. Protein scales with body weight; the diet type sets how the rest
 * splits between carbs and fat (balanced: fat ~28% of energy, carbs fill the rest).
 */
export function suggestTargets(p: Profile, goal: Exclude<GoalType, 'custom'>, pace: number, maintenance = estimateMaintenance(p), diet: DietType = 'balanced'): Macros {
  const kcal = Math.round(Math.max(MIN_KCAL, maintenance + goalAdjust(goal, pace)) / 10) * 10
  const perKg = diet === 'high-protein' ? 2.2 : diet === 'low-carb' ? 2 : goal === 'maintain' ? 1.6 : 1.8
  const protein = Math.round(p.weightKg * perKg)
  if (diet === 'keto' || diet === 'low-carb') {
    const carbs = diet === 'keto' ? 25 : Math.round((kcal * 0.2) / 4)
    return { kcal, protein, carbs, fat: Math.max(0, Math.round((kcal - protein * 4 - carbs * 4) / 9)) }
  }
  const fat = Math.round((kcal * (diet === 'mediterranean' ? 0.35 : diet === 'high-protein' ? 0.25 : 0.28)) / 9)
  return { kcal, protein, carbs: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)), fat }
}

/** Simple trailing moving average over the last `window` points (smooths daily weight noise). */
export function movingAverage(values: number[], window = 7): number[] {
  return values.map((_, i) => {
    const slice = values.slice(Math.max(0, i - window + 1), i + 1)
    return slice.reduce((a, b) => a + b, 0) / slice.length
  })
}

export const MIN_LOGGED_DAYS = 10
export const MIN_WEIGH_INS = 4
export const MIN_WEIGHT_SPAN = 14

export interface MaintenanceEstimate {
  kcal: number
  formula: number
  measured: number | null // null until there is enough logged data
  loggedDays: number
  weighIns: number
}

/**
 * Maintenance from the formula, corrected by what actually happened:
 * average intake minus the energy stored (or plus the energy lost) as body weight.
 * Uses the 4 full weeks ending last Sunday, so new logs move targets once a week rather than daily.
 */
export function adaptiveMaintenance(data: AppData, today = toISODate()): MaintenanceEstimate {
  const { profile, addExerciseCalories } = data.settings
  const formula = estimateMaintenance(profile)
  const [y, m, d] = today.split('-').map(Number)
  const window = lastNDays(addDays(today, -(new Date(y, m - 1, d).getDay() || 7)), 28)

  const points = window.flatMap((date, x) => {
    const w = data.weights.find((e) => e.date === date)
    return w ? [{ x, kg: w.kg }] : []
  })
  const first = points[0]?.x ?? 0
  const last = points[points.length - 1]?.x ?? 0

  // Only count intake while weight was being tracked. Very low days are almost always half-logged.
  const period = points.length ? window.slice(first, last + 1) : window
  const intake = period
    .map((date) => sumMacros(data.meals.filter((e) => e.date === date)).kcal)
    .filter((kcal) => kcal > 0 && kcal >= formula * 0.4)

  const result = { formula, loggedDays: intake.length, weighIns: points.length }
  if (intake.length < MIN_LOGGED_DAYS || points.length < MIN_WEIGH_INS || period.length < MIN_WEIGHT_SPAN) {
    return { ...result, kcal: formula, measured: null }
  }

  // Least-squares slope is steadier than comparing the first and last weigh-in.
  const mx = points.reduce((a, b) => a + b.x, 0) / points.length
  const my = points.reduce((a, b) => a + b.kg, 0) / points.length
  const slope = points.reduce((a, b) => a + (b.x - mx) * (b.kg - my), 0) / points.reduce((a, b) => a + (b.x - mx) ** 2, 0)

  // If exercise is added to the budget separately, leave it out here so it isn't counted twice.
  const exercise = addExerciseCalories
    ? data.activities.filter((a) => period.includes(a.date)).reduce((a, b) => a + b.kcal, 0) / period.length
    : 0
  const raw = intake.reduce((a, b) => a + b, 0) / intake.length - slope * KCAL_PER_KG - exercise
  const measured = Math.round(Math.min(formula * 1.25, Math.max(formula * 0.75, raw)))
  // Lean on the logs more as they fill up; fully trusted from 3 weeks of logged days.
  const trust = Math.min(1, intake.length / 21)
  return { ...result, measured, kcal: Math.round(formula + (measured - formula) * trust) }
}

/** The targets in effect today: calculated when autoTargets is on, otherwise the saved numbers. */
export function dailyTargets(data: AppData): Macros {
  const s = data.settings
  if (s.autoTargets && s.goal !== 'custom') return suggestTargets(s.profile, s.goal, s.pace, adaptiveMaintenance(data).kcal, s.plan?.diet)
  return { kcal: s.calorieTarget, protein: s.proteinTarget, carbs: s.carbsTarget, fat: s.fatTarget }
}
