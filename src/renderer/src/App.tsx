import { useState } from 'react'
import { EngineBanner } from './engine/EngineBanner'
import { ModeSwitch, type Mode } from './panel/ModeSwitch'
import { useRepertoire } from './repertoire/useRepertoire'
import { EngineSpikePanel } from './spike/EngineSpikePanel'
import { DrillView } from './views/DrillView'
import { FreePlayView } from './views/FreePlayView'
import { HomeView } from './views/HomeView'
import { ImportView } from './views/ImportView'

// Set by the main process when started with SMOKE_TEST=1 (see docs/adr).
const showEngineSpike = location.hash === '#engine-spike'

function App(): React.JSX.Element {
  const [mode, setMode] = useState<Mode>('home')
  // The repertoire to drill (the first one until chosen), reloaded after imports.
  const [selected, setSelected] = useState<{ id?: number; version: number }>({ version: 0 })
  const repertoire = useRepertoire(selected.id, selected.version)
  const drillRepertoire = (id: number): void => {
    setSelected((s) => ({ id, version: s.version + 1 }))
    setMode('drill')
  }
  const modeSwitch = <ModeSwitch mode={mode} onChange={setMode} />

  let drill: React.JSX.Element
  switch (repertoire.kind) {
    case 'ready':
      drill = (
        <DrillView
          key={`${repertoire.repertoire.summary.id}:${selected.version}`}
          repertoire={repertoire.repertoire}
          modeSwitch={modeSwitch}
        />
      )
      break
    case 'loading':
      drill = <AppMessage>Loading your repertoire…</AppMessage>
      break
    case 'empty':
      drill = (
        <AppMessage action={<button onClick={() => setMode('import')}>Import a PGN file</button>}>
          There are no openings to drill yet.
        </AppMessage>
      )
      break
    case 'error':
      drill = (
        <AppMessage action={<button onClick={() => setMode('free')}>Open free play</button>}>
          Your repertoire couldn’t be loaded: {repertoire.message}
        </AppMessage>
      )
  }

  return (
    <div className="app">
      <EngineBanner />
      {mode === 'home' ? (
        <HomeView
          modeSwitch={modeSwitch}
          onDrill={drillRepertoire}
          onImport={() => setMode('import')}
        />
      ) : mode === 'drill' ? (
        drill
      ) : mode === 'free' ? (
        <FreePlayView modeSwitch={modeSwitch} />
      ) : (
        <ImportView modeSwitch={modeSwitch} onDrill={drillRepertoire} />
      )}
      {showEngineSpike && <EngineSpikePanel />}
    </div>
  )
}

function AppMessage({
  children,
  action
}: {
  children: React.ReactNode
  action?: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="app-message" role="status">
      <p>{children}</p>
      {action}
    </div>
  )
}

export default App
