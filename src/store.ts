import { useCallback, useEffect, useState } from 'react'
import type { AppData } from './types'
import { uid } from './utils'

const KEY = 'fuel-move:v1'

export const defaultData = (): AppData => ({
  version: 1,
  settings: {
    name: '',
    goal: 'maintain',
    pace: 0.5,
    autoTargets: false,
    calorieTarget: 2200,
    proteinTarget: 130,
    carbsTarget: 250,
    fatTarget: 70,
    weeklyActiveMinutes: 150,
    addExerciseCalories: false,
    weightUnit: 'kg',
    profile: { sex: 'female', age: 30, heightCm: 170, weightKg: 70, activityFactor: 1.375 },
    plan: null,
  },
  foods: [
    { id: uid(), name: 'Greek yogurt & berries', serving: '1 bowl', kcal: 220, protein: 20, carbs: 24, fat: 4, tags: ['breakfast', 'high-protein'], favorite: true },
    { id: uid(), name: 'Oats with banana', serving: '1 bowl', kcal: 350, protein: 11, carbs: 62, fat: 7, tags: ['breakfast'], favorite: false },
    { id: uid(), name: 'Chicken, rice & veg', serving: '1 plate', kcal: 560, protein: 45, carbs: 60, fat: 14, tags: ['lunch', 'high-protein'], favorite: true },
    { id: uid(), name: 'Lentil curry', serving: '1 portion', kcal: 430, protein: 22, carbs: 58, fat: 11, tags: ['dinner', 'veggie'], favorite: false },
    { id: uid(), name: 'Apple', serving: '1 medium', kcal: 95, protein: 0, carbs: 25, fat: 0, tags: ['snack'], favorite: false },
  ],
  meals: [],
  activities: [],
  weights: [],
})

function load(): AppData {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return defaultData()
    const parsed = JSON.parse(raw) as AppData
    const base = defaultData()
    // Merge so new settings fields added in later versions get defaults.
    return {
      ...base,
      ...parsed,
      settings: { ...base.settings, ...parsed.settings, profile: { ...base.settings.profile, ...parsed.settings?.profile } },
    }
  } catch {
    return defaultData()
  }
}

/** All app state lives in one object, saved to this browser's localStorage on every change. */
export function useAppData() {
  const [data, setData] = useState<AppData>(load)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data))
    } catch {
      /* storage full or blocked — data stays in memory for this visit */
    }
  }, [data])

  const update = useCallback((fn: (d: AppData) => AppData) => setData((d) => fn(d)), [])
  const replace = useCallback((d: AppData) => setData(d), [])

  return { data, update, replace }
}

export function isAppData(x: unknown): x is AppData {
  const d = x as AppData
  return !!d && d.version === 1 && Array.isArray(d.foods) && Array.isArray(d.meals) && Array.isArray(d.activities) && Array.isArray(d.weights) && !!d.settings
}
