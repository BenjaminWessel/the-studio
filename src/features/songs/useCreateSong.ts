import { useNavigate } from 'react-router-dom'
import { attempt } from '../../components/notices'
import { createSong } from '../../data/songs'

/** Makes a song and opens it. */
export function useCreateSong() {
  const navigate = useNavigate()
  return (title?: string, room = '/songs') =>
    attempt('Creating the song', async () => {
      const id = await createSong(title)
      void navigate(`${room}/${id}`)
    })
}
