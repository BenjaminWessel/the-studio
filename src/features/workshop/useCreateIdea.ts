import { useNavigate } from 'react-router-dom'
import { attempt } from '../../components/notices'
import { createIdea } from '../../data/ideas'

export function useCreateIdea() {
  const navigate = useNavigate()
  /** The question, if there is one, stays on screen while the answer is written. It's never saved as lyrics. */
  return (question?: string) => void attempt('Starting an idea', async () => void navigate(`/workshop/ideas/${await createIdea()}`, { state: { question } }))
}
