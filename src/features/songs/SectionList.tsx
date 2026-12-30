import { useState, type FormEvent } from 'react'
import { ConfirmDialog } from '../../components/Dialog'
import { attempt, notify } from '../../components/notices'
import { Term } from '../../components/Term'
import { termForSection } from '../../content/glossary'
import { flushDrafts, trackWrite } from '../../data/drafts'
import { useBeginnerMode, useDraft, useRemovedSections } from '../../data/hooks'
import { addSection, DEFAULT_SECTIONS, moveSection, removeSection, returnSection, updateSection } from '../../data/songs'
import type { Section } from '../../data/types'

export function SectionList({ songId, sections }: { songId: string; sections: Section[] }) {
  const removed = useRemovedSections(songId)
  const [name, setName] = useState('')

  const add = (e: FormEvent) => {
    e.preventDefault()
    void attempt('Adding the section', () => trackWrite(() => addSection(songId, name)))
    setName('')
  }
  return (
    <section aria-labelledby="lyrics-heading">
      <h2 id="lyrics-heading" className="text-3xl">Lyrics</h2>
      <ol className="mt-4 space-y-4">
        {sections.map((s, i) => (
          <SectionEditor key={s.id} section={s} first={i === 0} last={i === sections.length - 1} />
        ))}
      </ol>
      <form onSubmit={add} className="mt-6 flex flex-wrap items-end gap-2">
        <label className="min-w-48 flex-1">
          <span className="mb-1 block text-sm text-dust">Add a section, with any name you like</span>
          <input className="field" list="section-names" placeholder="Verse 3" value={name} onChange={(e) => setName(e.target.value)} />
          <datalist id="section-names">{DEFAULT_SECTIONS.map((n) => <option key={n} value={n} />)}</datalist>
        </label>
        <button className="btn">Add section</button>
      </form>
      {removed && removed.length > 0 && (
        <details className="mt-6">
          <summary className="min-h-11 py-2 text-dust">Removed sections ({removed.length})</summary>
          <ul className="divide-y divide-line">
            {removed.map((s) => (
              <li key={s.id} className="flex items-start justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="font-semibold">{s.name}</p>
                  <p className="line-clamp-2 text-sm whitespace-pre-line text-dust">{s.lyrics || 'No lyrics'}</p>
                </div>
                <button
                  type="button" className="btn shrink-0" aria-label={`Bring back ${s.name}`}
                  onClick={() => void attempt('Bringing the section back', () => trackWrite(() => returnSection(s.id)))}
                >
                  Bring back
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

function SectionEditor({ section, first, last }: { section: Section; first: boolean; last: boolean }) {
  const { id } = section
  const name = useDraft(`section:${id}:name`, section.name, (v) => updateSection(id, { name: v }))
  const lyrics = useDraft(`section:${id}:lyrics`, section.lyrics, (v) => updateSection(id, { lyrics: v }))
  const beginner = useBeginnerMode()
  const [removing, setRemoving] = useState(false)
  const label = name.value.trim() || 'Unnamed section'
  const term = termForSection(name.value)

  const move = (by: -1 | 1) => attempt('Moving the section', () => trackWrite(() => moveSection(id, by)))
  const remove = () =>
    attempt('Removing the section', async () => {
      if (!(await flushDrafts())) throw new Error('Unsaved text')
      await trackWrite(() => removeSection(id))
      notify(`${label} was removed.`, {
        label: 'Undo', run: () => void attempt('Bringing the section back', () => trackWrite(() => returnSection(id))),
      })
    })

  return (
    <li className="panel p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-1">
        <input
          aria-label="Section name" placeholder="Name this section"
          className="field field-bare min-w-40 flex-1 font-display text-xl font-semibold text-amber"
          value={name.value} onChange={(e) => name.onChange(e.target.value)} onBlur={name.onBlur}
        />
        {beginner && term && <span className="px-2 text-sm text-dust"><Term id={term}>What’s this?</Term></span>}
        <button type="button" className="btn btn-quiet" disabled={first} aria-label={`Move ${label} up`} onClick={() => void move(-1)}>Up</button>
        <button type="button" className="btn btn-quiet" disabled={last} aria-label={`Move ${label} down`} onClick={() => void move(1)}>Down</button>
        <button type="button" className="btn btn-quiet" aria-label={`Remove ${label}`} onClick={() => setRemoving(true)}>Remove</button>
      </div>
      <textarea
        aria-label={`${label} lyrics`} rows={3} spellCheck
        className="field field-bare write mt-1 min-h-24 text-lg"
        placeholder="Write here"
        value={lyrics.value} onChange={(e) => lyrics.onChange(e.target.value)} onBlur={lyrics.onBlur}
      />
      {removing && (
        <ConfirmDialog title={`Remove ${label}?`} confirm="Remove section" onConfirm={() => void remove()} onClose={() => setRemoving(false)}>
          Its lyrics are kept under “Removed sections” at the bottom of the song, so you can bring it back.
        </ConfirmDialog>
      )}
    </li>
  )
}
