export interface Tuning {
  id: string
  name: string
  /** Low string to high string, in scientific pitch notation. */
  notes: readonly string[]
}

export const TUNINGS: readonly Tuning[] = [
  { id: 'standard', name: 'Standard', notes: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
  { id: 'double-drop-d', name: 'Double Drop D', notes: ['D2', 'A2', 'D3', 'G3', 'B3', 'D4'] },
  { id: 'dadgad', name: 'DADGAD', notes: ['D2', 'A2', 'D3', 'G3', 'A3', 'D4'] },
  { id: 'open-d', name: 'Open D', notes: ['D2', 'A2', 'D3', 'F#3', 'A3', 'D4'] },
  { id: 'open-c', name: 'Open C', notes: ['C2', 'G2', 'C3', 'G3', 'C4', 'E4'] },
]

export const findTuning = (id: string) => TUNINGS.find((t) => t.id === id)

/** "E A D G B E", low string first. */
export const stringNames = (t: Tuning) => t.notes.map((n) => n.replace(/\d+$/, '')).join(' ')
