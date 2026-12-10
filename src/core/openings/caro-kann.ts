import type { CuratedOpening } from './types'

export const caroKann: CuratedOpening = {
  id: 'caro-kann',
  name: 'Caro-Kann Defence',
  color: 'black',
  eco: 'B10–B19',
  summary:
    'A solid answer to 1. e4: ...c6 supports ...d5, and the light-squared bishop comes out before ...e6 closes it in.',
  lines: [
    `1. e4 c6 2. d4 d5 {Black challenges e4 with the c-pawn already supporting d5.}
     3. Nc3 dxe4 4. Nxe4 Bf5 {The Classical: the bishop develops outside the pawn chain.}
     5. Ng3 Bg6 6. h4 h6 {Gives the bishop a retreat on h7, so h5 cannot trap it.}
     7. Nf3 Nd7 8. h5 Bh7 9. Bd3 Bxd3 10. Qxd3 e6 {A sound position: no bad bishop, a solid pawn chain, and ...Ngf6 and ...Be7 to come.}`,

    `1. e4 c6 2. d4 d5 3. e5 {The Advance: White gains space and blocks the centre.} Bf5
     4. Nf3 e6 5. Be2 c5 {Strikes at the base of the chain: the pawn on d4.}
     6. Be3 cxd4 7. Nxd4 Ne7 {The knight heads for c6, adding pressure to d4 and e5.}`,

    `1. e4 c6 2. d4 d5 3. exd5 cxd5 4. Bd3 {The Exchange Variation, aiming at h7.} Nc6
     5. c3 Nf6 6. Bf4 Bg4 {Develops actively before ...e6, as the Caro-Kann aims to.}
     7. Qb3 Qd7 {Guards b7 and keeps the queens on, with ...e6 and ...Bd6 to follow.}`,

    `1. e4 c6 2. d4 d5 3. exd5 cxd5 4. c4 {The Panov Attack: White accepts an isolated d-pawn in return for activity.} Nf6
     5. Nc3 e6 6. Nf3 Be7 {Black blockades and pressures the d4 pawn; in the long run it is a weakness.}`,

    `1. e4 c6 2. Nc3 d5 3. Nf3 {The Two Knights Variation.} Bg4
     4. h3 Bxf3 5. Qxf3 e6 {Black has given the bishop pair but has a sound centre and easy development.}`
  ]
}
