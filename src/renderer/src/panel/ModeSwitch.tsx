export type Mode = 'home' | 'drill' | 'free' | 'import'

/** The tabs; import is a page of home, so home stays lit there. */
type Tab = Exclude<Mode, 'import'>

const MODES: { mode: Tab; label: string }[] = [
  { mode: 'home', label: 'Home' },
  { mode: 'drill', label: 'Drill' },
  { mode: 'free', label: 'Free play' }
]

/** Switches between home, drilling the repertoire and playing freely. */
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
          aria-pressed={(mode === 'import' ? 'home' : mode) === m.mode}
          onClick={() => onChange(m.mode)}
        >
          {m.label}
        </button>
      ))}
    </nav>
  )
}
