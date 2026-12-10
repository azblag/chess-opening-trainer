import { useState } from 'react'
import { ModeSwitch, type Mode } from './panel/ModeSwitch'
import { useRepertoire } from './repertoire/useRepertoire'
import { EngineSpikePanel } from './spike/EngineSpikePanel'
import { DrillView } from './views/DrillView'
import { FreePlayView } from './views/FreePlayView'

// Set by the main process when started with SMOKE_TEST=1 (see docs/adr).
const showEngineSpike = location.hash === '#engine-spike'

function App(): React.JSX.Element {
  const [mode, setMode] = useState<Mode>('drill')
  const repertoire = useRepertoire()
  const modeSwitch = <ModeSwitch mode={mode} onChange={setMode} />

  let drill: React.JSX.Element
  switch (repertoire.kind) {
    case 'ready':
      drill = (
        <DrillView
          key={repertoire.repertoire.summary.id}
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
        <AppMessage action={<button onClick={() => setMode('free')}>Open free play</button>}>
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
    <>
      {mode === 'drill' ? drill : <FreePlayView modeSwitch={modeSwitch} />}
      {showEngineSpike && <EngineSpikePanel />}
    </>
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
