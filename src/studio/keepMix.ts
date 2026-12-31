import type { Mixdown } from '../audio/mixdown'
import { storeSound } from '../data/takes'
import type { Song } from '../data/types'

const DAY = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

/** Keeps a copy of an exported mix in the library, so old versions of a song can be heard again. */
export const keepMix = (song: Song, mix: Mixdown) =>
  storeSound({ kind: 'other', origin: 'mix', songId: song.id, sampleRate: mix.sampleRate, device: '', name: `${song.title.trim() || 'Untitled song'}, mix of ${DAY.format(Date.now())}` }, mix.channels)
