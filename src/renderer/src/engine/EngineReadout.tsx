import type { EngineState } from '../../../core/engine/EngineService'

interface EngineReadoutProps {
  state: EngineState
  enabled: boolean
  /** The full score, like +0.34, or a result like 1-0. */
  score?: string
  depth?: number
  onToggle: () => void
  onRestart: () => void
}

/** The engine line in the side panel: the eval in words, and the show/hide switch. */
export function EngineReadout({
  state,
  enabled,
  score,
  depth,
  onToggle,
  onRestart
}: EngineReadoutProps): React.JSX.Element {
  if (state === 'down') {
    return (
      <div className="engine engine--down" role="status">
        <p className="engine__text">The engine stopped working, so there is no eval.</p>
        <button className="engine__action" onClick={onRestart}>
          Restart engine
        </button>
      </div>
    )
  }

  let text: React.ReactNode
  if (!enabled) text = <span className="engine__muted">Engine eval hidden</span>
  else if (state === 'starting') text = <span className="engine__muted">Starting the engine…</span>
  else if (!score) text = <span className="engine__muted">Thinking…</span>
  else
    text = (
      <>
        <span className="engine__score">{score}</span>
        {depth !== undefined && <span className="engine__muted">Depth {depth}</span>}
      </>
    )

  return (
    <div className="engine" role="status" aria-live="off">
      <p className="engine__text">{text}</p>
      <button className="engine__action" onClick={onToggle} aria-pressed={enabled}>
        {enabled ? 'Hide eval' : 'Show eval'}
      </button>
    </div>
  )
}
