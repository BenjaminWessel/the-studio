import type { Activity } from '../data/activity'

export interface Suggestion {
  text: string
  to?: string
  label?: string
}

/** The one most useful thing to do next, judged from what's really there. */
export function nextStep(a: Activity): Suggestion {
  const s = a.song
  if (!s) {
    return a.ideas > 0
      ? { text: 'open one of your loose ideas and move it into a song when it feels ready.', to: '/workshop', label: 'See your ideas' }
      : { text: 'press Start Creating. You’ll get a blank song with places for each part. Nothing has to be good yet.' }
  }
  const words = `“${s.title}”`
  if (s.lines === 0) return { text: `write one line in ${words}. It doesn’t have to be the first line.`, to: `/workshop/${s.id}`, label: 'Open the lyrics' }
  if (s.lines >= 8 && !a.backedUp) return { text: 'make a backup. You have words worth keeping now, and they only live in this browser.', to: '/storage', label: 'Make a backup' }
  if (s.lines < 4) return { text: `add a line or two to ${words}. Try answering the question in the last one.`, to: `/workshop/${s.id}`, label: 'Keep writing' }
  if (s.chords === 0) return { text: `find two or three chords for ${words}, and hum the first line over them.`, to: `/workshop/${s.id}/chords`, label: 'Try some chords' }
  if (s.versions === 0) return { text: `save a version of ${words} before you change anything big. You can always come back to it.`, to: `/songs/${s.id}`, label: 'Open the song' }
  if (a.lessonsDone === 0) return { text: 'read one short lesson. Each takes a few minutes, and there’s something to play in every theory one.', to: '/theory', label: 'Open Music Theory' }
  if (s.tracks === 0) {
    return a.recordings === 0
      ? { text: 'when you feel like recording, read the first lesson, then try ten seconds of guitar. There’s no hurry.', to: '/learning/first-recording', label: 'Your first recording' }
      : { text: `record a guitar track for ${words}, all the way through, slips and all.`, to: `/recording/${s.id}`, label: 'Open its tracks' }
  }
  if (s.tracks === 1) return { text: `put your headphones on and sing over the guitar in ${words}.`, to: `/recording/${s.id}`, label: 'Add a layer' }
  if (s.mixes === 0) return { text: `balance the tracks in ${words}, then export the mix and listen to it somewhere else.`, to: `/recording/${s.id}`, label: 'Open its tracks' }
  if (s.status !== 'finished') return { text: `listen to your mix of ${words} away from the computer. Write down one thing to change, or call it finished.`, to: `/songs/${s.id}`, label: 'Open the song' }
  return { text: `${words} is finished. Well done. Start the next one while your hands are warm.`, to: '/songs', label: 'My Songs' }
}
