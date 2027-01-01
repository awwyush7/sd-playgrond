import { create } from 'zustand'
import { NOT_STARTED, readProgress, type DrillProgress, type Progress } from '../drills/progress'
import { readStorage, writeStorage } from '../utils/storage'

const KEY = 'sd-playground-progress'
const LEGACY_KEY = 'sd-playground-solved-drills'

interface ProgressStore {
  progress: Progress
  recordTest: (drillId: string, passed: boolean) => void
  recordHints: (drillId: string, hints: number) => void
  recordAnswer: (drillId: string) => void
  setAll: (progress: Progress) => void
}

export const useProgressStore = create<ProgressStore>()((set, get) => {
  // Once a drill is solved its record is final, so practising it again does not change the result
  function update(drillId: string, change: (p: DrillProgress) => Partial<DrillProgress>) {
    const { progress } = get()
    const before = progress[drillId] ?? NOT_STARTED
    if (!before.solved) get().setAll({ ...progress, [drillId]: { ...before, ...change(before) } })
  }

  return {
    progress: readProgress(readStorage(KEY), readStorage(LEGACY_KEY)),
    recordTest: (drillId, passed) =>
      update(drillId, p => ({ tries: p.tries + 1, solved: passed, solvedAt: passed ? Date.now() : null })),
    recordHints: (drillId, hints) => update(drillId, p => ({ hints: Math.max(p.hints, hints) })),
    recordAnswer: drillId => update(drillId, () => ({ sawAnswer: true })),
    setAll: progress => {
      set({ progress })
      writeStorage(KEY, JSON.stringify(progress))
      writeStorage(LEGACY_KEY, null)
    },
  }
})
