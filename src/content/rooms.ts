export interface Room {
  path: string
  name: string
}

export const ROOMS: readonly Room[] = [
  { path: '/', name: 'Studio Home' },
  { path: '/songs', name: 'My Songs' },
  { path: '/recording', name: 'Recording Room' },
  { path: '/instruments', name: 'Instrument Room' },
  { path: '/theory', name: 'Music Theory' },
  { path: '/workshop', name: 'Songwriting Workshop' },
  { path: '/library', name: 'My Library' },
  { path: '/learning', name: 'Learning Center' },
]
