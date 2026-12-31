import { beforeEach, describe, expect, test } from 'vitest'
import { clickTimes, measureDelay, measureSeconds, testClick } from '../src/audio/latency'
import { CEILING, protect } from '../src/audio/mixdown'
import { db } from '../src/data/db'
import { createSong } from '../src/data/songs'
import { beginTake, listSongTakes, TakeWriter, trashTake, untrashTake } from '../src/data/takes'
import { listTracks, placedAt, placeTake, trashTrack, untrashTrack, updateTrack } from '../src/data/tracks'
import { barSeconds, clicksBetween, meterOf, tapTempo } from '../src/music/rhythm'

const RATE = 48000

describe('rhythm', () => {
  test('clicks fall in the right place, and are still right after five minutes', () => {
    expect(clicksBetween(120, meterOf('4/4'), 0, 2.4)).toEqual([
      { time: 0, strength: 'bar' }, { time: 0.5, strength: 'beat' }, { time: 1, strength: 'beat' }, { time: 1.5, strength: 'beat' }, { time: 2, strength: 'bar' },
    ])
    expect(clicksBetween(60, meterOf('3/4'), -3, 0).map((c) => c.strength)).toEqual(['bar', 'beat', 'beat'])
    expect(clicksBetween(60, meterOf('6/8'), 0, 1.9).map((c) => c.strength)).toEqual(['bar', 'small', 'small', 'beat', 'small', 'small'])
    expect(barSeconds(60, meterOf('6/8'))).toBe(2)
    const late = clicksBetween(97, meterOf('4/4'), 299, 301)
    for (const c of late) expect(Math.abs((c.time * 97) / 60 - Math.round((c.time * 97) / 60))).toBeLessThan(1e-9)
  })

  test('booking clicks in pieces never doubles or drops one', () => {
    const whole = clicksBetween(97, meterOf('6/8'), -2, 60)
    const pieces = []
    for (let at = -2; at < 60; at += 0.1) pieces.push(...clicksBetween(97, meterOf('6/8'), at, Math.min(60, at + 0.1)))
    expect(pieces.map((c) => Math.round(c.time * 1e6))).toEqual(whole.map((c) => Math.round(c.time * 1e6)))
  })

  test('tapping finds the speed, ignores one bad tap, and starts over after a rest', () => {
    expect(tapTempo([0, 500])).toBeNull()
    expect(tapTempo([0, 500, 1000, 1500])).toBe(120)
    expect(tapTempo([0, 500, 1000, 1700, 2200, 2700])).toBe(120)
    expect(tapTempo([0, 500, 1000, 9000, 9750, 10500])).toBe(80)
  })
})

describe('measuring delay', () => {
  /** What a microphone would hear: the clicks, late, faint, a bit muffled, with room noise and an echo. */
  function hear(delay: (i: number) => number, { gain = 0.1, noise = 0.004, rate = RATE } = {}) {
    let seed = 1
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
    const out = Float32Array.from({ length: Math.ceil(measureSeconds * rate) }, () => random() * noise)
    const click = testClick(rate)
    clickTimes.forEach((t, i) => {
      for (const [extra, size] of [[0, 1], [0.004, 0.4]] as const) {
        const at = Math.round((t + delay(i) / 1000 + extra) * rate)
        let smooth = 0
        for (let k = 0; k < click.length; k++) {
          smooth += (click[k]! - smooth) * 0.6
          if (at + k < out.length) out[at + k]! -= smooth * gain * size
        }
      }
    })
    return out
  }

  test.each([0, 12, 47.3, 120, 310])('finds a known delay of %d ms to well within 5 ms', (ms) => {
    const result = measureDelay(hear(() => ms), RATE)
    expect(result.ok && Math.abs(result.ms - ms)).toBeLessThan(1)
  })
  test('works at 44.1 kHz too', () => {
    const result = measureDelay(hear(() => 83, { rate: 44100 }), 44100)
    expect(result.ok && Math.abs(result.ms - 83)).toBeLessThan(1)
  })
  test('rejects silence, noise, and answers that disagree', () => {
    expect(measureDelay(new Float32Array(Math.ceil(measureSeconds * RATE)), RATE)).toEqual({ ok: false, problem: 'silent' })
    expect(measureDelay(hear(() => 50, { gain: 0, noise: 0.1 }), RATE)).toEqual({ ok: false, problem: 'unclear' })
    expect(measureDelay(hear((i) => 60 + ((i * 7) % 5) * 12), RATE)).toEqual({ ok: false, problem: 'inconsistent' })
    expect(measureDelay(hear((i) => (i < 6 ? 60 : 72)), RATE)).toEqual({ ok: false, problem: 'inconsistent' })
  })
})

