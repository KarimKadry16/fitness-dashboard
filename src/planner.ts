import { FOOD_DB, type DbFood } from './foodDatabase'
import type { Allergen, CustomIngredient, Macros, MealSlot, PlanPrefs, PlanRole } from './types'
import { round, sumMacros } from './utils'

/**
 * Builds a 7-day meal plan from the food database that matches the daily targets.
 * Each meal gets one protein, carb and fat food (plus vegetables or fruit), and portions
 * are solved so the meal's protein, carbs and fat land as close to its share as possible.
 */

type Animal = 'meat' | 'fish' | 'dairy' | 'egg' | null
type Kind = 'breakfast' | 'main' | 'snack'
export type Role = PlanRole | 'veg' | 'fruit'

export interface PoolItem {
  id: string
  label: string
  role: Role
  food: DbFood
  animal: Animal
  allergens: Allergen[]
  kinds: Kind[]
  max: number // largest portion in g/ml
  step: number // portions are multiples of this (whole eggs, slices of bread…)
}

export const ALLERGENS: { id: Allergen; label: string }[] = [
  { id: 'gluten', label: 'Gluten' },
  { id: 'dairy', label: 'Milk / lactose' },
  { id: 'egg', label: 'Eggs' },
  { id: 'peanut', label: 'Peanuts' },
  { id: 'treenut', label: 'Tree nuts' },
  { id: 'soy', label: 'Soy' },
  { id: 'fish', label: 'Fish' },
  { id: 'shellfish', label: 'Shellfish' },
  { id: 'sesame', label: 'Sesame' },
]

export const STYLES: { id: PlanPrefs['style']; label: string; hint: string }[] = [
  { id: 'everything', label: 'I eat everything', hint: 'Meat, fish, dairy and eggs' },
  { id: 'pescatarian', label: 'Pescatarian', hint: 'Fish and seafood, but no meat' },
  { id: 'vegetarian', label: 'Vegetarian', hint: 'No meat or fish; dairy and eggs are fine' },
  { id: 'vegan', label: 'Vegan', hint: 'Plants only' },
]

export const DIETS: { id: PlanPrefs['diet']; label: string; hint: string }[] = [
  { id: 'balanced', label: 'Balanced', hint: 'Protein, carbs and fat in moderate amounts' },
  { id: 'high-protein', label: 'High protein', hint: 'Extra protein to keep or build muscle; good with training' },
  { id: 'mediterranean', label: 'Mediterranean', hint: 'More healthy fats from olive oil, fish and nuts' },
  { id: 'low-carb', label: 'Low carb', hint: 'About 20% of calories from carbs' },
  { id: 'keto', label: 'Keto', hint: 'Very low carb (about 25 g a day), high fat. Ask a doctor first if you take diabetes medication.' },
]

const B: Kind = 'breakfast'
const M: Kind = 'main'
const S: Kind = 'snack'
const ALL: Kind[] = [B, M, S]
const D: Allergen = 'dairy'

