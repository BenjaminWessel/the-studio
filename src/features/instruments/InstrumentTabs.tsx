import { NavLink, Outlet } from 'react-router-dom'

const TABS = [['/instruments', 'Guitar chords'], ['/instruments/tuner', 'Tuner'], ['/instruments/harmonica', 'Harmonica']] as const

export function InstrumentTabs() {
  return (
    <>
      <h1 className="text-5xl">Instrument Room</h1>
      <nav aria-label="Instruments" className="mt-5 flex flex-wrap gap-1 border-b border-line pb-3">
        {TABS.map(([to, name]) => (
          <NavLink key={to} to={to} end className={({ isActive }) => `flex min-h-11 items-center rounded-lg px-4 ${isActive ? 'bg-raised font-semibold text-amber' : 'hover:bg-panel'}`}>{name}</NavLink>
        ))}
      </nav>
      <div className="mt-6"><Outlet /></div>
    </>
  )
}
