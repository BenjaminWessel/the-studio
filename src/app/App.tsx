import { HashRouter, Route, Routes } from 'react-router-dom'
import { ProgressionPage, ProgressionsPage } from '../features/chords/ProgressionsPage'
import { SongChordsPage } from '../features/chords/SongChordsPage'
import { GlossaryPage } from '../features/glossary/GlossaryPage'
import { HomePage } from '../features/home/HomePage'
import { GuitarPage } from '../features/instruments/GuitarPage'
import { HarmonicaPage } from '../features/instruments/HarmonicaPage'
import { InstrumentTabs } from '../features/instruments/InstrumentTabs'
import { TunerPage } from '../features/instruments/TunerPage'
import { LibraryPage } from '../features/library/LibraryPage'
import { LearningPage } from '../features/learning/LearningPage'
import { LessonPage } from '../features/learning/LessonPage'
import { RecordingPage } from '../features/recording/RecordingPage'
import { SessionPage } from '../features/recording/SessionPage'
import { SongPage } from '../features/songs/SongPage'
import { SongsPage } from '../features/songs/SongsPage'
import { TrashPage } from '../features/songs/TrashPage'
import { StoragePage } from '../features/storage/StoragePage'
import { TheoryPage } from '../features/theory/TheoryPage'
import { TopicPage } from '../features/theory/TopicPage'
import { IdeaPage } from '../features/workshop/IdeaPage'
import { MelodyPage } from '../features/workshop/MelodyPage'
import { OrderPage } from '../features/workshop/OrderPage'
import { PrintPage } from '../features/workshop/PrintPage'
import { SongDesk } from '../features/workshop/SongDesk'
import { VersionsPage } from '../features/workshop/VersionsPage'
import { WorkshopPage } from '../features/workshop/WorkshopPage'
import { WritePage } from '../features/workshop/WritePage'
import { Layout } from './Layout'
import { NotFoundPage } from './NotFoundPage'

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
          <Route path="recording" element={<RecordingPage />} />
          <Route path="recording/:songId" element={<SessionPage />} />
          <Route path="workshop" element={<WorkshopPage />} />
          <Route path="instruments" element={<InstrumentTabs />}>
            <Route index element={<GuitarPage />} />
            <Route path="tuner" element={<TunerPage />} />
            <Route path="harmonica" element={<HarmonicaPage />} />
          </Route>
          <Route path="theory" element={<TheoryPage />} />
          <Route path="theory/:id" element={<TopicPage />} />
          <Route path="learning" element={<LearningPage />} />
          <Route path="learning/:id" element={<LessonPage />} />
          <Route path="storage" element={<StoragePage />} />
          <Route path="words" element={<GlossaryPage />} />
          <Route path="library" element={<LibraryPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        <Route path="workshop/ideas/:id" element={<IdeaPage />} />
        <Route path="workshop/chords" element={<ProgressionsPage />} />
        <Route path="workshop/chords/:id" element={<ProgressionPage />} />
        <Route path="workshop/:songId" element={<SongDesk />}>
          <Route index element={<WritePage />} />
          <Route path="chords" element={<SongChordsPage />} />
          <Route path="melody" element={<MelodyPage />} />
          <Route path="order" element={<OrderPage />} />
          <Route path="versions" element={<VersionsPage />} />
          <Route path="print" element={<PrintPage />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
