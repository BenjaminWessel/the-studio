import { useState } from 'react'
import { download } from '../../components/download'
import { songTitle } from '../../components/format'
import { attempt } from '../../components/notices'
import { flushDrafts } from '../../data/drafts'
import { useStructures } from '../../data/hooks'
import { fileName, lyricsAsText, withWords } from '../../words/export'
import { useDesk } from './SongDesk'

export function PrintPage() {
  const { song, sections } = useDesk()
  const saved = useStructures(song.id) ?? []
  const [order, setOrder] = useState('')
  const [names, setNames] = useState(true)
  const structure = saved.find((s) => s.id === order)
  const chosen = structure
    ? structure.items.flatMap((i) => sections.find((s) => s.id === i.sectionId) ?? [])
    : sections
  const pages = withWords(chosen)
  const title = songTitle(song)

  return (
    <>
      <div className="no-print">
        <h2 className="text-4xl">Print and export</h2>
        <p className="mt-2 text-dust">Sections without lyrics are left out.</p>
        <div className="mt-6 flex flex-wrap items-end gap-4">
          <label>
            <span className="mb-1 block text-sm text-dust">Order</span>
            <select aria-label="Order" className="field" value={structure ? order : ''} onChange={(e) => setOrder(e.target.value)}>
              <option value="">The song now</option>
              {saved.map((s) => <option key={s.id} value={s.id}>{s.name || 'Untitled order'}</option>)}
            </select>
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" className="size-5 accent-amber" checked={names} onChange={(e) => setNames(e.target.checked)} />
            Show section names
          </label>
          <button
            type="button" className="btn" disabled={pages.length === 0}
            onClick={() => void attempt('Making the file', async () => {
              await flushDrafts()
              // Older Windows apps need the marker at the start and these line endings.
              download(`\uFEFF${lyricsAsText(title, chosen, names).replaceAll('\n', '\r\n')}`, 'text/plain;charset=utf-8', `${fileName(title)}.txt`)
            })}
          >
            Download as a text file
          </button>
          <button type="button" className="btn btn-main" disabled={pages.length === 0} onClick={() => window.print()}>Print</button>
        </div>
      </div>
      {pages.length === 0 ? <p className="mt-10 text-lg text-dust">There are no lyrics to print yet.</p> : (
        <article aria-label="Lyric sheet" className="sheet mt-8 max-w-2xl rounded-lg bg-[#faf6ec] p-8 text-lg text-[#1c1712] sm:p-12">
          <h2 className="mb-6 text-4xl">{title}</h2>
          {pages.map((s, i) => (
            <section key={i} className="mb-6 break-inside-avoid">
              {names && <h3 className="mb-1 text-base">{s.name}</h3>}
              <p className="whitespace-pre-wrap">{s.lyrics.trimEnd()}</p>
            </section>
          ))}
        </article>
      )}
    </>
  )
}
