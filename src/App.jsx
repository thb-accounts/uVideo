import { createElement } from 'react'
import { useState, useEffect, lazy, Suspense } from 'react'
import {
  Link,
  NavLink,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import {
  GoogleAuthProvider,
  signInWithPopup,
  onIdTokenChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth'
import {
  ArrowRight,
  Clapperboard,
  LogOut,
  Search,
  LockKeyhole,
  Play,
  Flag,
  House,
  Library,
  PanelsTopLeft,
  FilePlus2,
} from 'lucide-react'
import { firebaseAuth } from './lib/firebase'
import { api } from './private'
const Player = lazy(() => import('./Player'))
import { Request, Report, Standards } from './Forms'
const Studio = lazy(() => import('./Studio'))
function Logo() {
  return (
    <Link to="/" className="logo">
      <img src="/favicon.svg" alt="" />
      MPlace <span>Videos</span>
    </Link>
  )
}
function Entrance({ message, checking }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  async function googleLogin() {
    setBusy(true)
    setError('')
    try {
      const provider = new GoogleAuthProvider()
      provider.setCustomParameters({ prompt: 'select_account' })
      await signInWithPopup(firebaseAuth, provider)
    } catch (err) {
      const messages = {
        'auth/popup-blocked': 'Allow pop-ups for this site and try again.',
        'auth/unauthorized-domain':
          'Google sign-in is not enabled for this site address. Contact your administrator.',
        'auth/operation-not-allowed':
          'Google sign-in is unavailable. Contact your administrator.',
        'auth/account-exists-with-different-credential':
          'Use your existing sign-in method for this account.',
      }
      if (
        !['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(
          err.code,
        )
      )
        setError(
          messages[err.code] ||
            'Google sign-in failed. Try again or use email and password.',
        )
    } finally {
      setBusy(false)
    }
  }
  async function login(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const { email, password } = Object.fromEntries(new FormData(event.target))
    try {
      await signInWithEmailAndPassword(firebaseAuth, email, password)
    } catch {
      setError('Unable to sign in. Check your viewer credentials.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="entry">
      <div className="poster" aria-hidden="true">
        <div className="frames">
          {Array.from({ length: 26 }, (_, i) => (
            <i key={i} style={{ '--n': i }} />
          ))}
        </div>
        <div className="stamp">MPV &nbsp; / &nbsp; 02</div>
        <div className="posterTitle">
          MPlace
          <br />
          <em>Videos</em>
        </div>
        <div className="film">
          PRIVATE SCREENING <span>16 : 9</span>
        </div>
      </div>
      <section>
        <Logo />
        <form onSubmit={login}>
          <small>
            <LockKeyhole /> Private library
          </small>
          <h1>Sign in</h1>
          <p>Use the account approved by MPlace Videos.</p>
          <button
            type="button"
            className="google-login"
            disabled={busy || checking}
            onClick={googleLogin}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.93 3.27-4.77 3.27-8.09Z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.23 1.05-3.71 1.05-2.86 0-5.29-1.93-6.16-4.53H2.15v2.84A11 11 0 0 0 12 23Z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.1a6.61 6.61 0 0 1 0-4.2V7.06H2.15a11 11 0 0 0 0 9.88Z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.56 10.56 0 0 0 12 1a11 11 0 0 0-9.85 6.06L5.84 9.9C6.71 7.3 9.14 5.38 12 5.38Z"
              />
            </svg>
            Sign in with Google
          </button>
          <div className="login-divider">or use email</div>
          <label>
            Email address
            <input required type="email" name="email" autoComplete="username" />
          </label>
          <label>
            Password
            <input
              required
              type="password"
              name="password"
              autoComplete="current-password"
            />
          </label>
          {(error || message) && <p role="alert">{error || message}</p>}
          <button className="primary" disabled={busy || checking}>
            {busy || checking ? 'Checking access…' : 'Sign in'} <ArrowRight />
          </button>
        </form>
        <footer>Independent publisher · Access by invitation only</footer>
      </section>
    </main>
  )
}
const navigation = [
  ['/', 'Discover', House],
  ['/blinks', 'Blinks', Clapperboard],
  ['/collections', 'Collections', Library],
  ['/request', 'Submit', FilePlus2],
  ['/studio', 'Studio', PanelsTopLeft],
]
export default function App() {
  const [data, setData] = useState(null),
    [message, setMessage] = useState(''),
    [checking, setChecking] = useState(true)
  const location = useLocation(),
    navigate = useNavigate()
  useEffect(() => {
    let seq = 0
    const off = onIdTokenChanged(firebaseAuth, async (user) => {
      const id = ++seq
      if (!user) {
        setData(null)
        setChecking(false)
        return
      }
      setChecking(true)
      try {
        await api('session', {})
        const result = await api('catalog')
        if (seq === id) {
          setMessage('')
          setData(result)
        }
      } catch (e) {
        if (seq === id) {
          setMessage(e.message)
          setData(null)
          await signOut(firebaseAuth)
        }
      } finally {
        if (seq === id) setChecking(false)
      }
    })
    return () => {
      seq++
      off()
    }
  }, [])
  useEffect(() => {
    if (!data) return
    let live = true
    const refresh = () =>
      api('catalog')
        .then((result) => {
          if (live && JSON.stringify(data) !== JSON.stringify(result))
            setData(result)
        })
        .catch((e) => {
          if (live) {
            setMessage(e.message)
            signOut(firebaseAuth)
          }
        })
    const timer = setInterval(refresh, 60000)
    window.addEventListener('focus', refresh)
    return () => {
      live = false
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [data])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location])
  if (!data) return <Entrance message={message} checking={checking} />
  const reload = async () => setData(await api('catalog'))
  const query = new URLSearchParams(location.search).get('q') || ''
  return (
    <>
      <header>
        <Logo />
        <nav>
          {navigation
            .filter(([url]) => url != '/studio' || data.admin)
            .map(([url, label, Icon]) => (
              <NavLink key={url} to={url}>
                {createElement(Icon)}
                {label}
              </NavLink>
            ))}
        </nav>
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault()
            navigate('/?q=' + encodeURIComponent(e.target.q.value.trim()))
          }}
        >
          <button aria-label="Search">
            <Search />
          </button>
          <input
            key={query}
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Search library"
            aria-label="Search library"
          />
        </form>
        <button
          title="Sign out"
          aria-label="Sign out"
          onClick={async () => {
            setData(null)
            await api('logout', {}).catch(() => {})
            await signOut(firebaseAuth)
            navigate('/')
          }}
        >
          <LogOut />
        </button>
      </header>
      <main className="page">
        <Suspense fallback="Opening studio…">
          <Routes>
            <Route
              path="/"
              element={<Discover data={data} query={query} key={query} />}
            />
            <Route path="/collections" element={<Collections data={data} />} />
            <Route
              path="/collections/:id"
              element={<Collection data={data} />}
            />
            <Route path="/video/:id" element={<Watch data={data} />} />
            <Route path="/blinks" element={<Blinks data={data} />} />
            <Route
              path="/request"
              element={<Request data={data} reload={reload} />}
            />
            <Route path="/report" element={<Report />} />
            <Route path="/standards" element={<Standards />} />
            {data.admin && (
              <Route path="/studio/*" element={<Studio reload={reload} />} />
            )}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
      <footer className="bottom">
        <span>Published by MPlace Videos</span>
        <Link to="/standards">Standards & privacy</Link>
        <Link to="/report">Report a concern</Link>
      </footer>
    </>
  )
}
function byline(data, v) {
  return data.collections.find((c) => c.id === v.collection)?.label
}
function url(v) {
  return v.format === 'Blink' ? '/blinks?id=' + v.id : '/video/' + v.id
}
function Thumbnail({ v }) {
  return (
    <div className="thumb">
      <img
        alt=""
        loading="lazy"
        src={'/api/media/' + v.id + '/thumbnail.jpg'}
        onError={(e) => (e.target.hidden = true)}
      />
      <Play />
    </div>
  )
}
function Grid({ videos, data }) {
  return videos.length ? (
    <div className="grid">
      {videos.map((v) => (
        <Link className="card" key={v.id} to={url(v)}>
          <Thumbnail v={v} />
          <small>
            {v.format === 'Blink' ? 'Blink / ' : ''}
            {v.category}
          </small>
          <h3>{v.title}</h3>
          {byline(data, v)} · {new Date(v.date).toLocaleDateString()}
        </Link>
      ))}
    </div>
  ) : (
    <p className="empty">No videos in this selection.</p>
  )
}
function Discover({ data, query }) {
  const [filter, set] = useState('')
  const results = data.videos.filter((v) =>
    [v.title, v.description, v.category, byline(data, v)]
      .join(' ')
      .toLowerCase()
      .includes(query.toLowerCase()),
  )
  const videos = results.filter((v) => !filter || filter === v.category)
  const lead = !query && !filter && videos.find((v) => v.format === 'Video')
  return (
    <>
      <div className="filters">
        {['', ...new Set(results.map((v) => v.category))].map((c) => (
          <button aria-pressed={filter === c} key={c} onClick={() => set(c)}>
            {c || 'All videos'}
          </button>
        ))}
      </div>
      {lead && (
        <Link className="lead" to={url(lead)}>
          <Thumbnail v={lead} />
          <section>
            <small>Latest release / {lead.category}</small>
            <h1>{lead.title}</h1>
            <p>{lead.description}</p>
            <b>{byline(data, lead)}</b>
            <span className="primary">
              <Play /> Watch now
            </span>
          </section>
        </Link>
      )}
      <h2>
        {query ? 'Results for “' + query + '”' : filter || 'New in the library'}
      </h2>
      {lead && videos.length === 1 ? (
        <p>More releases will appear here.</p>
      ) : (
        <Grid videos={videos.filter((v) => v !== lead)} data={data} />
      )}
    </>
  )
}
function Credit({ c }) {
  return (
    <div className="credit">
      <b>{c.avatar || c.label[0]}</b>
      <div>
        <h3>{c.label}</h3>
        <p>{c.bio}</p>
      </div>
    </div>
  )
}
function Collections({ data }) {
  return (
    <>
      <h1>Collections</h1>
      <p>Contributor credits curated by MPlace Videos.</p>
      <div className="grid">
        {data.collections.map((c) => (
          <Link key={c.id} to={'/collections/' + c.id}>
            <Thumbnail v={data.videos.find((v) => v.collection === c.id)} />
            <Credit c={c} />
          </Link>
        ))}
      </div>
      {!data.collections.length && <p>No collections available yet.</p>}
    </>
  )
}
function Collection({ data }) {
  const id = useLocation().pathname.split('/').pop(),
    c = data.collections.find((c) => c.id === id)
  return c ? (
    <>
      <Credit c={c} />
      <Grid
        data={data}
        videos={data.videos.filter((v) => v.collection === id)}
      />
    </>
  ) : (
    <Missing />
  )
}
function Missing() {
  return <h2>Unavailable in your library</h2>
}
function Details({ v, data }) {
  return (
    <section>
      <small>{v.category}</small>
      <h2>{v.title}</h2>
      <Link to={'/collections/' + v.collection}>{byline(data, v)} ↗</Link>
      <p>{v.description}</p>
      <Link className="report" to={'/report?id=' + v.id}>
        <Flag /> Report privately
      </Link>
    </section>
  )
}
function Watch({ data }) {
  const id = useLocation().pathname.split('/').pop(),
    v = data.videos.find((i) => i.id === id)
  if (!v) return <Missing />
  const more = data.videos
    .filter((i) => i !== v)
    .sort(
      (a, b) =>
        Number(b.category === v.category) - Number(a.category === v.category),
    )
  return (
    <div className="watch">
      <article>
        <Player key={id} id={id} />
        <Details v={v} data={data} />
      </article>
      <aside>
        <h3>Up next</h3>
        <Grid data={data} videos={more.slice(0, 8)} />
      </aside>
    </div>
  )
}
function Blinks({ data }) {
  const list = data.videos.filter((v) => v.format === 'Blink'),
    selected = new URLSearchParams(useLocation().search).get('id')
  const start = list.findIndex((i) => i.id === selected)
  if (selected && start < 0) return <Missing />
  if (!list.length) return <h2>No Blinks available yet</h2>
  return (
    <div className="blinks" key={selected} tabIndex={0} aria-label="Blinks">
      {[
        ...list.slice(Math.max(0, start)),
        ...list.slice(0, Math.max(0, start)),
      ].map((v) => (
        <article key={v.id}>
          <Player id={v.id} blink />
          <Details data={data} v={v} />
        </article>
      ))}
    </div>
  )
}
