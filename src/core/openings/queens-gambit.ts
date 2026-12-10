import type { CuratedOpening } from './types'

export const queensGambit: CuratedOpening = {
  id: 'queens-gambit',
  name: "Queen's Gambit",
  color: 'white',
  eco: 'D06–D69',
  summary:
    'White offers the c-pawn to pull Black’s d-pawn away from the centre, then plays for central control and queenside pressure.',
  lines: [
    `1. d4 d5 2. c4 {The gambit: if Black takes, White can usually win the pawn back while taking the centre with e4.}
     e6 {The Queen's Gambit Declined: solid, but it shuts in Black's light-squared bishop.}
     3. Nc3 Nf6 4. Bg5 {Pins the knight that defends d5, adding pressure on the centre.} Be7
     5. e3 O-O 6. Nf3 h6 7. Bh4 b6 {The Tartakower Variation: the bishop will go to b7 to fight for the long diagonal.}
     8. cxd5 Nxd5 9. Bxe7 Qxe7 10. Nxd5 exd5
     11. Rc1 {Pressure down the half-open c-file against c7 and the hanging pawns Black may get after ...c5.}`,

    `1. d4 d5 2. c4 dxc4 {The Queen's Gambit Accepted: Black gives up the centre for free development.}
     3. Nf3 {Stops ...e5 before taking the pawn back.} Nf6 4. e3 e6 5. Bxc4 c5
     6. O-O a6 7. Qe2 {Prepares Rd1, so the d-file opens in White's favour after dxc5.} b5
     8. Bb3 Bb7 9. Rd1 {The rook lines up with Black's queen; d5 is in the air.}`,

    `1. d4 d5 2. c4 c6 {The Slav: Black guards d5 and keeps the c8 bishop free to come out.}
     3. Nf3 Nf6 4. Nc3 dxc4 5. a4 {Stops ...b5, which would hold on to the pawn.} Bf5
     6. e3 e6 7. Bxc4 Bb4 8. O-O O-O
     9. Qe2 {Prepares e4, the central break White plays for in this line.}`,

    `1. d4 d5 2. c4 e5 {The Albin Countergambit: Black gives a pawn for a cramping d4-pawn.}
     3. dxe5 d4 4. Nf3 {Guards the e5 pawn and develops.} Nc6
     5. g3 {The bishop belongs on g2, where it hits the long diagonal and b7.} Be6
     6. Nbd2 Qd7 7. Bg2 {The g2 bishop eyes b7 and the long diagonal, where Black's king goes after ...O-O-O.}`
  ]
}
