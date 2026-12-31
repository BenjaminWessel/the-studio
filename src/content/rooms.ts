export interface Room {
  path: string
  name: string
  /** Rooms that aren't built yet say so, and say what to use meanwhile. */
  later?: { phase: number; plan: string; meanwhile: string }
}

export const ROOMS: readonly Room[] = [
  { path: '/', name: 'Studio Home' },
  { path: '/songs', name: 'My Songs' },
  { path: '/recording', name: 'Recording Room' },
  { path: '/instruments', name: 'Instrument Room' },
  { path: '/theory', name: 'Music Theory' },
  { path: '/workshop', name: 'Songwriting Workshop' },
  {
    path: '/library', name: 'My Library',
    later: {
      phase: 8,
      plan: 'This is where everything you’ve made will be searchable in one place, including recordings and loose ideas.',
      meanwhile: 'For now, you can search your songs by title or lyrics in My Songs.',
    },
  },
  { path: '/learning', name: 'Learning Center' },
]
