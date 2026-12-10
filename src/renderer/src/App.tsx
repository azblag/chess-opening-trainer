import { useEffect, useState } from 'react'
import type { DbStatus } from '../../shared/ipc'
import { EngineSpikePanel } from './spike/EngineSpikePanel'

// Set by the main process when started with SMOKE_TEST=1 (see docs/adr).
const showEngineSpike = location.hash === '#engine-spike'

function App(): React.JSX.Element {
  const [db, setDb] = useState<DbStatus | null>(null)

  useEffect(() => {
    window.api.getDbStatus().then(setDb)
  }, [])

  return (
    <main className="app">
      <h1 className="app__title">Chess Opening Trainer</h1>
      <p className="app__subtitle">Board coming soon.</p>
      <p className="app__status">
        {db === null
          ? 'Database: checking…'
          : db.ok
            ? `Database: OK (SQLite ${db.sqliteVersion}, launch #${db.launches})`
            : `Database: FAILED (${db.error})`}
      </p>
      {showEngineSpike && <EngineSpikePanel />}
    </main>
  )
}

export default App
