import stored from './strips.json'
import type { Strip } from './strip'

// What every drill looks like before and after it is fixed. drills.test.ts checks them against the simulation.
export const STRIPS: Record<string, { broken: Strip; fixed: Strip }> = stored
