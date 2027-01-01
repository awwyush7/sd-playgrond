import { useEffect, useState } from 'react'
import { retryStorm } from '../../drills/retryStorm'
import { RouteLink } from '../layout/RouteLink'
import { StationBoard } from '../system/StationBoard'
import { TrafficBars } from '../system/TrafficBars'
import { replay, REPLAY_SECONDS, type Frame } from './replay'

const TICK_MS = 170     // one simulated second each, so the whole minute takes about ten
const BUSIEST = 235     // fits the busiest second, so the scale does not jump while it plays
const NORMAL_RATE = 100

const [slowdown] = retryStorm.disturbances
const slowFrom = slowdown.fromMs / 1000
const slowUntil = slowdown.untilMs / 1000

const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function story(second: number): string {
  if (second >= REPLAY_SECONDS) return 'The payment provider is back to normal speed. Checkout still fails.'
  if (second > slowUntil) return 'The payment provider is back to normal speed.'
  if (second > slowFrom) return 'The payment provider has become slow.'
  return 'Checkout is working.'
}

// The real simulation of one drill, replayed from the start while the visitor watches
export function LiveSystem() {
  const [run, setRun] = useState(0)
  const [frame, setFrame] = useState<Frame>(() => replay(retryStorm)(0))
  const [hovered, setHovered] = useState<number | null>(null)

  useEffect(() => {
    const advance = replay(retryStorm)
    let second = prefersStill() ? REPLAY_SECONDS - 1 : 0
    const timer = setInterval(() => {
      second++
      setFrame(advance(second))
      if (second >= REPLAY_SECONDS) clearInterval(timer)
    }, TICK_MS)
    return () => clearInterval(timer)
  }, [run])

  const { points, board } = frame
  const shown = hovered === null ? undefined : points[hovered]
  const done = points.length >= REPLAY_SECONDS

  return (
    <figure className="m-0" aria-label="A replay of one of the drills">
      <StationBoard board={board} sent={NORMAL_RATE} moving={!done} />

      <TrafficBars
        points={points} top={BUSIEST} hovered={hovered} onHover={setHovered} className="gap-px sm:gap-[3px] h-[88px] sm:h-[128px] mt-8 sm:mt-11"
        label={`Requests per second for one minute. Until second ${slowFrom} almost all succeed. Then the payment provider is slow for ${slowUntil - slowFrom} seconds and every request fails. They keep failing after it is back to normal speed.`}
      />

      <div className="relative h-5 mt-1 text-[13px] text-ink-2" aria-hidden="true">
        {points.length > slowFrom && (
          <span className="absolute border-t-[3px] border-ink pt-0.5 whitespace-nowrap" style={{ left: `${(100 * slowFrom) / REPLAY_SECONDS}%`, width: `${(100 * (Math.min(points.length, slowUntil) - slowFrom)) / REPLAY_SECONDS}%` }}>
            Provider is slow
          </span>
        )}
      </div>

      <figcaption className="flex flex-wrap items-baseline gap-x-6 gap-y-1 mt-3 text-[15px] text-ink-2">
        {shown
          ? <span className="tabular-nums text-ink font-medium mr-auto max-sm:basis-full">Second {shown.second}: {shown.succeeded} succeeded, {shown.failed} failed</span>
          : <span className="text-ink font-medium mr-auto max-sm:basis-full" aria-live="polite">{story(points.length)}</span>}
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-ok" />Succeeded</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 bg-fail" />Failed</span>
        {done && <button onClick={() => setRun(r => r + 1)} className="hover:text-ink">Play again</button>}
        <RouteLink to={{ page: 'drill', id: retryStorm.id }} className="text-ink font-medium underline underline-offset-4 decoration-line-strong hover:decoration-ink">Fix this one</RouteLink>
      </figcaption>
    </figure>
  )
}
