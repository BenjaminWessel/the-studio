import type { Lesson } from './types'

const RECORD = { to: '/recording', label: 'Open the Recording Room' }
const SONGS = { to: '/songs', label: 'Choose a song' }

/** In the order to read them. The groups are the ones on the Learning Center page. */
export const LESSONS: readonly Lesson[] = [
  // Getting started with recording
  {
    id: 'first-recording', group: 'Getting started with recording', title: 'Your first recording',
    what: 'Recording means a microphone listens to you play, and the computer keeps what it hears. One recording, from start to stop, is called a {take}. A program for this is called a {daw}, and you’re using a simple one now.',
    why: 'You hear yourself differently when you aren’t playing. A recording also catches ideas before you forget them.',
    when: 'Any time. Before you know the whole song, and before it sounds good.',
    how: [
      'Open the Recording Room and press “Turn on the microphone”. Choose Allow when the browser asks.',
      'Press “Test it for 4 seconds” and play something. You’ll hear it straight back.',
      'Press “Record”. Wait a second, play, wait a second, then press “Stop”.',
      'Press “Play” to hear it. It’s already saved.',
    ],
    example: 'Play one G chord, let it ring until it’s silent, then stop. Listen on headphones. Can you hear the room, a fan, a chair? Those are the first things to fix, and they cost nothing.',
    tools: [RECORD],
    questions: [
      { ask: 'You record a second time. What happens to the first recording?', choices: ['It’s replaced', 'It’s kept', 'The two are joined together'], answer: 1, why: 'Every recording is a new take. Nothing is ever recorded over.' },
      { ask: 'Why leave a second of quiet before you play?', choices: ['So the start of the first note isn’t cut off', 'The computer needs to warm up', 'It makes the file smaller'], answer: 0, why: 'A little quiet at each end keeps the first strum and the last ringing note whole.' },
    ],
  },
  {
    id: 'level', group: 'Getting started with recording', title: 'Not too quiet, not too loud',
    what: 'The {level} is how strong the sound is when it reaches the computer. There’s a wide safe area in the middle.',
    why: 'If it’s too quiet, you have to turn it up later, and the {hiss} comes up with it. If it’s too loud, the tops of the sound are cut off. That harsh crackle is called {clipping}, and it can’t be repaired.',
    when: 'Every time you sit down to record. Do it again whenever you move or change instrument.',
    how: [
      'Turn the microphone on in the Recording Room and watch the bar under “Level”.',
      'Play the loudest part of your song, not the quietest.',
      'Aim for between the two lines. The words under the bar tell you if it’s too quiet or too loud.',
      'To change it, move closer or further away. You can also change the microphone’s volume in your computer’s sound settings. The studio can’t change that for you.',
    ],
    example: 'Sing your quietest line, then your loudest. Set the level for the loud one. The quiet one will be fine.',
    demo: { id: 'level', names: ['Too quiet, then turned up', 'Good level', 'Too loud'], listen: 'Listen for the hiss behind the first one, and the rough edge on the last one. All three now play at the same loudness.' },
    tools: [RECORD],
    questions: [
      { ask: 'Which problem can’t be fixed afterwards?', choices: ['A bit too quiet', 'Too loud, so it crackles'], answer: 1, why: 'When the tops are cut off, that part of the sound is gone. If you’re not sure, go a little quieter.' },
      { ask: 'Which part of the song should you play while you set the level?', choices: ['The loudest', 'The quietest', 'The introduction'], answer: 0, why: 'If the loudest part fits, everything else does too.' },
    ],
  },
  {
    id: 'takes', group: 'Getting started with recording', title: 'Play it more than once',
    what: 'Musicians nearly always record the same part several times, then choose the best {take}.',
    why: 'You play better when you know this isn’t the only try. The third take is often looser than the first, and the tenth is often tired.',
    when: 'Whenever you’re recording something you’d like to keep.',
    how: [
      'Record a take, then press “Record” again. The old one stays.',
      'In the list below, press “Edit” to name each take or write a note about it.',
      'Press “Favorite” on the ones you like.',
      'In a song with tracks, open “Takes, left and right, timing” and use “Which take plays?” to swap between them.',
    ],
    example: 'Record one verse three times. Take a five-minute break. Listen to all three without playing along, and mark the one that makes you feel something, even if it has a mistake.',
    tools: [RECORD],
    questions: [
      { ask: 'Take 2 has a small slip but the most feeling. Take 3 is clean but flat. Which one should you keep?', choices: ['Take 2', 'Take 3', 'Both. Decide later with fresh ears'], answer: 2, why: 'Nothing has to be thrown away, and choices are easier the next day. Many great records kept the take with the slip.' },
    ],
  },
  // Understanding microphones
  {
    id: 'mic-types', group: 'Understanding microphones', title: 'What kind of microphone do you have?',
    what: 'A microphone turns moving air into an electrical signal. The one built into a laptop is tiny and hears the whole room. A {dynamicMic|dynamic microphone} is tough, and mostly hears what’s close to it. A {condenserMic|condenser microphone} catches more detail, and more of the room too.',
    why: 'Knowing what yours is good at tells you where to put it. Where it sits matters more than what it cost.',
    when: 'Before you buy anything. The microphone you already have is enough to learn on.',
    how: [
      'Turn the microphone on in the Recording Room.',
      'If you have more than one, choose it under “Which microphone?”.',
      'Press “Test it for 4 seconds” with each one, and compare.',
      'If the studio says call processing is still on, follow its note. That feature is made for phone calls and hurts music.',
    ],
    example: 'A plain USB microphone plugs straight into the computer. A microphone with a round three-pin {xlr} plug needs a small box in between, which has its own lesson later.',
    tools: [RECORD],
    questions: [
      { ask: 'Your room is noisy. Which microphone usually hears less of it?', choices: ['Dynamic', 'Condenser', 'The one in the laptop'], answer: 0, why: 'A dynamic microphone used up close mostly hears what’s right in front of it.' },
      { ask: 'What usually changes the sound most, for free?', choices: ['A gold-plated cable', 'Moving the microphone', 'A longer song title'], answer: 1, why: 'A few inches can change the sound more than a new microphone.' },
    ],
  },
  {
    id: 'mic-distance', group: 'Understanding microphones', title: 'Close or far, and the room around you',
    what: 'A microphone hears two things: you, and your sound bouncing off the walls. The closer it is, the more it hears you.',
    why: 'Too much bounce makes a recording sound far away and blurry, and you can’t take it out later. You can always add space afterwards.',
    when: 'Each time you set up. A bare kitchen and a carpeted bedroom are very different.',
    how: [
      'Choose a room with soft things in it: a bed, curtains, a rug, a full closet.',
      'Turn off fans. Move away from the computer if it hums.',
      'Start with the microphone about a hand’s length or two away.',
      'Record ten seconds, move closer, record again. Compare them in the list of recordings.',
    ],
    example: 'Clap once in the middle of a room. If you hear a ringing tail after the clap, the microphone will hear it too. Try the same clap next to an open closet full of clothes.',
    demo: { id: 'room', names: ['Close, soft room', 'Far away, bare room'], listen: 'Listen to the gaps between the strums. In the second one they fill up with the room.' },
    tools: [RECORD],
    questions: [
      { ask: 'Your recording sounds like it was made in a bathroom. What should you try first?', choices: ['Move the microphone closer', 'Play louder', 'Buy new strings'], answer: 0, why: 'Closer means more of you and less of the walls. Soft furniture helps too.' },
    ],
  },
  // Guitar
  {
    id: 'guitar-mic', group: 'Recording acoustic guitar', title: 'Where to point the microphone',
    what: 'An acoustic guitar sounds different at every spot. The sound hole is deep and boomy. The neck is thin and clear. Where the neck meets the body is a happy middle.',
    why: 'A microphone aimed straight at the sound hole hears a big low “whoomp” that buries your voice later.',
    when: 'Whenever you record your guitar with a microphone.',
    how: [
      'Sit where you’ll play, then point the microphone at the 12th {fret}, which is close to where the neck joins the body.',
      'Put it about 6 to 12 inches (15 to 30 cm) away.',
      'Check the level while you {strum} your hardest, then press “Record”.',
      'Too boomy? Move it toward the neck. Too thin? Move it toward the body. Small moves make big changes.',
    ],
    example: 'Record the same four chords three times: at the 12th fret, at the sound hole, and near the bridge, where the strings end on the body. Name each take with “Edit”. You’ll never forget the difference.',
    tools: [RECORD, { to: '/instruments/tuner', label: 'Tune up first' }],
    questions: [
      { ask: 'Your guitar recording is boomy. Which way should you move the microphone?', choices: ['Toward the sound hole', 'Toward the neck', 'Behind the guitar'], answer: 1, why: 'The deep boom comes from the sound hole. Aiming away from it cleans things up.' },
      { ask: 'About how far away is a good place to start?', choices: ['Touching the strings', '6 to 12 inches (15 to 30 cm)', 'Across the room'], answer: 1, why: 'Close enough to hear you more than the room, and far enough to hear the whole guitar.' },
    ],
  },
  {
    id: 'guitar-ready', group: 'Recording acoustic guitar', title: 'Get the guitar ready',
    what: 'A recording keeps everything: a string slightly out of tune, a buzz, a watch tapping the wood.',
    why: 'Two minutes before you start can save you an hour of recording it again. If the guitar is out of tune, everything you add later will clash with it.',
    when: 'Before every recording, and again between takes. Strings move as they warm up.',
    how: [
      'Open the Instrument Room and choose “Tuner”. Go round all six strings twice.',
      'If your song uses a {capo}, put it on now and check the tuning again. Capos often pull strings a little too high.',
      'Take off watches and bracelets. Empty your shirt pocket.',
      'Record ten seconds and listen for buzzes before you play the real thing.',
    ],
    example: 'New strings sound bright and jangly, and drift out of tune for a day or two. If you change them for a recording, do it a couple of days before.',
    tools: [{ to: '/instruments/tuner', label: 'Open the tuner' }, RECORD],
    questions: [
      { ask: 'You put a capo on. What should you check?', choices: ['The tuning', 'The microphone cable', 'Nothing'], answer: 0, why: 'A capo squeezes the strings and can pull them slightly too high.' },
    ],
  },
  // Vocals
  {
    id: 'vocals-mic', group: 'Recording vocals', title: 'Singing into a microphone',
    what: 'Your voice changes more with distance than any instrument does. Close is warm and private. Further away is more natural, with more of the room.',
    why: 'In a country or folk song, the words are the point. A steady distance keeps every word at the same strength.',
    when: 'Whenever you record singing or talking.',
    how: [
      'Stand or sit up straight, with the microphone level with your mouth.',
      'Stay about a hand’s width away. Point it a little to one side of your mouth, so your breath goes past it.',
      'Sing the loudest line and check the level.',
      'Lean back a little for loud notes, and come in for soft ones.',
      'If you’re singing over your guitar, wear headphones so the microphone hears only you.',
    ],
    example: 'Say “Peter put the paper by the piano” right into the microphone, then slightly past it. The thump on each p is called a {plosive|pop}. It nearly disappears in the second one.',
    tools: [RECORD],
    questions: [
      { ask: 'Every “p” makes a thump. What helps?', choices: ['Singing slightly past the microphone', 'Turning the microphone up', 'Holding it right against your lips'], answer: 0, why: 'The thump is a puff of air. Aim it past the microphone and it has nothing to hit. A thin fabric screen helps as well.' },
      { ask: 'Why wear headphones while you sing over a guitar track?', choices: ['So the microphone doesn’t record the guitar again', 'To protect the microphone', 'It makes you louder'], answer: 0, why: 'Through speakers, the guitar would leak into your vocal, and you couldn’t take it out.' },
    ],
  },
  {
    id: 'vocals-feel', group: 'Recording vocals', title: 'When you don’t like your own voice',
    what: 'Almost everybody dislikes their recorded voice at first. You normally hear yourself partly through the bones of your head, which adds depth. A recording leaves that out.',
    why: 'If you know this, you won’t throw away good takes for the wrong reason.',
    when: 'The first few weeks of recording. It fades as you get used to it.',
    how: [
      'Warm up first. Hum for a minute, then sing the song once without recording.',
      'Record the whole verse, not one line at a time. It keeps the story in your voice.',
      'Make three takes, then stop and do something else for a while.',
      'Come back and press “Favorite” on the one you believe.',
    ],
    example: 'Try one take as if you were telling the story to one person across a kitchen table. Try another as if you were on a stage. Which fits these words?',
    tools: [RECORD, { to: '/workshop', label: 'Open your lyrics' }],
    questions: [
      { ask: 'Why does your recorded voice sound strange to you?', choices: ['The recording is wrong', 'You’re used to hearing it through your own head too', 'Your microphone is too cheap'], answer: 1, why: 'Other people have always heard you the way the recording sounds, and they’re used to it.' },
    ],
  },
  // Harmonica
  {
    id: 'harmonica-mic', group: 'Recording harmonica', title: 'Harmonica without the squeal',
    what: 'A harmonica is small, bright and louder than it feels, because it’s right under your nose.',
    why: 'If you keep the level you used for your voice, the harmonica can be too loud and crackle.',
    when: 'Whenever you record harmonica, by itself or in a neck holder.',
    how: [
      'Start further back than for singing: about 12 inches (30 cm).',
      'Check the level on your loudest note, then press “Record”.',
      'Breathe softly. A gentle breath sounds bigger on a recording than a hard one.',
      'In a song with tracks, choose “New harmonica track” so it stays separate from your voice and guitar.',
    ],
    example: 'With a neck holder, you could play guitar and harmonica at once in front of one microphone. It sounds natural, but you can’t change one without the other later. If you record them one at a time, you can.',
    tools: [RECORD, { to: '/instruments/harmonica', label: 'Practice the harmonica part' }],
    questions: [
      { ask: 'You just recorded vocals. What should you change before the harmonica?', choices: ['Move back and check the level again', 'Move closer', 'Nothing'], answer: 0, why: 'Harmonica is usually louder and brighter than singing.' },
      { ask: 'Why record guitar and harmonica separately?', choices: ['You can change one without the other later', 'The browser can’t hear both', 'It’s faster'], answer: 0, why: 'Separate tracks have their own volume and their own takes.' },
    ],
  },
  // Multitrack
  {
    id: 'layers', group: 'Multitrack recording', title: 'One layer at a time',
    what: 'Multitrack recording means recording one part, then playing it back while you record the next. Each part is its own {track}, like clear sheets stacked on top of each other.',
    why: 'You only have two hands. This way you can be the guitarist, the singer and the harmonica player on one song.',
    when: 'When you want more than one part, or want to fix the singing without playing the guitar again.',
    how: [
      'Open a song’s tracks from the Recording Room.',
      'Record the guitar first, with “New guitar track” chosen under “Record onto”.',
      'Put headphones on. Choose “New vocal track”, press “Record”, and sing along with yourself.',
      'Do the same for harmonica with “New harmonica track”.',
      'Press “Play” to hear them all together.',
    ],
    example: 'Start with one verse, not a whole song. Guitar, then voice, then two harmonica notes at the end. You’ll have a finished, layered recording in one evening.',
    tools: [RECORD],
    questions: [
      { ask: 'What do you need for the second track, so the first doesn’t leak into it?', choices: ['Headphones', 'A second computer', 'Speakers turned up'], answer: 0, why: 'Headphones keep the first track in your ears and out of the microphone.' },
      { ask: 'Which part usually goes first?', choices: ['The one that keeps time, like the guitar', 'The harmonica solo', 'It must be the voice'], answer: 0, why: 'Everything else leans on the first track, so it helps if that one is steady. There’s no rule, though.' },
    ],
  },
  {
    id: 'click', group: 'Multitrack recording', title: 'Playing with a click',
    what: 'A {metronome} is a steady click in your headphones. The {countIn|count-in} is a few clicks before the recording starts, so you know when to come in.',
    why: 'If the guitar speeds up in the chorus, the voice and harmonica have to chase it. A click keeps every layer in the same place.',
    when: 'When you plan to add more layers. For a loose, quiet song on one guitar, it’s fine without.',
    how: [
      'On a song’s tracks page, find the Metronome panel. Press “Tap the speed” in time with your song.',
      'Press “Hear the click” and play along for a minute before you record.',
      'Under “Count-in before recording”, choose one or two {bar|bars}. One bar is one group of beats.',
      'Don’t want it? Turn off “Click along while playing and recording”.',
    ],
    example: 'Set it to 80 {bpm|BPM} and strum once on each click. When you strum exactly on the click, it seems to vanish. That’s what being in time feels like.',
    tools: [SONGS, { to: '/theory/tempo', label: 'Learn about speed' }],
    questions: [
      { ask: 'Does the click end up in your finished song?', choices: ['No, it only goes to your headphones', 'Yes, always'], answer: 0, why: 'It’s never part of a recording or an exported mix. But if you use speakers, the microphone can hear it.' },
    ],
  },
  {
    id: 'delay', group: 'Multitrack recording', title: 'Why layers can land late',
    what: 'Sound takes a moment to travel into the computer, through it, and out to your ears. This {latency|delay} is tiny, but you can hear it when two parts should hit together.',
    why: 'Without a correction, everything you record on top lands a little behind.',
    when: 'Once for each microphone and pair of headphones, before your first layered song.',
    how: [
      'On a song’s tracks page, find “Line up your tracks” and follow the three steps there.',
      'Press “Measure the delay” and keep still while it clicks. From then on, new takes are moved into place for you.',
      'If a track still sounds late, open “Takes, left and right, timing” and press “Earlier” until it sits right.',
      'Use headphones with a wire if you can. Wireless ones add a long delay that keeps changing.',
    ],
    example: 'Tap the table with both hands at once: “dum”. Now let one hand land just after the other: “ta-dum”. Two guitars that are slightly apart sound like the second one.',
    demo: { id: 'timing', names: ['Lined up', 'A tenth of a second late'], listen: 'Two guitar parts play together. In the second version, the high one is about a tenth of a second behind.' },
    tools: [SONGS],
    questions: [
      { ask: 'Your new track sounds late against the guitar. Which button do you press?', choices: ['Earlier', 'Later', 'Mute'], answer: 0, why: 'Earlier slides the late track forward to meet the others. The recording itself isn’t changed.' },
    ],
  },
  // Mixing
  {
    id: 'balance', group: 'Mixing basics', title: 'Balance comes first',
    what: 'Mixing is deciding how loud each {track} is next to the others. The result is called the {mix}.',
    why: 'If people can’t hear the words, they can’t follow the story. Good balance alone gets a song most of the way.',
    when: 'After you’ve recorded all the parts, with rested ears.',
    how: [
      'On the song’s tracks page, pull every “Volume” slider down a bit, so there’s room to move.',
      'Press “Play” and bring up the most important part first. For your songs, that’s probably the voice.',
      'Bring up the guitar until it holds the voice without covering it.',
      'Add the harmonica last. It should answer the voice, not talk over it.',
    ],
    example: 'Turn the whole thing down until you can barely hear it. The last thing you can still make out should be the voice.',
    demo: { id: 'balance', names: ['Tune buried', 'Tune up front'], listen: 'The harmonica tune stands in for a voice here. Notice how hard you have to work to follow it in the first one.' },
    tools: [SONGS],
    questions: [
      { ask: 'You can’t hear the words. What should you try first?', choices: ['Turn the guitar down a little', 'Turn everything up'], answer: 0, why: 'Turning something else down is often better than turning things up, and it leaves room before the mix gets too loud.' },
      { ask: 'What’s a good way to test the balance?', choices: ['Listen very quietly', 'Listen as loud as you can'], answer: 0, why: 'Almost anything sounds exciting when it’s loud. Quiet listening shows what sticks out and what’s missing.' },
    ],
  },
  {
    id: 'mute-solo', group: 'Mixing basics', title: 'Listen to one thing at a time',
    what: '{mute|Mute} silences one track. {solo|Solo} silences all the others.',
    why: 'When something sounds wrong, these help you find where it’s coming from.',
    when: 'When you hear a buzz, a wrong note or a mess, and don’t know which track it’s on.',
    how: [
      'Click the waveform just before the problem spot, then press “Play”.',
      'Press “Solo” on each track in turn until you hear the problem by itself.',
      'Turn Solo off again. Fix that part, or choose another take.',
      'Press “Mute” on a track to ask whether the song needs it at all.',
    ],
    example: 'Mute the harmonica in the first verse of your song. If the verse feels more private, maybe the harmonica should wait. To leave it out of only one verse, record it that way. The studio can’t cut a recording into pieces yet.',
    tools: [SONGS],
    questions: [
      { ask: 'You export the mix while Solo is on for the guitar. What’s in the file?', choices: ['Only the guitar', 'Everything'], answer: 0, why: 'The export is exactly what you hear. Turn Solo off first if you want every track.' },
    ],
  },
  {
    id: 'panning', group: 'Panning', title: 'Left, right and middle',
    what: 'To {pan} a sound is to place it between your left ear and your right ear. A recording with two sides like this is in {stereo}.',
    why: 'When everything sits in the middle, the parts cover each other. Move two of them apart and you can hear both, without turning anything up.',
    when: 'After the volumes are right, and when you have at least two parts that aren’t the voice.',
    how: [
      'On a track, open “Takes, left and right, timing”.',
      'Move “Left and right”. The words tell you how far it’s gone.',
      'Leave the lead voice in the middle.',
      'Put the guitar a little to one side, around 20% to 30%, and the harmonica about the same on the other.',
      'Check it on headphones and on a speaker.',
    ],
    example: 'Record the same guitar part twice. Put one 60% left and the other 60% right, with your voice between them. It’s a common trick for making a small song feel wide.',
    demo: { id: 'pan', names: ['All in the middle', 'Spread out'], listen: 'Use headphones for this one. Two guitars and a tune play in both versions. Only their places change.' },
    tools: [SONGS],
    questions: [
      { ask: 'Where does the lead voice usually go?', choices: ['The middle', 'Far left', 'Far right'], answer: 0, why: 'The middle comes from both sides equally, so the words reach everybody.' },
      { ask: 'Someone listens on one small phone speaker. What happens to left and right?', choices: ['They’re blended together', 'They hear only the left'], answer: 0, why: 'Left and right usually get mixed into one. That’s why the balance has to work before you spread things out.' },
    ],
  },
  // Exporting
  {
    id: 'export', group: 'Exporting finished music', title: 'Make a file you can share',
    what: 'Exporting blends your tracks into one sound file. The studio makes a {wav|WAV} file, which keeps everything.',
    why: 'Your songs live in this browser. A file can go in a message, on a phone, or anywhere else.',
    when: 'When you like the mix, and also when you don’t. Listening in the car or on a walk will show you what to change.',
    how: [
      'On the song’s tracks page, press “Export the mix as WAV”. It lands in your downloads folder.',
      'If the parts are too loud together, the studio turns the whole mix down so it can’t crackle, and tells you.',
      'For one recording by itself, press “Export WAV” next to it.',
      'A WAV is not a backup of your project. For that, open “Storage and backup”.',
    ],
    example: 'Export the song and play it on your phone, a kitchen speaker and in a car. Write down one thing to change. Change only that, and export it again.',
    tools: [SONGS, { to: '/storage', label: 'Storage and backup' }],
    questions: [
      { ask: 'Which file lets you keep working on the song later?', choices: ['The exported WAV', 'A backup of the studio'], answer: 1, why: 'The WAV is one finished sound. The backup holds the separate tracks, takes, lyrics and settings.' },
    ],
  },
  {
    id: 'release', group: 'Exporting finished music', title: 'Putting a song out into the world', later: true,
    what: 'Streaming services don’t usually take songs straight from musicians. You upload the finished file to a {distributor}, and they send it on.',
    why: 'It’s good to know the path early, because it’s shorter than most people think.',
    when: 'When you have a song you’d be happy to hear next to other people’s.',
    how: [
      'Export the mix as a {wav|WAV}. Distributors usually ask for that kind of file.',
      'Keep a note of the title, the date, and everyone who helped write or play it. The song’s notes are a good place.',
      'The studio’s part ends there. Uploading, cover art and payments happen on the distributor’s own site.',
    ],
    example: 'You wrote it, so it’s yours. If a friend wrote the chorus with you, agree on how you’ll share it before you release it, in writing. An unhurried talk now saves a hard one later.',
    missing: 'The studio can’t upload songs anywhere. It never sends your music off this computer.',
    tools: [SONGS],
    questions: [
      { ask: 'What does a distributor do?', choices: ['Sends your song to streaming services', 'Records your song', 'Writes your cover letter'], answer: 0, why: 'They pass your file on and collect what it earns. Compare their prices and rules before you choose one.' },
    ],
  },
  // Later
  {
    id: 'interfaces', group: 'Understanding audio interfaces', title: 'The box between microphone and computer', later: true,
    what: 'An {interface|audio interface} takes the signal from a music microphone and turns it into something the computer can record. It also has a headphone socket and a knob for {gain}, which sets how strong the signal is.',
    why: 'Microphones with a round {xlr} plug can’t connect to a computer without one. An interface is usually quieter, too, and easier to turn up and down.',
    when: 'Only if you buy an XLR microphone, or the one you have is holding you back. A USB microphone has a small interface built in.',
    how: [
      'Plug the interface into the computer, and the microphone into its first input.',
      'If the microphone is a condenser, switch on {phantom|phantom power}. The button is often marked 48V.',
      'In the Recording Room, choose the interface under “Which microphone?”.',
      'Turn its gain knob until the level sits between the two lines.',
      'Plug your headphones into the interface, then use “Measure the delay” again, because it will have changed.',
    ],
    example: 'A simple home setup is one microphone, one small interface with one or two inputs, and a pair of closed headphones. You don’t need more than that to make a record.',
    missing: 'The studio records one microphone at a time, as one {mono} track. If your interface has more inputs, record one part and then the next.',
    tools: [RECORD],
    questions: [
      { ask: 'You have a USB microphone. Do you need an audio interface?', choices: ['No', 'Yes'], answer: 0, why: 'A USB microphone does the interface’s job itself.' },
      { ask: 'Your condenser microphone makes no sound through the interface. What should you check?', choices: ['Phantom power', 'The guitar’s tuning'], answer: 0, why: 'Most condenser microphones need electricity from the interface. Look for a 48V button.' },
    ],
  },
  {
    id: 'eq', group: 'EQ', title: 'Turning down the boom', later: true,
    what: '{eq|EQ} turns part of a sound up or down: the deep part, the middle, or the bright part. The bass and treble knobs in a car are a simple EQ.',
    why: 'Guitar, voice and harmonica share a lot of the same space. If you take a little boom out of the guitar, the voice gets clearer without being louder.',
    when: 'When the balance is right but something is still muddy, harsh or dull.',
    how: [
      'You can get the same result earlier, with the microphone. Move it toward the neck for less boom.',
      'Move it a little off to the side for less harshness.',
      'Record it again and compare the two takes under “Which take plays?”.',
      'Or save a take as a {wav|WAV} file with “Export WAV”, and try EQ in another program.',
    ],
    example: 'A singer sounds as if they have a blanket over them. Before turning up the bright part, try turning down the boomy part. Taking away often works better than adding.',
    missing: 'The studio has no {eq} controls yet. There’s a place reserved for them.',
    demo: { id: 'eq', names: ['Boomy', 'Boom turned down'], listen: 'The first one was made boomy on purpose. The second is the same playing with its deep part turned down and its bright part up a touch.' },
    tools: [{ to: '/learning/guitar-mic', label: 'Where to point the microphone' }],
    questions: [
      { ask: 'The guitar covers the voice with low rumble. What would you do with EQ?', choices: ['Turn down the guitar’s deep part', 'Turn up the guitar’s deep part'], answer: 0, why: 'You’re making room for the voice, not changing how loud it is.' },
    ],
  },
  {
    id: 'reverb', group: 'Reverb', title: 'Adding a sense of space', later: true,
    what: '{reverb|Reverb} is what a room does to a sound. Program makers copy it, so a song recorded in a bedroom can sound as if it was played in a church.',
    why: 'A close recording can feel dry, as if the singer were inside your ear. A little space makes it feel real, and helps separate parts sound as if they’re in one place.',
    when: 'Near the end of mixing. If you notice it as an effect, there’s probably too much.',
    how: [
      'For now, use a real room. Record the harmonica from a few steps back, in a bigger room.',
      'Keep the voice close and the harmonica further off. That gives a feeling of front and back.',
      'Compare it with a close take under “Which take plays?”. A real room can’t be taken off again, so keep both.',
    ],
    example: 'Many old country records used a real room, sometimes with a speaker and a microphone in it, to get this sound. Your stairwell might work.',
    missing: 'The studio has no {reverb} control yet. There’s a place reserved for it.',
    demo: { id: 'reverb', names: ['None', 'A little', 'Too much'], listen: 'Listen to how each version ends its notes. In the last one, the chords run into each other.' },
    tools: [{ to: '/learning/mic-distance', label: 'Close or far, and the room' }],
    questions: [
      { ask: 'What does a lot of reverb do to a singer?', choices: ['Makes them seem further away', 'Makes them seem closer'], answer: 0, why: 'We hear more of the room when someone is far off, so our ears read reverb as distance.' },
    ],
  },
  {
    id: 'compression', group: 'Compression', title: 'Evening out loud and soft', later: true,
    what: '{compression|Compression} turns down the loudest moments, very fast. Then the whole thing can be turned up. The soft words come forward and the loud ones stop jumping out.',
    why: 'Singing has big {dynamics}: a whisper in the verse and a shout in the chorus. In a car, the whisper would vanish.',
    when: 'On a voice that’s sometimes too soft and sometimes too loud, after you’ve tried your best with the volume.',
    how: [
      'You can do a lot by hand. Lean in for quiet lines, and lean back for loud ones.',
      'Do several takes, and choose the steadiest under “Which take plays?”.',
      'If you want more, save a take as a {wav|WAV} file with “Export WAV”, and try compression in another program.',
    ],
    example: 'Think of a friend with a hand on the volume knob, who turns you down each time you shout and back up when you stop. That’s all it is.',
    missing: 'The studio has no {compression} control yet. There’s a place reserved for it.',
    demo: { id: 'compression', names: ['Uneven', 'Evened out'], listen: 'In the first, one hard strum jumps out of each bar and the soft ones hide. It’s a strong setting, so that you can hear it clearly.' },
    tools: [{ to: '/learning/vocals-mic', label: 'Singing into a microphone' }],
    questions: [
      { ask: 'What does compression turn down?', choices: ['The loudest moments', 'The softest moments', 'The high notes'], answer: 0, why: 'It only reacts to loudness, not to how high or low a note is.' },
      { ask: 'What’s the risk of using too much?', choices: ['The feeling goes flat', 'The song gets longer'], answer: 0, why: 'Some of the emotion is in the difference between soft and loud. Leave some of it in.' },
    ],
  },
  {
    id: 'mastering', group: 'Mastering', title: 'The final polish', later: true,
    what: '{mastering|Mastering} works on the finished mix as one piece. It usually means small touches of {eq|EQ} and {compression}, and then setting the final loudness.',
    why: 'It helps a song sit next to other songs without seeming dull or quiet. On an album, it helps the songs belong together.',
    when: 'Last of all, on a mix you already like. It can’t rescue a bad balance.',
    how: [
      'Get the balance right first. That matters far more.',
      'Make a {wav|WAV} file with “Export the mix as WAV”. The studio only turns the mix down if it’s too loud. It never pushes it up.',
      'Leave it alone for a few days. Listen again next to a song you love, with both at the same volume.',
      'When you’re ready to release something, send the WAV to a mastering engineer or an online mastering service.',
    ],
    example: 'Louder almost always seems better for the first few seconds. That’s why this demo plays the two versions at the same loudness first. Then you can judge the change itself.',
    missing: 'The studio has no {mastering} tools. Your exported mix is exactly what you hear, with nothing added.',
    demo: { id: 'mastering', names: ['The mix', 'Mastered, same loudness', 'Mastered, full loudness'], listen: 'The second is a little less boomy, a little brighter and more even. The difference is small, and it should be.' },
    tools: [{ to: '/learning/balance', label: 'Balance comes first' }],
    questions: [
      { ask: 'The voice is too quiet in your mix. Will mastering fix it?', choices: ['No, go back and fix the balance', 'Yes'], answer: 0, why: 'Mastering changes the whole mix together. It can’t reach in and turn up one part.' },
    ],
  },
]

export const findLesson = (id: string) => LESSONS.find((l) => l.id === id)
