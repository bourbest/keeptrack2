import { Component, type ErrorInfo, type ReactNode } from 'react'
import ErrorPage from './ErrorPage'

interface State {
  error: unknown
  hasError: boolean
}

/** Last-resort catch for render errors. */
class AppErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: undefined, hasError: false }

  static getDerivedStateFromError(error: unknown): State {
    return { error, hasError: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error(error, info.componentStack)
  }

  render() {
    return this.state.hasError ? <ErrorPage error={this.state.error} /> : this.props.children
  }
}

export default AppErrorBoundary