// [label, database name, animal, allergens, meals it suits, max portion, step]
type Def = [string, string, Animal, Allergen[], Kind[], number, number?]
const DEFS: Record<Role, Def[]> = {
  protein: [
    ['Chicken breast', 'Chicken breast, cooked', 'meat', [], [M], 250],
    ['Turkey breast', 'Turkey breast, cooked', 'meat', [], [M], 250],
    ['Lean beef mince', 'Beef mince, lean (5% fat), cooked', 'meat', [], [M], 250],
    ['Beef steak', 'Beef steak, cooked', 'meat', [], [M], 250],
    ['Pork tenderloin', 'Pork tenderloin, cooked', 'meat', [], [M], 250],
    ['Salmon', 'Salmon, cooked', 'fish', ['fish'], [M], 250],
    ['Tuna (canned)', 'Tuna, canned in water', 'fish', ['fish'], [M], 200],
    ['Cod', 'Cod, cooked', 'fish', ['fish'], [M], 300],
    ['Shrimp', 'Shrimp, cooked', 'fish', ['shellfish'], [M], 250],
    ['Smoked salmon', 'Smoked salmon', 'fish', ['fish'], [B], 150],
    ['Eggs', 'Egg', 'egg', ['egg'], [B, M], 200, 50],
    ['Greek yogurt', 'Greek yogurt, 0% fat', 'dairy', [D], [B, S], 400],
    ['Skyr', 'Skyr', 'dairy', [D], [B, S], 400],
    ['Cottage cheese', 'Cottage cheese', 'dairy', [D], [B, S], 300],
    ['Quark', 'Quark, low fat', 'dairy', [D], [B, S], 300],
    ['Whey protein shake', 'Protein shake (whey with water)', 'dairy', [D], [B, S], 600],
    ['Tofu', 'Tofu, firm', null, ['soy'], [B, M], 300],
    ['Tempeh', 'Tempeh', null, ['soy'], [M], 250],
    ['Lentils', 'Lentils, cooked', null, [], [M], 350],
    ['Chickpeas', 'Chickpeas, cooked', null, [], [M], 300],
    ['Black beans', 'Black beans, cooked', null, [], [M], 300],
    ['Edamame', 'Edamame', null, ['soy'], [M, S], 250],
  ],
  carb: [
    ['Oats', 'Oats, dry', null, ['gluten'], [B], 120],
    ['Wholemeal bread', 'Wholemeal bread', null, ['gluten'], [B, M], 128, 32],
    ['Rye bread', 'Rye bread', null, ['gluten'], [B, M], 128, 32],
    ['Sourdough bread', 'Sourdough bread', null, ['gluten'], [B, M], 150, 50],
    ['Muesli', 'Muesli', null, ['gluten', 'treenut'], [B], 120],
    ['Rice cakes', 'Rice cakes', null, [], [B, S], 45, 9],
    ['White rice', 'White rice, cooked', null, [], [M], 400],
    ['Brown rice', 'Brown rice, cooked', null, [], [M], 400],
    ['Basmati rice', 'Basmati rice, cooked', null, [], [M], 400],
    ['Pasta', 'Pasta, cooked', null, ['gluten'], [M], 400],
    ['Wholewheat pasta', 'Wholewheat pasta, cooked', null, ['gluten'], [M], 400],
    ['Quinoa', 'Quinoa, cooked', null, [], [M], 400],
    ['Couscous', 'Couscous, cooked', null, ['gluten'], [M], 400],
    ['Bulgur', 'Bulgur, cooked', null, ['gluten'], [M], 400],
    ['Potatoes', 'Potato, boiled', null, [], [M], 500],
    ['Sweet potato', 'Sweet potato, baked', null, [], [M], 450],
    ['Tortilla wraps', 'Flour tortilla wrap', null, ['gluten'], [M], 186, 62],
    ['Rice noodles', 'Rice noodles, cooked', null, [], [M], 400],
  ],
  fat: [
    ['Olive oil', 'Olive oil', null, [], [M], 30],
    ['Avocado', 'Avocado', null, [], ALL, 150],
    ['Almonds', 'Almonds', null, ['treenut'], [B, S], 50],
    ['Walnuts', 'Walnuts', null, ['treenut'], [B, S], 50],
    ['Cashews', 'Cashews', null, ['treenut'], [B, S], 50],
    ['Peanut butter', 'Peanut butter', null, ['peanut'], [B, S], 40],
    ['Almond butter', 'Almond butter', null, ['treenut'], [B, S], 40],
    ['Chia seeds', 'Chia seeds', null, [], [B, S], 30],
    ['Pumpkin seeds', 'Pumpkin seeds', null, [], ALL, 40],
    ['Sunflower seeds', 'Sunflower seeds', null, [], ALL, 40],
    ['Feta', 'Feta', 'dairy', [D], [M], 80],
    ['Cheddar', 'Cheddar', 'dairy', [D], [B, M], 60],
    ['Mozzarella', 'Mozzarella', 'dairy', [D], [M], 125],
    ['Parmesan', 'Parmesan', 'dairy', [D], [M], 25],
    ['Butter', 'Butter', 'dairy', [D], [B], 20],
    ['Hummus', 'Hummus', null, ['sesame'], [M, S], 100],
    ['Olives', 'Olives', null, [], [M], 80],
    ['Dark chocolate', 'Dark chocolate (70%)', null, [], [S], 30],
  ],
  veg: [
    ['Broccoli', 'Broccoli', null, [], [M], 250],
    ['Spinach', 'Spinach', null, [], [M], 250],
    ['Bell pepper', 'Bell pepper', null, [], [M], 250],
    ['Salad leaves', 'Mixed salad leaves', null, [], [M], 250],
    ['Zucchini', 'Zucchini', null, [], [M], 250],
    ['Green beans', 'Green beans', null, [], [M], 250],
    ['Carrots', 'Carrot', null, [], [M], 250],
    ['Tomatoes', 'Tomato', null, [], [M], 250],
    ['Cauliflower', 'Cauliflower', null, [], [M], 250],
    ['Asparagus', 'Asparagus', null, [], [M], 250],
    ['Mushrooms', 'Mushrooms', null, [], [M], 250],
  ],
  fruit: [
    ['Banana', 'Banana', null, [], [B, S], 150],
    ['Apple', 'Apple', null, [], [B, S], 200],
    ['Blueberries', 'Blueberries', null, [], [B, S], 150],
    ['Strawberries', 'Strawberries', null, [], [B, S], 150],
    ['Raspberries', 'Raspberries', null, [], [B, S], 150],
    ['Orange', 'Orange', null, [], [B, S], 150],
    ['Kiwi', 'Kiwi', null, [], [B, S], 150],
    ['Pear', 'Pear', null, [], [B, S], 180],
  ],
}
const BERRIES = ['Blueberries', 'Strawberries', 'Raspberries']
// Keto leaves out starchy proteins (beans, lentils) and fruit other than berries.
const ketoFriendly = (i: PoolItem) => (i.role === 'fruit' ? BERRIES.includes(i.label) : i.role !== 'protein' || i.food.carbs <= 12)
// Smallest portion worth eating; below this a food is dropped from the meal.
const MIN_GRAMS: Record<Role, number> = { protein: 60, carb: 30, fat: 10, veg: 0, fruit: 0 }

