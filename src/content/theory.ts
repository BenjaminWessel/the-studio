import type { Topic } from './types'

const CHORDS = { to: '/instruments', label: 'Open the chord library' }
const PROGRESSIONS = { to: '/workshop/chords', label: 'Build a progression' }

/** In the order to read them. */
export const TOPICS: readonly Topic[] = [
  {
    id: 'notes', title: 'Musical notes', short: 'Seven letters, and where they live on your guitar',
    say: [
      'A {note} is one sound at one height. Music names them with seven letters: A, B, C, D, E, F and G. After G it starts again at A.',
      'When you reach the same letter again, it’s the same note, only higher. That distance is called an {octave}. Your ear hears the two as belonging together, like a man and a child singing the same tune.',
    ],
    try: 'Choose a letter. The neck shows every place that note lives. Press the spots to hear them.',
    guitar: 'Your open strings, from the thickest to the thinnest, are E, A, D, G, B and E. The two E strings are two octaves apart. Press any string at {fret} 12 and you get the same letter as the open string, one octave up.',
    tools: [{ to: '/instruments/tuner', label: 'Tune your strings to their notes' }],
    questions: [
      { ask: 'Which letter comes after G?', choices: ['H', 'A', 'There isn’t one'], answer: 1, why: 'The seven letters go round and round. After G you’re back at A, higher up.' },
      { ask: 'What note is the thickest string on a guitar in standard tuning?', choices: ['E', 'G', 'A'], answer: 0, why: 'It’s a low E. The thinnest string is an E too, two octaves higher.' },
    ],
  },
  {
    id: 'sharps', title: 'Sharps and flats', short: 'The five notes in between',
    say: [
      'Moving up one fret is called a {halfStep}. It’s the smallest move on a guitar.',
      'Most letters have another note between them. Going up from F, the next fret is F {sharp}, written F#. Going down from G, that same fret is G {flat}, written Gb. One sound, two names.',
      'Two pairs have nothing in between: B and C, and E and F. They’re already one fret apart.',
    ],
    try: 'Press each fret in turn along one string. Then switch between the sharp names and the flat names.',
    guitar: 'Start on the open A string. Fret 1 is A#, fret 2 is B, and fret 3 is already C. There’s only one fret between B and C, because nothing sits between them.',
    tools: [CHORDS],
    questions: [
      { ask: 'Which note is one fret above F?', choices: ['G', 'F#', 'E'], answer: 1, why: 'One fret up makes it sharp. G is two frets above F.' },
      { ask: 'How many frets are there from E up to F?', choices: ['One', 'Two'], answer: 0, why: 'E to F and B to C are the two pairs with nothing between them.' },
    ],
  },
  {
    id: 'chords', title: 'Chords', short: 'Three notes that make a mood',
    say: [
      'A {chord} is three or more notes at once. The one it’s named after is the {root}.',
      'To build a {major} chord, start at the root, go up four frets, then up three more. For a {minor} chord, swap them: up three, then up four.',
      'So major and minor differ by one note, moved by one fret. That tiny move changes the whole mood.',
    ],
    try: 'Switch between major and minor and listen to the middle note. Press each note by itself, then all three together.',
    guitar: 'A G major chord is only G, B and D. When you strum all six strings, you’re playing those three letters over and over at different heights. The same is true for Em, with E, G and B. The two chords share two of their notes, and that’s why they sit so well side by side.',
    chords: ['G', 'Em', 'C', 'Am'],
    tools: [CHORDS],
    questions: [
      { ask: 'What does the small m in Am mean?', choices: ['Major', 'Minor', 'Medium'], answer: 1, why: 'A small m means minor. A letter by itself, like A, is major.' },
      { ask: 'How far apart are a major chord and a minor chord with the same root?', choices: ['All three notes change', 'One note moves by one fret'], answer: 1, why: 'Only the middle note moves. Try D and Dm in the chord library to see it under your fingers.' },
    ],
  },
  {
    id: 'rhythm', title: 'Rhythm', short: 'When to strum, and when not to',
    say: [
      'The {beat} is the steady pulse you tap your foot to. Rhythm is what you play against it.',
      'Count “1 and 2 and 3 and 4 and”. The numbers are the beats. The “ands” are halfway between.',
      'Your strumming hand moves down on the numbers and up on the “ands”, all the time, even when it misses the strings on purpose. The misses make the pattern.',
    ],
    try: 'Press the boxes to choose when to {strum}, then press Play. Beat 3 is empty to begin with. Fill it in and hear what changes.',
    guitar: 'Hold a G chord and play down, down-up, up-down-up. Say it out loud first: “1, 2 and, and 4 and”. Your hand still goes down on 3, but it doesn’t touch the strings. Thousands of country and folk songs use this one.',
    chords: ['G'],
    tools: [PROGRESSIONS],
    questions: [
      { ask: 'Your hand passes the strings without touching them. Should it stop moving?', choices: ['Yes, wait for the next strum', 'No, keep it swinging'], answer: 1, why: 'The swing is your clock. If the hand keeps moving, the next strum lands in the right place.' },
      { ask: 'In “1 and 2 and”, which way does your hand usually move on “and”?', choices: ['Down', 'Up'], answer: 1, why: 'Down on the numbers, up on the “ands”.' },
    ],
  },
  {
    id: 'tempo', title: 'Tempo and BPM', short: 'How fast the song goes',
    say: [
      'Tempo is the speed of the beat. It’s counted in {bpm|BPM}, which is beats per minute. 60 BPM is one beat every second, like a clock.',
      'A few beats per minute either way can turn a sad song into a marching one.',
    ],
    try: 'Move the speed and listen to the same chords. Or tap along to a song you love to find out how fast it is.',
    guitar: 'If you can’t change chords in time, the speed is wrong, not your hands. Take 20 BPM off, play it cleanly three times, then add 5. Slow practice is how fast playing is made.',
    chords: ['G', 'C'],
    tools: [{ to: '/recording', label: 'Record with a click' }],
    questions: [
      { ask: 'How many beats are there in one minute at 60 BPM?', choices: ['60', '4', '120'], answer: 0, why: 'BPM means beats per minute, so 60 BPM is 60 beats in a minute, or one a second.' },
      { ask: 'You keep missing a chord change. What helps most?', choices: ['Playing it slower', 'Playing it faster to get past it'], answer: 0, why: 'Your hands learn what they repeat. Slow and right beats fast and wrong.' },
    ],
  },
  {
    id: 'meter', title: 'Time signatures', short: 'Counting in fours, threes and sixes',
    say: [
      'Beats come in groups, and the first one in each group feels heaviest. One group is a {bar}.',
      'The {timeSignature|time signature} says how to count. In 4/4 you count to four. In 3/4 you count to three, like a waltz.',
      'In 6/8 you count six quick ones, but you feel two big beats: ONE two three FOUR five six. It rocks, like a boat.',
    ],
    try: 'Choose one, press Play and count out loud. The big dot is the first beat of the bar.',
    guitar: 'For 3/4, play the lowest note of the chord on 1, then strum lightly on 2 and 3: “boom, chick, chick”. For 4/4, use low note, strum, low note, strum. You’ll hear both all over old country songs.',
    chords: ['C', 'G'],
    tools: [{ to: '/songs', label: 'Set a song’s time signature' }],
    questions: [
      { ask: 'You sway “1 2 3, 1 2 3”. What’s the time signature?', choices: ['4/4', '3/4'], answer: 1, why: 'Three beats in each bar is 3/4, the waltz feel.' },
      { ask: 'How many big beats do you feel in one bar of 6/8?', choices: ['Two', 'Six'], answer: 0, why: 'There are six quick counts, in two groups of three. Your foot taps twice.' },
    ],
  },
  {
    id: 'progressions', title: 'Chord progressions', short: 'Chords that lead somewhere',
    say: [
      'A {progression} is a few chords in an order you repeat. One of them feels like home. The others leave home, wander, and come back.',
      'You don’t need many. Whole songs use two or three.',
      'Nobody owns a chord progression this common. Use any of these for your own songs.',
    ],
    try: 'Pick a pattern and listen for the moment it comes home. Then change the home chord: the notes change, but the journey stays the same.',
    guitar: 'Play G, C, G, D, four beats each. Stop on D and wait. It feels unfinished, doesn’t it? Now play G. That pull back home is what keeps people listening.',
    chords: ['G', 'C', 'D', 'Em'],
    tools: [PROGRESSIONS],
    questions: [
      { ask: 'A song in G stops on a D chord. How does it feel?', choices: ['Finished', 'Like it wants to go on'], answer: 1, why: 'D pulls toward G. Stopping there leaves the door open, which can be a good trick on purpose.' },
    ],
  },
  {
    id: 'structure', title: 'Song structure', short: 'Verse, chorus, and why they take turns',
    say: [
      '{structure|Song structure} is the order the parts come in. Listeners like two things: something they know, and something new.',
      'The {verse} brings new words each time. The {chorus} brings back the part they know. A {bridge} comes once, late on, and changes the view.',
      'Plenty of folk songs have no chorus at all. They repeat one line at the end of each verse instead.',
    ],
    try: 'Choose a shape or build your own, then press Play. Each part has its own chords, so you can hear them take turns.',
    guitar: 'You can mark the parts without changing any chords. Pick the verse one string at a time, then strum the chorus. One guitar, two different rooms.',
    chords: ['G', 'C', 'D', 'Em'],
    tools: [{ to: '/workshop', label: 'Arrange one of your songs' }],
    questions: [
      { ask: 'Which part usually has new words each time?', choices: ['Verse', 'Chorus'], answer: 0, why: 'Verses carry the story forward. The chorus mostly comes back the same.' },
      { ask: 'Does a song need a bridge?', choices: ['Yes, always', 'No'], answer: 1, why: 'It’s there if the song starts to feel the same all the way through. Many good songs never need one.' },
    ],
  },
  {
    id: 'scales', title: 'Major and minor scales', short: 'The ladder tunes are made from',
    say: [
      'A {scale} is a ladder of seven notes that climbs from one note to the same note an {octave} higher. Most tunes stay on one ladder.',
      'The rungs aren’t evenly spaced. A {wholeStep} is two frets, and a {halfStep} is one.',
      'A {major} scale goes: whole, whole, half, whole, whole, whole, half. The natural {minor} scale goes: whole, half, whole, whole, half, whole, whole.',
    ],
    try: 'Pick a starting note and hear the ladder. Swap major for minor and listen to the third note drop.',
    guitar: 'You can play a scale on one string. Start on the open A string and press frets 2, 4, 5, 7, 9, 11 and 12. That’s A major. You’re playing the whole and half steps with your hand.',
    tools: [{ to: '/instruments/harmonica', label: 'Play the C scale on harmonica' }],
    questions: [
      { ask: 'How many frets is a whole step?', choices: ['One', 'Two', 'Three'], answer: 1, why: 'A half step is one fret, and two halves make a whole.' },
      { ask: 'You start on C and play only plain letters, with no sharps or flats. Which scale is it?', choices: ['C major', 'C minor'], answer: 0, why: 'C major uses C D E F G A B. That’s also what your C harmonica is built around.' },
    ],
  },
  {
    id: 'keys', title: 'Keys', short: 'A family of chords that get along',
    say: [
      'A {key} is the home a song lives in. If a song is in G {major}, it’s mostly made from the notes of the G major {scale}, and it feels finished on a G chord.',
      'Build a chord on each of those seven notes, using only notes from the scale, and you get a family of chords. Three are major, three are {minor}, and one is a tense one that people seldom use.',
      'Musicians number them with {numeral|Roman numerals}. Capitals are major and small letters are minor. That’s how “one, four, five” can mean the same journey in any key.',
    ],
    try: 'Choose a key and press its chords in any order. They’ll all get along. Come back to I to feel it land.',
    guitar: 'The key of G gives you G, C, D and Em, four shapes you may know already. If a song is too low to sing, keep the shapes and add a {capo}. On fret 2, the G shapes sound in the key of A.',
    chords: ['G', 'C', 'D', 'Em'],
    tools: [PROGRESSIONS, { to: '/instruments/harmonica', label: 'Will my harmonica fit this key?' }],
    questions: [
      { ask: 'In the key of G, which chord feels like home?', choices: ['C', 'D', 'G'], answer: 2, why: 'The key is named after its home chord.' },
      { ask: 'What does a small numeral, like vi, tell you?', choices: ['The chord is minor', 'The chord is quiet'], answer: 0, why: 'Capitals are major and small letters are minor. In G, vi is E minor.' },
    ],
  },
  {
    id: 'intervals', title: 'Intervals', short: 'The distance between two notes', later: true,
    say: [
      'An {interval} is the distance from one note to another. On a guitar you can count it in frets.',
      'Each distance has its own feeling, whichever note you start on. Seven frets, a perfect fifth, sounds open and strong. One fret, a minor second, sounds like a warning.',
      'The names count letters, including the first one. C to E is a third, because it covers C, D and E.',
    ],
    try: 'Choose a distance. Hear the two notes one after the other, then together.',
    guitar: 'From one string to the next thinner one is a perfect fourth, which is five frets. The exception is G to B, which is four. That’s why tuning by ear uses fret 5 on every string except the G string, where it’s fret 4.',
    tools: [{ to: '/workshop', label: 'Sing a melody idea' }],
    questions: [
      { ask: 'How many frets are there in an octave?', choices: ['7', '10', '12'], answer: 2, why: 'Twelve frets brings you back to the same letter. That’s why fret 12 matches the open string.' },
      { ask: 'A major chord starts with four frets up from the root. What is that interval called?', choices: ['A major third', 'A perfect fifth'], answer: 0, why: 'Four frets is a major third. Three frets is a minor third, and that’s what makes a chord minor.' },
    ],
  },
  {
    id: 'circle', title: 'Circle of fifths', short: 'A map of which keys are neighbors', later: true,
    say: [
      'The circle puts all twelve {major} keys on a clock face. Each step clockwise goes up a perfect fifth, which is seven frets.',
      'Neighbors share all but one of their notes, so they sound like family. Keys on opposite sides have very little in common.',
      'The inner ring holds each key’s {relative|relative minor}. It has the same notes, but a different home.',
    ],
    try: 'Press a key. Its neighbors light up, and those are the other two big chords in that key: {numeral|IV} on the left and V on the right.',
    guitar: 'Find G. On its left is C and on its right is D. Those are the three chords you need for hundreds of country songs. It works from anywhere on the circle, so it can find the three main chords of any key.',
    chords: ['C', 'G', 'D', 'Em'],
    tools: [PROGRESSIONS],
    questions: [
      { ask: 'Use the circle. What are the two neighbors of D?', choices: ['G and A', 'C and E', 'F and B'], answer: 0, why: 'G is one step back and A is one step on. D, G and A are the three main chords in the key of D.' },
      { ask: 'What’s the relative minor of C major?', choices: ['C minor', 'A minor', 'E minor'], answer: 1, why: 'A minor uses the same seven notes as C major, with A as home.' },
    ],
  },
]

export const findTopic = (id: string) => TOPICS.find((t) => t.id === id)
