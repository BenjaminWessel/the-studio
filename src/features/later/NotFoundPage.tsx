import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="max-w-xl">
      <h1 className="text-5xl">There’s nothing here</h1>
      <p className="mt-4 text-dust">The link may be old or mistyped. Your songs are in My Songs.</p>
      <Link to="/songs" className="btn btn-main mt-6">Go to My Songs</Link>
    </div>
  )
}
