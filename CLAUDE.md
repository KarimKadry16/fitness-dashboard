# Notes for Claude Code

Personal nutrition & fitness dashboard. Single user, no backend.

- Stack: React 18 + TypeScript (strict) + Vite 5. No UI or chart libraries; charts are hand-written SVG in `src/components/Charts.tsx`.
- State: one `AppData` object (`src/types.ts`) managed by `useAppData()` in `src/store.ts`, persisted to localStorage key `fuel-move:v1`. Update with `update(d => ({ ...d, ... }))`, never mutate.
- If you add a field to `Settings`, give it a default in `defaultData()`; `load()` merges defaults so old saved data keeps working. If you change shapes incompatibly, bump `version` and write a migration.
- Dates are local `YYYY-MM-DD` strings from `toISODate()`; never use `toISOString()` for dates.
- Meal entries store copied macro values (snapshots). Don't recompute history from the food library.
- Styling: plain CSS in `src/styles.css` with CSS variables; dark mode via `prefers-color-scheme`. Keep it mobile-first (bottom tab bar under 760px).
- Before finishing a change, run `npm run build` (it type-checks) and fix all errors.
- Deploy: pushing to `main` triggers `.github/workflows/deploy.yml` (GitHub Pages). Keep `base: './'` in `vite.config.ts`.
