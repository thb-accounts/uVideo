import {Volume2,VolumeX,Gamepad2,Play,Pause,Heart,Share2,Trash2} from 'lucide-react'
import {Artwork} from './Poster'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import {
  deleteContent,
} from '../lib/contentApi'
import { parseVTT } from '../lib/captionUtils'
import { bunnyEmbedUrl, isBunnyStreamContent } from '../lib/mediaUrls'
import OfflineVideo from './OfflineVideo'
import DownloadButton from './DownloadButton'
import { useContentLike } from '../hooks/useContentLike'

// ─── Video / Embed Player ─────────────────────────────────────────────────────

function getYouTubeEmbedDetails(rawUrl = '') {
  if (!rawUrl) return null
  try {
    const parsed = new URL(rawUrl)
    const host = parsed.hostname.replace(/^www\./, '')
    const pathParts = parsed.pathname.split('/').filter(Boolean)
    let videoId = ''

    if (host === 'youtu.be') {
      videoId = pathParts[0] || ''
    } else if (host.endsWith('youtube.com')) {
      if (pathParts[0] === 'embed') videoId = pathParts[1] || ''
      else if (pathParts[0] === 'shorts') videoId = pathParts[1] || ''
      else if (pathParts[0] === 'live') videoId = pathParts[1] || ''
      else videoId = parsed.searchParams.get('v') || ''
    }

    if (!videoId) return null
    return {
      embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(videoId)}`,
      videoId,
    }
  } catch {
    const match = rawUrl.match(/(?:youtube\.com\/(?:embed\/|shorts\/|live\/|watch\?v=)|youtu\.be\/)([A-Za-z0-9_-]{6,})/)
    if (!match?.[1]) return null
    return {
      embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(match[1])}`,
      videoId: match[1],
    }
  }
}

function getMediaUrl(item = {}) {
  return item.media_url || item.mediaUrl || item.video_url || item.videoUrl || item.url || ''
}

function FeedPlayer({ item, isActive, isPaused, isMuted }) {
  const videoRef = useRef(null)
  const [cues, setCues] = useState([])
  const [currentCaption, setCurrentCaption] = useState('')
  const mediaUrl = getMediaUrl(item)
  const captionUrl = item?.captionUrl || item?.caption_url

  useEffect(() => {
    if (!videoRef.current) return
    if (isActive && !isPaused) {
      videoRef.current.play().catch(() => {})
    } else {
      videoRef.current.pause()
    }
  }, [isActive, isPaused, mediaUrl])

  function handleLoadedMetadata() {
    if (!videoRef.current || !isActive || isPaused) return
    videoRef.current.play().catch(() => {})
  }

  useEffect(() => {
    if (captionUrl) {
      fetch(captionUrl)
        .then(res => res.text())
        .then(text => setCues(parseVTT(text)))
        .catch(err => console.error('Failed to load captions:', err))
    } else {
      setCues([])
    }
  }, [captionUrl])

  function handleTimeUpdate() {
    if (!videoRef.current || cues.length === 0) return

    const time = videoRef.current.currentTime
    const activeCue = cues.find(c => time >= c.start && time <= c.end)
    if (activeCue) {
      const formatted = activeCue.text
      if (formatted !== currentCaption) {
        setCurrentCaption(formatted)
      }
    } else if (currentCaption !== '') {
      setCurrentCaption('')
    }
  }

  if (!item) return null

  const youtubeDetails = getYouTubeEmbedDetails(mediaUrl)

  if (item.offline_media) return <OfflineVideo src={mediaUrl} active={isActive && !isPaused} className="h-full w-full object-contain" />

  if (isBunnyStreamContent(item)) {
    const src = bunnyEmbedUrl(item, {
      autoplay: isActive && !isPaused,
      muted: isMuted,
      loop: true,
      preload: isActive,
    })
    if (!src) return <div className="grid h-full w-full place-items-center bg-black text-white/70">Video unavailable</div>
    return (
      <div className="relative h-full w-full bg-black">
        <iframe
          key={src}
          title={item.title || 'Bunny Stream video'}
          src={src}
          className="h-full w-full"
          allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />

      </div>
    )
  }

  if (item.type === 'mini') {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[var(--brand-olive)] to-[var(--brand-black)] text-white">
        <div className="text-6xl mb-4"><Gamepad2/></div>
        <p className="text-2xl font-bold">Mini Experience</p>
        <p className="mt-2 max-w-xs text-center text-white/70 text-base">
          Tap Open to play and earn points
        </p>
      </div>
    )
  }

  if (youtubeDetails) {
    const { embedUrl, videoId } = youtubeDetails
    const src = isActive && !isPaused
      ? `${embedUrl}?autoplay=1&mute=${isMuted ? 1 : 0}&controls=0&loop=1&playsinline=1&playlist=${videoId}`
      : embedUrl
    return (
      <div className="relative h-full w-full">
        <iframe
          key={isActive && !isPaused ? 'active' : 'inactive'}
          title={item.title}
          src={src}
          className="h-full w-full pointer-events-none"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />

      </div>
    )
  }

  if (mediaUrl) {
    return (
      <div className="relative h-full w-full">
        <video
          key={mediaUrl}
          ref={videoRef}
          src={mediaUrl}
          className="h-full w-full object-contain"
          loop
          playsInline
          muted={isMuted}
          autoPlay={isActive && !isPaused}
          preload="metadata"
          onLoadedMetadata={handleLoadedMetadata}
          onTimeUpdate={handleTimeUpdate}
          controlsList="nodownload"
          disablePictureInPicture
          onContextMenu={(event) => event.preventDefault()}
        />

        {/* Custom Caption Overlay */}
        {currentCaption && (
          <div className="absolute bottom-24 left-0 right-0 px-6 pointer-events-none z-20">
            <div className="mx-auto max-w-xs text-center">
              <span
                className="inline-block bg-black/60 px-3 py-1.5 rounded-lg text-white text-base leading-snug shadow-xl backdrop-blur-sm border border-white/10"
              >
                {currentCaption.replace(/<[^>]*>/g, '')}
              </span>
            </div>
          </div>
        )}


      </div>
    )
  }

  return (
    <div className="flex h-full w-full flex-col items-center justify-center relative bg-black text-white px-12 text-center">
      <div className="absolute inset-0 opacity-40"><Artwork item={item}/></div>
      <p className="relative text-xl font-bold">{item.title}</p>
      <p className="relative mt-2 text-white/80 text-sm">No video source available</p>
    </div>
  )
}

