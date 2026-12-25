import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getProfile } from '../lib/contentApi'
import { uploadVideoToBunnyStream, deleteBunnyUpload } from '../lib/bunnyStreamUpload'
import { uploadVideoToCloudinary } from '../lib/cloudinaryUpload'
import { createContent } from '../lib/contentApi'
import { useAuth } from '../context/useAuth'

const MAX_FILES = 20
const MAX_BYTES = 500 * 1024 * 1024
const ACCEPTED_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska'])
const field = 'theme-input w-full rounded-lg border px-3 py-2 text-sm'
const initialVideo = (file) => ({
  id: crypto.randomUUID(),
  file,
  title: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 120),
  description: 'MPlace Videos upload',
  category: 'General',
  type: 'video',
  points: 20,
  status: 'queued',
  progress: 0,
  error: '',
  contentId: null,
})

export default function BulkUploadPage() {
  const { user } = useAuth()
  const inputRef = useRef(null)
  const abortRef = useRef(null)
  const runningRef = useRef(false)
  const stopRef = useRef(false)
  const [items, setItems] = useState([])
  const [running, setRunning] = useState(false)
  const [notice, setNotice] = useState('')
  const [username, setUsername] = useState(user?.user_metadata?.username || '')
  const [verificationStatus, setVerificationStatus] = useState(null)
  const [checkingAccess, setCheckingAccess] = useState(true)

  useEffect(() => {
    let active = true
    if (!user?.id) {
      setCheckingAccess(false)
      return () => { active = false }
    }
    getProfile(user.id).then((profile) => {
      if (!active) return
      setUsername(profile?.username || user.user_metadata?.username || '')
      setVerificationStatus(profile?.age_verification_status || 'unverified')
    }).catch(() => {
      if (active) setNotice('Creator access could not be checked. Try reloading.')
    }).finally(() => {
      if (active) setCheckingAccess(false)
    })
    return () => { active = false }
  }, [user?.id, user?.user_metadata?.username])

  const change = (id, update) => setItems((old) => old.map((item) => item.id === id ? { ...item, ...update } : item))

  function addFiles(files) {
    if (runningRef.current) return
    const incoming = Array.from(files || [])
    const rejected = incoming.filter((file) => !ACCEPTED_TYPES.has(file.type) || file.size === 0 || file.size > MAX_BYTES)
    const valid = incoming.filter((file) => ACCEPTED_TYPES.has(file.type) && file.size > 0 && file.size <= MAX_BYTES)
    const existing = new Set(items.map((item) => [item.file.name, item.file.size, item.file.lastModified].join(':')))
    const unique = valid.filter((file) => !existing.has([file.name, file.size, file.lastModified].join(':')))
    const remaining = Math.max(0, MAX_FILES - items.length)
    setItems((old) => [...old, ...unique.slice(0, remaining).map(initialVideo)])
    setNotice([
      rejected.length ? `${rejected.length} skipped: use MP4, WebM, MOV or MKV files of 500 MB or less.` : '',
      unique.length > remaining ? `Only ${MAX_FILES} videos can be queued per batch.` : '',
      unique.length !== valid.length ? 'Duplicate files skipped.' : '',
    ].filter(Boolean).join(' '))
    if (inputRef.current) inputRef.current.value = ''
  }

  async function startUploads() {
    if (runningRef.current || !user?.id || !username) return
    const pending = items.filter((item) => ['queued', 'failed'].includes(item.status))
    if (!pending.length) return
    const invalid = pending.find((item) => !item.title.trim() || item.title.trim().length > 120 || !item.description.trim() || item.description.trim().length > 2000 || !item.category.trim() || item.category.trim().length > 80)
    if (invalid) { setNotice('Fill in every title (maximum 120 characters), description and category before uploading.'); return }
    runningRef.current = true
    stopRef.current = false
    setRunning(true)
    setNotice('')
    try {
      for (const item of pending) {
        if (stopRef.current) break
        const controller = new AbortController()
        abortRef.current = controller
        change(item.id, { status: 'uploading', progress: 0, error: '' })
        const metadata = {
          title: item.title.trim(), description: item.description.trim(),
          category: item.category.trim(), type: item.type,
          username, points: Number(item.points) || 20,
        }
        try {
          const result = await uploadVideoToBunnyStream(item.file, metadata, {
            signal: controller.signal,
            onProgress: (progress) => change(item.id, { progress }),
            onStatus: (status) => {
              if (status.includes('processing')) change(item.id, { status: 'processing', progress: 100 })
            },
          })
          change(item.id, {
            status: result.status?.uploadStatus === 'ready' ? 'ready' : 'processing',
            contentId: result.contentId,
            progress: 100,
          })
        } catch (error) {
          if (error?.name === 'AbortError' || stopRef.current) {
            change(item.id, { status: 'cancelled', error: 'Upload cancelled.' })
            break
          }
          if (error?.bunnyAccepted || error?.contentId) {
            // A Bunny record may exist. Avoid duplicating it by trying another provider.
            change(item.id, { status: 'failed', error: error?.bunnyAccepted
              ? 'Bunny accepted part of this upload. Check your dashboard before retrying to prevent duplicates.'
              : 'Bunny created a video record but could not finish. Check your dashboard before retrying.' })
            continue
          }
          try {
            change(item.id, { status: 'uploading', progress: 0 })
            const backup = await uploadVideoToCloudinary(item.file, {
              signal: controller.signal,
              onProgress: (progress) => change(item.id, { progress }),
            })
            const saved = await createContent({
              user_id: user.id, username, title: metadata.title, description: metadata.description,
              type: metadata.type, category: metadata.category, points: metadata.points,
              media_url: backup.mediaUrl, storage_provider: backup.provider, storage_key: backup.storageKey,
              cloudinary_public_id: backup.cloudinaryPublicId,
              upload_status: 'ready', status: 'published',
              uploaded_at: new Date().toISOString(), ready_at: new Date().toISOString(),
              recommended: false, is_trending: false,
            })
            change(item.id, { status: 'ready', progress: 100, contentId: saved?.id || null })
          } catch (backupError) {
            change(item.id, { status: backupError?.name === 'AbortError' ? 'cancelled' : 'failed', error: backupError?.message || 'Upload failed.' })
            if (stopRef.current) break
          }
        } finally {
          abortRef.current = null
        }
      }
    } finally {
      runningRef.current = false
      setRunning(false)
      abortRef.current = null
    }
  }

  function stopUploads() {
    stopRef.current = true
    abortRef.current?.abort()
  }

  function removeItem(id) {
    if (runningRef.current) return
    setItems((old) => old.filter((item) => item.id !== id))
  }

  function retry(id) {
    if (runningRef.current) return
    change(id, { status: 'queued', progress: 0, error: '' })
  }

  const done = items.filter((item) => item.status === 'ready').length
  const processing = items.filter((item) => item.status === 'processing').length
  const failures = items.filter((item) => item.status === 'failed').length
  const waiting = items.filter((item) => ['queued', 'failed'].includes(item.status)).length

  if (checkingAccess) return <div className="mx-auto max-w-5xl p-8 text-sm text-[var(--app-muted)]">Checking creator access…</div>
  if (verificationStatus !== 'approved') return <div className="mx-auto max-w-5xl px-5 py-12"><h1 className="text-3xl font-bold">Creator access required</h1><p className="mt-3 text-[var(--app-muted)]">Bulk uploads use the same verified creator access as regular uploads.</p><Link className="mt-4 inline-block text-[var(--brand-primary)] underline" to="/verification">View creator access</Link></div>

  return <div className="creator-layout mx-auto max-w-6xl px-5 py-10 sm:px-8">
    <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="text-3xl font-bold tracking-tight">Bulk video upload</h1><p className="mt-2 text-sm text-[var(--app-muted)]">Queue up to 20 videos for @{username}. Give each video its own title and details before publishing.</p></div>
      <Link className="rounded-full border border-[var(--app-border)] px-4 py-2 text-sm" to="/upload">Single video upload</Link>
    </div>
    <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-panel)] p-5 sm:p-6">
      <label className={`flex min-h-40 flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--app-border)] p-6 text-center ${running ? 'opacity-60' : 'cursor-pointer hover:bg-[var(--app-hover)]'}`}>
        <span className="font-semibold text-[var(--app-text)]">Choose multiple videos</span>
        <span className="mt-2 text-sm text-[var(--app-muted)]">MP4, WebM, MOV or MKV · up to 500 MB each · maximum 20 videos per batch</span>
        <input ref={inputRef} type="file" accept=".mp4,.webm,.mov,.mkv,video/mp4,video/webm,video/quicktime,video/x-matroska" multiple disabled={running || items.length >= MAX_FILES} className="sr-only" onChange={(event) => addFiles(event.target.files)} />
      </label>
      {notice && <p role="status" className="mt-3 text-sm text-[var(--app-muted)]">{notice}</p>}
      {items.length > 0 && <div className="mt-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[var(--app-muted)]">{items.length} selected · {done} ready · {processing} processing · {failures} failed</p>
          <div className="flex gap-2">
            {running ? <button type="button" className="rounded-full border border-[var(--app-border)] px-4 py-2 text-sm" onClick={stopUploads}>Stop batch</button> : <>
              <button type="button" className="rounded-full border border-[var(--app-border)] px-4 py-2 text-sm" onClick={() => setItems((old) => old.filter((item) => item.status === 'ready' || item.status === 'processing'))}>Clear pending</button>
              <button type="button" disabled={!waiting} onClick={startUploads} className="rounded-full bg-[#b9382e] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">Upload {waiting} video{waiting === 1 ? '' : 's'}</button>
            </>}
          </div>
        </div>
        <div className="grid gap-4">{items.map((item, index) => {
          const editable = !running && ['queued', 'failed', 'cancelled'].includes(item.status)
          return <article key={item.id} className="rounded-xl border border-[var(--app-border)] bg-[var(--app-bg)] p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0"><h2 className="font-semibold">Video {index + 1}</h2><p className="break-all text-xs text-[var(--app-muted)]">{item.file.name} · {(item.file.size / (1024 * 1024)).toFixed(1)} MB</p></div>
              <div className="flex items-center gap-2"><span className="rounded-full border border-[var(--app-border)] px-3 py-1 text-xs capitalize">{item.status}</span>{editable && <button type="button" className="text-sm text-[var(--brand-primary)]" onClick={() => removeItem(item.id)}>Remove</button>}</div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-sm sm:col-span-2">Title<input className={field} maxLength={120} disabled={!editable} value={item.title} onChange={(event) => change(item.id, { title: event.target.value })}/></label>
              <label className="grid gap-1 text-sm sm:col-span-2">Description<textarea className={field} rows={2} maxLength={2000} disabled={!editable} value={item.description} onChange={(event) => change(item.id, { description: event.target.value })}/></label>
              <label className="grid gap-1 text-sm">Format<select className={field} disabled={!editable} value={item.type} onChange={(event) => change(item.id, { type: event.target.value })}><option value="video">Regular video</option><option value="short">Blink</option></select></label>
              <label className="grid gap-1 text-sm">Category<select className={field} disabled={!editable} value={item.category} onChange={(event) => change(item.id, { category: event.target.value })}><option>General</option><option>Tutorial</option><option>Coding</option><option>Shorts</option></select></label>
            </div>
            {['uploading', 'processing', 'ready'].includes(item.status) && <div className="mt-4"><div className="h-2 overflow-hidden rounded-full bg-[var(--app-border)]"><div style={{ width: `${item.progress}%` }} className="h-full rounded-full bg-[#b9382e] transition-all"/></div><p className="mt-1 text-xs text-[var(--app-muted)]">{item.status === 'uploading' ? `${item.progress}% uploaded` : item.status === 'processing' ? 'Uploaded; video is processing and may take time to become playable.' : 'Video is ready.'}</p></div>}
            {item.error && <p role="alert" className="mt-3 text-sm text-red-500">{item.error}</p>}
            {!running && item.status === 'cancelled' && <button className="mt-3 text-sm font-medium text-[var(--brand-primary)]" onClick={() => retry(item.id)}>Requeue</button>}
            {!running && item.status === 'failed' && <button className="mt-3 text-sm font-medium text-[var(--brand-primary)]" onClick={() => retry(item.id)}>Requeue (check for duplicates first)</button>}
            {item.contentId && <Link className="mt-3 inline-block text-sm text-[var(--brand-primary)] underline" to={`/video/${item.contentId}`}>View video</Link>}
          </article>
        })}</div>
      </div>}
    </div>
    <p className="mt-4 text-xs leading-5 text-[var(--app-muted)]">Uploads run one at a time to reduce errors. Keep this tab open until the batch finishes. Processing can continue after transfer; refreshing the page clears this local queue. Each successful upload is saved independently.</p>
  </div>
}
