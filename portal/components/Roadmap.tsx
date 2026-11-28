import { STAGES } from '@/lib/stages'

/** The journey from intake to legacy: done stages are filled with money, the current one is pouring. */
export function Roadmap({ stage, compact = false }: { stage: number; compact?: boolean }) {
  return (
    <ol className={`road ${compact ? 'compact' : ''}`} aria-label="Your roadmap">
      {STAGES.map((s) => {
        const state = s.id < stage ? 'done' : s.id === stage ? 'now' : 'next'
        return (
          <li key={s.id} className={`road-step ${state}`} aria-current={state === 'now' ? 'step' : undefined}>
            <span className="node" aria-hidden="true">
              <span className="node-fill" />
              <span className="node-n">{state === 'done' ? '✓' : s.id + 1}</span>
            </span>
            <span className="road-label">
              <strong>{s.short}</strong>
              {!compact && <span className="small">{s.name}</span>}
            </span>
            <span className="sr">{state === 'done' ? 'completed' : state === 'now' ? 'current stage' : 'upcoming'}</span>
          </li>
        )
      })}
    </ol>
  )
}
