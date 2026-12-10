import type { CuratedOpening } from './types'

export const kingsIndian: CuratedOpening = {
  id: 'kings-indian',
  name: "King's Indian Defence",
  color: 'black',
  eco: 'E60–E99',
  summary:
    'Black lets White build a big centre, then attacks it with ...e5 or ...c5 and often launches a kingside pawn storm.',
  lines: [
    `1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 {The bishop on the long diagonal will press on d4 and the queenside.}
     4. e4 d6 5. Nf3 O-O 6. Be2 e5 {The main break: Black stakes a claim in the centre.}
     7. O-O Nc6 8. d5 Ne7 {The Mar del Plata: White attacks on the queenside, Black with ...Nd7, ...f5 on the kingside.}`,

    `1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. f3 {The Sämisch: f3 rock-solidly guards e4 and prepares Be3 and Qd2.} O-O
     6. Be3 e5 7. d5 Nh5 {The knight eyes f4 and supports ...f5.}`,

    `1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. f4 {The Four Pawns Attack: maximum centre, but over-extended.} O-O
     6. Nf3 c5 {Black hits the centre before White completes development.}
     7. d5 e6 {Opens lines against the advanced d-pawn.}`,

    `1. d4 Nf6 2. c4 g6 3. Nf3 Bg7 4. g3 {The Fianchetto Variation: White's bishop on g2 meets Black's on g7.} O-O
     5. Bg2 d6 6. O-O Nbd7 7. Nc3 e5 {The usual break, with ...c6 and ...Re8 to follow.}`,

    `1. d4 Nf6 2. Bf4 {The London System.} g6 3. e3 Bg7 4. Nf3 O-O 5. Be2 d6 {Black prepares ...Nbd7 and ...e5, gaining time on the f4 bishop.}`
  ]
}
