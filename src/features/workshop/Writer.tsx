import { useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { attempt } from '../../components/notices'
import { Term } from '../../components/Term'
import type { Draft } from '../../data/drafts'
import { useBeginnerMode, useSetting } from '../../data/hooks'
import { setSetting } from '../../data/settings'
import { repeatedWords } from '../../words/text'
import type { LyricTools } from './LyricField'
import { RhymePanel } from './RhymePanel'
import { usePronunciations } from './usePronunciations'

export function Toggle({ name, on, children }: { name: string; on: boolean; children: ReactNode }) {
  return (
    <button
      type="button" aria-pressed={on} className={`btn ${on ? 'border-amber bg-raised text-amber' : ''}`}
      onClick={() => void attempt('Changing that', () => setSetting(name, !on))}
    >
      {children}
    </button>
  )
}

function UndoButtons({ draft }: { draft: Draft }) {
  useSyncExternalStore(draft.subscribe, draft.getValue)
  return (
    <>
      <button type="button" className="btn btn-quiet" disabled={!draft.canUndo} onClick={() => draft.undo()}>Undo</button>
      <button type="button" className="btn btn-quiet" disabled={!draft.canRedo} onClick={() => draft.redo()}>Redo</button>
    </>
  )
}

/** The page, its tools and the rhyme finder. The same for songs and loose ideas. */
export function Writer({ text, controls, bar, onCursor, children }: {
  /** Everything written so far, for spotting repeated words. */
  text: string
  controls?: ReactNode
  /** Extra tools that stay in view while writing. */
  bar?: ReactNode
  onCursor?: LyricTools['onCursor']
  children: (tools: LyricTools) => ReactNode
}) {
  const beginner = useBeginnerMode()
  const syllables = useSetting('writer.syllables', true)
  const repeats = useSetting('writer.repeats', false)
  const rhymes = useSetting('writer.rhymes', true)
  const state = usePronunciations(syllables || rhymes)
  const repeated = useMemo(() => (repeats ? repeatedWords(text) : null), [repeats, text])
  const [active, setActive] = useState<Draft | null>(null)
  const [atCursor, setAtCursor] = useState<string | null>(null)
  const [query, setQuery] = useState('')

  const tools: LyricTools = {
    dictionary: state.dictionary, syllables, repeated, ...(onCursor ? { onCursor } : {}),
    onActive: setActive,
    onWord: (word, chosen) => {
      setAtCursor(word)
      if (chosen && word) setQuery(word)
    },
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {controls}
        <Toggle name="writer.syllables" on={syllables}>Syllables</Toggle>
        <Toggle name="writer.repeats" on={repeats}>Repeated words</Toggle>
        <Toggle name="writer.rhymes" on={rhymes}>Rhymes</Toggle>
        {active && <UndoButtons draft={active} />}
      </div>
      {bar}
      <div className={`mt-6 grid items-start gap-8 ${rhymes ? 'lg:grid-cols-[minmax(0,1fr)_20rem]' : ''}`}>
        <div className="mx-auto w-full max-w-3xl">
          {beginner && syllables && (
            <p className="mb-4 text-sm text-dust">
              The number beside each line is its <Term id="syllable">syllable</Term> count. “~” means part of it is a guess.
              How you sing it is what counts.
            </p>
          )}
          {repeated && (
            <p className="mb-4 text-sm text-dust">
              {repeated.size === 0 ? 'No repeated words yet, not counting small ones like “the”.'
                : <>Used more than once: {[...repeated].slice(0, 12).map(([w, n]) => `${w} (${n})`).join(', ')}{repeated.size > 12 && ', and more'}. Repeating can be the point.</>}
            </p>
          )}
          {children(tools)}
        </div>
        {rhymes && (
          <div className="lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
            <RhymePanel state={state} query={query} onQuery={setQuery} atCursor={atCursor} />
          </div>
        )}
      </div>
    </>
  )
}
