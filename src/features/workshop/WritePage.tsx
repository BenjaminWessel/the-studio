import { useState, type FormEvent } from 'react'
import { NextStep } from '../../components/NextStep'
import { attempt } from '../../components/notices'
import { Term } from '../../components/Term'
import { termForSection } from '../../content/glossary'
import { trackWrite } from '../../data/drafts'
import { useBeginnerMode, useSetting } from '../../data/hooks'
import { setSetting } from '../../data/settings'
import { addSection, updateSection } from '../../data/songs'
import type { Section } from '../../data/types'
import { LyricField, type LyricTools } from './LyricField'
import { useDesk } from './SongDesk'
import { Writer } from './Writer'

export function WritePage() {
  const { song, sections } = useDesk()
  const view = useSetting<'all' | 'one'>('writer.view', 'all')
  const [current, setCurrent] = useState<string | null>(null)
  const shown = sections.find((s) => s.id === current) ?? sections[0]
  const text = sections.map((s) => s.lyrics).join('\n')

  return (
    <Writer
      text={text}
      controls={
        <label className="flex items-center gap-2">
          <span className="text-sm text-dust">Show</span>
          <select aria-label="Show" className="field w-auto" value={view} onChange={(e) => void attempt('Changing the view', () => setSetting('writer.view', e.target.value))}>
            <option value="all">Whole song</option>
            <option value="one">One section</option>
          </select>
        </label>
      }
    >
      {(tools) => (
        <>
          {!text.trim() && <div className="mb-6"><NextStep>write one true line, in any section. You can move it later.</NextStep></div>}
          {view === 'one' && (
            <div role="group" aria-label="Sections" className="mb-4 flex flex-wrap gap-1">
              {sections.map((s) => (
                <button
                  key={s.id} type="button" aria-pressed={s.id === shown?.id} onClick={() => setCurrent(s.id)}
                  className={`btn ${s.id === shown?.id ? 'border-amber text-amber' : 'btn-quiet'}`}
                >
                  {s.name || 'Unnamed section'}
                </button>
              ))}
            </div>
          )}
          {(view === 'one' ? sections.filter((s) => s.id === shown?.id) : sections).map((s) => (
            <SectionText key={s.id} section={s} tools={tools} />
          ))}
          <AddSection songId={song.id} onAdded={setCurrent} />
        </>
      )}
    </Writer>
  )
}

function SectionText({ section, tools }: { section: Section; tools: LyricTools }) {
  const beginner = useBeginnerMode()
  const name = section.name || 'Unnamed section'
  const term = termForSection(name)
  return (
    <div className="mb-6">
      <h2 className="px-3 text-lg text-amber">{beginner && term ? <Term id={term}>{name}</Term> : name}</h2>
      <LyricField
        draftKey={`section:${section.id}:lyrics`} stored={section.lyrics} save={(v) => updateSection(section.id, { lyrics: v })}
        label={`${name} lyrics`} placeholder="Write here" tools={tools}
      />
    </div>
  )
}

function AddSection({ songId, onAdded }: { songId: string; onAdded: (id: string) => void }) {
  const [name, setName] = useState('')
  const add = (e: FormEvent) => {
    e.preventDefault()
    void attempt('Adding the section', async () => {
      onAdded(await trackWrite(() => addSection(songId, name)))
      setName('')
    })
  }
  return (
    <form onSubmit={add} className="mt-10 flex flex-wrap items-end gap-2">
      <label className="min-w-48 flex-1">
        <span className="mb-1 block text-sm text-dust">Add a section, with any name you like</span>
        <input className="field" placeholder="Verse 3" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <button className="btn">Add section</button>
    </form>
  )
}
