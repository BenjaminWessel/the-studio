import { LessonLink } from '../../components/LessonLink'
import { useState, type FormEvent } from 'react'
import { ConfirmDialog } from '../../components/Dialog'
import { NextStep } from '../../components/NextStep'
import { attempt, notify } from '../../components/notices'
import { Term } from '../../components/Term'
import { trackWrite } from '../../data/drafts'
import { useDraft, useStructures } from '../../data/hooks'
import { setSectionOrder } from '../../data/songs'
import {
  addToStructure, applyStructure, deleteStructure, leaveOutOfStructure, renameStructure, reorderStructure, saveStructure, undeleteStructure,
} from '../../data/structures'
import type { Section, Structure } from '../../data/types'
import { SortableList } from './SortableList'
import { useDesk } from './SongDesk'

const firstLine = (s: Section) => s.lyrics.split('\n').find((l) => l.trim()) ?? 'No lyrics yet'
const nameOf = (s: Section) => s.name || 'Unnamed section'
const write = (what: string, run: () => Promise<unknown>) => void attempt(what, () => trackWrite(run))

export function OrderPage() {
  const { song, sections } = useDesk()
  const saved = useStructures(song.id)
  const [chosen, setChosen] = useState<string | null>(null)
  const [name, setName] = useState('')
  const structure = saved?.find((s) => s.id === chosen)

  const save = (e: FormEvent) => {
    e.preventDefault()
    void attempt('Saving the order', async () => {
      setChosen(await trackWrite(() => saveStructure(song.id, name)))
      setName('')
    })
  }
  const tab = (id: string | null, text: string) => (
    <button
      key={id ?? 'song'} type="button" aria-pressed={(structure?.id ?? null) === id} onClick={() => setChosen(id)}
      className={`btn ${(structure?.id ?? null) === id ? 'border-amber text-amber' : ''}`}
    >
      {text}
    </button>
  )
  return (
    <div className="mx-auto max-w-3xl">
      <h2 className="text-4xl"><Term id="structure">Song structure</Term></h2>
      <p className="mt-2 text-dust">Drag a section, or use Up and Down. The lyrics always move with it.</p>
      <div className="mt-2"><LessonLink topic="structure" /></div>
      <div className="mt-6 flex flex-wrap gap-2">
        {tab(null, 'The song now')}
        {saved?.map((s) => tab(s.id, s.name || 'Untitled order'))}
      </div>
      <div className="mt-4">
        {structure ? <SavedOrder key={structure.id} structure={structure} sections={sections} onDeleted={() => setChosen(null)} /> : (
          <SortableList
            label="Song order"
            items={sections.map((s) => ({ id: s.id, label: nameOf(s), detail: firstLine(s) }))}
            onReorder={(ids) => write('Moving the section', () => setSectionOrder(song.id, ids))}
          />
        )}
      </div>
      <form onSubmit={save} className="mt-10 flex flex-wrap items-end gap-2">
        <label className="min-w-48 flex-1">
          <span className="mb-1 block text-sm text-dust">Try another order without changing the song. Name it:</span>
          <input className="field" placeholder="Chorus first" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <button className="btn">Save as another order</button>
      </form>
      {saved?.length === 0 && (
        <div className="mt-6"><NextStep>save another order and start it with the chorus. In a saved order you can also repeat a section or leave one out.</NextStep></div>
      )}
    </div>
  )
}

function SavedOrder({ structure, sections, onDeleted }: { structure: Structure; sections: Section[]; onDeleted: () => void }) {
  const name = useDraft(`structure:${structure.id}:name`, structure.name, (v) => renameStructure(structure.id, v))
  const [using, setUsing] = useState(false)
  const items = structure.items.flatMap((item) => {
    const section = sections.find((s) => s.id === item.sectionId)
    return section ? [{ item, section }] : []
  })
  const unused = sections.filter((s) => !items.some((i) => i.section.id === s.id))
  const remove = () =>
    attempt('Deleting the order', async () => {
      await name.draft.flush()
      const deleted = await trackWrite(() => deleteStructure(structure.id))
      onDeleted()
      notify(`The order “${deleted.name}” was deleted. No lyrics were touched.`, {
        label: 'Undo', run: () => write('Bringing the order back', () => undeleteStructure(deleted)),
      })
    })
  return (
    <>
      <label className="mb-3 block">
        <span className="mb-1 block text-sm text-dust">Name of this order</span>
        <input className="field" value={name.value} onChange={(e) => name.onChange(e.target.value)} onBlur={name.onBlur} />
      </label>
      <SortableList
        label="Saved order"
        items={items.map(({ item, section }) => ({
          id: item.id, label: nameOf(section), detail: firstLine(section),
          actions: (
            <button
              type="button" className="btn btn-quiet" aria-label={`Leave out ${nameOf(section)}`}
              onClick={() => write('Leaving that out', () => leaveOutOfStructure(structure.id, item.id))}
            >
              Leave out
            </button>
          ),
        }))}
        onReorder={(ids) => write('Moving the section', () => reorderStructure(structure.id, ids))}
      />
      {items.length === 0 && <p className="text-dust">Nothing in this order yet. Add a section below.</p>}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-sm text-dust">Add to the end (repeats are fine):</span>
        {sections.map((s) => (
          <button key={s.id} type="button" className="btn" aria-label={`Add ${nameOf(s)}`} onClick={() => write('Adding that', () => addToStructure(structure.id, s.id))}>
            {nameOf(s)}
          </button>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" className="btn btn-main" onClick={() => setUsing(true)}>Use this order for the song</button>
        <button type="button" className="btn btn-quiet" onClick={() => void remove()}>Delete this order</button>
      </div>
      {using && (
        <ConfirmDialog
          title="Use this order for the song?" confirm="Use this order" onClose={() => setUsing(false)}
          onConfirm={() => void attempt('Using that order', async () => {
            await trackWrite(() => applyStructure(structure.id))
            notify(`The song now follows “${structure.name}”.`)
          })}
        >
          <p>The song’s sections move to match. Repeated sections appear once in the song, because their lyrics are shared.</p>
          {unused.length > 0 && <p className="mt-2">{unused.map(nameOf).join(', ')} will stay in the song, at the end.</p>}
        </ConfirmDialog>
      )}
    </>
  )
}
