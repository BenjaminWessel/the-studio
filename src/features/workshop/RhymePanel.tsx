import { useDeferredValue, useMemo, useState } from 'react'
import { Term } from '../../components/Term'
import type { RhymeGroup } from '../../words/dictionary'
import type { DictionaryState } from './usePronunciations'

export function RhymePanel({ state, query, onQuery, atCursor }: {
  state: DictionaryState
  query: string
  onQuery: (word: string) => void
  atCursor: string | null
}) {
  const { dictionary } = state
  const wanted = useDeferredValue(query.trim().split(/\s+/).at(-1) ?? '')
  const result = useMemo(() => (dictionary && wanted ? dictionary.rhymes(wanted) : null), [dictionary, wanted])
  const nothing = result?.found && !result.perfect.length && !result.near.length
  return (
    <section aria-label="Rhyme finder" className="panel p-4">
      <h2 className="text-2xl">Rhyme finder</h2>
      <label className="mt-3 block">
        <span className="mb-1 block text-sm text-dust">Word to rhyme</span>
        <input className="field" value={query} onChange={(e) => onQuery(e.target.value)} />
      </label>
      {atCursor && atCursor.toLowerCase() !== query.toLowerCase() && (
        <button type="button" className="btn mt-2 w-full" onClick={() => onQuery(atCursor)}>Look up “{atCursor}”</button>
      )}
      {state.failed ? (
        <div role="alert" className="mt-4 text-alarm">
          The dictionary didn’t load. Check your connection.
          <button type="button" className="btn mt-2" onClick={state.retry}>Try again</button>
        </div>
      ) : !dictionary ? <p className="mt-4 text-dust">Opening the dictionary…</p> : null}
      {dictionary && !wanted && <p className="mt-4 text-dust">Type a word, or double-click one in your lyrics.</p>}
      <div aria-live="polite">
        {result && !result.found && (
          <p className="mt-4">“{wanted}” isn’t in the dictionary. Check the spelling, or try a word that ends with the same sound.</p>
        )}
        {nothing && <p className="mt-4">Nothing rhymes with “{wanted}”, not even nearly. Try ending the line on another word.</p>}
      </div>
      {result && result.perfect.length > 0 && (
        <Matches key={`p-${wanted}`} title={<Term id="perfectRhyme">Perfect rhymes</Term>} groups={result.perfect} onPick={onQuery} />
      )}
      {result && result.near.length > 0 && (
        <Matches key={`n-${wanted}`} title={<Term id="nearRhyme">Near rhymes</Term>} groups={result.near} onPick={onQuery} />
      )}
    </section>
  )
}

const FIRST = 18

function Matches({ title, groups, onPick }: { title: React.ReactNode; groups: RhymeGroup[]; onPick: (w: string) => void }) {
  const [open, setOpen] = useState<number[]>([])
  return (
    <div className="mt-5">
      <h3 className="text-xl text-amber">{title}</h3>
      {groups.map((g) => {
        const all = open.includes(g.syllables)
        return (
          <div key={g.syllables} className="mt-2">
            <h4 className="text-sm text-dust">{g.syllables} {g.syllables === 1 ? 'syllable' : 'syllables'}</h4>
            <ul className="-mx-1.5 flex flex-wrap">
              {(all ? g.words : g.words.slice(0, FIRST)).map((w) => (
                <li key={w}>
                  <button type="button" title={`Find rhymes for ${w}`} className="min-h-8 rounded px-1.5 hover:bg-raised hover:text-amber" onClick={() => onPick(w)}>{w}</button>
                </li>
              ))}
            </ul>
            {!all && g.words.length > FIRST && (
              <button type="button" className="link text-sm" onClick={() => setOpen([...open, g.syllables])}>Show all {g.words.length}</button>
            )}
          </div>
        )
      })}
    </div>
  )
}
