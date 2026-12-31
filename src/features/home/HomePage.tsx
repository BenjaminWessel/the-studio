import { Link } from 'react-router-dom'
import { formatDate, formatTime, songTitle, STATUS_NAMES } from '../../components/format'
import { NextStep } from '../../components/NextStep'
import { nextStep } from '../../content/nextStep'
import { useActivity, useBackupOverdue, useRecentSongs, useSongs, useTakes } from '../../data/hooks'
import { KIND_NAMES, takeSeconds } from '../../data/takes'
import type { Song, Take } from '../../data/types'
import { useTakePlayer } from '../recording/useTakePlayer'
import { useCreateSong } from '../songs/useCreateSong'
import { useCreateIdea } from '../workshop/useCreateIdea'
import { CreativeQuestion } from './CreativeQuestion'
import { GuitarNeck } from './GuitarNeck'
import { PracticePanel } from './PracticePanel'

const STAGES = ['writing', 'developing', 'recording'] as const

export function HomePage() {
  const recent = useRecentSongs(4)
  const songs = useSongs()
  const takes = useTakes()
  const activity = useActivity()
  const overdue = useBackupOverdue()
  const create = useCreateSong()
  const jot = useCreateIdea()
  const step = activity && nextStep(activity)
  const inProgress = songs?.filter((s) => STAGES.some((x) => x === s.status)) ?? []
  return (
    <>
      <section className="panel overflow-hidden">
        <GuitarNeck />
        <div className="flex flex-wrap items-end justify-between gap-6 p-6 sm:p-8">
          <div>
            <h1 className="text-5xl sm:text-6xl">Pull up a chair</h1>
            <p className="mt-2 max-w-md text-lg text-dust">Start with a title, one line, or nothing at all.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-main px-7 py-3 text-xl" onClick={() => void create()}>Start Creating</button>
            <button type="button" className="btn" onClick={() => jot()}>Jot down a line</button>
            <Link className="btn" to="/recording">Record something</Link>
          </div>
        </div>
      </section>

      {overdue && (
        <p className="mt-6 rounded-lg bg-raised px-4 py-3">
          You have work that hasn’t been backed up in over a week.{' '}
          <Link className="link" to="/storage">Make a backup</Link>
        </p>
      )}
      {step && <div className="mt-6"><NextStep>{step.text} {step.to && <Link className="link whitespace-nowrap" to={step.to}>{step.label}</Link>}</NextStep></div>}

      <div className="mt-10 grid items-start gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-10">
          <section aria-labelledby="recent-heading">
            <h2 id="recent-heading" className="text-3xl">Pick up where you left off</h2>
            {recent?.length === 0 && <p className="mt-3 text-dust">Your songs will show up here. Press Start Creating to open a blank one.</p>}
            <ul className="mt-3 divide-y divide-line">
              {recent?.map((s) => (
                <li key={s.id}>
                  <Link to={`/songs/${s.id}`} className="flex flex-wrap items-baseline justify-between gap-x-6 rounded-lg px-3 py-4 hover:bg-panel">
                    <span className="font-display text-2xl">{songTitle(s)}</span>
                    <span className="text-sm text-dust">{STATUS_NAMES[s.status]}, changed {formatDate(s.updatedAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          {songs && songs.length > 0 && <InDevelopment songs={inProgress} />}
          <section aria-labelledby="heard-heading">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 id="heard-heading" className="text-3xl">Recently recorded</h2>
              {!!takes?.length && <Link className="link" to="/library">See everything in My Library</Link>}
            </div>
            {takes?.length === 0 && <p className="mt-3 text-dust">Nothing yet. Anything you record or import will be here, ready to play.</p>}
            <ul className="mt-3 space-y-2">{takes?.slice(0, 3).map((t) => <RecentTake key={t.id} take={t} song={songs?.find((s) => s.id === t.songId)} />)}</ul>
          </section>
        </div>
        <div className="space-y-10">
          <CreativeQuestion />
          <PracticePanel />
        </div>
      </div>
    </>
  )
}

/** Songs that are more than an idea and not finished, by how far along they are. */
function InDevelopment({ songs }: { songs: Song[] }) {
  return (
    <section aria-labelledby="progress-heading">
      <h2 id="progress-heading" className="text-3xl">Songs in the works</h2>
      {songs.length === 0 ? <p className="mt-3 text-dust">When a song grows past an idea, change its status on the song’s page and it will show up here.</p> : (
        <dl className="mt-3 space-y-3">
          {STAGES.map((stage) => {
            const here = songs.filter((s) => s.status === stage)
            return here.length > 0 && (
              <div key={stage} className="grid gap-x-4 gap-y-1 sm:grid-cols-[8rem_1fr]">
                <dt className="text-amber">{STATUS_NAMES[stage]}</dt>
                <dd className="flex flex-wrap gap-x-5 gap-y-1">
                  {here.slice(0, 6).map((s) => <Link key={s.id} className="underline decoration-line underline-offset-4 hover:decoration-amber" to={`/songs/${s.id}`}>{songTitle(s)}</Link>)}
                  {here.length > 6 && <Link className="link" to="/songs">and {here.length - 6} more</Link>}
                </dd>
              </div>
            )
          })}
        </dl>
      )}
    </section>
  )
}

function RecentTake({ take, song }: { take: Take; song: Song | undefined }) {
  const player = useTakePlayer(take)
  return (
    <li className="flex items-center gap-4 rounded-lg px-1">
      <button type="button" className="btn min-w-24" aria-label={`${player.playing ? 'Pause' : 'Play'} ${take.name}`} onClick={player.playing ? player.pause : player.play}>{player.playing ? 'Pause' : 'Play'}</button>
      <div className="min-w-0">
        <p className="truncate font-semibold">{take.name}</p>
        <p className="text-sm text-dust">{[take.origin === 'mix' ? 'Exported song' : KIND_NAMES[take.kind], formatTime(takeSeconds(take)), song && songTitle(song), formatDate(take.createdAt)].filter(Boolean).join(', ')}</p>
      </div>
    </li>
  )
}
