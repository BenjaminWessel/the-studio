import { Fragment, useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import type { Draft } from '../../data/drafts'
import { useDraft } from '../../data/hooks'
import type { Pronunciations } from '../../words/dictionary'
import { isRepeated, wordAt, wordsIn } from '../../words/text'

export interface LyricTools {
  dictionary: Pronunciations | null
  syllables: boolean
  repeated: Map<string, number> | null
  onActive: (draft: Draft) => void
  /** The word at the cursor. `chosen` means it was deliberately selected. */
  onWord: (word: string | null, chosen: boolean) => void
}

/** Where the text differs, so the cursor can go there after an undo. */
function endOfChange(from: string, to: string) {
  let same = 0
  while (same < from.length && same < to.length && from.at(-1 - same) === to.at(-1 - same)) same++
  return to.length - same
}

/**
 * A plain text box with a layer behind it that holds the highlights and syllable counts.
 * Both use the same type and width, so the lines match up even when they wrap.
 */
export function LyricField({ draftKey, stored, save, label, placeholder, tools, autoFocus }: {
  draftKey: string
  stored: string
  save: (value: string) => Promise<unknown>
  label: string
  placeholder: string
  tools: LyricTools
  autoFocus?: boolean
}) {
  const { value, draft, onChange, onBlur } = useDraft(draftKey, stored, save)
  const box = useRef<HTMLTextAreaElement>(null)
  const caret = useRef<number | null>(null)
  useLayoutEffect(() => {
    if (caret.current === null) return
    box.current?.setSelectionRange(caret.current, caret.current)
    caret.current = null
  }, [value])

  const step = (go: 'undo' | 'redo') => {
    const before = draft.getValue()
    draft[go]()
    caret.current = endOfChange(before, draft.getValue())
  }
  const keys = (e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return
    const key = e.key.toLowerCase()
    if (key !== 'z' && key !== 'y') return
    e.preventDefault()
    step(key === 'y' || e.shiftKey ? 'redo' : 'undo')
  }
  const lines = value.split('\n')
  const counts = tools.syllables && tools.dictionary ? lines.map((l) => (l.trim() ? tools.dictionary!.lineSyllables(l) : null)) : null
  const type = 'px-3 py-2 pr-14 text-xl leading-9 whitespace-pre-wrap break-words'

  return (
    <div className="relative">
      <div aria-hidden className={`pointer-events-none absolute inset-0 border border-transparent text-transparent ${type}`}>
        {lines.map((line, i) => (
          <div key={i} className="relative min-h-9">
            {tools.repeated ? <Highlighted line={line} repeated={tools.repeated} /> : line}
            {counts?.[i] && (
              <span data-syllables className="absolute top-0 -right-12 w-10 text-right text-sm leading-9 text-dust tabular-nums">
                {counts[i].estimated ? '~' : ''}{counts[i].count}
              </span>
            )}
          </div>
        ))}
      </div>
      <textarea
        ref={box} aria-label={label} placeholder={placeholder} rows={2} spellCheck autoFocus={autoFocus}
        className={`relative block field-sizing-content min-h-20 w-full resize-none overflow-hidden rounded-lg border border-transparent bg-transparent placeholder:text-dust hover:border-line focus:border-edge focus:outline-none ${type}`}
        value={value} onChange={(e) => onChange(e.target.value)} onBlur={onBlur} onKeyDown={keys}
        onFocus={() => tools.onActive(draft)}
        onSelect={(e) => {
          const { selectionStart: a, selectionEnd: b } = e.currentTarget
          tools.onWord(wordAt(value, a, b), a !== b && !value.slice(a, b).trim().includes(' '))
        }}
      />
    </div>
  )
}

function Highlighted({ line, repeated }: { line: string; repeated: Map<string, number> }) {
  const words = wordsIn(line)
  return (
    <>
      {words.map((w, i) => (
        <Fragment key={w.start}>
          {line.slice(i ? words[i - 1]!.end : 0, w.start)}
          {isRepeated(w.text, repeated) ? <mark className="rounded-sm bg-wood text-transparent">{w.text}</mark> : w.text}
        </Fragment>
      ))}
      {line.slice(words.at(-1)?.end ?? 0)}
    </>
  )
}
