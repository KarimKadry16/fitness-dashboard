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

export type DietType = 'balanced' | 'high-protein' | 'mediterranean' | 'low-carb' | 'keto'
export type Allergen = 'gluten' | 'dairy' | 'egg' | 'peanut' | 'treenut' | 'soy' | 'fish' | 'shellfish' | 'sesame'
export type PlanRole = 'protein' | 'carb' | 'fat'

/** A food added by hand in the plan questions. Values per 100 g. */
export interface CustomIngredient extends Macros {
  name: string
  role: PlanRole
}

/** Answers to the nutrition-plan questions. The plan itself is rebuilt from these and the current targets. */
export interface PlanPrefs {
  style: 'everything' | 'pescatarian' | 'vegetarian' | 'vegan'
  diet: DietType
  allergies: Allergen[]
  avoid: string // free text, comma separated
  picks: Record<PlanRole, string[]> // chosen built-in foods; empty means "any"
  custom: CustomIngredient[]
  mealsPerDay: 3 | 4 | 5 | 6
  seed: number // changes when the plan is shuffled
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
  plan: PlanPrefs | null
}

export interface AppData {
  version: 1
  settings: Settings
  foods: Food[]
  meals: MealEntry[]
  activities: Activity[]
  weights: WeightEntry[]
}
