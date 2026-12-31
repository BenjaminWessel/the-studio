import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { NextStep } from '../../components/NextStep'
import { attempt } from '../../components/notices'
import { Term } from '../../components/Term'
import { termForSection } from '../../content/glossary'
import { flushDrafts, trackWrite } from '../../data/drafts'
import { useBeginnerMode, useSetting, useSongProgressions, useTunings } from '../../data/hooks'
import { setSetting } from '../../data/settings'
import { addSection, chordsOver, placeChord, updateSection } from '../../data/songs'
import type { Progression, Section } from '../../data/types'
import { setupOf } from '../../studio/chordSound'
import type { ChordMark } from '../../words/chordMarks'
import { ChordPicker } from '../chords/ChordPicker'
import { ChordDialog } from './ChordDialog'
import { LyricField, type LyricTools } from './LyricField'
import { useDesk } from './SongDesk'
import { Toggle, Writer } from './Writer'

export function WritePage() {
  const { song, sections } = useDesk()
  const view = useSetting<'all' | 'one'>('writer.view', 'all')
  const [current, setCurrent] = useState<string | null>(null)
  const shown = sections.find((s) => s.id === current) ?? sections[0]
  const withChords = useSetting('writer.chords', false)
  const progressions = useSongProgressions(song.id)
  const setup = setupOf({ bpm: 90, tuningId: 'standard', capo: 0 }, song, useTunings())
  const cursor = useRef<{ sectionId: string; at: number } | null>(null)
  const [spot, setSpot] = useState<string | null>(null)
  const [editing, setEditing] = useState<{ sectionId: string; markId: string } | null>(null)
  const used = [...new Set([...sections.flatMap((s) => (s.chords ?? []).map((c) => c.chord)), ...(progressions ?? []).flatMap((p) => p.chords.map((c) => c.chord))])]
  const place = (chord: string) => attempt('Placing the chord', async () => {
    if (!cursor.current) return
    const { sectionId, at } = cursor.current
    if (!(await flushDrafts())) throw new Error('Unsaved text')
    await trackWrite(() => placeChord(sectionId, chord, at))
  })
  const text = sections.map((s) => s.lyrics).join('\n')

  return (
    <>
    <Writer
      text={text}
      onCursor={(field, at) => {
        const sectionId = field.split(':')[1]!
        cursor.current = { sectionId, at }
        setSpot(sectionId)
      }}
      bar={withChords && (
        <div className="sticky top-16 z-20 mt-4 max-h-[45vh] overflow-y-auto rounded-lg border border-line bg-panel p-4">
          <p className="mb-3">{spot ? 'Put the cursor on a word, then pick the chord that starts there.' : 'Click a word in your lyrics, then pick the chord that starts there.'}{song.capo > 0 && ` These are the shapes you play with the capo on ${song.capo}.`}</p>
          <ChordPicker setup={setup} songKey={song.key} recent={used} verb="Place" disabled={!spot} onPick={(c) => void place(c)} />
        </div>
      )}
      controls={
        <>
        <Toggle name="writer.chords" on={withChords}>Chords</Toggle>
        <label className="flex items-center gap-2">
          <span className="text-sm text-dust">Show</span>
          <select aria-label="Show" className="field w-auto" value={view} onChange={(e) => void attempt('Changing the view', () => setSetting('writer.view', e.target.value))}>
            <option value="all">Whole song</option>
            <option value="one">One section</option>
          </select>
        </label>
        </>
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
            <SectionText key={s.id} section={s} tools={tools} progression={progressions?.find((p) => p.id === s.progressionId)} onChord={withChords ? (markId) => setEditing({ sectionId: s.id, markId }) : undefined} />
          ))}
          <AddSection songId={song.id} onAdded={setCurrent} />
        </>
      )}
    </Writer>
    {editing && <ChordDialog key={editing.markId} section={sections.find((s) => s.id === editing.sectionId)} markId={editing.markId} setup={setup} onClose={() => setEditing(null)} />}
    </>
  )
}

function SectionText({ section, tools, progression, onChord }: { section: Section; tools: LyricTools; progression: Progression | undefined; onChord: ((markId: string) => void) | undefined }) {
  const beginner = useBeginnerMode()
  const name = section.name || 'Unnamed section'
  const term = termForSection(name)
  return (
    <div className="mb-6">
      <div className="flex flex-wrap items-baseline gap-x-4 px-3">
        <h2 className="text-lg text-amber">{beginner && term ? <Term id={term}>{name}</Term> : name}</h2>
        {progression && <span className="text-sm text-dust">{progression.chords.map((c) => c.chord).join('  ')}</span>}
        <Link className="ml-auto text-sm text-dust underline-offset-4 hover:text-cream hover:underline" to={`/workshop/${section.songId}/melody?section=${section.id}`}>Hum an idea for this</Link>
      </div>
      <LyricField
        draftKey={`section:${section.id}:lyrics`} stored={section.lyrics} save={(v) => updateSection(section.id, { lyrics: v })}
        label={`${name} lyrics`} placeholder="Write here" tools={tools}
        {...(onChord ? { chords: { over: (text: string) => chordsOver(section, text), onPress: (m: ChordMark) => onChord(m.id) } } : {})}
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
