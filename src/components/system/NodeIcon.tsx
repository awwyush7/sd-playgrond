import type { NodeType } from '../../types'

const PATHS: Record<NodeType, React.ReactNode> = {
  client: <><rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8M12 17v4" /></>,
  gateway: <path d="M4 4v16M4 12h7M11 12l7-7M11 12l7 7M18 5h-4M18 5v4M18 19h-4M18 19v-4" />,
  'load-balancer': <><circle cx="5" cy="12" r="2.5" /><circle cx="19" cy="5" r="2.5" /><circle cx="19" cy="12" r="2.5" /><circle cx="19" cy="19" r="2.5" /><path d="M7.5 12h9M7.2 10.8l9.6-4.9M7.2 13.2l9.6 4.9" /></>,
  service: <><rect x="3" y="3" width="18" height="7.5" rx="1.5" /><rect x="3" y="13.5" width="18" height="7.5" rx="1.5" /><path d="M7 6.8h.01M7 17.2h.01" /></>,
  cache: <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" />,
  database: <><ellipse cx="12" cy="5" rx="8.5" ry="3" /><path d="M3.5 5v14c0 1.7 3.8 3 8.5 3s8.5-1.3 8.5-3V5M3.5 12c0 1.7 3.8 3 8.5 3s8.5-1.3 8.5-3" /></>,
}

export function NodeIcon({ type, size = 16 }: { type: NodeType; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="flex-shrink-0">
      {PATHS[type]}
    </svg>
  )
}
