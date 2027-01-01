import type { RequestResult } from '../simulation/engine'
import { percentile } from '../simulation/engine'
import type { Drill } from './types'

/*
 * One minute of an incident as 60 numbers, one per second, seen by the customers who arrived in it.
 * The size is how long they waited, compared with the goal: 10 is exactly the goal, and every step
 * of 2 doubles it. A negative number is a second that missed the goal.
 */
export type Strip = number[]

export const STRIP_SECONDS = 60
export const STRIP_TOP = 20

export function stripOf(results: RequestResult[], goal: Pick<Drill['goal'], 'minSuccessPct' | 'maxP99Ms'>): Strip {
  const seconds = Array.from({ length: STRIP_SECONDS }, () => ({ latencies: [] as number[], failed: 0 }))
  for (const r of results) {
    const second = seconds[Math.floor(r.startedAt / 1000)]
    if (!second) continue
    second.latencies.push(r.latency)
    if (!r.ok) second.failed++
  }
  return seconds.map(({ latencies, failed }) => {
    const n = latencies.length
    if (n === 0) return 0
    const wait = Math.max(1, percentile(latencies, 0.99))
    const size = Math.round(Math.min(STRIP_TOP, Math.max(1, 10 + 2 * Math.log2(wait / goal.maxP99Ms))))
    const slow = latencies.filter(l => l > goal.maxP99Ms).length
    return tooMany(failed, n, 1 - goal.minSuccessPct / 100) || tooMany(slow, n, 0.01) ? -size : size
  })
}

// One second holds few requests, so one or two bad ones can be bad luck. Three standard deviations are not.
function tooMany(bad: number, n: number, allowedShare: number): boolean {
  return bad > n * allowedShare + 3 * Math.sqrt(n * allowedShare * (1 - allowedShare))
}
