import type { Condition, Drill, KnobValues, Pattern } from './types'

const MOST_SHOWN = 2

function matches(drill: Drill, pattern: Pattern, values: KnobValues): boolean {
  const start = (id: string) => drill.knobs.find(k => k.id === id)!.initial
  const now = (id: string) => values[id] ?? start(id)
  const holds = (id: string, condition: Condition): boolean => {
    if (Array.isArray(condition)) return Number(now(id)) >= condition[0] && Number(now(id)) <= condition[1]
    if (typeof condition === 'object') {
      return 'above' in condition ? Number(now(id)) > Number(now(condition.above)) : Number(now(id)) <= Number(now(condition.atMost))
    }
    if (condition === 'up') return Number(now(id)) > Number(start(id))
    if (condition === 'down') return Number(now(id)) < Number(start(id))
    return now(id) === condition
  }
  return Object.entries(pattern).every(([id, condition]) => holds(id, condition))
}

// Why an attempt that failed is not enough, in the words of the drill. Empty when the drill has no
// explanation that is true for these settings: no reason is better than a wrong one.
export function explainAttempt(drill: Drill, values: KnobValues): string[] {
  return [...drill.debrief.traps, ...drill.wrongTurns]
    .filter(({ when }) => (Array.isArray(when) ? when : [when]).some(pattern => matches(drill, pattern, values)))
    .slice(0, MOST_SHOWN)
    .map(turn => turn.result)
}
