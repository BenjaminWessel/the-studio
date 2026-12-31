# The Studio

A personal music studio that runs in your browser. Songs are saved in the browser you use, and are never uploaded.

**Built so far:** songs, sections, lyrics, saved versions, backup and restore (phase 1), and a lyric workshop with a rhyme finder, syllable counts, version comparison, running orders, text export and printing (phase 2 of 8).

## Use it

Open the website in Chrome or Edge. After the first visit it also opens without internet.

Your songs belong to one browser at one web address. To move them, open **Storage and backup**, download a backup, and restore it in the other browser. Clearing the site's data in the browser erases your songs, so back up first.

## Work on it

Needs Node 22.

```
npm install
npm run dev         # http://localhost:4321
npm run lint
npm test            # unit tests
npm run test:e2e    # browser tests, against the production build
```

Songs made at localhost are separate from songs made on the website. If port 4321 is busy, the command stops instead of picking another port, because saved songs are tied to the address.

Every push to `main` runs the tests and, if they pass, publishes the website.

## How it's put together

- `src/data` saves everything. Screens use its functions and never touch the database directly.
- `src/data/drafts.ts` holds text while it is being typed, until it is safely saved.
- `src/music` is plain music logic, with no interface code.
- `src/words` counts syllables, finds rhymes and compares lyrics. It never writes any.
- `src/content` holds the wording for rooms and the word list.

`public/pronunciations.txt` comes from the CMU Pronouncing Dictionary (see `public/pronunciations-license.txt`). Rebuild it with `npm run dictionary`.

Once a database version in `src/data/db.ts` has shipped, never edit it. Add a new version with an upgrade step and a test in `tests/migrations.test.ts`. Real songs depend on it.