const byName = new Map(FOOD_DB.map((f) => [f.name, f]))

export const POOL: PoolItem[] = (Object.keys(DEFS) as Role[]).flatMap((role) =>
  DEFS[role].map(([label, name, animal, allergens, kinds, max, step]) => {
    const food = byName.get(name)
    if (!food) throw new Error(`Planner food missing from database: ${name}`)
    return { id: label.toLowerCase().replace(/[^a-z]+/g, '-'), label, role, food, animal, allergens, kinds, max, step: step ?? 5 }
  }),
)

export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const avoidWords = (avoid: string) => avoid.split(/[,;\n]/).map((w) => norm(w.trim())).filter(Boolean)

/** Whether a food fits the eating style, allergies and "avoid" list. */
export function fits(item: PoolItem, prefs: PlanPrefs): boolean {
  const { style } = prefs
  if (style === 'vegan' && item.animal) return false
  if (style === 'vegetarian' && (item.animal === 'meat' || item.animal === 'fish')) return false
  if (style === 'pescatarian' && item.animal === 'meat') return false
  if (item.allergens.some((a) => prefs.allergies.includes(a))) return false
  const text = norm(`${item.label} ${item.food.name}`)
  return !avoidWords(prefs.avoid).some((w) => text.includes(w))
}

/** The built-in options to offer for a role, given the answers so far. */
export function optionsFor(role: Role, prefs: PlanPrefs): PoolItem[] {
  if (prefs.diet === 'keto' && role === 'carb') return []
  const fitting = POOL.filter((i) => i.role === role && fits(i, prefs))
  const keto = fitting.filter(ketoFriendly)
  // If keto rules would leave nothing (e.g. vegan with a soy allergy), fall back rather than leave the role empty.
  return prefs.diet === 'keto' && keto.length ? keto : fitting
}

