import { useEffect, useRef, useState } from 'react'
import { ConfirmDialog } from '../../components/Dialog'
import { formatBytes, formatDate } from '../../components/format'
import { attempt } from '../../components/notices'
import { Term } from '../../components/Term'
import { BackupError, createBackup, readBackup, recordBackup, restoreBackup, type BackupContents } from '../../data/backup'
import { flushDrafts } from '../../data/drafts'
import { useBackupOverdue, useLastBackupAt } from '../../data/hooks'
import { getStorageStatus, requestProtection, type StorageStatus } from '../../data/storage'

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

export function StoragePage() {
  const lastBackup = useLastBackupAt()
  const overdue = useBackupOverdue()
  const [status, setStatus] = useState<StorageStatus | null>(null)
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null)
  const [pending, setPending] = useState<BackupContents | null>(null)
  const picker = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void getStorageStatus().then(setStatus)
  }, [])

  const download = () =>
    attempt('Making the backup', async () => {
      if (!(await flushDrafts())) throw new Error('Unsaved text')
      const backup = await createBackup()
      const url = URL.createObjectURL(new Blob([backup.bytes], { type: 'application/zip' }))
      const a = document.createElement('a')
      a.href = url
      a.download = backup.filename
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      await recordBackup(backup.createdAt)
      setMessage({ text: `Your browser is downloading ${backup.filename}. Check that it’s in your Downloads folder, then copy it somewhere safe.` })
    })

  const choose = async (file: File | undefined) => {
    if (!file) return
    setMessage(null)
    try {
      setPending(readBackup(new Uint8Array(await file.arrayBuffer())))
    } catch (error) {
      setMessage({ bad: true, text: error instanceof BackupError ? error.message : 'That file couldn’t be opened. Nothing was restored.' })
    }
  }

  const restore = async (contents: BackupContents) => {
    try {
      await flushDrafts()
      const { added, copied, unchanged } = await restoreBackup(contents)
      const parts = [
        added && `${count(added, 'song')} added.`,
        copied && `${count(copied, 'song')} had changed since, so the backup’s copy was added beside yours, marked “(from backup)”.`,
        unchanged && `${count(unchanged, 'song')} already matched.`,
      ].filter(Boolean)
      setMessage({ text: parts.join(' ') || 'That backup has no songs in it.' })
      setStatus(await getStorageStatus())
    } catch (error) {
      console.error(error)
      setMessage({ bad: true, text: 'The restore didn’t finish, so nothing was changed. Check that your disk isn’t full, then try again.' })
    }
  }

  return (
    <div className="max-w-3xl">
      <h1 className="text-5xl">Storage and backup</h1>
      <p className="mt-3 text-lg text-dust">
        Your songs are saved in this browser, on this computer. They aren’t online, so a <Term id="backup">backup</Term> is
        the only copy if something happens to either one.
      </p>

      {message && (
        <p role={message.bad ? 'alert' : 'status'} className={`mt-6 rounded-lg bg-raised px-4 py-3 ${message.bad ? 'text-alarm' : ''}`}>{message.text}</p>
      )}

      <section className="mt-10">
        <h2 className="text-3xl">Make a backup</h2>
        <p className="mt-2 text-dust">
          {lastBackup ? `Last backup: ${formatDate(lastBackup)}.` : 'You haven’t made a backup in this browser yet.'}
          {overdue && ' You have newer work, so it’s time for another.'}
        </p>
        <button type="button" className="btn btn-main mt-4" onClick={() => void download()}>Download a backup</button>
      </section>

      <section className="mt-10">
        <h2 className="text-3xl">Restore from a backup</h2>
        <p className="mt-2 text-dust">Use this on a new computer or browser, or to get old work back. It never replaces the songs you have here.</p>
        <input
          ref={picker} type="file" accept=".zip,application/zip" className="sr-only" tabIndex={-1} aria-label="Backup file"
          onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = '' }}
        />
        <button type="button" className="btn mt-4" onClick={() => picker.current?.click()}>Choose a backup file</button>
      </section>

      <section className="mt-10">
        <h2 className="text-3xl">This browser’s storage</h2>
        {status && (
          <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-[10rem_1fr]">
            <dt className="text-dust">Used</dt>
            <dd>{status.usedBytes === null ? 'Your browser won’t say' : `${formatBytes(status.usedBytes)}${status.quotaBytes ? ` of up to ${formatBytes(status.quotaBytes)}` : ''}`}</dd>
            <dt className="text-dust">Protected</dt>
            <dd>
              {status.protected
                ? 'Yes. The browser won’t clear your songs to free up space.'
                : 'Not yet. If your disk gets very full, the browser could clear your songs. It usually grants protection after you’ve used the site for a while or bookmarked it.'}
              {!status.protected && (
                <button type="button" className="btn mt-3 flex" onClick={() => void requestProtection().then(getStorageStatus).then(setStatus)}>Ask the browser again</button>
              )}
            </dd>
          </dl>
        )}
        <p className="mt-6 text-dust">Clearing this site’s data in your browser settings erases your songs either way. Make a backup first.</p>
      </section>

      {pending && (
        <ConfirmDialog title="Restore this backup?" confirm="Restore" onConfirm={() => void restore(pending)} onClose={() => setPending(null)}>
          <p>Made {formatDate(pending.createdAt)}, with {count(pending.songs.length, 'song')} and {count(pending.snapshots.length, 'saved version')}.</p>
          <p className="mt-2">Songs you don’t have are added. If one of yours has changed since, both copies are kept.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
