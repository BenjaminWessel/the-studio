import { Link, NavLink, Outlet, useOutletContext, useParams } from 'react-router-dom'
import { songTitle } from '../../components/format'
import { useSections, useSong } from '../../data/hooks'
import type { Section, Song } from '../../data/types'
import { Desk } from './Desk'

interface OnTheDesk {
  song: Song
  sections: Section[]
}

const TABS = [['', 'Write'], ['chords', 'Chords'], ['melody', 'Melody'], ['order', 'Order'], ['versions', 'Versions'], ['print', 'Print and export']] as const

/** Loads one song for the writing, order, versions and print pages. */
export function SongDesk() {
  const { songId = '' } = useParams()
  const song = useSong(songId)
  const sections = useSections(songId)
  if (song === undefined || !sections) return null
  if (song === null || song.deletedAt !== null) {
    return (
      <Desk title="Song not found">
        <p className="text-dust">{song ? 'This song is in the trash.' : 'This song isn’t in this browser.'}</p>
        <Link to={song ? '/songs/trash' : '/workshop'} className="btn btn-main mt-6">{song ? 'Open the trash' : 'Go to the workshop'}</Link>
      </Desk>
    )
  }
  return (
    <Desk
      title={songTitle(song)}
      nav={
        <nav aria-label="Song tools" className="flex flex-wrap gap-1">
          {TABS.map(([path, name]) => (
            <NavLink
              key={path} to={`/workshop/${song.id}${path && `/${path}`}`} end
              className={({ isActive }) => `flex min-h-11 items-center rounded-lg px-3 ${isActive ? 'bg-raised font-semibold text-amber' : 'hover:bg-panel'}`}
            >
              {name}
            </NavLink>
          ))}
        </nav>
      }
    >
      <Outlet key={song.id} context={{ song, sections } satisfies OnTheDesk} />
    </Desk>
  )
}

export const useDesk = () => useOutletContext<OnTheDesk>()
