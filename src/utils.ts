import type { GoalType, Macros, Profile } from './types'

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

export const GOAL_ADJUST: Record<Exclude<GoalType, 'custom'>, number> = {
  lose: -500,
  maintain: 0,
  gain: 300,
}

/** Suggested daily targets for a goal. Protein scales with body weight; fat ~28% of energy; carbs fill the rest. */
export function suggestTargets(p: Profile, goal: Exclude<GoalType, 'custom'>) {
  const kcal = Math.max(1200, estimateMaintenance(p) + GOAL_ADJUST[goal])
  const proteinPerKg = goal === 'maintain' ? 1.6 : 1.8
  const protein = Math.round(p.weightKg * proteinPerKg)
  const fat = Math.round((kcal * 0.28) / 9)
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4))
  return { kcal: Math.round(kcal / 10) * 10, protein, carbs, fat }
}

/** Simple trailing moving average over the last `window` points (smooths daily weight noise). */
export function movingAverage(values: number[], window = 7): number[] {
  return values.map((_, i) => {
    const slice = values.slice(Math.max(0, i - window + 1), i + 1)
    return slice.reduce((a, b) => a + b, 0) / slice.length
  })
}
