export interface Room {
  path: string
  name: string
  /** Rooms that aren't built yet say so, and say what to use meanwhile. */
  later?: { phase: number; plan: string; meanwhile: string }
}

export const ROOMS: readonly Room[] = [
  { path: '/', name: 'Studio Home' },
  { path: '/songs', name: 'My Songs' },
  {
    path: '/recording', name: 'Recording Room',
    later: {
      phase: 3,
      plan: 'This is where you’ll record guitar, vocals and harmonica with your computer’s microphone, one track at a time at first and then layered together.',
      meanwhile: 'Nothing can be recorded here yet. Use your phone to catch a tune, and keep the words in My Songs.',
    },
  },
  {
    path: '/instruments', name: 'Instrument Room',
    later: {
      phase: 6,
      plan: 'This is where you’ll find a guitar fretboard you can click, chord diagrams, a guitar tuner and a map of your C harmonica.',
      meanwhile: 'You can already note the tuning and capo for each song in My Songs.',
    },
  },
  {
    path: '/theory', name: 'Music Theory',
    later: {
      phase: 7,
      plan: 'This is where you’ll learn notes, keys, chords and rhythm, always tied to something you can play on guitar.',
      meanwhile: 'The word list explains the music terms used in the studio so far.',
    },
  },
  {
    path: '/workshop', name: 'Songwriting Workshop',
    later: {
      phase: 2,
      plan: 'This is being built next. It will have a quiet writing view, a rhyme finder, syllable counts and side-by-side lyric versions. It will never write lyrics for you.',
      meanwhile: 'You can already write lyrics, section by section, in My Songs. They’ll be here when the workshop opens.',
    },
  },
  {
    path: '/library', name: 'My Library',
    later: {
      phase: 8,
      plan: 'This is where everything you’ve made will be searchable in one place, including recordings and loose ideas.',
      meanwhile: 'For now, you can search your songs by title or lyrics in My Songs.',
    },
  },
  {
    path: '/learning', name: 'Learning Center',
    later: {
      phase: 7,
      plan: 'This is where you’ll find short lessons on recording, microphones and mixing, in an order that builds up slowly.',
      meanwhile: 'Beginner Mode explains each part of the studio as you use it.',
    },
  },
]
