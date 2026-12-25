import '@fontsource-variable/inter/index.css'
import { createElement, useEffect, useState, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import BrandLogo from './BrandLogo'
import DownloadManager from './DownloadManager'
import { useOnline } from '../lib/useOnline'
import { useAuth } from '../context/useAuth'
import { getProfile } from '../lib/contentApi'

import {
  Menu,
  House,
  Zap,
  Download,
  Clapperboard,
  Upload,
  AudioLines,
  Settings,
  UserRound,
  Plus,
  Search,
  LogOut,
  ShieldCheck,
  FileText,
} from 'lucide-react'

const legal = [
  ['/privacy', ShieldCheck, 'Privacy Policy'],
  ['/terms', FileText, 'Terms of Service'],
]
const browse = [
  ['/', House, 'Home'],
  ['/blinks', Zap, 'Blinks'],
]
const studio = [
  ['/upload', Upload, 'Upload'],
  ['/bulk-upload', Upload, 'Bulk upload'],
  ['/editor', Clapperboard, 'Editor'],
  ['/soundboard', AudioLines, 'Soundboard'],
]
function Navigation({ items }) {
  return items.map(([to, Glyph, label]) => (
    <NavLink key={label} end to={to} title={label}>
      {createElement(Glyph, { size: 20 })}
      <span>{label}</span>
    </NavLink>
  ))
}

export default function AppShell() {
  const { user, signOut } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const online = useOnline()
  const downloadParams = new URLSearchParams(location.search)
  const showDownloads = downloadParams.has('downloads')
  downloadParams.set('downloads', '1')
  const downloadsHref = `${location.pathname}?${downloadParams}`
  function closeDownloads() {
    const params = new URLSearchParams(location.search)
    params.delete('downloads')
    navigate({ pathname: location.pathname, search: params.toString() }, { replace: true })
  }
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [query, setQuery] = useState(new URLSearchParams(location.search).get('search') || '')
  const [avatarUrl, setAvatarUrl] = useState('')

  useEffect(() => {
    setQuery(new URLSearchParams(location.search).get('search') || '')
  }, [location.search])
  useEffect(() => {
    let alive = true
    if (!user?.id) {
      setAvatarUrl('')
      return () => {
        alive = false
      }
    }
    getProfile(user.id)
      .then((profile) => {
        if (alive) setAvatarUrl(profile?.avatar_url || '')
      })
      .catch(() => {
        if (alive) setAvatarUrl('')
      })
    return () => {
      alive = false
    }
  }, [user?.id, location.pathname])

  async function handleSignOut() {
    await signOut()
    navigate('/')
  }
  function handleSearch(event) {
    event.preventDefault()
    const value = query.trim()
    navigate(value ? `/?search=${encodeURIComponent(value)}` : '/')
  }

  const menu = useRef(null)
  const account = user ? '/profile' : '/auth'
  return (
    <div className={`app-shell ${sidebarOpen ? '' : 'compact'} ${online ? '' : 'offline-mode'}`}>
      <a className="sr-only focus:not-sr-only fixed z-[90] bg-black p-2" href="#main">
        Skip to content
      </a>
      <header className="mast">
        <button
          className="hidden lg:block"
          aria-label="Toggle navigation"
          aria-expanded={sidebarOpen}
          onClick={() => setSidebarOpen((v) => !v)}
        >
          <Menu size={21} />
        </button>
        <button className="lg:hidden" aria-label="Open menu" onClick={() => menu.current.showModal()}>
          <Menu size={20} />
        </button>
        <BrandLogo />
        <Link className="lg:hidden" to={downloadsHref} aria-label="Downloads">
          <Download size={18} />
        </Link>
        <form role="search" onSubmit={handleSearch}>
          <button type="submit" aria-label="Submit search">
            <Search size={19} />
          </button>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search videos"
            placeholder="Search videos"
          />
        </form>
        <Link className="create" to="/upload">
          <Plus size={18} />
          Create
        </Link>
        <Link className="account" to={account} aria-label={user ? 'Your profile' : 'Sign in'}>
          {user ? (
            avatarUrl ? (
              <img src={avatarUrl} alt="" />
            ) : (
              (user.user_metadata?.username || user.email || 'U')[0].toUpperCase()
            )
          ) : (
            <>
              <UserRound size={17} />
              Sign in
            </>
          )}
        </Link>
      </header>
      <dialog
        ref={menu}
        aria-label="Menu"
        className="mobile-menu"
        onClick={(event) => {
          if (event.target === menu.current || event.target.closest('a,button')) menu.current.close()
        }}
      >
        <nav>
          <button className="float-right" aria-label="Close menu">
            Close
          </button>
          <BrandLogo />
          <Navigation
            items={[
              ...browse,
              ...studio,
              [account, UserRound, 'Profile'],
              ['/settings', Settings, 'Settings'],
            ]}
          />
          {user && <button onClick={handleSignOut}>Sign out</button>}
          <Navigation items={legal} />
        </nav>
      </dialog>
      <aside className="rail">
        <nav aria-label="Main navigation">
          <Navigation items={browse} />
          <Link to={downloadsHref} title="Downloads">
            <Download size={20} />
            <span>Downloads</span>
          </Link>
          <h2>Studio</h2>
          <Navigation items={studio} />
          <h2>Account</h2>
          <Navigation
            items={[
              [account, UserRound, 'Profile'],
              ['/settings', Settings, 'Settings'],
            ]}
          />
          {user && (
            <button onClick={handleSignOut} title="Sign out">
              <LogOut size={20} />
              <span>Sign out</span>
            </button>
          )}
          <Navigation items={legal} />
        </nav>
      </aside>
      <main id="main" className="app-main">
        <Outlet />
      </main>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        <Navigation
          items={[...browse, studio[0], studio[1], [account, UserRound, user ? 'You' : 'Sign in']]}
        />
      </nav>
      {showDownloads && <DownloadManager onClose={closeDownloads} />}
    </div>
  )
}
