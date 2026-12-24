import { useState } from 'react'

const colors = [
  ['#171338', '#c29cff', '#8551fc'],
  ['#112338', '#70f6dc', '#0282ab'],
  ['#3a0f21', '#ffae72', '#ff405c'],
  ['#272014', '#ffdf81', '#e45b16'],
  ['#16193b', '#91ccff', '#5663ff'],
]
export function Artwork({ item }) {
  const seed = [...String(item.id)].reduce((n, c) => n + c.charCodeAt(0), 0)
  const [base, high, low] = colors[(seed + item.title?.length || seed) % colors.length]
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 480 270"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      style={{ background: base }}
    >
      <defs>
        <linearGradient id={'ink' + seed} x2="1" y2="1">
          <stop stopColor={high} />
          <stop offset="1" stopColor={low} />
        </linearGradient>
      </defs>
      <g stroke={'url(#ink' + seed + ')'} fill="none" strokeWidth="2">
        {Array.from({ length: 48 }, (_, i) =>
          seed % 3 === 0 ? (
            <ellipse
              key={i}
              cx="240"
              cy="135"
              rx={190 - i * 2}
              ry={60 + i / 3}
              transform={`rotate(${i * 3} 240 135)`}
            />
          ) : seed % 3 === 1 ? (
            <path
              key={i}
              d={`M-5 ${60 + i * 5} C160 ${-150 + i * 12} 280 ${(seed % 2 ? 440 : 250) - i * 10} 485 ${95 + i * 4}`}
            />
          ) : (
            <rect
              key={i}
              x={55 + i * 3}
              y={-50 + i * 3}
              width={370 - i * 6}
              height={370 - i * 6}
              rx="30"
              transform={`rotate(${i * 2} 240 135)`}
            />
          ),
        )}
      </g>
    </svg>
  )
}
export default function Poster({ item }) {
  const [failed, setFailed] = useState(false)
  const url = item.media_url || ''
  const youtube = url.match(/(?:embed\/|watch\?v=|youtu\.be\/)([\w-]{6,})/)
  const image = item.thumbnail_url || (youtube && `https://i.ytimg.com/vi/${youtube[1]}/hqdefault.jpg`)
  const props = { className: 'h-full w-full object-cover', onError: () => setFailed(true) }
  return (
    <div className="poster">
      {failed ? (
        <Artwork item={item} />
      ) : image ? (
        <img {...props} src={image} alt="" loading="lazy" />
      ) : url ? (
        <video {...props} src={url} muted playsInline preload="metadata" />
      ) : (
        <Artwork item={item} />
      )}
      {item.duration && <small>{item.duration}</small>}
    </div>
  )
}
