import { Component, type ReactNode } from 'react'
import { PageLoadError } from '../../app/lazyPage'
import { REPO_URL } from '../../data/site'
import { writeDraft } from '../../stores/savedStore'

interface Props { children: ReactNode }
interface State { error: unknown }

const primary = 'rounded-md bg-white text-black text-[14px] font-medium px-4 py-2.5 hover:bg-white/85'

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: unknown): State {
    return { error: error ?? new Error('Unknown error') }
  }

  render() {
    const { error } = this.state
    if (error === null) return this.props.children
    return (
      <main className="min-h-dvh grid place-items-center px-5">
        <div className="max-w-[460px] text-[15px] leading-relaxed text-white/70">
          {error instanceof PageLoadError ? <NotLoaded /> : <Crashed message={error instanceof Error ? error.message : String(error)} />}
        </div>
      </main>
    )
  }
}

function NotLoaded() {
  return (
    <>
      <h1 className="text-[22px] font-semibold text-white">This page could not be loaded</h1>
      <p className="mt-3">Check your connection and try again. Your progress, your saved systems and your canvas are safe.</p>
      <button onClick={() => window.location.reload()} className={`${primary} mt-6`}>Try again</button>
    </>
  )
}

function Crashed({ message }: { message: string }) {
  // If the canvas itself causes the crash, loading the page again is not enough
  const clearCanvas = () => {
    writeDraft(null)
    window.location.replace('/')
  }
  return (
    <>
      <h1 className="text-[22px] font-semibold text-white">This page stopped working</h1>
      <p className="mt-3">That is a bug in SD Playground, and not something you did. Your progress and saved systems are safe.</p>
      <p className="text-[13px] font-mono text-white/50 mt-4 break-words">{message}</p>
      <button onClick={() => window.location.reload()} className={`${primary} mt-6`}>Load the page again</button>
      <p className="mt-6 text-[14px]">
        If it happens again, <button onClick={clearCanvas} className="text-white underline underline-offset-4">clear the canvas in the builder</button>, and please <a href={`${REPO_URL}/issues`} target="_blank" rel="noreferrer" className="text-white underline underline-offset-4">report it</a>.
      </p>
    </>
  )
}
