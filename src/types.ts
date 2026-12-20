export type GoalType = 'lose' | 'maintain' | 'gain' | 'custom'
export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack'
export type Sex = 'female' | 'male'

export interface Macros {
  kcal: number
  protein: number
  carbs: number
  fat: number
}

/** A food or meal you saved to your own library. Values are per serving. */
export interface Food extends Macros {
  id: string
  name: string
  serving: string // e.g. "1 bowl", "100 g"
  tags: string[] // your own labels: "high-protein", "veggie", "go-to breakfast"…
  favorite: boolean
}

/** A logged meal. Values are copied in, so editing a food later never rewrites history. */
export interface MealEntry extends Macros {
  id: string
  date: string // YYYY-MM-DD
  slot: MealSlot
  name: string
  servings: number
  foodId?: string
}

export interface Activity {
  id: string
  date: string
  type: string
  minutes: number
  kcal: number
  intensity: 'easy' | 'moderate' | 'hard'
  notes: string
}

export interface WeightEntry {
  id: string
  date: string
  kg: number
}

export interface Profile {
  sex: Sex
  age: number
  heightCm: number
  weightKg: number
  activityFactor: number // 1.2 … 1.9
}

export interface Settings {
  name: string
  goal: GoalType
  pace: number // kg per week to lose or gain
  autoTargets: boolean // calculate targets from goal, profile and logs; the *Target fields below apply when off
  calorieTarget: number
  proteinTarget: number
  carbsTarget: number
  fatTarget: number
  weeklyActiveMinutes: number
  addExerciseCalories: boolean // "eat back" exercise calories
  weightUnit: 'kg' | 'lb'
  profile: Profile
}

export interface AppData {
  version: 1
  settings: Settings
  foods: Food[]
  meals: MealEntry[]
  activities: Activity[]
  weights: WeightEntry[]
}
