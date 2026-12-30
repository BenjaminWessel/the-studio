import { Link } from 'react-router-dom'
import type { Room } from '../../content/rooms'

export function LaterPage({ room }: { room: Room }) {
  const later = room.later!
  return (
    <div className="max-w-2xl">
      <h1 className="text-5xl">{room.name}</h1>
      <p className="mt-2 text-amber">Coming in a later phase (phase {later.phase} of 8)</p>
      <p className="mt-6 text-lg">{later.plan}</p>
      <p className="mt-4 text-dust">{later.meanwhile}</p>
      <div className="mt-8 flex flex-wrap gap-2">
        <Link to="/songs" className="btn btn-main">Go to My Songs</Link>
        {room.path === '/theory' && <Link to="/words" className="btn">Open the word list</Link>}
      </div>
    </div>
  )
}
