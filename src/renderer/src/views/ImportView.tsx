import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Color } from '../../../core/game'
import {
  MAX_PGN_BYTES,
  suggestedName,
  treeFromPgn,
  type ImportProblem
} from '../../../core/pgn/pgnImporter'
import type { PgnImportSummary, RepertoireSummary } from '../../../shared/ipc'

interface PgnFile {
  name: string
  text: string
}

type Stage =
  | { kind: 'choose'; error?: string }
  | { kind: 'review'; file: PgnFile }
  | { kind: 'importing'; file: PgnFile }
  | { kind: 'done'; summary: PgnImportSummary }

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`

/** Import a PGN file as a repertoire, or into one, and see what happened. */
export function ImportView({
  modeSwitch,
  onDrill
}: {
  modeSwitch: React.ReactNode
  /** Opens a repertoire in the drill. */
  onDrill(id: number): void
}): React.JSX.Element {
  const [stage, setStage] = useState<Stage>({ kind: 'choose' })
  const [repertoires, setRepertoires] = useState<RepertoireSummary[] | null>(null)
  const [listVersion, setListVersion] = useState(0)

  useEffect(() => {
    let cancelled = false
    window.api
      .listRepertoires()
      .then((list) => !cancelled && setRepertoires(list))
      .catch(() => !cancelled && setRepertoires([]))
    return () => {
      cancelled = true
    }
  }, [listVersion])

  const readFile = useCallback(async (file: File) => {
    if (file.size > MAX_PGN_BYTES) {
      setStage({ kind: 'choose', error: `${file.name} is larger than 5 MB.` })
      return
    }
    try {
      setStage({ kind: 'review', file: { name: file.name, text: await file.text() } })
    } catch {
      setStage({ kind: 'choose', error: `${file.name} couldn’t be read.` })
    }
  }, [])

  const runImport = async (
    file: PgnFile,
    target: { name: string; color: Color } | { intoId: number }
  ): Promise<void> => {
    setStage({ kind: 'importing', file })
    try {
      const summary = await window.api.importPgn({
        fileName: file.name,
        text: file.text,
        ...target
      })
      setStage({ kind: 'done', summary })
      setListVersion((v) => v + 1)
    } catch (e) {
      setStage({
        kind: 'choose',
        error: `The import failed: ${e instanceof Error ? e.message : String(e)}`
      })
    }
  }

  return (
    <div className="trainer">
      <main className="trainer__stage import-stage">
        <div className="import">
          {stage.kind === 'choose' && <ChooseFile error={stage.error} onFile={readFile} />}
          {(stage.kind === 'review' || stage.kind === 'importing') && (
            <ReviewFile
              file={stage.file}
              repertoires={repertoires ?? []}
              busy={stage.kind === 'importing'}
              onImport={(target) => runImport(stage.file, target)}
              onCancel={() => setStage({ kind: 'choose' })}
            />
          )}
          {stage.kind === 'done' && (
            <ImportResult
              summary={stage.summary}
              onDrill={onDrill}
              onAgain={() => setStage({ kind: 'choose' })}
            />
          )}
        </div>
      </main>
      <aside className="panel">
        {modeSwitch}
        <header className="panel__header">
          <h1 className="panel__title">Your repertoires</h1>
        </header>
        {repertoires === null ? (
          <p className="panel__lede">Loading…</p>
        ) : repertoires.length === 0 ? (
          <p className="panel__lede">None yet. Import a PGN file to make one.</p>
        ) : (
          <ul className="repertoire-list">
            {repertoires.map((r) => (
              <li key={r.id} className="repertoire-list__item">
                <span className="repertoire-list__name">{r.name}</span>
                <span className="repertoire-list__meta">
                  {r.color === 'white' ? 'White' : 'Black'}, {plural(r.lineCount, 'line')}
                </span>
                <button onClick={() => onDrill(r.id)} aria-label={`Drill ${r.name}`}>
                  Drill
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  )
}

function ChooseFile({
  error,
  onFile
}: {
  error?: string
  onFile(file: File): void
}): React.JSX.Element {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  return (
    <section
      className={dragging ? 'import-drop import-drop--over' : 'import-drop'}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        const file = e.dataTransfer.files[0]
        if (file) onFile(file)
      }}
    >
      <h2 className="import__title">Import a repertoire</h2>
      <p className="import__lede">
        Drop a PGN file here, or choose one. Each game and variation becomes a line to drill, and
        comments become notes on their moves.
      </p>
      <button className="import__primary" onClick={() => inputRef.current?.click()}>
        Choose a PGN file
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".pgn,application/x-chess-pgn,text/plain"
        hidden
        aria-label="PGN file"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) onFile(file)
        }}
      />
      {error && (
        <p className="import__error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}

function ReviewFile({
  file,
  repertoires,
  busy,
  onImport,
  onCancel
}: {
  file: PgnFile
  repertoires: RepertoireSummary[]
  busy: boolean
  onImport(target: { name: string; color: Color } | { intoId: number }): void
  onCancel(): void
}): React.JSX.Element {
  // What the file holds, read here for a preview; the main process reads it again to import.
  const preview = useMemo(() => {
    const { tree, report } = treeFromPgn(file.text, 'white')
    return { lines: tree.lines().length, moves: tree.size, report }
  }, [file.text])
  const [mode, setMode] = useState<'new' | 'merge'>('new')
  const [name, setName] = useState(() => suggestedName(file.text, file.name))
  const [color, setColor] = useState<Color>('white')
  const [intoId, setIntoId] = useState<number | null>(repertoires[0]?.id ?? null)
  const target = intoId ?? repertoires[0]?.id ?? null

  const { report } = preview
  const problems = report.truncated.length + report.skipped.length
  const canImport =
    !busy && !report.failure && (mode === 'new' ? name.trim().length > 0 : target !== null)

  return (
    <section className="import-form" aria-label="Import options">
      <h2 className="import__title">{file.name}</h2>
      <p className="import__lede">
        {report.failure ??
          `${plural(report.games, 'game')} with ${plural(preview.lines, 'line')} and ${plural(
            preview.moves,
            'move'
          )}${problems ? `. ${plural(problems, 'problem')} found; the summary after importing lists them.` : '.'}`}
      </p>

      {!report.failure && (
        <form
          className="import-form__fields"
          onSubmit={(e) => {
            e.preventDefault()
            if (!canImport) return
            onImport(mode === 'new' ? { name: name.trim(), color } : { intoId: target! })
          }}
        >
          <fieldset className="import-form__choice">
            <legend>Add the lines to</legend>
            <label>
              <input
                type="radio"
                name="target"
                checked={mode === 'new'}
                onChange={() => setMode('new')}
              />
              A new repertoire
            </label>
            {mode === 'new' && (
              <div className="import-form__nested">
                <label className="import-form__field">
                  <span>Name</span>
                  <input
                    value={name}
                    maxLength={100}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </label>
                <div className="import-form__field" role="radiogroup" aria-label="You play">
                  <span>You play</span>
                  <div className="segmented">
                    {(['white', 'black'] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        role="radio"
                        aria-checked={color === c}
                        className="segmented__option"
                        onClick={() => setColor(c)}
                      >
                        {c === 'white' ? 'White' : 'Black'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
            <label className={repertoires.length ? undefined : 'import-form__disabled'}>
              <input
                type="radio"
                name="target"
                checked={mode === 'merge'}
                disabled={repertoires.length === 0}
                onChange={() => setMode('merge')}
              />
              One you already have
            </label>
            {mode === 'merge' && (
              <div className="import-form__nested">
                <label className="import-form__field">
                  <span>Repertoire</span>
                  <select value={target ?? ''} onChange={(e) => setIntoId(Number(e.target.value))}>
                    {repertoires.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.color === 'white' ? 'White' : 'Black'})
                      </option>
                    ))}
                  </select>
                </label>
                <p className="import-form__hint">
                  Moves you already have are merged, not repeated. Your notes and progress are kept.
                </p>
              </div>
            )}
          </fieldset>

          <div className="import__actions">
            <button type="submit" className="import__primary" disabled={!canImport}>
              {busy ? 'Importing…' : 'Import'}
            </button>
            <button type="button" onClick={onCancel} disabled={busy}>
              Choose another file
            </button>
          </div>
        </form>
      )}
      {report.failure && (
        <div className="import__actions">
          <button className="import__primary" onClick={onCancel}>
            Choose another file
          </button>
        </div>
      )}
    </section>
  )
}

function ImportResult({
  summary,
  onDrill,
  onAgain
}: {
  summary: PgnImportSummary
  onDrill(id: number): void
  onAgain(): void
}): React.JSX.Element {
  const ok = summary.repertoireId !== undefined
  return (
    <section className="import-result" aria-label="Import summary">
      <h2 className="import__title">
        {ok ? `Imported into ${summary.repertoireName}` : 'Nothing was imported'}
      </h2>
      <p className="import__lede">
        {ok
          ? `${plural(summary.newLines, 'new line')} and ${plural(summary.newMoves, 'new move')} from ${summary.imported} of ${plural(summary.games, 'game')}. ${plural(summary.mergedMoves, 'move')} merged with ones already there.`
          : `${summary.failure} 0 of ${plural(summary.games, 'game')} imported.`}
      </p>

      <ProblemList title="Cut short at an illegal move" problems={summary.truncated} />
      <ProblemList title="Left out" problems={summary.skipped} />
      <ProblemList title="Read past" problems={summary.warnings} />

      <div className="import__actions">
        {ok && (
          <button className="import__primary" onClick={() => onDrill(summary.repertoireId!)}>
            Drill {summary.repertoireName}
          </button>
        )}
        <button onClick={onAgain}>Import another file</button>
      </div>
    </section>
  )
}

function ProblemList({
  title,
  problems
}: {
  title: string
  problems: ImportProblem[]
}): React.JSX.Element | null {
  if (problems.length === 0) return null
  return (
    <section className="import-problems" aria-label={title}>
      <h3 className="import-problems__title">{title}</h3>
      <ul>
        {problems.map((p, i) => (
          <li key={i}>
            <span className="import-problems__game">{p.game}</span> {p.message}
          </li>
        ))}
      </ul>
    </section>
  )
}
