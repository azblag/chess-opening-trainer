import type { CuratedOpening } from './types'

export const queensGambitDeclined: CuratedOpening = {
  id: 'queens-gambit-declined',
  name: "Queen's Gambit Declined",
  color: 'black',
  eco: 'D30–D69, E01–E09',
  summary:
    'Black holds d5 with ...e6, develops solidly and frees the position with ...c5 or ...dxc4 at the right moment.',
  lines: [
    `1. d4 d5 2. c4 e6 {Keeps a pawn on d5: the most classical answer to the gambit.}
     3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 h6 {Asks the bishop where it is going before deciding on a plan.}
     7. Bh4 b6 {The Tartakower: the bishop goes to b7, and ...c5 later frees Black's game.}`,

    `1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. cxd5 {The Exchange Variation: White fixes Black's pawns and prepares the minority attack with b4-b5.}
     exd5 5. Bg5 c6 {The c6 pawn will meet b5 and keeps the queenside solid.}
     6. e3 Be7 7. Bd3 Nbd7 8. Qc2 O-O {Black's counterplay is on the kingside, with ...Re8, ...Nf8 and ...Ne4.}`,

    `1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Nf3 Be7 5. Bf4 {A modern alternative to Bg5.} O-O
     6. e3 c5 {Strikes at once; after dxc5 Black recaptures with the bishop and is well developed.}
     7. dxc5 Bxc5`,

    `1. d4 d5 2. c4 e6 3. Nf3 Nf6 4. g3 {The Catalan: the g2 bishop presses on d5 and the long diagonal.}
     Be7 5. Bg2 O-O 6. O-O dxc4 {Black takes the pawn and makes White work to get it back.}
     7. Qc2 a6 8. Qxc4 b5 9. Qc2 Bb7 {The bishop contests the long diagonal, the key to the Catalan.}`,

    `1. d4 d5 2. Nf3 Nf6 3. Bf4 {The London System.} e6 4. e3 c5 {Black meets the London with a quick ...c5.}
     5. c3 Nc6 {Development first; ...Bd6 will challenge White's best bishop.}`
  ]
}