const customItem = (c: CustomIngredient): PoolItem => ({
  id: `custom:${c.name}`, label: c.name, role: c.role, animal: null, allergens: [], kinds: ALL,
  max: c.role === 'fat' ? 50 : 300, step: 5,
  food: { name: c.name, category: 'meals', kcal: c.kcal, protein: c.protein, carbs: c.carbs, fat: c.fat, serving: '100 g', grams: 100, unit: 'g' },
})

/** The foods the plan may use for a role: what was picked (or everything that fits, if nothing was). */
export function chosenFor(role: Role, prefs: PlanPrefs): PoolItem[] {
  const options = optionsFor(role, prefs)
  if (role === 'veg' || role === 'fruit') return options
  if (prefs.diet === 'keto' && role === 'carb') return []
  const picked = prefs.picks[role]
  const mine = options.filter((o) => picked.includes(o.id))
  const custom = prefs.custom.filter((c) => c.role === role).map(customItem)
  return mine.length + custom.length ? [...mine, ...custom] : options
}

export const MEAL_LAYOUTS: Record<PlanPrefs['mealsPerDay'], { label: string; slot: MealSlot; kind: Kind; share: number }[]> = {
  3: [
    { label: 'Breakfast', slot: 'breakfast', kind: B, share: 0.3 },
    { label: 'Lunch', slot: 'lunch', kind: M, share: 0.35 },
    { label: 'Dinner', slot: 'dinner', kind: M, share: 0.35 },
  ],
  4: [
    { label: 'Breakfast', slot: 'breakfast', kind: B, share: 0.25 },
    { label: 'Lunch', slot: 'lunch', kind: M, share: 0.3 },
    { label: 'Snack', slot: 'snack', kind: S, share: 0.15 },
    { label: 'Dinner', slot: 'dinner', kind: M, share: 0.3 },
  ],
  5: [
    { label: 'Breakfast', slot: 'breakfast', kind: B, share: 0.25 },
    { label: 'Morning snack', slot: 'snack', kind: S, share: 0.1 },
    { label: 'Lunch', slot: 'lunch', kind: M, share: 0.275 },
    { label: 'Afternoon snack', slot: 'snack', kind: S, share: 0.1 },
    { label: 'Dinner', slot: 'dinner', kind: M, share: 0.275 },
  ],
  6: [
    { label: 'Breakfast', slot: 'breakfast', kind: B, share: 0.2 },
    { label: 'Morning snack', slot: 'snack', kind: S, share: 0.1 },
    { label: 'Lunch', slot: 'lunch', kind: M, share: 0.25 },
    { label: 'Afternoon snack', slot: 'snack', kind: S, share: 0.1 },
    { label: 'Dinner', slot: 'dinner', kind: M, share: 0.25 },
    { label: 'Evening snack', slot: 'snack', kind: S, share: 0.1 },
  ],
}

const ROLES_BY_KIND: Record<Kind, { solved: Role[]; fixed: Role }> = {
  breakfast: { solved: ['protein', 'carb', 'fat'], fixed: 'fruit' },
  main: { solved: ['protein', 'carb', 'fat'], fixed: 'veg' },
  snack: { solved: ['protein', 'fat'], fixed: 'fruit' },
}

export interface PlanItem extends Macros {
  label: string
  name: string // what gets logged
  amount: string // "150 g", "2 × 1 large"
  grams: number
}
export interface PlanMeal extends Macros { label: string; slot: MealSlot; items: PlanItem[] }
export interface PlanDay extends Macros { meals: PlanMeal[] }

