import { useTunings } from '../data/hooks'

export function TuningSelect({ value, onChange, labelledBy, disabled }: { value: string; onChange: (id: string) => void; labelledBy?: string; disabled?: boolean }) {
  const tunings = useTunings()
  return (
    <select {...(labelledBy ? { 'aria-labelledby': labelledBy } : { 'aria-label': 'Tuning' })} className="field" disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)}>
      {tunings.filter((t) => !t.gone || t.id === value).map((t) => <option key={t.id} value={t.id}>{t.name}{t.gone ? ' (deleted)' : ''}</option>)}
    </select>
  )
}
