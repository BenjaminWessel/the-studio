import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { UpdateNotice } from '../../app/UpdateNotice'
import { NoticeBar } from '../../components/NoticeBar'
import { SaveStatus } from '../../components/SaveStatus'

/** A quiet page without the sidebar. */
export function Desk({ title, nav, children }: { title: string; nav?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-28 sm:px-8">
      <header className="no-print sticky top-0 z-30 flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-line bg-room py-3">
        <Link to="/workshop" className="link">Leave</Link>
        <h1 className="min-w-0 flex-1 truncate text-2xl">{title}</h1>
        {nav}
        <SaveStatus />
      </header>
      <main className="pt-6">
        <UpdateNotice />
        {children}
      </main>
      <NoticeBar />
    </div>
  )
}
