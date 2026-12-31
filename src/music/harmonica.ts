import { midiOf, mod12, pitchClass, pitchName } from './notes'

export type Breath = 'blow' | 'draw'
export interface Reed {
  hole: number
  breath: Breath
  note: string
}

const BLOW = ['C4', 'E4', 'G4', 'C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7']
const DRAW = ['D4', 'G4', 'B4', 'D5', 'F5', 'A5', 'B5', 'D6', 'F6', 'A6']

/** A standard 10-hole harmonica in C. */
export const REEDS: readonly Reed[] = [
  ...BLOW.map((note, i): Reed => ({ hole: i + 1, breath: 'blow', note })),
  ...DRAW.map((note, i): Reed => ({ hole: i + 1, breath: 'draw', note })),
]
export const reed = (hole: number, breath: Breath) => REEDS.find((r) => r.hole === hole && r.breath === breath)!
export const reedMidi = (r: Reed) => midiOf(r.note)

/** One step of a tune: a hole and a breath, or a rest. "4" is blow 4 and "-4" is draw 4, as in most harmonica books. */
export interface Step {
  reed: Reed | null
  beats: number
}

/** Reads "4 -4*2 r*1": holes, minus for draw, *beats when it isn't one beat, r for a rest. */
export const readTab = (tab: string): Step[] =>
  tab.trim().split(/\s+/).map((t) => {
    const [what, beats] = t.split('*')
    const hole = Number(what)
    return { reed: what === 'r' ? null : reed(Math.abs(hole), hole < 0 ? 'draw' : 'blow'), beats: beats ? Number(beats) : 1 }
  })
export const tabName = (r: Reed) => (r.breath === 'draw' ? `-${r.hole}` : `${r.hole}`)

export const C_SCALE = readTab('4 -4 5 -5 6 -6 -7 7')

export interface Tune {
  id: string
  title: string
  about: string
  bpm: number
  tab: string
}

/** Every one of these is old enough to belong to everybody. */
export const TUNES: readonly Tune[] = [
  {
    id: 'twinkle', title: 'Twinkle, Twinkle, Little Star', about: 'A French folk tune from the 1700s. A good first one, because it moves slowly.', bpm: 90,
    tab: '4 4 6 6 -6 -6 6*2 -5 -5 5 5 -4 -4 4*2 6 6 -5 -5 5 5 -4*2 6 6 -5 -5 5 5 -4*2 4 4 6 6 -6 -6 6*2 -5 -5 5 5 -4 -4 4*2',
  },
  {
    id: 'ode', title: 'Ode to Joy', about: 'Ludwig van Beethoven, 1824. Almost every step is to the next note up or down.', bpm: 100,
    tab: '5 5 -5 6 6 -5 5 -4 4 4 -4 5 5*1.5 -4*0.5 -4*2 5 5 -5 6 6 -5 5 -4 4 4 -4 5 -4*1.5 4*0.5 4*2',
  },
  {
    id: 'saints', title: 'When the Saints Go Marching In', about: 'A traditional American spiritual. Leave the long notes long.', bpm: 120,
    tab: '4 5 -5 6*4 r*1 4 5 -5 6*4 r*1 4 5 -5 6*2 5*2 4*2 5*2 -4*4 r*1 5 5 -4 4*3 4 5*2 6 6 -5*2 5 -5 6*2 5*2 4*2 -4*2 4*4',
  },
  {
    id: 'susanna', title: 'Oh! Susanna', about: 'Stephen Foster, 1848. The two quick notes at the start lead into the first strong beat.', bpm: 110,
    tab: '4*0.5 -4*0.5 5 6 6*1.5 -6*0.5 6 5 4*1.5 -4*0.5 5 5 -4 4 -4*3 4*0.5 -4*0.5 5 6 6*1.5 -6*0.5 6 5 4*1.5 -4*0.5 5 5 -4 -4 4*4',
  },
  {
    id: 'grace', title: 'Amazing Grace', about: 'To the tune “New Britain”, printed in 1829. It sits up high, so play it softly.', bpm: 80,
    tab: '6 7*2 8*0.5 7*0.5 8*2 -8 7*2 -6 6*2 6 7*2 8*0.5 7*0.5 8*2 -8 9*5 8 9*2 8*0.5 7*0.5 8*2 -8 7*2 -6 6*2 6 7*2 8*0.5 7*0.5 8*2 -8 7*3',
  },
]

export type Fit =
  | { suits: true; position: 'first' | 'second'; why: string }
  | { suits: false; why: string }

/** Whether a C harmonica suits a song. `key` must be the key the song SOUNDS in, after any capo. */
export function harmonicaFit(key: string): Fit {
  if (key === 'C') return { suits: true, position: 'first', why: 'The song sounds in C, the harmonica’s own key. Blow notes feel like home. Players call this first position, or straight harp.' }
  if (key === 'G') return { suits: true, position: 'second', why: 'The song sounds in G. Lean on the draw notes, starting around draw 2. Players call this second position, or cross harp, and it’s the bluesy one.' }
  if (key === 'Am' || key === 'Dm') return { suits: false, why: `Most of the notes of ${key} are on a C harmonica, so slow, simple lines can work. It takes more care than C or G, so save it for later.` }
  return { suits: false, why: `A C harmonica will clash with a song that sounds in ${key}.` }
}

const HARP_KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']

/** Which harmonicas suit a major key: its own, and the one a fourth above for cross harp. */
export const harpsFor = (key: string) => ({ straight: HARP_KEYS[pitchClass(key)]!, cross: HARP_KEYS[mod12(pitchClass(key) + 5)]! })

/** Ways to make a song sound in C or G using friendly guitar shapes and a capo. */
export function capoRecipes(): { shapes: string; capo: number; sounds: 'C' | 'G' }[] {
  const out = []
  for (const sounds of ['C', 'G'] as const) {
    for (const shapes of ['C', 'G', 'D', 'A', 'E']) {
      const capo = mod12(pitchClass(sounds) - pitchClass(shapes))
      if (capo <= 7) out.push({ shapes, capo, sounds })
    }
  }
  return out.sort((a, b) => a.capo - b.capo)
}

export const reedLetter = (r: Reed) => pitchName(reedMidi(r))