test('a mix that would clip is turned down evenly, and a quiet one is left alone', () => {
  const quiet = protect([Float32Array.from([0.5, -0.2]), Float32Array.from([0, 0.1])])
  expect(quiet).toMatchObject({ turnedDownDb: 0, silent: false })
  expect([...quiet.channels[0]]).toEqual([0.5, Math.fround(-0.2)])
  const loud = protect([Float32Array.from([2, 1]), Float32Array.from([-1, 0.5])])
  expect(loud.channels[0][0]).toBeCloseTo(CEILING)
  expect(loud.channels[0][1]).toBeCloseTo(CEILING / 2)
  expect(loud.channels[1][0]).toBeCloseTo(-CEILING / 2)
  expect(loud.turnedDownDb).toBeCloseTo(7.02, 1)
  expect(protect([new Float32Array(9), new Float32Array(9)]).silent).toBe(true)
})

describe('tracks', () => {
  beforeEach(() => Promise.all(db.tables.map((t) => t.clear())))
  const take = async (songId: string | null, kind: 'guitar' | 'vocal' = 'guitar') => {
    const id = await beginTake({ songId, kind, sampleRate: RATE, device: 't', start: 4, latencyMs: 80 })
    const w = new TakeWriter(id, RATE)
    w.add(new Float32Array(100))
    await w.finish(false)
    return id
  }

  test('a new take on a track becomes the one that plays, and the old one is kept', async () => {
    const song = await createSong('x')
    const first = await take(song)
    const track = await placeTake(first)
    const second = await take(song)
    await placeTake(second, track)
    expect(await listTracks(song)).toMatchObject([{ id: track, takeId: second, name: 'Guitar' }])
    expect((await listSongTakes(song)).filter((t) => t.trackId === track)).toHaveLength(2)
    await placeTake(await take(song))
    await placeTake(await take(song, 'vocal'))
    expect((await listTracks(song)).map((t) => t.name)).toEqual(['Guitar', 'Guitar 2', 'Vocal'])
  })

  test('removing a track keeps its recordings, and undo brings everything back', async () => {
    const song = await createSong('x')
    const id = await take(song)
    const track = await placeTake(id)
    await updateTrack(track, { volume: 0.3, pan: -0.5, name: 'Low' })
    await trashTrack(track)
    expect(await listTracks(song)).toHaveLength(0)
    expect(await listSongTakes(song)).toHaveLength(1)
    await untrashTrack(track)
    expect(await listTracks(song)).toMatchObject([{ volume: 0.3, pan: -0.5, name: 'Low', takeId: id }])
    await trashTake(id)
    await untrashTake(id)
    expect((await listTracks(song))[0]!.takeId).toBe(id)
  })

  test('the measured delay and the nudge move a take without touching its audio', () => {
    expect(placedAt({ start: 4, latencyMs: 80 }, { nudgeMs: 0 })).toBeCloseTo(3.92)
    expect(placedAt({ start: 4, latencyMs: 80 }, { nudgeMs: 15 })).toBeCloseTo(3.935)
  })

  test('a recording without a song can’t go on a track', async () => {
    await expect(placeTake(await take(null))).rejects.toThrow()
  })
})
