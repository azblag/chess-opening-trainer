import type { CuratedOpening } from './types'

export const sicilianDefence: CuratedOpening = {
  id: 'sicilian-defence',
  name: 'Sicilian Defence',
  color: 'black',
  eco: 'B20–B69',
  summary:
    'Black answers 1. e4 asymmetrically, trading a wing pawn for White’s centre pawn and playing for the half-open c-file.',
  lines: [
    `1. e4 c5 {Fights for d4 from the side. Black is ready to trade the c-pawn for White's d-pawn.}
     2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 {Hits e4 at once, so White must spend a move on Nc3.}
     5. Nc3 Nc6 {The Classical Sicilian: simple development, aiming at d4 and e5.}
     6. Bg5 {The Richter-Rauzer: White threatens to double Black's pawns with Bxf6.} e6
     7. Qd2 a6 8. O-O-O Bd7 {Opposite-side castling: both sides race to attack the other's king.}`,

    `1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 Nc6 6. Be2 e5 {The Boleslavsky idea: Black gives up the d5 square for active pieces and space.}
     7. Nb3 Be7 8. O-O O-O {Black's plan is ...Be6 and ...d5, freeing the position.}`,

    `1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 Nc6
     6. Bc4 {The Sozin bishop aims at f7 and e6.} Qb6 {Hits the knight on d4 and b2 before White is coordinated.}
     7. Nb3 e6 8. O-O Be7 {Black blunts the c4 bishop and can follow with ...a6 and ...Qc7.}`,

    `1. e4 c5 2. Nc3 {The Closed Sicilian: White skips d4 and plays on the kingside.} Nc6
     3. g3 g6 4. Bg2 Bg7 5. d3 d6 {Black mirrors White's set-up and keeps ...e5 or ...Rb8 and ...b5 in reserve.}`,

    `1. e4 c5 2. c3 {The Alapin: White prepares d4 to keep a full pawn centre.} Nf6
     3. e5 Nd5 4. d4 cxd4 5. Nf3 Nc6 6. cxd4 d6 {Black challenges the e5 pawn at once, before White can support it.}`
  ]
}
