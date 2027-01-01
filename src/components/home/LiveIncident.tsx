import { useEffect, useState } from 'react'
import { retryStorm } from '../../drills/retryStorm'
import type { HistoryPoint } from '../../types'
import { RouteLink } from '../layout/RouteLink'
import { INCIDENT_SECONDS, recentSuccess, replayIncident } from './incident'

const TICK_MS = 170  // one simulated second each, so the whole minute takes about ten

const WIDTH = 600
const HEIGHT = 150
const SLOT = WIDTH / INCIDENT_SECONDS
const GAP = 2
const TOP = 240  // fits the busiest second, so the scale does not jump while it plays

const OK = '#3987e5'
const FAILED = '#e5534b'

const [slowdown] = retryStorm.disturbances
const slowFrom = slowdown.fromMs / 1000
const slowUntil = slowdown.untilMs / 1000

const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// The real simulation of one drill, replayed from the start while the visitor watches
export function LiveIncident() {
  const [run, setRun] = useState(0)
  const [points, setPoints] = useState<HistoryPoint[]>([])
  const [hovered, setHovered] = useState<number | null>(null)

  useEffect(() => {
    const advance = replayIncident(retryStorm)
    let second = prefersStill() ? INCIDENT_SECONDS : 0
    const show = () => setPoints(advance(second))
    const first = setTimeout(show, 0)
    if (second >= INCIDENT_SECONDS) return () => clearTimeout(first)
    const timer = setInterval(() => {
      second = Math.min(INCIDENT_SECONDS, second + 1)
      show()
      if (second >= INCIDENT_SECONDS) clearInterval(timer)
    }, TICK_MS)
    return () => { clearTimeout(first); clearInterval(timer) }
  }, [run])

  const now = points.length
  const done = now >= INCIDENT_SECONDS
  const success = recentSuccess(points)
  const shown = hovered !== null ? points[hovered] : undefined

  let status = 'Checkout is working.'
  if (now > slowFrom) status = 'The payment provider has become slow.'
  if (now > slowUntil) status = 'The provider is healthy again.'
  if (done) status = 'The provider recovered. Checkout never did.'

  return (
    <figure className="m-0 rounded-md border border-white/10 bg-[#121317] p-4 sm:p-5">
      <figcaption>
        <div className="flex items-baseline justify-between gap-4">
          <p className="text-[15px] font-medium text-white">Checkout, 100 requests a second</p>
          <p className="text-[13px] text-white/60 tabular-nums whitespace-nowrap">
            {success === null ? '' : `${Math.floor(success)}% succeed`}
          </p>
        </div>
        <p className="text-[14px] text-white/65 mt-0.5" aria-live="polite">{status}</p>
      </figcaption>

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="block w-full mt-4 touch-none" role="img"
        aria-label={`Requests per second for one minute. Until second ${slowFrom} almost all succeed. Then the payment provider slows down for ${slowUntil - slowFrom} seconds and every request fails. They keep failing after the provider recovers.`}
        onPointerMove={e => {
          const box = e.currentTarget.getBoundingClientRect()
          setHovered(Math.min(INCIDENT_SECONDS - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * INCIDENT_SECONDS))))
        }}
        onPointerLeave={() => setHovered(null)}
      >
        <rect x={slowFrom * SLOT} y={0} width={(slowUntil - slowFrom) * SLOT - GAP} height={HEIGHT} fill="white" opacity={now > slowFrom ? 0.07 : 0} />
        {points.map((p, i) => {
          const ok = (p.succeeded / TOP) * HEIGHT
          const failed = (p.failed / TOP) * HEIGHT
          const split = ok > 0 && failed > 0 ? GAP : 0
          return (
            <g key={p.second} opacity={hovered === null || hovered === i ? 1 : 0.55}>
              <rect x={i * SLOT} y={HEIGHT - ok} width={SLOT - GAP} height={ok} fill={OK} />
              <rect x={i * SLOT} y={HEIGHT - ok - failed - split} width={SLOT - GAP} height={failed} fill={FAILED} />
            </g>
          )
        })}
        <line x1={0} x2={WIDTH} y1={HEIGHT} y2={HEIGHT} stroke="rgba(255,255,255,0.25)" />
      </svg>

      <div className="relative h-5 mt-1.5 text-[12px] text-white/55">
        {shown ? (
          <p className="tabular-nums text-white/80">Second {shown.second}: {shown.succeeded} succeeded, {shown.failed} failed</p>
        ) : (
          <>
            <span className="absolute left-0">0s</span>
            {now > slowFrom && <span className="absolute whitespace-nowrap" style={{ left: `${(slowFrom / INCIDENT_SECONDS) * 100}%` }}>Provider is slow for 8 seconds</span>}
            <span className="absolute right-0">60s</span>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-4 pt-4 border-t border-white/10 text-[13px] text-white/65">
        <Key color={OK} label="Succeeded" />
        <Key color={FAILED} label="Failed" />
        <span className="ml-auto flex gap-4">
          {done && <button onClick={() => { setPoints([]); setRun(r => r + 1) }} className="hover:text-white">Replay</button>}
          <RouteLink to={{ page: 'drill', id: retryStorm.id }} className="text-white underline underline-offset-4 decoration-white/30 hover:decoration-white">Fix this one</RouteLink>
        </span>
      </div>
    </figure>
  )
}

function Key({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className="w-2.5 h-2.5" style={{ background: color }} />
      {label}
    </span>
  )
}
