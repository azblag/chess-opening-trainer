import type { CuratedOpening } from './types'

export const frenchDefence: CuratedOpening = {
  id: 'french-defence',
  name: 'French Defence',
  color: 'black',
  eco: 'C00–C19',
  summary:
    'Black builds a pawn chain with ...e6 and ...d5, then attacks White’s centre with ...c5 and ...f6.',
  lines: [
    `1. e4 e6 2. d4 d5 3. Nc3 Nf6 {The Classical French: Black hits e4 again.}
     4. Bg5 Be7 5. e5 Nfd7 6. Bxe7 Qxe7 7. f4 O-O 8. Nf3 c5 {The typical French break: Black attacks the base of White's chain.}`,

    `1. e4 e6 2. d4 d5 3. Nc3 Nf6 4. e5 {The Steinitz Variation.} Nfd7
     5. f4 c5 6. Nf3 Nc6 7. Be3 a6 8. Qd2 b5 {Black expands on the queenside, where the pawn chain points.}`,

    `1. e4 e6 2. d4 d5 3. e5 {The Advance: White closes the centre.} c5 {At once against d4, the base of the chain.}
     4. c3 Nc6 5. Nf3 Qb6 {Piles up on d4 and b2.}
     6. a3 c4 {Gains queenside space and stops b4; the a3 pawn becomes a target.}
     7. Nbd2 Na5 {The knight heads for b3, a hole created by White's a3.}`,

    `1. e4 e6 2. d4 d5 3. Nd2 {The Tarrasch: the knight avoids a pin on c3.} Nf6
     4. e5 Nfd7 5. Bd3 c5 6. c3 Nc6 7. Ne2 cxd4 8. cxd4 f6 {The second break: Black attacks e5, and the f-file can open for the rook.}`,

    `1. e4 e6 2. d4 d5 3. exd5 exd5 {The Exchange Variation: symmetrical, with free development for both sides.}
     4. Bd3 Bd6 5. Nf3 Ne7 {On e7 the knight doesn't block the f-pawn and can come to f5 or g6.}
     6. O-O O-O`
  ]
}
