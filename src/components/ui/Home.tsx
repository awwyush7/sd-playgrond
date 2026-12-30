import { DRILLS } from '../../drills'
import { useDrillStore } from '../../stores/drillStore'
import { loadTemplate, TEMPLATES } from '../../utils/templates'

export function Home() {
  const open = useDrillStore(s => s.open)
  const solved = useDrillStore(s => s.solved)

  return (
    <div className="absolute inset-0 overflow-y-auto bg-[#0e0f12] z-10">
      <div className="max-w-[640px] mx-auto px-5 py-12 md:py-16">
        <h1 className="text-[28px] md:text-[32px] font-semibold text-white leading-tight">This system is failing. Find out why and fix it.</h1>
        <p className="text-[15px] leading-relaxed text-white/65 mt-3">
          Each drill is a running simulation with real queues, timeouts and retries. Change the settings, and the simulation decides if your fix works.
        </p>

        <ul className="mt-9 border-t border-white/10">
          {DRILLS.map(drill => (
            <li key={drill.id} className="border-b border-white/10">
              <button onClick={() => open(drill)} className="w-full text-left py-4 group">
                <span className="flex items-baseline justify-between gap-4">
                  <span className="text-[16px] font-medium text-white group-hover:underline underline-offset-4">{drill.title}</span>
                  <span className="text-[13px] text-white/55 flex-shrink-0">
                    {solved.includes(drill.id) ? '✓ Solved' : `${drill.level}, ${drill.minutes} min`}
                  </span>
                </span>
                <span className="block text-[14px] text-white/60 mt-1">{drill.summary}</span>
              </button>
            </li>
          ))}
        </ul>

        <h2 className="text-[15px] font-medium text-white mt-12">Or build your own system</h2>
        <p className="text-[14px] text-white/60 mt-1">
          Start from one of these<span className="hidden md:inline">, or drag a component from the left</span>.
        </p>
        <div className="flex flex-wrap gap-2 mt-3">
          {TEMPLATES.map(t => (
            <button key={t.id} onClick={() => loadTemplate(t.id)} title={t.description} className="rounded-md border border-white/20 px-3 py-2 text-[13px] text-white/80 hover:border-white/40 hover:text-white">
              {t.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
