import { describe, expect, test } from 'vitest'
import { centsBetween, detectPitch } from '../src/audio/pitch'
import { pluck } from '../src/audio/pluck'
import { C_SCALE, capoRecipes, harmonicaFit, harpsFor, readTab, reed, REEDS, TUNES } from '../src/music/harmonica'
import { shapeKey } from '../src/music/keys'
import { hzOf, midiOf } from '../src/music/notes'
import { TUNINGS } from '../src/music/tunings'

describe('harmonica', () => {
  test('matches the layout of a 10-hole C harmonica', () => {
    const row = (b: 'blow' | 'draw') => REEDS.filter((r) => r.breath === b).map((r) => r.note).join(' ')
    expect(row('blow')).toBe('C4 E4 G4 C5 E5 G5 C6 E6 G6 C7')
    expect(row('draw')).toBe('D4 G4 B4 D5 F5 A5 B5 D6 F6 A6')
    expect(reed(7, 'draw').note).toBe('B5')
  })
  const letters = (tab: string) => readTab(tab).filter((s) => s.reed).map((s) => s.reed!.note[0]).join('')
  test('the scale and tunes come out as the right notes', () => {
    expect(C_SCALE.map((s) => s.reed!.note)).toEqual(['C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5', 'C6'])
    const tune = (id: string) => letters(TUNES.find((t) => t.id === id)!.tab)
    expect(tune('twinkle')).toBe('CCGGAAG' + 'FFEEDDC' + 'GGFFEED' + 'GGFFEED' + 'CCGGAAG' + 'FFEEDDC')
    expect(tune('ode')).toBe('EEFGGFEDCCDEEDD' + 'EEFGGFEDCCDEDCC')
    expect(tune('saints')).toBe('CEFG' + 'CEFG' + 'CEFGECED' + 'EEDCCEGGF' + 'EFGECDC')
    expect(tune('susanna')).toBe('CDEGGAGECDEEDCD' + 'CDEGGAGECDEEDDC')
    expect(tune('grace')).toBe('GCECEDCAG' + 'GCECEDG' + 'EGECEDCAG' + 'GCECEDC')
  })
  test('tunes fill whole bars once the pickup is counted', () => {
    const beats = (id: string) => readTab(TUNES.find((t) => t.id === id)!.tab).reduce((n, s) => n + s.beats, 0)
    expect(beats('twinkle') % 4).toBe(0)
    expect(beats('ode') % 4).toBe(0)
    expect((beats('saints') - 3) % 4).toBe(0)
    expect((beats('susanna') - 1) % 4).toBe(0)
    expect((beats('grace') - 1) % 3).toBe(0)
  })
  test('goes by the sounding key, not the shapes', () => {
    expect(harmonicaFit('C')).toMatchObject({ suits: true, position: 'first' })
    expect(harmonicaFit('G')).toMatchObject({ suits: true, position: 'second' })
    // G shapes with a capo on 2 sound in A, which a C harmonica doesn't suit.
    expect(shapeKey('A', 2)).toBe('G')
    expect(harmonicaFit('A').suits).toBe(false)
    expect(harpsFor('G')).toEqual({ straight: 'G', cross: 'C' })
    expect(harpsFor('A')).toEqual({ straight: 'A', cross: 'D' })
    for (const r of capoRecipes()) expect(shapeKey(r.sounds, r.capo)).toBe(r.shapes)
    expect(capoRecipes()).toContainEqual({ shapes: 'D', capo: 5, sounds: 'G' })
  })
})

describe('tuner', () => {
  const strings = TUNINGS.flatMap((t) => t.notes.map((note) => ({ note, title: `${t.name} ${note}` })))
  /** A string-like tone: a weak lowest note under strong overtones, with a little hiss. */
  const tone = (hz: number, rate: number, seed: number) => {
    let r = seed
    return Float32Array.from({ length: 8192 }, (_, i) => {
      r = (r * 16807) % 2147483647
      const t = (2 * Math.PI * hz * i) / rate
      return 0.05 * Math.sin(t + 1) + 0.12 * Math.sin(2 * t) + 0.09 * Math.sin(3 * t + 2) + 0.05 * Math.sin(4 * t) + 0.002 * (r / 1073741823.5 - 1)
    })
  }
  test.each(strings)('$title is read to within 3 cents, in tune and out', ({ note }) => {
    for (const rate of [44100, 48000]) {
      for (const off of [-45, -12, 0, 7, 38]) {
        const hz = hzOf(midiOf(note)) * 2 ** (off / 1200)
        const sine = Float32Array.from({ length: 8192 }, (_, i) => 0.2 * Math.sin((2 * Math.PI * hz * i) / rate))
        for (const sound of [sine, tone(hz, rate, 5 + off * off)]) {
          const heard = detectPitch(sound, rate)
          expect(heard, `${off} cents at ${rate}`).not.toBeNull()
          expect(Math.abs(centsBetween(heard!, hz))).toBeLessThan(3)
        }
      }
    }
  })
  test('reads a plucked string that is dying away', () => {
    const s = pluck(hzOf(midiOf('A2')), 48000, 96000)
    for (const at of [9600, 24000, 60000]) expect(Math.abs(centsBetween(detectPitch(s.slice(at, at + 8192), 48000)!, 110))).toBeLessThan(3)
  })
  test('says nothing about silence or noise', () => {
    expect(detectPitch(new Float32Array(8192), 48000)).toBeNull()
    let r = 3
    expect(detectPitch(Float32Array.from({ length: 8192 }, () => ((r = (r * 16807) % 2147483647) / 1073741823.5 - 1) * 0.2), 48000)).toBeNull()
  })
})
