import type { NodeType } from '../../types'
import { PALETTE_ITEMS } from './paletteItems'

export function Palette({ onAdd }: { onAdd: (type: NodeType) => void }) {
  function handleDragStart(e: React.DragEvent, nodeType: NodeType) {
    e.dataTransfer.setData('application/sd-playground-nodetype', nodeType)
    e.dataTransfer.effectAllowed = 'copy'
  }

  return (
    <div className="p-2">
      <p className="text-[13px] text-white/55 px-2 pt-1 pb-1.5">Click to add, or drag</p>
      {PALETTE_ITEMS.map(item => (
        <button
          key={item.type}
          draggable
          onDragStart={e => handleDragStart(e, item.type)}
          onClick={() => onAdd(item.type)}
          className="w-full flex items-center gap-3 px-2 py-1.5 rounded-md text-left hover:bg-white/[0.06] cursor-grab active:cursor-grabbing"
        >
          <span className="w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0" style={{ background: `${item.color}22`, color: item.color }}>
            {item.icon}
          </span>
          <span className="min-w-0">
            <span className="block text-[13px] text-white/90 font-medium leading-tight">{item.label}</span>
            <span className="block text-[12px] text-white/55 leading-tight truncate">{item.description}</span>
          </span>
        </button>
      ))}
    </div>
  )
}
