import type { NodeType } from '../../types'

export interface PaletteItem {
  type: NodeType
  label: string
  description: string
  color: string
  icon: React.ReactNode
}

const monitorIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8M12 17v4" />
  </svg>
)
const gatewayIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M12 2L2 7l10 5 10-5-10-5z" /><path d="M2 17l10 5 10-5M2 12l10 5 10-5" />
  </svg>
)
const balancerIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
    <path d="M8.59 13.51l6.83 3.98M15.41 10.49L8.59 6.51" />
  </svg>
)
const serviceIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="2" y="2" width="20" height="8" rx="2" /><rect x="2" y="14" width="20" height="8" rx="2" />
    <path d="M6 6h.01M6 18h.01" />
  </svg>
)
const cacheIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <ellipse cx="12" cy="5" rx="9" ry="3" />
    <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
    <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
  </svg>
)
const databaseIcon = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <ellipse cx="12" cy="5" rx="9" ry="3" />
    <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
    <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
  </svg>
)

export const PALETTE_ITEMS: PaletteItem[] = [
  {
    type: 'client',
    label: 'Client',
    description: 'Sends traffic',
    color: '#3B82F6',
    icon: monitorIcon,
  },
  {
    type: 'gateway',
    label: 'API Gateway',
    description: 'Routes by method and path',
    color: '#8B5CF6',
    icon: gatewayIcon,
  },
  {
    type: 'load-balancer',
    label: 'Load Balancer',
    description: 'Spreads traffic over its targets',
    color: '#F97316',
    icon: balancerIcon,
  },
  {
    type: 'service',
    label: 'Service',
    description: 'Has a fixed number of workers',
    color: '#22C55E',
    icon: serviceIcon,
  },
  {
    type: 'cache',
    label: 'Cache',
    description: 'Answers repeated reads',
    color: '#EF4444',
    icon: cacheIcon,
  },
  {
    type: 'database',
    label: 'Database',
    description: 'Runs queries, a few at a time',
    color: '#F59E0B',
    icon: databaseIcon,
  },
]
