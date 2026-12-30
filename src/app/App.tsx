import { HashRouter, Route, Routes } from 'react-router-dom'
import { ROOMS } from '../content/rooms'
import { GlossaryPage } from '../features/glossary/GlossaryPage'
import { HomePage } from '../features/home/HomePage'
import { LaterPage } from '../features/later/LaterPage'
import { NotFoundPage } from '../features/later/NotFoundPage'
import { SongPage } from '../features/songs/SongPage'
import { SongsPage } from '../features/songs/SongsPage'
import { TrashPage } from '../features/songs/TrashPage'
import { StoragePage } from '../features/storage/StoragePage'
import { Layout } from './Layout'

// Addresses after a # work on GitHub Pages, which can't redirect unknown paths to the app.
export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="songs" element={<SongsPage />} />
          <Route path="songs/trash" element={<TrashPage />} />
          <Route path="songs/:id" element={<SongPage />} />
          <Route path="storage" element={<StoragePage />} />
          <Route path="words" element={<GlossaryPage />} />
          {ROOMS.filter((r) => r.later).map((r) => (
            <Route key={r.path} path={r.path} element={<LaterPage room={r} />} />
          ))}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
