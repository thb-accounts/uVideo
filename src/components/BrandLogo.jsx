import { Link } from 'react-router-dom'
export default function BrandLogo({ compact = false }) {
  return (
    <Link to="/" className="wordmark" aria-label="MPlace Videos home">
      <img width="34" src="/favicon.svg" alt="" />
      MPlace{!compact && <span>Videos</span>}
    </Link>
  )
}
