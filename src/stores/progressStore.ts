import { create } from 'zustand'
import { NOT_STARTED, readProgress, type DrillProgress, type Progress } from '../drills/progress'
import { readStorage, sharedValue, writeStorage } from '../utils/storage'

const LEGACY_KEY = 'sd-playground-solved-drills'
const shared = sharedValue('sd-playground-progress', raw => readProgress(raw, readStorage(LEGACY_KEY)))

interface ProgressStore {
  progress: Progress
  recordTest: (drillId: string, passed: boolean) => void
  recordHints: (drillId: string, hints: number) => void
  recordAnswer: (drillId: string) => void
  change: (change: (progress: Progress) => Progress) => void
}

export const useProgressStore = create<ProgressStore>()((set, get) => {
  // Once a drill is solved its record is final, so practising it again does not change the result
  const update = (drillId: string, change: (p: DrillProgress) => Partial<DrillProgress>) =>
    get().change(progress => {
      const before = progress[drillId] ?? NOT_STARTED
      return before.solved ? progress : { ...progress, [drillId]: { ...before, ...change(before) } }
    })

  return {
    progress: shared.get(),
    recordTest: (drillId, passed) =>
      update(drillId, p => ({ tries: p.tries + 1, solved: passed, solvedAt: passed ? Date.now() : null })),
    recordHints: (drillId, hints) => update(drillId, p => ({ hints: Math.max(p.hints, hints) })),
    recordAnswer: drillId => update(drillId, () => ({ sawAnswer: true })),
    change: change => {
      const progress = change(shared.get())
      shared.set(progress)
      writeStorage(LEGACY_KEY, null)
      set({ progress })
    },
  }
})

shared.onChangeInOtherTab(progress => useProgressStore.setState({ progress }))
