import { useCallback, useEffect, useRef, useState } from 'react'
import type { RepertoireOverview } from '../../../shared/ipc'
import { DEFAULT_SETTINGS, SETTING_RANGES, type Settings } from '../../../shared/settings'

/** The end of the user's local day, which "due today" counts up to. */
function endOfToday(): string {
  const d = new Date()
  d.setHours(23, 59, 59, 999)
  return d.toISOString()
}

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`

/** The repertoire "Start drill" opens: the most due lines, then the most new ones. */
function nextToDrill(list: readonly RepertoireOverview[]): RepertoireOverview | undefined {
  return [...list].sort((a, b) => b.due - a.due || b.fresh - a.fresh)[0]
}

/** The contents of your repertoire: what's due, how it's going, and the settings. */
export function HomeView({
  modeSwitch,
  onDrill,
  onImport
}: {
  modeSwitch: React.ReactNode
  onDrill(id: number): void
  onImport(): void
}): React.JSX.Element {
  const [overview, setOverview] = useState<RepertoireOverview[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    window.api
      .getOverview(endOfToday())
      .then((list) => !cancelled && setOverview(list))
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : String(e)))
    return () => {
      cancelled = true
    }
  }, [])

  const due = overview?.reduce((n, r) => n + r.due, 0) ?? 0
  const fresh = overview?.reduce((n, r) => n + r.fresh, 0) ?? 0
  const next = overview ? nextToDrill(overview) : undefined

  let lede: string
  if (error) lede = `Your repertoires couldn’t be loaded: ${error}`
  else if (!overview) lede = 'Loading your repertoires…'
  else if (overview.length === 0) lede = 'No repertoires yet. Import a PGN file to start one.'
  else if (due > 0) {
    lede = `${plural(due, 'line')} due today${fresh ? `, and ${plural(fresh, 'new line')} to learn` : ''}.`
  } else if (fresh > 0) lede = `Nothing due today. ${plural(fresh, 'new line')} to learn.`
  else lede = 'Nothing due today. Drill any opening to keep it fresh.'
  if (next && (due > 0 || fresh > 0)) lede += ` Start with ${next.name}.`

  return (
    <div className="trainer">
      <main className="trainer__stage home-stage">
        <div className="home">
          <header className="home__header">
            <h1 className="home__title">Your openings</h1>
            <p className="home__lede">{lede}</p>
            <div className="home__actions">
              {next && (
                <button className="home__primary" onClick={() => onDrill(next.id)}>
                  Start drill
                </button>
              )}
              <button onClick={onImport}>Import PGN</button>
            </div>
          </header>

          {overview && overview.length > 0 && (
            <>
              <Contents
                title="As White"
                list={overview.filter((r) => r.color === 'white')}
                onDrill={onDrill}
              />
              <Contents
                title="As Black"
                list={overview.filter((r) => r.color === 'black')}
                onDrill={onDrill}
              />
            </>
          )}
        </div>
      </main>
      <aside className="panel">
        {modeSwitch}
        <SettingsPanel />
      </aside>
    </div>
  )
}

/** One color's openings, set like a book's contents: name, leader dots, figures. */
function Contents({
  title,
  list,
  onDrill
}: {
  title: string
  list: RepertoireOverview[]
  onDrill(id: number): void
}): React.JSX.Element | null {
  if (list.length === 0) return null
  return (
    <section className="contents" aria-label={title}>
      <h2 className="contents__title">{title}</h2>
      <ol className="contents__list">
        {list.map((r) => (
          <li key={r.id}>
            <button
              className="contents__row"
              onClick={() => onDrill(r.id)}
              aria-label={`Drill ${r.name}`}
            >
              <span className="contents__name">{r.name}</span>
              <span className="contents__leader" aria-hidden="true" />
              <span className={r.due > 0 ? 'contents__due contents__due--now' : 'contents__due'}>
                {r.due > 0
                  ? `${r.due} due`
                  : r.fresh === r.lineCount
                    ? 'new'
                    : r.fresh > 0
                      ? `${r.fresh} new`
                      : 'up to date'}
              </span>
              <span className="contents__accuracy" title="Drills passed without a mistake">
                {r.accuracy === null ? '–' : `${Math.round(r.accuracy * 100)}%`}
              </span>
              <span className="contents__meta">
                {plural(r.lineCount, 'line')}
                {r.due > 0 && r.fresh > 0 ? `, ${r.fresh} new` : ''}
                {r.attempts > 0 ? `, ${plural(r.attempts, 'drill')}` : ''}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** The settings, each saved as it changes. */
function SettingsPanel(): React.JSX.Element {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [error, setError] = useState<string | null>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pending = useRef<Partial<Settings>>({})

  const save = useCallback(() => {
    const changes = pending.current
    pending.current = {}
    if (Object.keys(changes).length === 0) return
    window.api
      .updateSettings(changes)
      .then(() => setError(null))
      .catch(() => setError('Your settings couldn’t be saved.'))
  }, [])

  useEffect(() => {
    window.api
      .getSettings()
      .then(setSettings)
      .catch(() => setSettings(DEFAULT_SETTINGS))
    // Leaving the page saves what's still waiting.
    return () => {
      clearTimeout(saveTimer.current)
      save()
    }
  }, [save])

  const change = <K extends keyof Settings>(key: K, value: Settings[K]): void => {
    setSettings((s) => (s ? { ...s, [key]: value } : s))
    pending.current = { ...pending.current, [key]: value }
    // Sliders fire on every step; save once they settle.
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(save, 250)
  }

  return (
    <section className="settings" aria-label="Settings">
      <h2 className="settings__title">Settings</h2>
      {settings && (
        <>
          <Setting
            id="setting-threshold"
            label="Playable margin"
            value={`${settings.offBookThresholdPawns.toFixed(2)} pawns`}
            hint="An off-book move this close to your book move counts as playable, not a mistake."
            range={SETTING_RANGES.offBookThresholdPawns}
            current={settings.offBookThresholdPawns}
            onChange={(v) => change('offBookThresholdPawns', v)}
          />
          <Setting
            id="setting-spar"
            label="Spar length"
            value={plural(settings.sparMoves, 'move')}
            hint="How many of your moves to play against the engine once the book ends."
            range={SETTING_RANGES.sparMoves}
            current={settings.sparMoves}
            onChange={(v) => change('sparMoves', v)}
          />
          <Setting
            id="setting-elo"
            label="Bot strength"
            value={`${settings.botElo} Elo`}
            hint="The engine’s strength when sparring. You can also change it after a line."
            range={SETTING_RANGES.botElo}
            current={settings.botElo}
            onChange={(v) => change('botElo', v)}
          />
          <Switch
            id="setting-show-best"
            label="Show my best move"
            hint="After a wrong move in a drill, or a costly one in a spar, show the move you should have played."
            checked={settings.showBestMove}
            onChange={(v) => change('showBestMove', v)}
          />
        </>
      )}
      {error && (
        <p className="settings__error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}

function Setting({
  id,
  label,
  value,
  hint,
  range,
  current,
  onChange
}: {
  id: string
  label: string
  value: string
  hint: string
  range: { min: number; max: number; step: number }
  current: number
  onChange(value: number): void
}): React.JSX.Element {
  return (
    <div className="setting">
      <label className="setting__label" htmlFor={id}>
        {label}
        <output className="setting__value" htmlFor={id}>
          {value}
        </output>
      </label>
      <input
        id={id}
        type="range"
        min={range.min}
        max={range.max}
        step={range.step}
        value={current}
        aria-describedby={`${id}-hint`}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <p id={`${id}-hint`} className="setting__hint">
        {hint}
      </p>
    </div>
  )
}

function Switch({
  id,
  label,
  hint,
  checked,
  onChange
}: {
  id: string
  label: string
  hint: string
  checked: boolean
  onChange(value: boolean): void
}): React.JSX.Element {
  return (
    <div className="setting">
      <label className="setting__label setting__label--switch" htmlFor={id}>
        {label}
        <input
          id={id}
          type="checkbox"
          role="switch"
          className="switch"
          checked={checked}
          aria-describedby={`${id}-hint`}
          onChange={(e) => onChange(e.target.checked)}
        />
      </label>
      <p id={`${id}-hint`} className="setting__hint">
        {hint}
      </p>
    </div>
  )
}
