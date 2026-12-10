import type { CuratedOpening } from './types'

export const englishOpening: CuratedOpening = {
  id: 'english-opening',
  name: 'English Opening',
  color: 'white',
  eco: 'A10–A39',
  summary:
    'A flank opening: control d5 with c4, Nc3 and a fianchettoed bishop on g2, and keep the centre flexible.',
  lines: [
    `1. c4 e5 {The Reversed Sicilian: White plays a Sicilian with an extra tempo.}
     2. Nc3 Nf6 3. g3 d5 4. cxd5 Nxd5 5. Bg2 {The fianchettoed bishop presses on d5 and the long diagonal.} Nb6
     6. Nf3 Nc6 7. O-O Be7
     8. d3 {Modest but flexible: White prepares a3 and b4 to expand on the queenside.}`,

    `1. c4 c5 {The Symmetrical English.} 2. Nc3 Nc6 3. g3 g6 4. Bg2 Bg7 5. Nf3 Nf6 6. O-O O-O
     7. d4 {Breaks the symmetry: White opens the centre while the g2 bishop is aimed down the long diagonal.} cxd4
     8. Nxd4 {Pressure on c6 and the long diagonal, with the knight in the centre.}`,

    `1. c4 Nf6 2. Nc3 e6 3. Nf3 Bb4 {Nimzo-Indian ideas: Black pins the knight that controls e4.}
     4. Qc2 {Avoids doubled pawns: White can recapture on c3 with the queen.} O-O
     5. a3 Bxc3 6. Qxc3 {White has the bishop pair; Black must make up for it with quick development.} b6
     7. e3 Bb7 8. Be2 d6 9. O-O {White's bishops will tell in the long run if the position opens.}`,

    `1. c4 Nf6 2. Nc3 g6 3. g3 Bg7 4. Bg2 O-O 5. Nf3 d6
     6. O-O {Black has a King's Indian set-up; White keeps d2-d4 in reserve and plays on the queenside.}`
  ]
}
