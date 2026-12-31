# The Studio

A personal music studio that runs in your browser, for writing, learning and recording songs. Nothing you make is ever uploaded.

- **Write:** songs in sections, a rhyme finder, syllable counts, versions, running orders, chords above the words, printing
- **Chords:** progressions you can hear, a chord library for five tunings and your own, capo, fretboard
- **Practice:** guitar tuner, C harmonica chart and tunes, music theory and recording lessons with exercises
- **Record:** takes, layers with a click and count-in, delay correction, volume, pan, mute, solo, WAV export
- **Find:** a library of everything, with search, sorting, filters and audio import

It never writes lyrics. Recording passes its automatic tests, but nobody has judged it by ear yet, and the app says so.

## Start it

Open <https://benjaminwessel.github.io/the-studio/> in Chrome or Edge on a computer.

To give it its own icon, open **Storage and backup** and press **Install The Studio**, or use the install icon in the address bar. It's the same studio with the same songs. After the first visit it also opens without internet.

## Back up

Songs belong to one browser at one web address. Clearing the site's data erases them.

1. Open **Storage and backup** and press **Download a backup**.
2. Copy the file somewhere safe, such as a USB stick or another computer.
3. To bring it back, or to move to another browser, choose the file under **Restore from a backup**. It adds to what's there and never replaces it.

## If something goes wrong

| What you see | What to try |
|---|---|
| Songs are missing | Check that it's the same browser, the same profile and the same address, and not a private window. Look in the trash. Then restore a backup. |
| The microphone is blocked | Click the icon at the left end of the address bar, allow the microphone, and try again. |
| Music sounds wobbly or muffled when recorded | Turn off "audio enhancements" for the microphone in the computer's sound settings. |
| New tracks land late | Use wired headphones, then **Measure the delay** on the song's tracks page. |
| A recording was cut off by a crash | Reopen the studio. It offers to keep whatever was recorded. |
| A sound file won't import | Save it as an MP3 or WAV in the program it came from. |
| A new version is offered | Press the button to update. Songs stay. |

## Work on it

Needs Node 22.

```
npm install
npm start           # build it and open it at http://localhost:4321
npm run dev         # the same address, reloading as you edit
npm run lint
npm test            # unit tests
npm run test:e2e    # browser tests, against the production build
```

Songs made at localhost are separate from songs made on the website. If port 4321 is busy, the command stops instead of picking another port, because saved songs are tied to the address.

Every push to `main` runs the tests and, if they pass, publishes the website.

## How it's put together

- `src/data` saves everything. Screens use its functions and never touch the database directly. `drafts.ts` holds text while it's being typed.
- `src/audio` is the sound engine: recorder, player, mixdown, metronome, delay measurement, pitch detection. `src/music` is plain theory. `src/words` counts syllables and finds rhymes. None of them know about the interface.
- `src/studio` joins the sound engine to saved data. Only one thing plays at a time.
- `src/content` holds lessons, theory topics, the word list and prompts. `tests/lessons.test.ts` checks that every control a lesson names exists, and that technical words are explained.
- `src/features` has one folder for each room.

Each track plays through source, gain, pan and an empty insert slot. That slot is where EQ and reverb would go.

`public/pronunciations.txt` comes from the CMU Pronouncing Dictionary (see `public/pronunciations-license.txt`). Rebuild it with `npm run dictionary`.

Once a database version in `src/data/db.ts` has shipped, never edit it. Add a new version with an upgrade step and a test in `tests/migrations.test.ts`. Real songs depend on it.