// Per gram: energy from protein, carbs and fat, plus listed kcal (lower for high-fibre foods), so plans hit both.
const kcalVec = (f: DbFood) => [(4 * f.protein) / 100, (4 * f.carbs) / 100, (9 * f.fat) / 100, f.kcal / 100]

/**
 * Portion sizes (0…max) that bring protein, carbs, fat and total kcal closest to the target,
 * all measured in kcal. Coordinate descent on a small convex problem; converges in a few rounds.
 */
const WEIGHTS = [1.5, 1, 1, 1] // protein matters most; the rest are traded evenly

function solvePortions(items: PoolItem[], target: number[]): number[] {
  const k = items.map((i) => kcalVec(i.food).map((v, m) => v * WEIGHTS[m]))
  const x = items.map(() => 0)
  const r = target.map((t, m) => -t * WEIGHTS[m]) // current total minus target
  for (let round = 0; round < 200; round++) {
    let moved = 0
    items.forEach((item, i) => {
      const kk = k[i].reduce((a, b) => a + b * b, 0)
      if (!kk) return
      const grad = k[i].reduce((a, b, m) => a + b * r[m], 0)
      const nx = Math.min(item.max, Math.max(0, x[i] - grad / kk))
      const d = nx - x[i]
      if (!d) return
      k[i].forEach((v, m) => (r[m] += v * d))
      x[i] = nx
      moved += Math.abs(d)
    })
    if (moved < 0.01) break
  }
  return x
}

/**
 * Portions for a meal. Drops foods that would only get a token amount, and if the meal is still
 * well short (portion limits reached), adds another food for the macro that is furthest off.
 */
function fillMeal(picks: PoolItem[], target: number[], more: (role: Role) => PoolItem | null): [PoolItem, number][] {
  const list = [...picks]
  const targetKcal = target[3]
  let result: [PoolItem, number][] = []
  let added = 0
  for (let pass = 0; pass < 10; pass++) {
    const grams = solvePortions(list, target).map((g, i) => Math.min(list[i].max, Math.round(g / list[i].step) * list[i].step))
    result = list.map((it, i): [PoolItem, number] => [it, grams[i]]).filter(([, g]) => g > 0)
    const tooSmall = list.findIndex((it, i) => grams[i] < Math.max(it.step, MIN_GRAMS[it.role]))
    if (tooSmall >= 0) {
      list.splice(tooSmall, 1)
      if (!list.length) break
      continue
    }
    const got = [0, 0, 0, 0]
    list.forEach((it, i) => kcalVec(it.food).forEach((v, m) => (got[m] += v * grams[i])))
    const short = target.slice(0, 3).map((t, m) => t - got[m])
    if (added >= 3 || short.reduce((a, b) => a + Math.max(0, b), 0) < Math.max(80, targetKcal * 0.08)) break
    const role = (['protein', 'carb', 'fat'] as const)[short.indexOf(Math.max(...short))]
    const extra = more(role)
    if (!extra || list.some((x) => x.id === extra.id)) break
    list.push(extra)
    added++
  }
  return result
}

function toItem(item: PoolItem, grams: number): PlanItem {
  const f = item.food
  const k = grams / 100
  const count = item.step > 5 && item.step === f.grams ? grams / item.step : null
  const amount = count ? `${count} × ${f.serving}` : `${grams} ${f.unit}`
  return {
    label: item.label, grams, amount,
    name: `${f.name} (${amount})`,
    kcal: round(f.kcal * k), protein: round(f.protein * k, 1), carbs: round(f.carbs * k, 1), fat: round(f.fat * k, 1),
  }
}

