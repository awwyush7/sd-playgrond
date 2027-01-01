import { LEARN_CONTENT } from '../../data/learnContent'
import type { NodeType } from '../../types'

export function LearnPanel({ nodeType }: { nodeType: NodeType }) {
  const content = LEARN_CONTENT[nodeType]
  if (!content) return null
  return (
    <div className="space-y-5 pb-4 text-[14px] leading-relaxed text-ink-2">
      <p className="text-ink">{content.tagline}</p>
      <p>{content.why}</p>
      <p className="rounded-[5px] bg-panel text-ink px-3 py-2.5">{content.insight}</p>

      <Section title="Words to know">
        {content.concepts.map(c => (
          <details key={c.label} className="border-b border-line">
            <summary className="py-1.5 text-ink hover:underline underline-offset-4">{c.label}</summary>
            <p className="pb-2.5">{c.tip}</p>
          </details>
        ))}
      </Section>

      <Section title="In real systems"><p>{content.realWorld.join(', ')}</p></Section>

      <Section title="Read more">
        <ul className="space-y-1.5">
          {content.resources.map(r => (
            <li key={r.url}>
              <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-ink underline underline-offset-4 decoration-line-strong hover:decoration-ink">{r.title}</a>, {r.source}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section><h3 className="font-semibold text-ink mb-1">{title}</h3>{children}</section>
}
