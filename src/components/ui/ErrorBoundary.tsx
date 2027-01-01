import { Component, type ReactNode } from 'react'
import { REPO_URL } from '../../data/site'
import { writeDraft } from '../../stores/savedStore'

interface Props { children: ReactNode }
interface State { hasError: boolean; message: string }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(err: unknown): State {
    const message = err instanceof Error ? err.message : String(err)
    return { hasError: true, message }
  }

  // A reload alone could hit the same problem again, so the two things that can hold a bad system go too
  handleReset() {
    writeDraft(null)
    window.location.replace('/')
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <main className="min-h-dvh grid place-items-center px-5">
        <div className="max-w-[440px]">
          <h1 className="text-[22px] font-semibold text-white">This page stopped working</h1>
          <p className="text-[15px] leading-relaxed text-white/70 mt-3">
            That is a bug in SD Playground, and not something you did. Your progress and saved systems are safe. Only the unsaved canvas in the builder is cleared when you start again.
          </p>
          {this.state.message && <p className="text-[13px] font-mono text-white/50 mt-4 break-words">{this.state.message}</p>}
          <div className="flex items-center gap-5 mt-6">
            <button onClick={() => this.handleReset()} className="rounded-md bg-white text-black text-[14px] font-medium px-4 py-2.5 hover:bg-white/85">Start again</button>
            <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer" className="text-[14px] text-white/75 underline underline-offset-4">Report it</a>
          </div>
        </div>
      </main>
    )
  }
}