/** Small seeded random generator, so the same answers give the same plan until shuffled. */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function buildPlan(prefs: PlanPrefs, targets: Macros, days = 7): PlanDay[] {
  const rand = rng(prefs.seed)
  const shuffled = (list: PoolItem[]) => {
    const a = [...list]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
  // One rotating list per role and meal type, so lunch and dinner differ and days vary.
  const lists = new Map<string, { items: PoolItem[]; next: number }>()
  let usedToday = new Set<string>()
  const take = (role: Role, kind: Kind): PoolItem | null => {
    const key = `${role}:${kind}`
    if (!lists.has(key)) {
      const all = chosenFor(role, prefs)
      const suited = all.filter((i) => i.kinds.includes(kind))
      lists.set(key, { items: shuffled(suited.length ? suited : all), next: 0 })
    }
    const l = lists.get(key)!
    if (!l.items.length) return null
    // Prefer something not already eaten today; repeat only when the choices run out.
    for (let tries = 0; tries < l.items.length; tries++) {
      const item = l.items[l.next++ % l.items.length]
      if (!usedToday.has(item.id)) return item
    }
    return l.items[l.next++ % l.items.length]
  }

  const layout = MEAL_LAYOUTS[prefs.mealsPerDay]
  const goal = [targets.protein * 4, targets.carbs * 4, targets.fat * 9, targets.kcal]

  return Array.from({ length: days }, () => {
    // Each meal aims at its share of whatever is still left, so later meals absorb rounding.
    usedToday = new Set()
    const left = [...goal]
    let shareLeft = 1
    // Snacks and breakfast are sized first; lunch and dinner come last so they can absorb what's left.
    const order = layout.map((_, i) => i).sort((a, b) => Number(layout[a].kind === M) - Number(layout[b].kind === M))
    const meals: PlanMeal[] = []
    order.forEach((idx) => {
      const m = layout[idx]
      const target = left.map((v) => Math.max(0, (v * m.share) / shareLeft))
      const { solved, fixed } = ROLES_BY_KIND[m.kind]
      const items: PlanItem[] = []

      const extra = take(fixed, m.kind)
      if (extra) {
        const usual = extra.role === 'veg' ? 150 : Math.max(80, Math.round(extra.food.grams / 10) * 10)
        // Fruit and veg take at most half of a meal's calories, so small snacks don't overshoot.
        const fits = extra.food.kcal > 0 ? Math.floor((0.5 * target[3]) / (extra.food.kcal / 100) / 10) * 10 : usual
        const grams = Math.min(extra.max, usual, fits)
        if (grams >= 50) {
          items.push(toItem(extra, grams))
          kcalVec(extra.food).forEach((v, i) => (target[i] = Math.max(0, target[i] - v * grams)))
        }
      }

      const picks = solved.map((r) => take(r, m.kind)).filter((p): p is PoolItem => p !== null)
      const portions = fillMeal(picks, target, (r) => take(r, m.kind))
      portions.forEach(([it]) => usedToday.add(it.id))
      if (extra) usedToday.add(extra.id)
      items.unshift(...portions.map(([it, g]) => toItem(it, g)))

      const totals = sumMacros(items)
      ;[totals.protein * 4, totals.carbs * 4, totals.fat * 9, totals.kcal].forEach((v, i) => (left[i] -= v))
      shareLeft -= m.share
      meals[idx] = { label: m.label, slot: m.slot, items, ...roundMacros(totals) }
    })
    return { meals, ...roundMacros(sumMacros(meals)) }
  })
}

const roundMacros = (m: Macros): Macros => ({ kcal: Math.round(m.kcal), protein: Math.round(m.protein), carbs: Math.round(m.carbs), fat: Math.round(m.fat) })

/** Everything the week's plan uses, added up. */
export function shoppingList(days: PlanDay[]): { label: string; grams: number }[] {
  const totals = new Map<string, number>()
  days.forEach((d) => d.meals.forEach((m) => m.items.forEach((i) => totals.set(i.label, (totals.get(i.label) ?? 0) + i.grams))))
  return [...totals].map(([label, grams]) => ({ label, grams })).sort((a, b) => a.label.localeCompare(b.label))
}
