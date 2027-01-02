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
  'every-ten-seconds': [{ coalesce: 'on' }, { coalesce: 'on', ttl: 20_000 }, { coalesce: 'on', ttl: 5000 }],
  'quiet-shards': [{ copies: 3 }, { copies: 4 }],
  'too-late': [{ timeout: 150 }, { timeout: 100 }, { timeout: 250 }, { webTimeout: 200, webRetries: 2 }],
  'optional-part': [{ failure: 'fallback', breaker: 50 }, { failure: 'fallback', breaker: 10 }, { failure: 'fallback', breaker: 100 }],
  'nobody-buys': [{ queue: 20 }, { queue: 40 }, { queue: 60 }, { queue: 40, workers: 24 }],
  'waiting-on-the-courier': [
    { order: 'parallel', timeout: 250, courierFails: 'continue' },
    { order: 'parallel', timeout: 200, courierFails: 'continue' },
    { order: 'parallel', timeout: 250, courierFails: 'continue', workers: 400 },
  ],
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
  'every-ten-seconds': [
    [{ ttl: 20_000 }, ['success']],
    [{ pool: 100 }, ['success', 'latency']],
    [{ timeout: 2000 }, ['success', 'latency']],
    [{ ttl: 20_000, pool: 100, timeout: 2000 }, ['success']],
  ],
  'quiet-shards': [
    [{ copies: 2 }, ['latency']],
    [{ pool: 40 }, ['success', 'latency']],
    [{ timeout: 200, retries: 3 }, ['success', 'latency']],
  ],
  'too-late': [
    [{ webTimeout: 3000 }, ['latency']],
    [{ retries: 5 }, ['success', 'latency']],
    [{ webRetries: 1 }, ['latency']],
  ],
  'optional-part': [
    [{ failure: 'fallback' }, ['success', 'latency']],
    [{ breaker: 50 }, ['success']],
    [{ failure: 'fallback', timeout: 200 }, ['latency']],
    [{ failure: 'fallback', workers: 400 }, ['latency']],
  ],
  'nobody-buys': [
    [{ timeout: 9000 }, ['success', 'latency']],
    [{ workers: 24 }, ['success', 'latency']],
    [{ queue: 0 }, ['success']],
    [{ queue: 2000 }, ['success', 'latency']],
  ],
  'waiting-on-the-courier': [
    [{ order: 'parallel' }, ['latency']],
    [{ timeout: 250, courierFails: 'continue' }, ['latency']],
    [{ order: 'parallel', timeout: 250 }, ['success']],
    [{ order: 'parallel', timeout: 100, courierFails: 'continue' }, ['success']],
    [{ workers: 800 }, ['latency']],
  ],
}

test('every drill has fixes and traps to check', () => {
  const ids = DRILLS.map(d => d.id)
  expect(new Set(ids).size).toBe(ids.length)
  expect(Object.keys(FIXES).sort()).toEqual([...ids].sort())
  expect(Object.keys(TRAPS).sort()).toEqual([...ids].sort())
})

describe.each(DRILLS)('$id', drill => {
  const verdict = (changes: KnobValues) => evaluate(drill, { ...initialValues(drill), ...changes })

  test('starts broken on a valid graph', () => {
    expect(validateGraph(drill.graph.nodes, drill.graph.edges).filter(e => e.type === 'error')).toEqual([])
    expect(verdict({}).passed).toBe(false)
  })

  test('the reference fix passes', () => {
    expect(verdict(drill.fix).passed).toBe(true)
  })

  test.each(FIXES[drill.id])('fix passes: %o', changes => {
    expect(verdict(changes)).toMatchObject({ passed: true })
  })

  test.each(TRAPS[drill.id])('trap fails: %o', (changes, failedOn) => {
    expect(verdict(changes).failedOn).toEqual(failedOn)
  })
})

// The home page shows these without running eight simulations. If a drill or the engine changes on
// purpose, `npx vitest run -u` writes them again.
test('the stored strips are what the simulation really does', async () => {
  const strips = Object.fromEntries(DRILLS.map(drill => [drill.id, {
    broken: evaluate(drill, initialValues(drill)).strip,
    fixed: evaluate(drill, { ...initialValues(drill), ...drill.fix }).strip,
  }]))
  const rows = Object.entries(strips).map(([id, s]) => `  "${id}": {\n    "broken": ${JSON.stringify(s.broken)},\n    "fixed": ${JSON.stringify(s.fixed)}\n  }`)
  await expect(`{\n${rows.join(',\n')}\n}\n`).toMatchFileSnapshot('./strips.json')
})
