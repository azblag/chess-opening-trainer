import { EngineSpikePanel } from './spike/EngineSpikePanel'

// Set by the main process when started with ENGINE_SPIKE=1 (see docs/adr/0001).
const showEngineSpike = location.hash === '#engine-spike'

function App(): React.JSX.Element {
  return (
    <main className="app">
      <h1 className="app__title">Chess Opening Trainer</h1>
      <p className="app__subtitle">Board coming soon.</p>
      {showEngineSpike && <EngineSpikePanel />}
    </main>
  )
}

export default App
