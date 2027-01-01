import type { NodeType } from '../../types'
import { NodeIcon } from '../system/NodeIcon'
import { PALETTE_ITEMS } from './paletteItems'

export function Palette({ onAdd }: { onAdd: (type: NodeType) => void }) {
  function handleDragStart(e: React.DragEvent, nodeType: NodeType) {
    e.dataTransfer.setData('application/sd-playground-nodetype', nodeType)
    e.dataTransfer.effectAllowed = 'copy'
  }

  return (
    <div className="px-2 pt-3 pb-2">
      <p className="text-[13px] text-ink-2 px-2 pb-1.5">Click to add, or drag</p>
      {PALETTE_ITEMS.map(item => (
        <button
          key={item.type} draggable onDragStart={e => handleDragStart(e, item.type)} onClick={() => onAdd(item.type)}
          className="w-full flex items-center gap-3 px-2 py-1.5 rounded-[5px] text-left hover:bg-hover cursor-grab active:cursor-grabbing"
        >
          <span className="w-8 h-8 rounded-[5px] border border-line-strong grid place-items-center flex-shrink-0"><NodeIcon type={item.type} size={17} /></span>
          <span className="min-w-0">
            <span className="block text-[14px] font-semibold leading-tight">{item.label}</span>
            <span className="block text-[13px] text-ink-2 leading-tight truncate">{item.description}</span>
          </span>
        </button>
      ))}
    </div>
  )
}
