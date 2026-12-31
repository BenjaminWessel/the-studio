import { Fragment } from 'react'
import { GLOSSARY, type TermId } from '../content/glossary'
import { Term } from './Term'

/** "BPM" stays as it is, but "Take" becomes "take" in the middle of a sentence. */
const inline = (name: string) => (/^[A-Z][a-z]/.test(name) ? name[0]!.toLowerCase() + name.slice(1) : name)

/** Lesson text with its music words turned into explained ones: `{pan}` or `{pan|panned}`. */
export function Rich({ children }: { children: string }) {
  return children.split(/(\{[^}]+\})/).map((part, i) => {
    if (!part.startsWith('{')) return <Fragment key={i}>{part}</Fragment>
    const [id, words] = part.slice(1, -1).split('|') as [TermId, string?]
    return <Term key={i} id={id}>{words ?? inline(GLOSSARY[id].name)}</Term>
  })
}
