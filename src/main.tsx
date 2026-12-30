import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CalendarDays, CheckSquare, Menu, Timer } from 'lucide-react'
import Notes from './notes/pages/Notes'
import './index.css'

function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [])

  return (
    <div className="flex min-h-[138.889dvh] flex-col bg-white">
      <header className="notes-standalone-header sticky top-0 z-40 flex items-center justify-between border-b border-slate-200 bg-white/90 px-3 py-2 backdrop-blur sm:px-4">
        <div className="flex items-center gap-2">
          <img src={`${import.meta.env.BASE_URL}pomodoro-header-logo.png`} alt="" width="28" height="28" className="h-7 w-7" />
          <span className="text-sm font-semibold text-slate-900">LifeKPI Заметки</span>
        </div>
        <div className="relative">
          <button type="button" onClick={() => setMenuOpen((open) => !open)} className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300 bg-slate-100 text-slate-600 shadow-sm transition-colors hover:bg-slate-200 hover:text-slate-700" aria-haspopup="menu" aria-expanded={menuOpen} aria-label="Ещё">
            <Menu className="h-4 w-4" />
          </button>
          {menuOpen && <>
            <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
            <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
              <a role="menuitem" href="https://lifekpi.github.io/LifeKPI-Habits/" className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"><CheckSquare className="h-4 w-4 text-slate-400" />Привычки</a>
              <a role="menuitem" href="https://lifekpi.github.io/LifeKPI-Calendar/" className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"><CalendarDays className="h-4 w-4 text-slate-400" />Календарь</a>
              <a role="menuitem" href="https://lifekpi.github.io/LifeKPI-Pomodoro-Timer/" className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"><Timer className="h-4 w-4 text-slate-400" />Помодоро</a>
            </div>
          </>}
        </div>
      </header>
      <main className="flex-1"><Notes /></main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
