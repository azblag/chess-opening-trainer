import { useEffect, useState } from 'react'
import { runEngineSpike, type SpikeResult } from './engineSpike'

export function EngineSpikePanel(): React.JSX.Element {
  const [results, setResults] = useState<SpikeResult[] | null>(null)

  useEffect(() => {
    runEngineSpike().then(setResults)
  }, [])

  return (
    <section className="spike">
      <h2>Engine spike</h2>
      <p>crossOriginIsolated: {String(globalThis.crossOriginIsolated)}</p>
      {results === null ? (
        <p>Running…</p>
      ) : (
        <ul>
          {results.map((r) => (
            <li key={r.build}>
              <strong>{r.build}</strong>:{' '}
              {r.ok
                ? `bestmove ${r.bestmove}, load ${r.loadMs} ms, depth ${r.depth} in ${r.searchMs} ms, ${r.nps} nps`
                : `FAILED: ${r.error}`}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
