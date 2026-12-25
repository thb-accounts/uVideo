import Poster from '../components/Poster'
import {Heart,Share2,VideoOff,ArrowLeft,PlayCircle,Zap,Film} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { bunnyEmbedUrl, isBunnyStreamContent } from '../lib/mediaUrls'
import {
  deleteContent,
  fetchContent,
  fetchContentById,
  getProfile,
  fetchProfileAvatarsByUserIds,
} from '../lib/contentApi'
import { relativeDate } from '../lib/relativeDate'
import PrerollPlayer from '../components/PrerollPlayer'
import OfflineVideo from '../components/OfflineVideo'
import DownloadButton from '../components/DownloadButton'
import { useOfflineLibrary } from '../hooks/useOfflineLibrary'
import { getOfflineItems, prefetchVideos } from '../lib/offlineStore'
import { useOnline } from '../lib/useOnline'
import { useContentLike } from '../hooks/useContentLike'

function embedUrl(url = '') {
  return url.replace('watch?v=', 'embed/').replace('youtu.be/', 'youtube.com/embed/')
}

function Player({ item }) {
  const isYoutube = item.media_url?.includes('youtube.com') || item.media_url?.includes('youtu.be')
  if (isYoutube) return <iframe title={item.title} src={`${embedUrl(item.media_url)}?rel=0`} className="h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
  if (isBunnyStreamContent(item)) return <iframe src={bunnyEmbedUrl(item)} className="h-full w-full" allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture" allowFullScreen title={item.title || 'Video'} />
  if (item.media_url) return <video src={item.media_url} className="h-full w-full object-contain" controls playsInline preload="metadata" controlsList="nodownload" onContextMenu={(event) => event.preventDefault()} />
  return <div className="grid h-full place-items-center bg-[var(--app-panel)] text-center"><div><div className="mx-auto grid h-16 w-16 place-items-center rounded-xl bg-[var(--app-panel)] text-2xl text-[var(--brand-primary)] shadow-sm"><VideoOff size={30}/></div><p className="mt-4 font-bold text-[var(--app-text)]">Preview unavailable</p></div></div>
}

function Recommendation({ item, avatarUrl='' }) {
  return <Link to={`/video/${item.id}`} className="group grid grid-cols-[40%_minmax(0,1fr)] gap-3"><Poster item={item}/><div className="min-w-0"><h3 className="line-clamp-2 text-sm font-bold leading-5 text-[var(--app-text)] group-hover:text-[var(--brand-primary)]">{item.title}</h3><div className="mt-1 flex items-center gap-1.5">{avatarUrl?<img src={avatarUrl} alt="" className="h-5 w-5 rounded-full object-cover"/>:null}<p className="truncate text-xs text-[var(--app-muted)]">@{item.username || 'mplace'}</p></div><p className="text-xs text-[var(--app-muted)]">{relativeDate(item.created_at)}</p></div></Link>
}

