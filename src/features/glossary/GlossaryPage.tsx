import { GLOSSARY } from '../../content/glossary'

export function GlossaryPage() {
  const terms = Object.values(GLOSSARY).toSorted((a, b) => a.name.localeCompare(b.name))
  return (
    <div className="max-w-3xl">
      <h1 className="text-5xl">Word list</h1>
      <p className="mt-2 text-dust">Every music word the studio uses so far, in plain language.</p>
      <dl className="mt-8 divide-y divide-line">
        {terms.map((t) => (
          <div key={t.name} className="grid gap-1 py-4 sm:grid-cols-[11rem_1fr] sm:gap-6">
            <dt className="font-display text-xl font-semibold text-amber">{t.name}</dt>
            <dd>{t.text}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
