// Builds public/pronunciations.txt from the CMU Pronouncing Dictionary. Run: npm run dictionary
// Common words come first, most used first. After the line "#" come rare words and names, which are
// used for counting syllables but never suggested. "!" marks slurs, also never suggested.
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dictionary } from 'cmu-pronouncing-dictionary'

const counts = createRequire(import.meta.url)('subtlex-word-frequencies')
const COMMON = 20
/** Names need more use before they are worth suggesting: Texas and Jesus, but not Boyd. */
const COMMON_NAME = 700
const SLURS = /^(nigg|fag(s|got)|kike|spics?$|chinks?$|coons?$|wetback|gooks?$|retard|trann(y|ies)|dykes?$|darkies|darky|negro|homos?$|fags?$)/

const said = new Map()
for (const [key, phones] of Object.entries(dictionary)) {
  const word = key.replace(/\(\d+\)$/, '').toLowerCase()
  if (!/^['a-z][a-z'-]*\.?$/.test(word) || word.endsWith('.')) continue
  said.set(word, [...(said.get(word) ?? []), phones])
}
const line = (w) => `${SLURS.test(w) ? '!' : ''}${w} ${said.get(w).join('|')}`
const common = []
/** Leaves out letters and abbreviations such as "t" and "mr". */
const usable = (w) => w === 'i' || w === 'a' || (w.length > 1 && /[aeiouy]/.test(w))
for (const { word: written, count } of counts) {
  const word = written.toLowerCase()
  if (count >= (written === word ? COMMON : COMMON_NAME) && said.has(word) && usable(word) && !common.includes(word)) common.push(word)
}
const isCommon = new Set(common)
const rare = [...said.keys()].filter((w) => !isCommon.has(w)).sort()
writeFileSync(
  new URL('../public/pronunciations.txt', import.meta.url),
  [...common.map(line), '#', ...rare.map(line)].join('\n') + '\n',
)
console.log(`${common.length} common, ${rare.length} rare`)
