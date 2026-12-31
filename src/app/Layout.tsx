import { useEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { attempt } from '../components/notices'
import { NoticeBar } from '../components/NoticeBar'
import { ROOMS } from '../content/rooms'
import { useBackupOverdue, useBeginnerMode } from '../data/hooks'
import { setBeginnerMode } from '../data/settings'
import { RecoveryNotice } from '../features/recording/RecoveryNotice'
import { UpdateNotice } from './UpdateNotice'

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-11 shrink-0 items-center justify-between gap-2 rounded-lg px-3 whitespace-nowrap ${
    isActive ? 'bg-room font-semibold text-amber' : 'text-cream hover:bg-black/25'
  }`

export function Layout() {
  const beginner = useBeginnerMode()
  const overdue = useBackupOverdue()
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <button
        type="button" onClick={() => main.current?.focus()}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-amber focus:p-3 focus:text-room"
      >
        Skip to the page
      </button>
      <div className="wood flex flex-col gap-3 p-4 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto">
        <p className="font-display text-3xl font-semibold">The Studio</p>
        <nav aria-label="Rooms" className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
          {ROOMS.map((room) => (
            <NavLink key={room.path} to={room.path} end={room.path === '/'} className={linkClass}>
              {room.name}
              {room.later && <span className="text-xs font-normal text-dust">later</span>}
            </NavLink>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-1 lg:mt-auto lg:flex-col lg:items-stretch">
          <NavLink to="/storage" className={linkClass}>
            Storage and backup
            {overdue && <span className="rounded bg-amber px-1.5 text-xs font-semibold text-room">due</span>}
          </NavLink>
          <NavLink to="/words" className={linkClass}>Word list</NavLink>
          <button
            type="button" role="switch" aria-checked={beginner}
            onClick={() => void attempt('Changing the mode', () => setBeginnerMode(!beginner))}
            className="flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 hover:bg-black/25"
          >
            <span>{beginner ? 'Beginner Mode' : 'Advanced Mode'}</span>
            <span aria-hidden className={`flex h-6 w-11 rounded-full border border-dust p-0.5 ${beginner ? 'justify-end bg-amber' : 'bg-room'}`}>
              <span className={`size-4.5 rounded-full ${beginner ? 'bg-room' : 'bg-dust'}`} />
            </span>
          </button>
        </div>
      </div>
      <main ref={main} tabIndex={-1} className="mx-auto w-full max-w-6xl p-4 pb-28 outline-none sm:p-8 sm:pb-28">
        <UpdateNotice />
        <RecoveryNotice />
        <Outlet />
      </main>
      <NoticeBar />
    </div>
  )
}
