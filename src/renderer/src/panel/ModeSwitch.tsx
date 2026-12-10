export type Mode = 'drill' | 'free' | 'import'

const MODES: { mode: Mode; label: string }[] = [
  { mode: 'drill', label: 'Drill' },
  { mode: 'free', label: 'Free play' },
  { mode: 'import', label: 'Import' }
]

/** Switches between drilling the repertoire, playing freely and importing PGN. */
export function ModeSwitch({
  mode,
  onChange
}: {
  mode: Mode
  onChange: (mode: Mode) => void
}): React.JSX.Element {
  return (
    <nav className="mode-switch" aria-label="Mode">
      {MODES.map((m) => (
        <button
          key={m.mode}
          className="mode-switch__option"
          aria-pressed={mode === m.mode}
          onClick={() => onChange(m.mode)}
        >
          {m.label}
        </button>
      ))}
    </nav>
  )
}
