import { Link } from 'react-router-dom'
import { findLesson } from '../content/lessons'
import { findTopic } from '../content/theory'
import { useBeginnerMode } from '../data/hooks'

/** Points from a tool to the lesson behind it. Beginner Mode only. */
export function LessonLink({ lesson, topic }: { lesson?: string; topic?: string }) {
  const beginner = useBeginnerMode()
  const found = lesson ? findLesson(lesson) : findTopic(topic!)
  if (!beginner || !found) return null
  return <p className="text-sm text-dust">New to this? <Link className="link" to={lesson ? `/learning/${lesson}` : `/theory/${topic}`}>{found.title}</Link></p>
}