// ─── Delete Confirm Modal ─────────────────────────────────────────────────────
function DeleteModal({ onConfirm, onCancel, loading }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70"
      onClick={onCancel}
    >
      <div
        className="bg-[#1a1a1a] rounded-2xl p-6 w-80 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-white font-bold text-lg mb-2">Delete this video?</p>
        <p className="text-white/50 text-sm mb-5">
          This can't be undone. The video will be removed from the feed permanently.
        </p>
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 rounded-full border border-white/20 py-2 text-white text-sm"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="flex-1 rounded-full bg-red-500 py-2 text-white text-sm font-semibold disabled:opacity-50"
          >
            {loading ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Main FeedItem ────────────────────────────────────────────────────────────
export default function FeedItem({ item, isActive, onDeleted, forcePaused = false, immersive = false }) {
  const { user } = useAuth()

  const { liked, likeCount, likeDisabled, likeError, toggleLike } = useContentLike(item?.id, item?.like_count ?? 0)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [isMuted, setIsMuted] = useState(true)

  const isOwner = user && item?.user_id && user.id === item.user_id

  // Reset pause state when becoming active/inactive
  useEffect(() => {
    if (!forcePaused) setIsPaused(false)
  }, [forcePaused, isActive])

  async function handleDelete() {
    setDeleting(true)
    try {
      await deleteContent(item.id)
      setShowDeleteModal(false)
      onDeleted?.(item.id)
    } catch (err) {
      console.error('Delete failed:', err)
    } finally {
      setDeleting(false)
    }
  }

  function handleShare() {
    const url = `${window.location.origin}/video/${item.id}`
    if (navigator.share) {
      navigator.share({ title: item.title, url }).catch(() => {})
    } else {
      navigator.clipboard.writeText(url)
    }
  }




  return (
    <>
      <div data-immersive={immersive} className="relative flex h-full w-full flex-col overflow-hidden bg-black text-white">
        {/* Keep the actual video separate from the controls. Match the player to
            its available height, not the viewport, so embedded players don't
            produce white pillarboxes on wider phones. */}
        <div
          className="relative flex min-h-0 flex-1 cursor-pointer items-center justify-center overflow-hidden bg-black"
          style={{ containerType: 'size' }}
          tabIndex={isActive ? 0 : -1}
          aria-label="Toggle playback"
          onKeyDown={(event) => {
            if (event.target === event.currentTarget && !forcePaused && [' ', 'Enter'].includes(event.key)) {
              event.preventDefault()
              setIsPaused(value => !value)
            }
          }}
          onClick={(event) => {
            if (!forcePaused && event.target === event.currentTarget) setIsPaused(value => !value)
          }}
        >
          <div
            className="relative shrink-0 overflow-hidden bg-black"
            style={{ width: 'min(100%, 56.25cqh)', aspectRatio: '9 / 16', colorScheme: 'dark' }}
          >
            <FeedPlayer
              item={item}
              isActive={isActive}
              isPaused={isPaused || forcePaused}
              isMuted={isMuted}
            />
            {(isPaused || forcePaused) && (
              <div className="pointer-events-none absolute inset-0 z-30 grid place-items-center bg-black/20">
                <div className="grid h-14 w-14 place-items-center rounded-full bg-black/60 text-white">
                  <Play size={26}/>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="shrink-0 border-t border-white/10 bg-[#0c0c10] px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            {item?.username && (
              <Link to={`/u/${item.username}`} aria-label={`Visit @${item.username}`} className="shrink-0">
                {item?.avatar_url ? (
                  <img src={item.avatar_url} alt="" className="h-9 w-9 rounded-full object-cover"/>
                ) : (
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--brand-olive)] text-sm font-bold text-white">
                    {item.username[0].toUpperCase()}
                  </span>
                )}
              </Link>
            )}
            <div className="min-w-0 flex-1">
              <Link to={`/video/${item.id}`} className="block line-clamp-2 text-sm font-semibold leading-tight hover:underline" title={item?.title}>
                {item?.title}
              </Link>
              {item?.username && (
                <Link to={`/u/${item.username}`} className="block truncate text-xs text-white/70 hover:underline">
                  @{item.username}
                </Link>
              )}
            </div>
          </div>
          <div className="mt-1 flex items-center justify-between gap-1 text-white">
            <button type="button" disabled={forcePaused} onClick={() => setIsPaused(value => !value)} aria-label={isPaused || forcePaused ? 'Play Blink' : 'Pause Blink'} className="grid h-11 min-w-[36px] place-items-center rounded-lg hover:bg-white/10">
              {isPaused || forcePaused ? <Play size={21}/> : <Pause size={21}/>}
            </button>
            <button type="button" onClick={() => setIsMuted(value => !value)} aria-label={isMuted ? 'Unmute Blink' : 'Mute Blink'} className="grid h-11 min-w-[36px] place-items-center rounded-lg hover:bg-white/10">
              {isMuted ? <VolumeX size={21}/> : <Volume2 size={21}/>}
            </button>
            <button type="button" onClick={toggleLike} disabled={likeDisabled} aria-pressed={liked} aria-label={liked ? 'Unlike' : 'Like'} className="flex h-11 min-w-[36px] items-center justify-center gap-1 rounded-lg hover:bg-white/10">
              <Heart size={22} fill={liked ? '#ff6657' : 'none'}/>
              <span className="text-xs tabular-nums">{likeCount}</span>
            </button>
            <DownloadButton item={item} compact/>
            <button type="button" onClick={handleShare} aria-label="Share" className="grid h-11 min-w-[36px] place-items-center rounded-lg hover:bg-white/10">
              <Share2 size={21}/>
            </button>
            {isOwner && (
              <button type="button" onClick={() => setShowDeleteModal(true)} aria-label="Delete" className="grid h-11 min-w-[36px] place-items-center rounded-lg hover:bg-white/10">
                <Trash2 size={21}/>
              </button>
            )}
          </div>
          {likeError && <p role="alert" className="text-xs text-white/80">{likeError}</p>}
        </div>
      </div>

      {showDeleteModal && (
        <DeleteModal
          onConfirm={handleDelete}
          onCancel={() => setShowDeleteModal(false)}
          loading={deleting}
        />
      )}
    </>
  )
}
