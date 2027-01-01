import type { LBAlgorithm, NodeConfig, NodeMetrics } from '../../types'
import { SERVICE_DEFAULTS } from '../../simulation/engine'
import { nodeState } from '../../simulation/nodeState'
import { formatMs } from '../../utils/format'

const ALGORITHMS: Record<LBAlgorithm, string> = {
  'round-robin': 'Round robin', 'least-connections': 'Least connections', 'key-hash': 'Routes by key',
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

// The settings that matter most, in a few words
export function describeSettings(config: NodeConfig): string[] {
  switch (config.nodeType) {
    case 'client':
      return config.routes.map(r => `${r.method} ${r.path}, ${Math.round(r.rps)}/s`)
    case 'gateway':
      return config.rules.length === 0 ? ['No rules yet'] : config.rules.map(r => `${r.method} ${r.pathPrefix}`)
    case 'load-balancer':
      return [ALGORITHMS[config.algorithm], ...(config.algorithm === 'key-hash' ? [count(config.copiesPerKey ?? 1, 'copy of each', 'copies of each')] : [])]
    case 'service':
      return [
        `${formatMs(config.latencyMs)}, ${count(config.workers ?? SERVICE_DEFAULTS.workers, 'worker', 'workers')}`,
        ...(config.errorRate > 0 ? [`${config.errorRate}% fail by themselves`] : []),
      ]
    case 'cache':
      return [config.ttlMs ? `Keeps entries ${formatMs(config.ttlMs)}` : `${config.hitRate}% hit rate`]
    case 'database':
      return [`${formatMs(config.queryLatencyMs)}, ${count(config.connectionPoolSize, 'connection', 'connections')}`]
  }
}

export interface Fact { text: string; alert?: 'strained' | 'failing'; long?: boolean }

// What a running node is doing. Plain words, so that nobody needs a key to read the canvas.
// The colors follow the same rule as the lamp of the node, so the two never disagree.
export function describeLoad(m: NodeMetrics): Fact[] {
  const failing = nodeState(m) === 'failing'
  return [
    { text: `${m.throughput}/s` },
    { text: `p99 ${formatMs(m.p99Latency)}` },
    ...(m.capacity > 0 ? [{ text: m.busy >= m.capacity ? `all ${m.capacity} busy` : `${m.busy} busy` }] : []),
    ...(m.hitRate !== undefined ? [{ text: `${Math.floor(m.hitRate)}% hits` }] : []),
    ...(m.errorRate >= 1 ? [{ text: `${Math.round(m.errorRate)}% fail`, alert: failing ? 'failing' as const : 'strained' as const }] : []),
    ...(m.queueDepth > 0 ? [{ text: `${m.queueDepth} waiting`, alert: 'strained' as const }] : []),
    ...(m.breaker && m.breaker !== 'closed' ? [{ text: m.breaker === 'open' ? 'breaker open' : 'breaker trying', alert: 'strained' as const, long: true }] : []),
  ]
}
