import { useEffect, useRef, useState } from 'react'
import Hls from 'hls.js'
export default function Player({ id, blink = false }) {
  const ref = useRef(),
    [levels, setLevels] = useState([]),
    engine = useRef(),
    [error, setError] = useState(false)
  useEffect(() => {
    const video = ref.current
    const url = '/api/media/' + id + '/playlist.m3u8'
    let hls
    const start = () => {
      if (!video.getAttribute('src') && !hls) {
        if (Hls.isSupported()) {
          hls = engine.current = new Hls()
          hls.on(Hls.Events.MANIFEST_PARSED, () =>
            setLevels(hls.levels.map((l) => l.height)),
          )
          hls.on(Hls.Events.ERROR, (_, e) => {
            if (e.fatal) setError(true)
          })
          hls.loadSource(url)
          hls.attachMedia(video)
        } else video.src = url
      }
      if (blink) video.play().catch(() => {})
    }
    const observer = new IntersectionObserver(
      ([e]) => {
        if (e.intersectionRatio > 0.55) start()
        else video.pause()
      },
      { threshold: [0, 0.55] },
    )
    if (blink) observer.observe(video)
    else start()
    return () => {
      observer.disconnect()
      hls?.destroy()
      video.pause()
      video.removeAttribute('src')
      video.load()
    }
  }, [id, blink])
  return (
    <div className="player">
      <video
        ref={ref}
        controls
        controlsList="nodownload noremoteplayback"
        playsInline
        muted={blink}
        loop={blink}
        poster={'/api/media/' + id + '/thumbnail.jpg'}
        onError={() => setError(true)}
      />
      {error ? (
        <p role="alert">Playback unavailable. Refresh to check access.</p>
      ) : (
        <div className="controls">
          <select
            aria-label="Playback speed"
            defaultValue="1"
            onChange={(e) =>
              (ref.current.playbackRate = Number(e.target.value))
            }
          >
            {[0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => (
              <option value={rate} key={rate}>
                {rate}×
              </option>
            ))}
          </select>
          {levels.length > 0 && (
            <select
              aria-label="Quality"
              onChange={(e) =>
                (engine.current.currentLevel = Number(e.target.value))
              }
            >
              <option value="-1">Auto</option>
              {levels.map((height, i) => (
                <option key={i} value={i}>
                  {height}p
                </option>
              ))}
            </select>
          )}
        </div>
      )}
    </div>
  )
}
