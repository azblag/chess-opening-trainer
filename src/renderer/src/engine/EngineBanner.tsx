import { useLayoutEffect } from 'react'
import { getEngine } from './engine'
import { useEngineState } from './useEngine'

/** Across the top of the app while the engine is down: what still works, and a retry. */
export function EngineBanner(): React.JSX.Element | null {
  const state = useEngineState()
  const shown = state === 'down'

  // The banner moves the board down (or back up). The board caches its position until the
  // window resizes, so say it did, or clicks would land on the wrong squares.
  useLayoutEffect(() => {
    window.dispatchEvent(new Event('resize'))
  }, [shown])

  if (!shown) return null
  return (
    <div className="engine-banner" role="alert">
      <p className="engine-banner__text">
        <strong>The engine stopped.</strong> Drills still check your moves against the book;
        sparring, the eval and the review are off until it runs again.
      </p>
      <button className="engine-banner__action" onClick={() => getEngine().restart()}>
        Restart engine
      </button>
    </div>
  )
}
