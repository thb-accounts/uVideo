import { Link, useLocation, useNavigate } from 'react-router-dom'
import {Zap, ChevronUp, ChevronDown, Compass, Sparkles, ArrowLeft} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchContent, fetchProfileAvatarsByUserIds } from '../lib/contentApi'
import FeedItem from '../components/FeedItem'
import { getOfflineItems, prefetchBlinks } from '../lib/offlineStore'
import { isShortContent } from '../lib/contentApi'
import { useOnline } from '../lib/useOnline'
import { useOfflineLibrary } from '../hooks/useOfflineLibrary'
import OfflineCollection from '../components/OfflineCollection'

const feedModes = ['for-you', 'explore']

export default function DashboardPage({ mobileOnly = false }) {
  const online = useOnline()
  const { items: offlineItems } = useOfflineLibrary()
  const location = useLocation()
  const navigate = useNavigate()
  const [feed, setFeed] = useState([])
  const [loading, setLoading] = useState(true)
  const [activeIndex, setActiveIndex] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [touchStart, setTouchStart] = useState(null)
  const itemRefs = useRef([])
  const scrollRef = useRef(null)
  const containerRef = useRef(null)
  const tab = mobileOnly ? 'for-you' : new URLSearchParams(location.search).get('tab') || 'for-you'
  useEffect(() => {
    let cancelled = false

    async function hydrateFeed() {
      const browseData = await fetchContent({ category: 'all', feed: 'shorts' })

      if (tab === 'explore') {
        const exploreOnly = [...browseData].sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')))
        const avatarMap = await fetchProfileAvatarsByUserIds(exploreOnly.map((item) => item.user_id))
        if (!cancelled) setFeed(exploreOnly.map((item) => ({ ...item, avatar_url: avatarMap[item.user_id] || '' })))
        return
      }

      const avatarMap = await fetchProfileAvatarsByUserIds(browseData.map((item) => item.user_id))
      if (!cancelled) setFeed(browseData.map((item) => ({ ...item, avatar_url: avatarMap[item.user_id] || '' })))
    }

    async function load() {
      setLoading(true)
      setLoadError('')
      if (!online) {
        setFeed(getOfflineItems().filter(isShortContent))
        setActiveIndex(0)
        setLoading(false)
        return
      }
      try {
        await hydrateFeed()
        if (!cancelled) setActiveIndex(0)
      } catch (error) {
        console.error('Dashboard load failed:', error)
        if (!cancelled) {
          const saved = getOfflineItems().filter(isShortContent)
          setFeed(saved)
          setLoadError(saved.length ? '' : 'No downloaded Blinks are available yet. Open Blinks while online to prepare some.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [tab, online])

  useEffect(() => {
    if (!online || feed.length === 0) return
    prefetchBlinks(feed.slice(activeIndex, activeIndex + 12))
  }, [activeIndex, feed, online])

  useEffect(() => {
    if (!containerRef.current || feed.length === 0) return
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveIndex(Number(entry.target.dataset.feedIndex))
        })
      },
      { root: containerRef.current, threshold: 0.6 },
    )
    const children = containerRef.current.querySelectorAll('[data-feed-index]')
    children.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [feed])

  const goTo = useCallback((index) => {
    if (!feed.length) return
    const next = Math.min(feed.length - 1, Math.max(0, index))
    const target = itemRefs.current[next]
    if (target && scrollRef.current) scrollRef.current.scrollTo({ top: target.offsetTop - scrollRef.current.offsetTop, behavior: 'smooth' })
    setActiveIndex(next)
  }, [feed.length])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return
      if (event.key === 'ArrowDown' || event.key === 'PageDown') {
        event.preventDefault()
        goTo(activeIndex + 1)
      }
      if (event.key === 'ArrowUp' || event.key === 'PageUp') {
        event.preventDefault()
        goTo(activeIndex - 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeIndex, goTo])

  function handleDeleted(id) {
    setFeed((prev) => prev.filter((item) => item.id !== id))
    setActiveIndex((prev) => Math.max(0, Math.min(prev, feed.length - 2)))
  }

  function updateMode(nextTab) {
    const params = new URLSearchParams(location.search)
    if (nextTab === 'for-you') params.delete('tab')
    else params.set('tab', nextTab)
    const query = params.toString()
    if (!mobileOnly) navigate(`/blinks${query ? `?${query}` : ''}`)
  }

  function cycleMode(direction) {
    const currentIndex = feedModes.indexOf(tab)
    if (currentIndex === -1) return
    const nextIndex = currentIndex + direction
    if (nextIndex < 0 || nextIndex >= feedModes.length) return
    updateMode(feedModes[nextIndex])
  }

  function handleTouchStart(event) {
    const touch = event.changedTouches[0]
    setTouchStart({ x: touch.clientX, y: touch.clientY })
  }

  function handleTouchEnd(event) {
    if (!touchStart) return
    const touch = event.changedTouches[0]
    const dx = touch.clientX - touchStart.x
    const dy = Math.abs(touch.clientY - touchStart.y)
    if (Math.abs(dx) < 60 || dy > 80) return
    if (mobileOnly) return
    if (dx < 0) cycleMode(1)
    else cycleMode(-1)
  }

  if (!online) return <OfflineCollection blinks items={offlineItems.filter(isShortContent)}/>

  if (loading) {
    return (
      <div className={`flex ${mobileOnly ? 'h-dvh' : 'blinks-height'} w-full items-center justify-center bg-black`}>
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 rounded-full border-4 brand-spinner animate-spin" />
          <p className="text-[rgba(227,232,191,0.62)] text-sm">Loading feed…</p>
        </div>
      </div>
    )
  }

  if (feed.length === 0) {
    return (
      <div className={`flex ${mobileOnly ? 'h-dvh' : 'blinks-height'} w-full flex-col items-center justify-center bg-[#101012] text-white gap-4`}>
        <div className="text-4xl"><Zap size={32}/></div>
        {loadError && <p className="max-w-xs rounded-xl brand-error p-3 text-center text-sm">{loadError}</p>}
        <p className="max-w-xs text-center text-xl font-semibold">
          {!online ? 'No Blinks saved yet. Browse Blinks while online first.' : tab === 'explore' ? 'No Explore posts yet' : 'No content yet'}
        </p>
        {tab === 'explore' ? (
          <Link to="/blinks" className="rounded-full brand-button px-6 py-2 font-semibold">
            Browse For You feed
          </Link>
        ) : (
          <Link to="/upload" className="rounded-full brand-button px-6 py-2 font-semibold">
            Upload the first video
          </Link>
        )}
      </div>
    )
  }

  return (
    <div className="blink-stage">
      <div className="blink-header">
        <div className="blink-header-heading">
          <Link to="/" aria-label="Back to videos" className="blink-return"><ArrowLeft size={19}/></Link>
          <span className="blink-mark"><Zap size={18} fill="currentColor"/></span>
          <div><strong>Blinks</strong><small>Short videos, big ideas</small></div>
        </div>
        {!mobileOnly && <nav className="blink-tabs" aria-label="Blink feeds">
          <button aria-pressed={tab === 'for-you'} onClick={() => updateMode('for-you')}><Sparkles size={15}/> For You</button>
          <button aria-pressed={tab === 'explore'} onClick={() => updateMode('explore')}><Compass size={15}/> Explore</button>
        </nav>}
        <span className="blink-count">{activeIndex + 1} <span>/ {feed.length}</span></span>
      </div>
      <div className="blink-viewer">
        <div className="blink-ambient" aria-hidden="true"/>
        <div ref={(node) => { containerRef.current = node; scrollRef.current = node }} onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}
          className="blink-scroll" aria-label="Blinks video feed">
          {feed.map((item, index) => (
            <div key={item.id} ref={(node) => { itemRefs.current[index] = node }}
              data-feed-index={index} className="blink-slide">
              <div className="blink-phone">
                <FeedItem item={item} isActive={index === activeIndex}
                  onDeleted={handleDeleted} immersive={mobileOnly}/>
              </div>
            </div>
          ))}
        </div>
        <div className="blink-stepper" aria-label="Navigate videos">
          <button onClick={() => goTo(activeIndex - 1)} disabled={activeIndex === 0} aria-label="Previous Blink"><ChevronUp size={22}/></button>
          <button onClick={() => goTo(activeIndex + 1)} disabled={activeIndex === feed.length - 1} aria-label="Next Blink"><ChevronDown size={22}/></button>
          <span>Scroll or use arrow keys</span>
        </div>
      </div>
    </div>
  )
}
