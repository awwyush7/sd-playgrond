import type { NodeType } from '../../types'

export const PALETTE_ITEMS: Array<{ type: NodeType; label: string; description: string }> = [
  { type: 'client', label: 'Client', description: 'Sends traffic' },
  { type: 'gateway', label: 'API Gateway', description: 'Routes by method and path' },
  { type: 'load-balancer', label: 'Load Balancer', description: 'Spreads traffic over its targets' },
  { type: 'service', label: 'Service', description: 'Has a fixed number of workers' },
  { type: 'cache', label: 'Cache', description: 'Answers repeated reads' },
  { type: 'database', label: 'Database', description: 'Runs queries, a few at a time' },
]
