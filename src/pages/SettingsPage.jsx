import {Link} from 'react-router-dom'
import {ChevronRight} from 'lucide-react'
export default function SettingsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
      <div className="mb-7">
        <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-[var(--brand-primary)]">Account</p>
        <h1 className="mt-2 text-3xl font-black tracking-[-0.05em]">Settings</h1>
        <p className="mt-2 text-sm text-[var(--app-muted)]">Manage your profile, storage and creator access.</p>
      </div>
      <section className="theme-card rounded-xl border p-5 sm:p-6">
        <h2 className="text-lg font-extrabold">Playback</h2>
        <p className="mt-2 text-sm leading-6 text-[var(--app-muted)]">Videos use their normal audio state. Playback controls are available directly on videos and Blinks.</p>
      </section>
      <nav className="mt-6 divide-y divide-white/10">{[['/profile','Edit profile'],['?downloads=1','Downloads and storage'],['/verification','Creator verification']].map(([url,title])=><Link key={url} className="flex justify-between py-5 hover:text-[var(--brand-primary)]" to={url}>{title}<ChevronRight/></Link>)}</nav>
    </div>
  )
}
