import { Component, type ReactNode } from 'react'
import { StartupProblem } from './StartupProblem'

export class ErrorScreen extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <StartupProblem title="Something in the studio broke">
        Everything that was marked “Saved” is still here. Don’t clear your browser data. Reload the page to carry on.
      </StartupProblem>
    )
  }
}
