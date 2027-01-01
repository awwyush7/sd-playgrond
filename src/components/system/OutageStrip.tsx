import { STRIP_SECONDS, STRIP_TOP, type Strip } from '../../drills/strip'

const SLOT = 5
const BAR = 4

function barsOf(strip: Strip, missed: boolean): string {
  return strip.map((value, second) => {
    if (value === 0 || value < 0 !== missed) return ''
    const height = Math.abs(value)
    return `M${second * SLOT},${STRIP_TOP - height}h${BAR}v${height}h-${BAR}z`
  }).join('')
}

// One minute of an incident. Taller means a longer wait, red means that the second missed the goal.
export function OutageStrip({ strip, className }: { strip: Strip; className?: string }) {
  const missed = strip.filter(v => v < 0).length
  return (
    <svg
      viewBox={`0 0 ${STRIP_SECONDS * SLOT - (SLOT - BAR)} ${STRIP_TOP}`} preserveAspectRatio="none" role="img" className={className}
      aria-label={missed === 0 ? 'Every second of the replay met the goal' : `${missed} of ${STRIP_SECONDS} seconds missed the goal`}
    >
      <path d={barsOf(strip, false)} className="fill-ok" />
      <path d={barsOf(strip, true)} className="fill-fail" />
    </svg>
  )
}
