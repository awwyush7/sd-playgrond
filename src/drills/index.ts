import type { Drill } from './types'
import { connectionPool } from './connectionPool'
import { slowReplica } from './slowReplica'
import { retryStorm } from './retryStorm'
import { cacheStampede } from './cacheStampede'
import { hotKey } from './hotKey'
import { timeoutChain } from './timeoutChain'
import { optionalDependency } from './optionalDependency'
import { loadShedding } from './loadShedding'
import { slowThirdParty } from './slowThirdParty'

export const DRILLS: Drill[] = [
  connectionPool, slowReplica, cacheStampede, hotKey, timeoutChain, optionalDependency, loadShedding, slowThirdParty, retryStorm,
]

export function findDrill(id: string | null): Drill | undefined {
  return DRILLS.find(d => d.id === id)
}
