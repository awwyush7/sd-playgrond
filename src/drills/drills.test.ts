import { describe, expect, test } from 'vitest'
import { DRILLS } from '.'
import { evaluate, initialValues } from './evaluate'
import { explainAttempt } from './explain'
import { validateGraph } from '../simulation/validator'
import type { Condition, Drill, Knob, KnobValue, KnobValues, Verdict } from './types'

// Every fix, and every wrong turn that a drill talks about, is replayed here.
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

// Mixes that are not in the text of a drill, but that people are likely to try
const ALSO_FAILS: Record<string, Array<[KnobValues, Verdict['failedOn']]>> = {
  'every-ten-seconds': [[{ ttl: 20_000, pool: 100, timeout: 2000 }, ['success']]],
}

// The wrong turns are written in the drill, next to the words that the user reads
const turnsOf = (drill: Drill) => [...drill.debrief.traps, ...drill.wrongTurns]

const everyValueOf = (knob: Knob): KnobValue[] => knob.kind === 'choice'
  ? knob.options.map(o => o.value)
  : Array.from({ length: Math.round((knob.max - knob.min) / knob.step) + 1 }, (_, i) => knob.min + i * knob.step)

test('every drill has fixes to check, and wrong turns to explain', () => {
  const ids = DRILLS.map(d => d.id)
  expect(new Set(ids).size).toBe(ids.length)
  expect(Object.keys(FIXES).sort()).toEqual([...ids].sort())
  for (const drill of DRILLS) expect(drill.debrief.traps.length).toBeGreaterThanOrEqual(3)
})

describe.each(DRILLS)('$id', drill => {
  const settings = (changes: KnobValues) => ({ ...initialValues(drill), ...changes })
  const verdict = (changes: KnobValues) => evaluate(drill, settings(changes))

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

  test.each(turnsOf(drill))('fails the way the drill says: $tried', ({ example, failsOn, result }) => {
    expect(verdict(example).failedOn).toEqual(failsOn)
    expect(explainAttempt(drill, settings(example))).toContain(result)
  })

  test.each(ALSO_FAILS[drill.id] ?? [])('also fails: %o', (changes, failedOn) => {
    expect(verdict(changes).failedOn).toEqual(failedOn)
  })

  // Nobody's first attempt should end with only a number
  test('a change to any single setting either works or gets a reason', () => {
    const silent = drill.knobs.flatMap(knob => everyValueOf(knob).filter(value => value !== knob.initial).map(value => ({ [knob.id]: value })))
      .filter(change => explainAttempt(drill, settings(change)).length === 0)
    for (const change of silent) expect(verdict(change).passed, JSON.stringify(change)).toBe(true)
  })

  test('the wrong turns only name settings that the drill has', () => {
    const knobs = new Map(drill.knobs.map(k => [k.id, k]))
    for (const { when, example } of turnsOf(drill)) {
      for (const [id, condition] of [when, example].flat().flatMap(p => Object.entries(p) as Array<[string, Condition]>)) {
        const knob = knobs.get(id)
        expect(knob, id).toBeDefined()
        if (typeof condition === 'object' && !Array.isArray(condition)) expect(knobs.has(Object.values(condition)[0])).toBe(true)
        if (knob!.kind === 'choice') expect(knob!.options.map(o => o.value)).toContain(condition)
      }
    }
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
