import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { fetchContent, fetchProfileAvatarsByUserIds, searchPublicVideos } from '../lib/contentApi'
import { relativeDate } from '../lib/relativeDate'
import { getOfflineItems, prefetchVideos } from '../lib/offlineStore'
import { isShortContent } from '../lib/contentApi'
import { useOnline } from '../lib/useOnline'
import { useOfflineLibrary } from '../hooks/useOfflineLibrary'
import OfflineCollection from '../components/OfflineCollection'

const baseCategories = ['All', 'Tutorials', 'Coding', 'General']
import { Zap, ArrowRight, LayoutGrid, List, SlidersHorizontal, SearchX, PlayCircle, Clapperboard, Sparkles } from 'lucide-react'
import Poster from '../components/Poster'

function VideoCard({ item, avatarUrl }) {
  const creator = item.user_id
    ? '/channel/' + item.user_id
    : item.username
      ? '/u/' + encodeURIComponent(item.username)
      : null
  return (
    <article className="video-card group">
      <Link to={'/video/' + item.id} aria-label={item.title} className="video-card-media">
        <Poster item={item} />
        <span className="video-card-play" aria-hidden="true"><PlayCircle size={34}/></span>
      </Link>
      <div className="details">
        <div
          className="initial"
          style={{
            backgroundColor: ['#6b4552', '#314e60', '#554685', '#775028', '#26574e'][
              (item.username || 'M').length % 5
            ],
          }}
        >
          {avatarUrl ? <img alt="" src={avatarUrl} /> : (item.username || 'M')[0].toUpperCase()}
        </div>
        <div className="min-w-0">
          <h3>
            <Link to={'/video/' + item.id}>{item.title}</Link>
          </h3>
          {creator && <Link to={creator}>{item.username ? '@' + item.username : 'View channel'}</Link>}
          <p>
            {[item.views != null && item.views + ' views', relativeDate(item.created_at)]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      </div>
    </article>
  )
}

function BlinkShelf() {
  const [items, setItems] = useState([])
  useEffect(() => {
    let active = true
    fetchContent({ feed: 'shorts' })
      .then((rows) => {
        if (active) setItems(rows.slice(0, 10))
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])
  if (!items.length) return null
  return (
    <section className="shelf new-blink-shelf">
      <div className="flex items-center justify-between">
        <h2>
          <Zap fill="currentColor" />
          Blinks
        </h2>
        <Link to="/blinks">
          Watch Blinks <ArrowRight size={16} />
        </Link>
      </div>
      <div className="strip">
        {items.map((item) => (
          <Link key={item.id} to="/blinks">
            <Poster item={item} />
            <strong>{item.title}</strong>
          </Link>
        ))}
      </div>
    </section>
  )
}

export default function HomePage() {
  const location = useLocation()
  const online = useOnline()
  const { items: offlineItems } = useOfflineLibrary()
  const params = new URLSearchParams(location.search)
  const requestedCategory =
    params.get('category') === 'Tutorial' ? 'Tutorials' : params.get('category') || 'All'
  const requestedSearch = params.get('search') || ''
  const [videos, setVideos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [avatars, setAvatars] = useState({})
  const [list, setList] = useState(false)
  const [sort, setSort] = useState('latest')
  const categories = useMemo(
    () =>
      [
        ...new Set([
          ...baseCategories,
          ...videos
            .map((video) => (video.category === 'Tutorial' ? 'Tutorials' : video.category))
            .filter(Boolean),
        ]),
      ].slice(0, 12),
    [videos],
  )

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    if (!online) {
      setVideos(getOfflineItems().filter((item) => !isShortContent(item)))
      setLoading(false)
      return
    }
    const request = requestedSearch.trim()
      ? searchPublicVideos(requestedSearch)
      : fetchContent({ category: 'all', feed: 'videos' })
    request
      .then(async (content) => {
        if (cancelled) return
        const next = content || []
        setVideos(next)
        prefetchVideos(next)
        try {
          const map = await fetchProfileAvatarsByUserIds(next.map((item) => item.user_id))
          if (!cancelled) setAvatars(map)
        } catch {
          if (!cancelled) setAvatars({})
        }
      })
      .catch(() => {
        if (!cancelled) {
          const saved = getOfflineItems().filter((item) => !isShortContent(item))
          setVideos(saved)
          if (!saved.length)
            setError(
              requestedSearch
                ? 'Search is unavailable. Please try again.'
                : 'Could not load videos. Check your connection and try again.',
            )
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [requestedSearch, online])

  const filteredVideos = useMemo(() => {
    const needle = requestedCategory.toLowerCase().replace(/s$/, '')
    return videos
      .filter(
        (item) =>
          !requestedSearch ||
          `${item.title || ''} ${item.description || ''}`
            .toLowerCase()
            .includes(requestedSearch.toLowerCase()),
      )
      .filter(
        (item) =>
          requestedCategory === 'All' ||
          `${item.title || ''} ${item.description || ''} ${item.category || ''} ${item.type || ''}`
            .toLowerCase()
            .includes(needle),
      )
      .sort((a, b) =>
        sort === 'title'
          ? (a.title || '').localeCompare(b.title || '')
          : new Date(b.created_at || 0) - new Date(a.created_at || 0),
      )
  }, [requestedCategory, requestedSearch, videos, sort])

  function categoryHref(category) {
    const next = new URLSearchParams(location.search)
    if (category === 'All') next.delete('category')
    else next.set('category', category)
    return `/${next.toString() ? `?${next}` : ''}`
  }

  if (!online) return <OfflineCollection items={offlineItems.filter((item) => !isShortContent(item))} />

  const cards = filteredVideos.map((item) => (
    <VideoCard key={item.id} item={item} avatarUrl={avatars[item.user_id] || item.avatar_url} />
  ))
  const showShelf = !requestedSearch && requestedCategory === 'All' && !list
  return (
    <div className="discovery video-discovery">
      {!requestedSearch && <section className="video-hero" aria-label="MPlace video discovery">
        <div className="video-hero-copy">
          <span className="video-eyebrow"><Sparkles size={15}/> Made for curiosity</span>
          <h1>Find something <em>worth watching.</em></h1>
          <p>Fresh ideas, discoveries and stories from MPlace creators. Watch a full video or catch something quick.</p>
          <div className="video-hero-links"><a href="#video-catalog" className="video-primary-link"><PlayCircle size={19}/> Browse videos</a><Link to="/blinks" className="video-secondary-link"><Zap size={18}/> Watch Blinks</Link></div>
        </div>
        <div className="video-hero-visual" aria-hidden="true"><div className="hero-play"><PlayCircle size={58}/></div><span>WATCH. DISCOVER. REPEAT.</span></div>
      </section>}
      <div id="video-catalog" className={requestedSearch ? 'tools search-results' : 'tools'}>
        <div className="video-section-title"><span className="video-eyebrow"><Clapperboard size={15}/> THE VIDEO LIBRARY</span><h2>{requestedSearch ? 'Results for “' + requestedSearch + '”' : 'Explore videos'}</h2><p>{requestedSearch ? 'Videos matching your search' : 'Pick something interesting and settle in.'}</p></div>
        <label>
          <SlidersHorizontal size={16} />
          <select aria-label="Sort videos" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="latest">Latest</option>
            <option value="title">Title A–Z</option>
          </select>
        </label>
        <div>
          {[LayoutGrid, List].map((Glyph, i) => (
            <button
              key={i}
              aria-label={i ? 'List view' : 'Grid view'}
              aria-pressed={list === Boolean(i)}
              onClick={() => setList(Boolean(i))}
            >
              <Glyph size={18} />
            </button>
          ))}
        </div>
      </div>
      <nav className="categories" aria-label="Video categories">
        {categories.map((category) => (
          <Link
            key={category}
            aria-current={requestedCategory === category ? 'page' : undefined}
            to={categoryHref(category)}
          >
            {category}
          </Link>
        ))}
      </nav>
      {loading ? (
        <div role="status" aria-label="Loading videos" className="catalog">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="animate-pulse">
              <div className="aspect-video rounded-xl bg-white/10" />
              <div className="mt-3 h-4 w-4/5 rounded bg-white/10" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div role="alert" className="empty">
          {error}
          <button onClick={() => window.location.reload()}>Try again</button>
        </div>
      ) : cards.length ? (
        <>
          <div className={list ? 'catalog rows' : 'catalog'}>{showShelf ? cards.slice(0, 8) : cards}</div>
          {showShelf && <BlinkShelf />}
          {showShelf && cards.length > 8 && <div className="catalog">{cards.slice(8)}</div>}
        </>
      ) : (
        <div className="empty">
          <SearchX />
          <h2>No videos found</h2>
          <Link to={requestedSearch || requestedCategory !== 'All' ? '/' : '/upload'}>
            {requestedSearch || requestedCategory !== 'All' ? 'Browse all videos' : 'Upload a video'}
          </Link>
        </div>
      )}
    </div>
  )
}
