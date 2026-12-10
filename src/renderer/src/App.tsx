import { useState } from 'react'
import { curatedOpenings } from '../../core/openings'
import { ModeSwitch, type Mode } from './panel/ModeSwitch'
import { EngineSpikePanel } from './spike/EngineSpikePanel'
import { DrillView } from './views/DrillView'
import { FreePlayView } from './views/FreePlayView'

// Set by the main process when started with SMOKE_TEST=1 (see docs/adr).
const showEngineSpike = location.hash === '#engine-spike'

function App(): React.JSX.Element {
  const [mode, setMode] = useState<Mode>('drill')
  const modeSwitch = <ModeSwitch mode={mode} onChange={setMode} />

  return (
    <>
      {mode === 'drill' ? (
        // The home screen (task 17) will choose the opening; for now there is one.
        <DrillView opening={curatedOpenings[0]} modeSwitch={modeSwitch} />
      ) : (
        <FreePlayView modeSwitch={modeSwitch} />
      )}
      {showEngineSpike && <EngineSpikePanel />}
    </>
  )
}

export default App
