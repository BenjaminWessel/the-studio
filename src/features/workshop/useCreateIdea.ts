import { useNavigate } from 'react-router-dom'
import { attempt } from '../../components/notices'
import { createIdea } from '../../data/ideas'

export function useCreateIdea() {
  const navigate = useNavigate()
  return () => void attempt('Starting an idea', async () => void navigate(`/workshop/ideas/${await createIdea()}`))
}
