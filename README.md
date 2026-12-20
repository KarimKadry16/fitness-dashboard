# Fuel & Move: personal nutrition and fitness dashboard

A private, single-user dashboard for logging meals, workouts and weight against goals you set yourself. React + TypeScript + Vite, no backend; data stays in your browser.

**First time? Read [SETUP.md](SETUP.md).**

## Features (MVP)

- **Today dashboard**: calories left/over, eaten vs burned, weekly active minutes, weight trend, macro progress bars, 14-day calorie chart with target line, 30-day weight chart with 7-day average.
- **Calorie calculator**: answer a few questions (sex, age, height, weight, activity, goal, pace) and get your daily target on the spot.
- **Flexible goals**: lose / maintain / gain / custom. Built-in calculator (Mifflin–St Jeor) sets calories and macros when you pick a goal, then corrects them weekly from your logged intake and weight trend; every number can be overridden. Optional "eat back" exercise calories. kg or lb.
- **Nutrition plan**: answer questions about diet type (balanced, high protein, Mediterranean, low carb, keto), eating style, allergies and the proteins, carbs and fats you like (or add your own), and get a 7-day meal plan sized to your calorie target, with a shopping list and one-tap logging.
- **Food database**: about 270 common foods with typical portions; log by serving or by grams, and add anything that is missing.
- **Custom meals**: build your own food library (per-serving kcal + macros, tags, favorites), log by meal slot with servings, or quick-add one-off entries. Logged entries are snapshots, so editing a food never changes past days.
- **Manual activity tracking**: any activity type (presets + your own), minutes, intensity, notes, kcal (pre-filled with a rough estimate you can override).
- **Weight log** with history and change since last weigh-in.
- **Backup**: export/import everything as JSON.
- Responsive (phone + desktop), automatic dark mode, deploys to GitHub Pages via the included workflow.

## Commands

```bash
npm install      # once
npm run dev      # local dev server with hot reload
npm run build    # type-check + production build into dist/
npm run preview  # serve the production build locally
```

## Project layout

```
src/
  types.ts               data model (Food, MealEntry, Activity, WeightEntry, Settings)
  store.ts               load/save to localStorage, defaults, backup validation
  foodDatabase.ts        built-in foods (per 100 g/ml)
  planner.ts             builds the 7-day meal plan from your answers and targets
  utils.ts               dates, macro sums, target calculator, moving average
  App.tsx                tabs + routing (#dashboard, #food, #activity, #body, #settings)
  components/
    Dashboard.tsx        Today page
    FoodPage.tsx         meal logging + food library
    ActivityPage.tsx     activity logging
    BodyPage.tsx         weight logging
    SettingsPage.tsx     goals, targets, calculator, backup
    PlanPage.tsx         nutrition plan tab
    PlanWizard.tsx       nutrition plan questions
    WizardParts.tsx      shared pieces of the question flows
    CalorieWizard.tsx    question-by-question calorie calculator
    TargetBreakdown.tsx  explains how the calorie target was calculated
    Charts.tsx           BarChart, TrendChart, Meter (plain SVG, no chart library)
  styles.css             all styling, light + dark
.github/workflows/deploy.yml   GitHub Pages deploy on push to main
```

## Roadmap ideas (good prompts for Claude Code)

1. "Add saved meals that combine several foods from my library into one tap."
2. "Add a water tracker with a daily goal on the Today page."
3. "Add Supabase auth and storage so my data syncs between phone and laptop."
4. "Make it an installable PWA that works offline."
5. "Add a weekly review page: average calories, protein hit-rate, total training minutes."
6. "Add barcode/food search using the Open Food Facts API."