export default function VideoPage() {
  const { id } = useParams()
  const online = useOnline()
  const location = useLocation()
  const useSaved = !online || new URLSearchParams(location.search).get('downloaded') === '1'
  const { items: offlineItems } = useOfflineLibrary()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [item, setItem] = useState(null)
  const [catalog, setCatalog] = useState([])
  const [avatarUrl, setAvatarUrl] = useState('')
  const [catalogAvatars, setCatalogAvatars] = useState({})
  const { liked, likeCount, likeDisabled, likeError, toggleLike } = useContentLike(id, item?.like_count || 0)
  const [loading, setLoading] = useState(true)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const isOwner = Boolean(user?.id && item?.user_id === user.id)
  const isBlink = item?.type === 'short' || item?.type === 'slim' || ['shorts', 'slims'].includes(String(item?.category || '').toLowerCase())
  const recommendations = useMemo(() => catalog.filter((video) => video.id !== id && !['short', 'slim'].includes(String(video.type || '').toLowerCase()) && !['shorts', 'slims'].includes(String(video.category || '').toLowerCase())).slice(0, 10), [catalog, id])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    if (useSaved) {
      const saved = getOfflineItems()
      setItem(saved.find(video => video.id === id) || null)
      setCatalog(saved)
      setLoading(false)
      return () => { cancelled = true }
    }
    Promise.all([fetchContentById(id), fetchContent()]).then(async ([content, contentData]) => {
      if (cancelled) return
      setItem(content)
      if (content) prefetchVideos([content])
      setCatalog(contentData || [])
      fetchProfileAvatarsByUserIds((contentData || []).map(video => video.user_id)).then(map => { if (!cancelled) setCatalogAvatars(map) }).catch(() => {})
      if (content?.user_id) {
        const profile = await getProfile(content.user_id)
        if (!cancelled) setAvatarUrl(profile?.avatar_url || '')
      }
    }).catch(() => { if (!cancelled) { const saved = getOfflineItems(); setItem(saved.find(video => video.id === id) || null); setCatalog(saved) } }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [id, online, useSaved])

  useEffect(() => {
    if (useSaved) setItem(offlineItems.find(video => video.id === id) || null)
  }, [useSaved, offlineItems, id])

  async function handleDelete() {
    setDeleting(true)
    try { await deleteContent(id); navigate('/') } catch { setDeleting(false) }
  }

  function handleShare() {
    if (navigator.share) navigator.share({ title: item.title, url: window.location.href }).catch(() => {})
    else navigator.clipboard.writeText(window.location.href)
  }

  if (loading) return <div className="grid min-h-[70vh] place-items-center"><div className="h-10 w-10 animate-spin rounded-full border-4 border-[var(--brand-primary)] border-t-transparent" /></div>
  if (!item) return <div className="grid min-h-[70vh] place-items-center text-center"><div><p className="text-xl font-bold">Video not found.</p><Link to="/" className="mt-3 inline-block text-[var(--brand-primary)]">Return home</Link></div></div>

  return (
    <div className="mx-auto watch-layout new-watch-layout max-w-[1600px] px-4 py-6 sm:px-6">
      <div className="watch-topline"><Link to={isBlink ? '/blinks' : '/'}><ArrowLeft size={17}/> {isBlink ? 'Back to Blinks' : 'All videos'}</Link><span>{isBlink ? <Zap size={15}/> : <Film size={15}/>} {isBlink ? 'BLINK' : 'MPLACE VIDEO'}</span></div>
      <div className="grid gap-7 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="min-w-0">
        {useSaved && <p className="mb-4 text-sm text-[var(--app-muted)]">MPlace Offline · <Link to={item.type === 'short' || item.type === 'slim' ? '/blinks' : '/'} className="font-semibold text-[var(--brand-primary)]">Back to saved videos</Link></p>}
        <div className={`new-watch-player overflow-hidden bg-black shadow-sm ${isBlink ? 'new-watch-portrait' : 'aspect-video'}`}>{item.offline_media ? <OfflineVideo src={item.media_url} controls className="h-full w-full object-contain" /> : <PrerollPlayer key={id}><Player item={item} /></PrerollPlayer>}</div>
        <h1 className="mt-5 text-2xl font-extrabold leading-tight tracking-[-0.03em] sm:text-3xl">{item.title}</h1>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--app-border)] pb-5">
          <Link to={item.user_id ? `/channel/${item.user_id}` : item.username ? `/u/${encodeURIComponent(item.username)}` : '#'} className="flex min-w-0 items-center gap-3">
            {avatarUrl ? <img src={avatarUrl} alt="" className="h-11 w-11 rounded-full object-cover" /> : <span className="grid h-11 w-11 place-items-center rounded-full bg-[#b9382e] font-black text-white">{(item.username || 'M')[0].toUpperCase()}</span>}
            <span className="min-w-0"><strong className="block truncate text-sm">{item.username || 'MPlace creator'}</strong><small className="text-[var(--app-muted)]">View channel</small></span>
          </Link>
          <div className="flex flex-wrap gap-2">
            <DownloadButton item={item}/>
            <button onClick={toggleLike} disabled={likeDisabled} aria-label={liked ? 'Unlike' : 'Like'} aria-pressed={liked} className={`min-h-11 rounded-xl px-4 text-sm font-bold transition ${liked ? 'bg-[#b9382e] text-white' : 'border border-[var(--app-border)] bg-[var(--app-panel)] hover:bg-[var(--brand-primary-soft)] hover:text-[var(--brand-primary)]'}`}><Heart className="inline" size={17} fill={liked?"currentColor":"none"}/> {likeCount} <span className="ml-1">{liked ? 'Liked' : 'Like'}</span></button>
            <button onClick={handleShare} className="min-h-11 rounded-xl border border-[var(--app-border)] bg-[var(--app-panel)] px-4 text-sm font-bold hover:bg-[var(--brand-primary-soft)] hover:text-[var(--brand-primary)]"><Share2 size={16} className="mr-2 inline"/>Share</button>
            {isOwner && <button onClick={() => setShowDeleteModal(true)} className="min-h-11 rounded-xl border border-red-200 bg-red-950 px-4 text-sm font-bold text-red-300 hover:bg-red-900">Delete</button>}
          </div>
        </div>
        {likeError && <p role="alert" className="mt-3 text-sm text-red-300">{likeError}</p>}
        <div className="theme-card mt-5 rounded-xl p-5 leading-7"><p className="text-sm font-bold">{[item.category || 'Video', relativeDate(item.created_at)].filter(Boolean).join(' · ')}</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[var(--app-muted)]">{item.description || 'A video shared on MPlace Videos.'}</p></div>
      </section>
      <aside className="new-watch-sidebar space-y-4"><div className="watch-up-next-heading"><span><PlayCircle size={20}/></span><div><h2 className="text-lg font-extrabold tracking-[-0.02em]">{useSaved ? 'Also on this device' : 'Watch next'}</h2><p>More full-length videos to discover</p></div></div>{recommendations.map((video) => <Recommendation key={video.id} item={video} avatarUrl={catalogAvatars[video.user_id] || video.avatar_url || ''} />)}{recommendations.length === 0 && <p className="text-sm text-[var(--app-muted)]">More videos are on the way.</p>}</aside>
      </div>
      {showDeleteModal && <div className="fixed inset-0 z-[70] grid place-items-center bg-black/70 p-4" onClick={() => setShowDeleteModal(false)}><div className="w-full max-w-sm rounded-xl bg-[var(--app-panel)] p-6 shadow-2xl" onClick={(event) => event.stopPropagation()}><h2 className="text-lg font-extrabold">Delete this video?</h2><p className="mt-2 text-sm text-[var(--app-muted)]">This action cannot be undone.</p><div className="mt-6 flex justify-end gap-3"><button onClick={() => setShowDeleteModal(false)} className="rounded-xl px-4 py-2 text-sm font-bold">Cancel</button><button onClick={handleDelete} disabled={deleting} className="rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white">{deleting ? 'Deleting…' : 'Delete'}</button></div></div></div>}
    </div>
  )
}
