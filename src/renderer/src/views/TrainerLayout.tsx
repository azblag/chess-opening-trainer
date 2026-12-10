/** The board in the middle, an optional eval bar beside it, and the side panel. */
export function TrainerLayout({
  board,
  evalBar,
  panel
}: {
  board: React.ReactNode
  evalBar: React.ReactNode | null
  panel: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="trainer">
      <main className="trainer__stage">
        <div className={evalBar ? 'board-row board-row--with-eval' : 'board-row'}>
          {evalBar}
          <div className="board-frame">{board}</div>
        </div>
      </main>
      <aside className="panel">{panel}</aside>
    </div>
  )
}
