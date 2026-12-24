export default function SoundboardPage() {
  return (
    <div className="blinks-height bg-[var(--app-panel)]">
      <div className="flex h-20 items-center justify-between border-b border-[var(--app-border)] px-4 sm:px-6">
        <div>
          <h1 className="text-xl font-bold text-[var(--app-text)]">Soundboard</h1>
          <p className="text-xs text-[var(--app-muted)]">Powered by Myinstants</p>
        </div>
        <a href="https://www.myinstants.com" target="_blank" rel="noreferrer" className="text-xs font-medium text-[var(--brand-primary)] hover:underline">Open Myinstants ↗</a>
      </div>
      <iframe
        src="https://www.myinstants.com"
        title="Myinstants soundboard"
        className="h-[calc(100%-5rem)] w-full border-0"
        allow="autoplay"
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </div>
  )
}
