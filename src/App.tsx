import { useEffect, useState } from 'react'
import { useAppData } from './store'
import { Dashboard } from './components/Dashboard'
import { FoodPage } from './components/FoodPage'
import { ActivityPage } from './components/ActivityPage'
import { BodyPage } from './components/BodyPage'
import { SettingsPage } from './components/SettingsPage'
import { PlanPage } from './components/PlanPage'

const TABS = [
  { id: 'dashboard', label: 'Today', icon: 'M4 13h4v7H4zM10 8h4v12h-4zM16 4h4v16h-4z' },
  { id: 'food', label: 'Food', icon: 'M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 0-3 3-3 6s1 4 3 4v8' },
  { id: 'plan', label: 'Plan', icon: 'M9 3h6v3H9zM8 4.5H5V21h14V4.5h-3M8.5 11h7M8.5 15h7M8.5 19h4' },
  { id: 'activity', label: 'Activity', icon: 'M3 12h4l3-7 4 14 3-7h4' },
  { id: 'body', label: 'Weight', icon: 'M5 4h14l-2 16H7zM9 9a3 3 0 0 1 6 0' },
  { id: 'settings', label: 'Goals', icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01' },
] as const
type Tab = (typeof TABS)[number]['id']

const fromHash = (): Tab => {
  const h = location.hash.replace('#', '') as Tab
  return TABS.some((t) => t.id === h) ? h : 'dashboard'
}

export default function App() {
  const { data, update, replace } = useAppData()
  const [tab, setTab] = useState<Tab>(fromHash)
  const [planStart, setPlanStart] = useState(false)

  useEffect(() => {
    const onHash = () => setTab(fromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const go = (t: string) => {
    // 'plan-new' opens the Plan tab straight into its questions.
    if (t === 'plan-new') {
      setPlanStart(true)
      t = 'plan'
    }
    location.hash = t
    window.scrollTo({ top: 0 })
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden>
            <svg viewBox="0 0 32 32" width="26" height="26"><rect width="32" height="32" rx="8" fill="var(--accent)" /><path d="M7 18h5l3-8 4 14 3-6h3" stroke="white" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
          Fuel &amp; Move
        </div>
        <nav className="tabs top">
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => go(t.id)}>{t.label}</button>
          ))}
        </nav>
      </header>

      <main className="content">
        {tab === 'dashboard' && <Dashboard data={data} update={update} onNavigate={go} />}
        {tab === 'food' && <FoodPage data={data} update={update} />}
        {tab === 'plan' && <PlanPage data={data} update={update} autoStart={planStart} onStarted={() => setPlanStart(false)} />}
        {tab === 'activity' && <ActivityPage data={data} update={update} />}
        {tab === 'body' && <BodyPage data={data} update={update} />}
        {tab === 'settings' && <SettingsPage data={data} update={update} replace={replace} onNavigate={go} />}
      </main>

      <nav className="tabs bottom">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => go(t.id)}>
            <svg className="tab-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={t.icon} /></svg>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
