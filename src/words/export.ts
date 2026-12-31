export interface ExportSection {
  name: string
  lyrics: string
}

/** Sections with words in them, in the order given. */
export const withWords = <T extends ExportSection>(sections: T[]) => sections.filter((s) => s.lyrics.trim())

export const lyricsAsText = (title: string, sections: ExportSection[], names: boolean, note = '') =>
  [title, ...(note ? [note] : []), ...withWords(sections).map((s) => `${names ? `[${s.name}]\n` : ''}${s.lyrics.trimEnd()}`)].join('\n\n') + '\n'

/** A file name Windows and Mac both accept. */
export const fileName = (title: string) =>
  // eslint-disable-next-line no-control-regex
  title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').replace(/[. ]+$/, '').trim().slice(0, 80) || 'Untitled song'
