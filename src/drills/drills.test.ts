import { describe, expect, test } from 'vitest'
import { DRILLS } from '.'
import { evaluate, initialValues } from './evaluate'
import { validateGraph } from '../simulation/validator'
import type { KnobValues, Verdict } from './types'

// Every claim a drill's debrief makes is checked here against the simulation.
const FIXES: Record<string, KnobValues[]> = {
  'slow-orders': [{ pool: 5 }, { pool: 8 }],
  'one-in-three': [
    { algorithm: 'least-connections', timeout: 200, retries: 1 },
    { algorithm: 'least-connections', timeout: 300, retries: 2 },
  ],
  'still-down': [{ budget: 10 }, { budget: 20 }],
}

const TRAPS: Record<string, Array<[KnobValues, Verdict['failedOn']]>> = {
  'slow-orders': [
    [{ workers: 400 }, ['latency']],
    [{ timeout: 300 }, ['success', 'latency']],
    [{ pool: 4 }, ['latency']],
  ],
  'one-in-three': [
    [{ algorithm: 'least-connections' }, ['latency']],
    [{ timeout: 200, retries: 1 }, ['success']],
    [{ workers: 32 }, ['latency']],
  ],
  'still-down': [
    [{ retries: 0 }, ['success']],
    [{ backoff: 1000 }, ['success', 'latency']],
    [{ retries: 1 }, ['success']],
  ],
}

describe.each(DRILLS)('$id', drill => {
  const verdict = (changes: KnobValues) => evaluate(drill, { ...initialValues(drill), ...changes })

  test('starts broken on a valid graph', () => {
    expect(validateGraph(drill.graph.nodes, drill.graph.edges).filter(e => e.type === 'error')).toEqual([])
    expect(verdict({}).passed).toBe(false)
  })

  test.each(FIXES[drill.id])('fix passes: %o', changes => {
    expect(verdict(changes)).toMatchObject({ passed: true })
  })

  test.each(TRAPS[drill.id])('trap fails: %o', (changes, failedOn) => {
    expect(verdict(changes).failedOn).toEqual(failedOn)
  })
})
