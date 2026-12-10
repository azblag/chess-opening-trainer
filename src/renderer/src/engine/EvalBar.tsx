import type { Color } from '../../../core/game'

interface EvalBarProps {
  /** White's share of the bar, 0 to 1. Null while there is no eval yet. */
  share: number | null
  /** Short text at the leading side's end of the bar: +0.3, #4, 1-0. */
  label?: string
  orientation: Color
  /** Greys the bar out (engine down, or a stale eval). */
  dimmed?: boolean
}

/** A vertical bar beside the board: White's share fills from White's side. */
export function EvalBar({ share, label, orientation, dimmed }: EvalBarProps): React.JSX.Element {
  const white = share ?? 0.5
  const whiteLeads = white >= 0.5
  // The label sits inside the leading side's end of the bar.
  const labelAtBottom = whiteLeads === (orientation === 'white')

  return (
    <div
      className={[
        'eval-bar',
        orientation === 'black' ? 'eval-bar--flipped' : '',
        dimmed ? 'eval-bar--dimmed' : ''
      ].join(' ')}
      role="img"
      aria-label={label ? `Evaluation ${label}` : 'No evaluation'}
    >
      <div className="eval-bar__white" style={{ height: `${white * 100}%` }} />
      {label && (
        <span
          className={[
            'eval-bar__label',
            labelAtBottom ? 'eval-bar__label--bottom' : 'eval-bar__label--top',
            whiteLeads ? 'eval-bar__label--on-white' : ''
          ].join(' ')}
        >
          {label}
        </span>
      )}
    </div>
  )
}
