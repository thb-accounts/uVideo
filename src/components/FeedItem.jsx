import {Volume2,Gamepad2,Play,Heart,Share2,Trash2} from 'lucide-react'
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

function FeedPlayer({ item, isActive, isPaused }) {
  const videoRef = useRef(null)
  const [cues, setCues] = useState([])
  const [currentCaption, setCurrentCaption] = useState('')
  const [isMuted, setIsMuted] = useState(false)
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

  if (item.offline_media) return <OfflineVideo src={mediaUrl} active={isActive && !isPaused} className="h-full w-full object-cover" />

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
        {isMuted && (
          <button
            onClick={(event) => { event.stopPropagation(); setIsMuted(false) }}
            className="absolute inset-x-0 bottom-20 z-10 mx-auto w-fit rounded-full bg-black/70 px-4 py-2 text-sm font-bold text-white"
          >
            <Volume2 className="inline" size={18}/> Enable Sound
          </button>
        )}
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
        {isMuted && (
          <button
            onClick={(e) => { e.stopPropagation(); setIsMuted(false); }}
            className="absolute inset-0 z-10 flex items-center justify-center bg-black/30 px-6 text-center text-base font-bold text-white"
          >
            <Volume2 className="inline" size={18}/> Enable Sound
          </button>
        )}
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
          className="h-full w-full object-cover"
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
                dangerouslySetInnerHTML={{ __html: currentCaption }}
              />
            </div>
          </div>
        )}

        {isMuted && (
          <button
            onClick={(e) => { e.stopPropagation(); setIsMuted(false); }}
            className="absolute inset-0 z-10 flex items-center justify-center bg-black/30 px-6 text-center text-base font-bold text-white"
          >
            <Volume2 className="inline" size={18}/> Enable Sound/Captions
          </button>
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
      <div data-immersive={immersive} className="relative h-full w-full overflow-hidden bg-black">
        {/* Media */}
        <div
          className="absolute inset-0 flex cursor-pointer items-center justify-center"
          tabIndex={isActive?0:-1}
          aria-label="Toggle playback"
          onKeyDown={event=>{if(event.target===event.currentTarget && !forcePaused && [' ','Enter'].includes(event.key)){event.preventDefault();setIsPaused(v=>!v)}}}
          onClick={() => { if (!forcePaused) setIsPaused(!isPaused) }}
        >
          <div
            className="relative h-full w-full max-w-[56.25vh] overflow-hidden bg-black"
            style={{ aspectRatio: '9 / 16' }}
          >
            <FeedPlayer
              item={item}
              isActive={isActive}
              isPaused={isPaused || forcePaused}
            />
          </div>
          {(isPaused || forcePaused) && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/20 z-30">
              <div className="h-16 w-16 flex items-center justify-center rounded-full bg-black/40 text-white text-3xl">
                <Play/>
              </div>
            </div>
          )}
        </div>

        {/* Bottom gradient */}
        <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/85 via-black/30 to-transparent pointer-events-none" />

        {/* Bottom-left: creator info + caption */}
        <div className={`pointer-events-none absolute bottom-0 left-0 right-24 z-30 p-4 text-white pb-8`}>
          <div className="pointer-events-auto">
            {item?.username && (
              <Link
                to={`/u/${item.username}`}
                className="mb-1 inline-flex max-w-full items-center gap-2 text-xl font-black hover:underline lg:text-base"
              >
                {item?.avatar_url ? (
                  <img
                    src={item.avatar_url}
                    alt={`${item.username} avatar`}
                    className="h-7 w-7 shrink-0 rounded-full border border-white/30 object-cover lg:h-8 lg:w-8"
                  />
                ) : (
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/30 bg-gradient-to-br from-[var(--brand-olive)] to-[var(--brand-sage)] text-xs font-bold lg:h-8 lg:w-8">
                    {item.username[0].toUpperCase()}
                  </span>
                )}
                @{item.username}
              </Link>
            )}
            <p className="line-clamp-2 text-base font-semibold leading-snug drop-shadow-md lg:text-base">
              {item?.title}
            </p>
            {item?.description && (
              <p className="mt-1 line-clamp-2 text-sm leading-snug text-white/80 simple-mode-hidden lg:text-sm lg:text-white/70">
                {item.description}
              </p>
            )}
            <div className="mt-2 hidden flex-wrap items-center gap-2 lg:flex">
              <span className="inline-block rounded-full bg-white/15 backdrop-blur px-2.5 py-0.5 text-xs capitalize">
                {item?.type}
              </span>
              <Link
                to={`/video/${item.id}`}
                className="inline-block rounded-full bg-black/70 backdrop-blur px-2.5 py-0.5 text-xs font-semibold hover:bg-[var(--brand-leaf)]"
              >
                View page ↗
              </Link>
            </div>
          </div>
        </div>

        {/* Right action rail */}
        <div className={`absolute right-3 z-30 flex flex-col items-center gap-4 pb-2 lg:right-2 lg:gap-5 bottom-8`}>
          {/* Creator avatar */}
          <div className="relative">
            <Link to={item?.username ? `/u/${item.username}` : '#'}>
              {item?.avatar_url ? (
                <img
                  src={item.avatar_url}
                  alt={`${item?.username || 'creator'} avatar`}
                  className="h-14 w-14 rounded-full border-2 border-white object-cover shadow-lg lg:h-12 lg:w-12"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-[var(--brand-olive)] to-[var(--brand-sage)] text-base font-bold text-white shadow-lg">
                  {(item?.username || '?')[0].toUpperCase()}
                </div>
              )}
            </Link>
          </div>


          {likeError && <p role="alert" className="max-w-40 rounded-lg bg-black/80 p-2 text-xs text-white">{likeError}</p>}
          {/* Like */}
          <button
            onClick={toggleLike}
            disabled={likeDisabled}
            aria-pressed={liked}
            className="flex flex-col items-center gap-1 group"
            aria-label={liked ? 'Unlike' : 'Like'}
          >
            <span
              className={`text-4xl leading-none transition-transform duration-150 lg:text-3xl ${liked ? 'scale-125' : 'group-active:scale-125'}`}
            >
              <Heart size={28} fill={liked?"#ff6657":"none"}/>
            </span>
            <span className="text-sm font-semibold text-white drop-shadow simple-mode-hidden lg:text-xs">{likeCount}</span>
          </button>



          <DownloadButton item={item} compact/>

          {/* Share */}
          <button
            onClick={handleShare}
            className="flex flex-col items-center gap-1"
            aria-label="Share"
          >
            <span className="text-4xl leading-none lg:text-3xl"><Share2 size={25}/></span>
            <span className="text-sm font-semibold text-white drop-shadow simple-mode-hidden lg:text-xs">Share</span>
          </button>

          {/* Delete (owner only) */}
          {isOwner && (
            <button
              onClick={() => setShowDeleteModal(true)}
              className="flex flex-col items-center gap-1"
              aria-label="Delete"
            >
              <span className="text-3xl leading-none lg:text-2xl"><Trash2/></span>
              <span className="text-sm font-semibold text-white drop-shadow simple-mode-hidden lg:text-xs">Delete</span>
            </button>
          )}
        </div>
      </div>



      {/* Delete modal */}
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
