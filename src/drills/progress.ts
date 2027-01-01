export interface DrillProgress {
  tries: number            // tests up to and including the first one that passed
  hints: number
  sawAnswer: boolean
  solved: boolean
  solvedAt: number | null  // null when it was solved before dates were recorded
}

export type Progress = Record<string, DrillProgress>

export const NOT_STARTED: DrillProgress = { tries: 0, hints: 0, sawAnswer: false, solved: false, solvedAt: null }

// The first solve is the one that counts. Before that, the furthest attempt does.
function mergeOne(a: DrillProgress, b: DrillProgress): DrillProgress {
  if (a.solved && b.solved) return (b.solvedAt ?? Infinity) < (a.solvedAt ?? Infinity) ? b : a
  if (a.solved) return a
  if (b.solved) return b
  return {
    ...NOT_STARTED,
    tries: Math.max(a.tries, b.tries),
    hints: Math.max(a.hints, b.hints),
    sawAnswer: a.sawAnswer || b.sawAnswer,
  }
}

export function mergeProgress(a: Progress, b: Progress): Progress {
  const merged = { ...a }
  for (const [id, entry] of Object.entries(b)) merged[id] = merged[id] ? mergeOne(merged[id], entry) : entry
  return merged
}

function readEntry(value: unknown): DrillProgress | null {
  if (typeof value !== 'object' || value === null) return null
  const v = value as Record<string, unknown>
  const count = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0)
  return {
    tries: count(v.tries), hints: count(v.hints), sawAnswer: v.sawAnswer === true, solved: v.solved === true,
    solvedAt: typeof v.solvedAt === 'number' && Number.isFinite(v.solvedAt) ? v.solvedAt : null,
  }
}

// `stored` is the current format. `legacy` is a plain list of solved ids, from before tries and dates were kept.
export function readProgress(stored: string | null, legacy: string | null): Progress {
  const progress: Progress = {}
  try {
    const old: unknown = JSON.parse(legacy ?? '[]')
    if (Array.isArray(old)) {
      for (const id of old) if (typeof id === 'string') progress[id] = { ...NOT_STARTED, solved: true }
    }
  } catch { /* not readable, so there is nothing to keep */ }
  try {
    const current: unknown = JSON.parse(stored ?? '{}')
    if (typeof current === 'object' && current !== null) {
      for (const [id, value] of Object.entries(current)) {
        const entry = readEntry(value)
        if (entry) progress[id] = entry
      }
    }
  } catch { /* same */ }
  return progress
}

// Empty for solves from before tries were counted
export function describeSolve(p: DrillProgress): string {
  if (p.tries === 0) return ''
  const tries = p.tries === 1 ? 'on the first try' : `in ${p.tries} tries`
  if (p.sawAnswer) return `${tries}, after reading the answer`
  return p.hints === 0 ? `${tries}, without hints` : `${tries}, with ${p.hints} ${p.hints === 1 ? 'hint' : 'hints'}`
}
