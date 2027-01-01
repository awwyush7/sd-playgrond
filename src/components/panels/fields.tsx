import { useRef, type ReactNode } from 'react'

const control = 'w-full min-w-0 rounded-[5px] border border-line-strong bg-page h-8 text-[14px] text-ink placeholder:text-ink-3'

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[13px] text-ink-2">{label}</span>
      {children}
    </label>
  )
}

// Like Field, for content that is more than one control
export function FieldSet({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      <span className="text-[14px] font-semibold">{label}</span>
      {children}
    </div>
  )
}

export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="pt-4 border-t border-line space-y-3">
      <p className="text-[14px] font-semibold">{title}</p>
      {children}
    </div>
  )
}

export function Select<T extends string>({ value, options, label, onChange }: {
  value: T
  options: Array<{ value: T; label: string }>
  label?: string  // only needed outside of a Field
  onChange: (value: T) => void
}) {
  return (
    <select value={value} aria-label={label} onChange={e => onChange(e.target.value as T)} className={`${control} px-1.5`}>
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}

export function NumberInput({ defaultValue, min = -Infinity, max = Infinity, decimals = false, onCommit }: {
  defaultValue: number
  min?: number
  max?: number
  decimals?: boolean
  onCommit: (v: number) => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <input
      ref={ref}
      key={defaultValue}  // shows the new value when it changes from outside, for example by undo
      type="number"
      step={decimals ? 'any' : 1}
      defaultValue={defaultValue}
      min={min}
      max={max}
      onBlur={() => {
        if (!ref.current) return
        const entered = parseFloat(ref.current.value)
        const typed = decimals ? entered : Math.round(entered)
        const v = isNaN(typed) ? defaultValue : Math.min(max, Math.max(min, typed))
        ref.current.value = String(v)
        if (v !== defaultValue) onCommit(v)
      }}
      onKeyDown={e => { if (e.key === 'Enter') ref.current?.blur() }}
      className={`${control} px-2.5 tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`}
    />
  )
}

export function TextInput({ defaultValue, label, placeholder, onCommit }: {
  defaultValue: string
  label: string
  placeholder?: string
  onCommit: (v: string) => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <input
      ref={ref}
      key={defaultValue}
      type="text"
      aria-label={label}
      defaultValue={defaultValue}
      placeholder={placeholder}
      onBlur={() => { if (ref.current && ref.current.value !== defaultValue) onCommit(ref.current.value) }}
      onKeyDown={e => { if (e.key === 'Enter') ref.current?.blur() }}
      className={`${control} px-2.5`}
    />
  )
}

// A route of a client or a rule of a gateway
export function Entry({ children, onRemove, removeLabel, broken = false }: { children: ReactNode; onRemove?: () => void; removeLabel: string; broken?: boolean }) {
  return (
    <div className={`rounded-[5px] border p-2.5 space-y-2 ${broken ? 'border-fail' : 'border-line'}`}>
      {children}
      {onRemove && <button onClick={onRemove} className="text-[13px] text-ink-2 hover:text-ink underline underline-offset-2 decoration-line-strong">{removeLabel}</button>}
    </div>
  )
}

export function AddButton({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button onClick={onClick} disabled={disabled} className="w-full h-8 rounded-[5px] border border-dashed border-line-strong text-[13px] text-ink-2 enabled:hover:border-ink enabled:hover:text-ink disabled:opacity-45">
      {children}
    </button>
  )
}
