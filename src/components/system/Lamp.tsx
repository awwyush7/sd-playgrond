import { STATE_NAMES, type NodeState } from '../../simulation/nodeState'
import { cn } from '../../utils/cn'

const FILL: Record<NodeState, string> = { idle: 'bg-line-strong', ok: 'bg-ok', strained: 'bg-warn', failing: 'bg-fail' }

export function Lamp({ state, size = 16 }: { state: NodeState; size?: number }) {
  return (
    <span
      role="img" aria-label={STATE_NAMES[state]} style={{ width: size, height: size, borderWidth: size > 20 ? 2.5 : 1.5 }}
      className="inline-grid place-items-center rounded-full bg-plate border-ink flex-shrink-0"
    >
      <span className={cn('w-[62%] h-[62%] rounded-full transition-colors duration-200', FILL[state])} />
    </span>
  )
}
