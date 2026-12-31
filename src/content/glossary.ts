/** Plain-language explanations. One shared list, used by every screen. */
export const GLOSSARY = {
  capo: { name: 'Capo', text: 'A clamp that goes across the guitar neck and raises every string. You play the same shapes, and they sound higher.' },
  tuning: { name: 'Tuning', text: 'The note each open string is set to. Standard, from the thickest string to the thinnest, is E A D G B E.' },
  bpm: { name: 'BPM', text: 'Beats per minute: how fast the song goes. 60 is one beat a second. Many slow country songs sit around 70 to 90.' },
  key: { name: 'Key', text: 'The note and family of chords a song feels at home in. A song in G usually feels finished when it lands on a G chord.' },
  timeSignature: { name: 'Time signature', text: 'How the beats are grouped. In 4/4 you count “1 2 3 4”. In 3/4 you count “1 2 3”, like a waltz.' },
  verse: { name: 'Verse', text: 'The part that tells the story. The tune usually repeats, but the words change each time.' },
  chorus: { name: 'Chorus', text: 'The part that comes back with mostly the same words. It often holds the main idea of the song.' },
  preChorus: { name: 'Pre-chorus', text: 'A short part between the verse and the chorus that builds toward the chorus. Many songs don’t have one.' },
  bridge: { name: 'Bridge', text: 'A part that usually appears once, late in the song, and sounds different from the rest. It gives the listener a change.' },
  intro: { name: 'Intro', text: 'What we hear before the singing starts. It is often just guitar.' },
  outro: { name: 'Outro', text: 'How the song ends, after the last chorus or verse.' },
  structure: { name: 'Song structure', text: 'The order the parts come in, such as verse, chorus, verse, chorus, bridge, chorus.' },
  syllable: { name: 'Syllable', text: 'One beat of a spoken word. “Road” has one, “guitar” has two. Lines with similar counts are easier to sing to the same tune.' },
  perfectRhyme: { name: 'Perfect rhyme', text: 'The last strong vowel and everything after it sound the same, as in “road” and “showed”.' },
  nearRhyme: { name: 'Near rhyme', text: 'The sounds are close but not the same, as in “home” and “alone”. Country and folk songs use these all the time.' },
  take: { name: 'Take', text: 'One recording from start to stop. Every take is kept, so you can play it again and choose the best one.' },
  waveform: { name: 'Waveform', text: 'A picture of the sound. Tall parts are loud, flat parts are quiet.' },
  wav: { name: 'WAV', text: 'A sound file with nothing taken out. It’s bigger than an MP3, and any music program can open it.' },
  level: { name: 'Level', text: 'How strong the sound is when it reaches the computer. Too low is noisy, too high crackles.' },
  version: { name: 'Version', text: 'A saved copy of the whole song at one moment. You can look back at it or return to it later.' },
  backup: { name: 'Backup', text: 'One file holding everything you’ve saved in The Studio. Keep it somewhere safe, away from this browser.' },
} as const

export type TermId = keyof typeof GLOSSARY

/** Finds the explanation that fits a section's name, such as "Verse 2". */
export function termForSection(name: string): TermId | null {
  const n = name.toLowerCase()
  if (/pre-?\s?chorus/.test(n)) return 'preChorus'
  for (const id of ['verse', 'chorus', 'bridge', 'intro', 'outro'] as const) if (n.includes(id)) return id
  return null
}
