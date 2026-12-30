import type { Drill } from './types'
import { connectionPool } from './connectionPool'
import { slowReplica } from './slowReplica'
import { retryStorm } from './retryStorm'

export const DRILLS: Drill[] = [connectionPool, slowReplica, retryStorm]

export function findDrill(id: string | null): Drill | undefined {
  return DRILLS.find(d => d.id === id)
}
