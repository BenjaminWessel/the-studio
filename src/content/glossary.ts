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
  chord: { name: 'Chord', text: 'Three or more notes played together. On guitar, one shape of your hand makes one chord.' },
  progression: { name: 'Chord progression', text: 'A run of chords in a set order, such as G, C, G, D. Most songs repeat one or two of them.' },
  beat: { name: 'Beat', text: 'The steady pulse you tap your foot to.' },
  barre: { name: 'Barre chord', text: 'A chord where one finger presses several strings at once, like a capo made of finger. Say “bar”.' },
  octave: { name: 'Octave', text: 'The distance from one note up to the next note with the same name. C4 and C5 are both C, an octave apart.' },
  metronome: { name: 'Metronome', text: 'A steady click that keeps you in time. Musicians often call it “the click”.' },
  countIn: { name: 'Count-in', text: 'Clicks before the recording starts, so you know when to come in. Like counting “1, 2, 3, 4” out loud.' },
  tapTempo: { name: 'Tap tempo', text: 'Tap along at the speed you feel, and the studio works out the BPM.' },
  track: { name: 'Track', text: 'One layer of the song, such as the guitar or the voice. Tracks play together, and you can change each one by itself.' },
  mute: { name: 'Mute', text: 'Silences this track without deleting anything.' },
  solo: { name: 'Solo', text: 'Lets you hear only this track, and any others set to solo.' },
  pan: { name: 'Pan', text: 'Where the sound sits between your left ear and your right ear.' },
  latency: { name: 'Delay', text: 'Sound takes a moment to get through the computer and back. Without a correction, a new track lands slightly late. It’s also called latency.' },
  nudge: { name: 'Nudge', text: 'Slides a track earlier or later by a few thousandths of a second.' },
  mix: { name: 'Mix', text: 'All your tracks blended into one stereo sound. Making the finished file is called a mixdown.' },
  clipping: { name: 'Clipping', text: 'A harsh crackle that happens when sound is louder than a file can hold.' },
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
