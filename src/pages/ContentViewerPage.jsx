import { bunnyEmbedUrl, isBunnyStreamContent } from '../lib/mediaUrls'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { completeContent, fetchContentById, markContentViewed } from '../lib/contentApi'
import { useAuth } from '../context/useAuth'

function MiniExperience() {
  const [score, setScore] = useState(0)
  const [timeLeft, setTimeLeft] = useState(10)
  const [running, setRunning] = useState(false)

  useEffect(() => {
    if (!running || timeLeft <= 0) return
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setRunning(false)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [running, timeLeft])


  function start() {
    setRunning(true)
    setTimeLeft(10)
    setScore(0)
  }

  return (
    <div className="space-y-3 rounded-xl border border-[rgba(227,232,191,0.25)] bg-[rgba(227,232,191,0.10)] p-4">
      <h3 className="font-semibold">Mini Experience: Tap challenge</h3>
      <p>Tap as many times as possible in 10 seconds.</p>
      <p className="text-sm text-slate-300">Time left: {timeLeft}s • Score: {score}</p>
      <div className="flex gap-2">
        <button className="rounded-md brand-button px-3 py-2" onClick={start}>Start</button>
        <button className="rounded-md brand-button px-3 py-2 text-slate-950" disabled={!running} onClick={() => setScore((s) => s + 1)}>
          Tap +1
        </button>
      </div>
    </div>
  )
}

export default function ContentViewerPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const [content, setContent] = useState(undefined)
  const [status, setStatus] = useState('')

  useEffect(() => {
    let current=true
    setContent(undefined)
    async function load() {
      const data = await fetchContentById(id)
      if(!current)return
      setContent(data||null)
      if (data && user?.id) await markContentViewed(user.id, data.id)
    }
    load().catch(()=>{if(current)setContent(value=>value||null)})
    return ()=>{current=false}
  }, [id, user?.id])

  async function handleComplete() {
  if (!content || !user?.id) return
  await completeContent({ userId: user.id, content })
  setStatus(`Completed! +${content.points ?? 10} points`)
  }

  if(content===undefined)return <p role="status" className="p-8 theme-muted">Loading content…</p>
  if(!content)return <div className="empty"><h1>Content unavailable</h1><Link to="/">Browse videos</Link></div>
  const mediaUrl = content.media_url

  return (
    <div className="mx-auto max-w-5xl px-5 py-8 space-y-5">
      <div className="space-y-2">
        <p className="text-xs uppercase text-slate-400">{content.type}</p>
        <h1 className="text-2xl font-bold">{content.title}</h1>
        <p className="mt-1 text-slate-300">{content.description}</p>
        {content.username && (
          <Link to={`/u/${content.username}`} className="mt-2 inline-block text-xs text-[var(--brand-sage)] hover:underline">
            @{content.username}
          </Link>
        )}
      </div>

      {content.type === 'mini' ? (
        <MiniExperience />
      ) : mediaUrl?.includes('youtube.com') || mediaUrl?.includes('youtu.be') ? (
        <div className="overflow-hidden rounded-xl border border-white/10 bg-black">
          <iframe
            title={content.title}
            src={mediaUrl}
            className="aspect-video w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-white/10 bg-black">
          {isBunnyStreamContent(content) ? (
          <iframe src={bunnyEmbedUrl(content)} className="aspect-video w-full" allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture" allowFullScreen title={content.title || 'Bunny Stream video'} />
        ) : (
          <video src={mediaUrl} className="aspect-video w-full object-contain" controls autoPlay loop />
        )}
        </div>
      )}

      <button className="rounded-md brand-button px-4 py-2 font-semibold text-slate-900 disabled:opacity-60" onClick={handleComplete} disabled={!user}>
        Mark as complete
      </button>
      {!user && <p className="text-sm text-slate-400">Login to track completion points.</p>}
      {status && <p className="text-emerald-300">{status}</p>}
    </div>
  )
}
