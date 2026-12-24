import Poster from '../components/Poster'
import { Link, useParams } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { getCreatorProfile, getCreatorProfileById, isShortContent } from '../lib/contentApi'

function ContentSection({ title, items, portrait = false }) {
  if (items.length === 0) return null

  return (
    <section className="mt-8">
      <h2 className="mb-4 text-xl font-semibold text-[var(--app-text)]">{title}</h2>
      <div className={portrait
        ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'
        : 'grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3'}>
        {items.map((item) => (
          <Link key={item.id} to={`/video/${item.id}`} className="group overflow-hidden rounded-xl border bg-[var(--app-panel)]">
            <div className={portrait?"portrait":""}><Poster item={item}/></div>
            <div className="p-3">
              <p className="line-clamp-2 font-semibold text-[var(--app-text)] group-hover:text-[var(--brand-primary)]">
                {item.title || (portrait ? 'Untitled Blink' : 'Untitled video')}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}

export default function PublicProfilePage() {
  const [format,setFormat]=useState("All")
  const { username: routeUsername = '', profileId = '' } = useParams()
  const [data, setData] = useState({ loading: true, error: '', profile: null, videos: [] })

  useEffect(() => {
    let alive = true
    const username = routeUsername ? decodeURIComponent(routeUsername) : ''
    const request = profileId ? getCreatorProfileById(profileId) : getCreatorProfile(username)
    request.then((result) => {
      if (!alive) return
      setData({
        loading: false,
        error: '',
        profile: result?.profile || null,
        videos: Array.isArray(result?.videos) ? result.videos : [],
      })
    }).catch((error) => {
      console.error('Public profile failed', error)
      if (alive) setData({ loading: false, error: error?.message || 'Profile failed to load', profile: null, videos: [] })
    })
    return () => { alive = false }
  }, [routeUsername, profileId])

  if (data.loading) return <div className="p-8">Loading channel…</div>
  if (data.error) return <div role="alert" className="empty"><h1 className="text-xl font-semibold">Channel unavailable</h1><p className="theme-muted">{data.error==="Failed to fetch"?"Could not connect to the channel service.":data.error}</p><Link to="/">Browse videos</Link></div>

  const profile = data.profile || {}
  const name = profile.display_name || profile.username || 'Creator'
  const handle = profile.username || 'creator'
  const totalLikes = data.videos.reduce((sum, video) => sum + Number(video?.like_count || 0), 0)
  const blinks = data.videos.filter(isShortContent)
  const videos = data.videos.filter((video) => !isShortContent(video))

  return (
    <main className="channel-layout mx-auto max-w-5xl p-5 md:p-8">
      <section className="rounded-xl border bg-[var(--app-panel)] p-6">
        <div className="flex items-center gap-4">
          {profile.avatar_url
            ? <img src={profile.avatar_url} alt="" className="h-20 w-20 rounded-full object-cover" />
            : <div className="grid h-20 w-20 rounded-full bg-[var(--app-hover)] place-items-center text-2xl font-bold">{String(name).charAt(0).toUpperCase()}</div>}
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold">{name}</h1>
            <p className="truncate text-sm text-[var(--app-muted)]">@{handle}</p>
            {profile.bio ? <p className="mt-2 text-sm">{profile.bio}</p> : null}
          </div>
        </div>
        <div className="mt-6 flex gap-8 border-t pt-4 text-sm">
          <span><strong>{data.videos.length}</strong> {data.videos.length===1?"post":"posts"}</span>
          <span><strong>{totalLikes}</strong> {totalLikes===1?"like":"likes"}</span>
        </div>
      </section>

      {data.videos.length === 0
        ? <div className="py-12 text-center text-sm text-[var(--app-muted)]">No posts yet</div>
        : (
          <>
            <nav className="categories" aria-label="Channel format">{['All','Videos','Blinks'].map(name=><button key={name} aria-pressed={format===name} onClick={()=>setFormat(name)}>{name}</button>)}</nav>
            {format!=='Blinks'&&<ContentSection title="Videos" items={videos} />}
            {((format==='Videos'&&!videos.length)||(format==='Blinks'&&!blinks.length))&&<p>No {format.toLowerCase()} yet.</p>}
            {format!=="Videos"&&<ContentSection title="Blinks" items={blinks} portrait />}
          </>
        )}
    </main>
  )
}
