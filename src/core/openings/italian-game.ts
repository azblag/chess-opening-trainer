import type { CuratedOpening } from './types'

export const italianGame: CuratedOpening = {
  id: 'italian-game',
  name: 'Italian Game',
  color: 'white',
  eco: 'C50–C55',
  summary:
    'Quick development aimed at f7, then a slow build-up with c3 and d3 before White opens the centre.',
  lines: [
    `1. e4 e5 2. Nf3 {Develops with a threat: the e5 pawn is attacked.} Nc6
     3. Bc4 {The Italian bishop eyes f7, the weakest square in Black's camp, guarded only by the king.}
     Bc5 {The Giuoco Piano. Black mirrors White and aims at f2.}
     4. c3 {Prepares d4 and gives the bishop a safe retreat on c2 later.} Nf6
     5. d3 {The quiet Giuoco Pianissimo: White guards e4 and builds up before opening the centre.} d6
     6. O-O O-O 7. Re1 {Backs up e4 and prepares Nbd2-f1-g3, a classic knight route in this system.} a6
     8. Bb3 {Steps back before ...b5 or ...d5 can hit the bishop with tempo.} Ba7
     9. h3 {Rules out ...Bg4, which would pin the f3 knight to the queen.}`,

    `1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 {The Two Knights Defence. Black counterattacks e4 instead of copying White.}
     4. d3 {Calmly guards e4 and steers clear of the sharp 4. Ng5 lines.} Be7
     5. O-O O-O 6. Re1 d6
     7. c3 {The same set-up as in the Giuoco Pianissimo: c3, d3 and Re1, with d4 to come.}`,

    `1. e4 e5 2. Nf3 Nc6 3. Bc4 Be7 {The Hungarian Defence: solid, but passive. With the bishop on e7 there is no pressure on d4.}
     4. d4 {So White takes the centre at once.} d6
     5. d5 {Gains space and drives the knight back.} Nb8
     6. Bd3 {Clears c4 for the pawn; the bishop has nothing to bite on against the e5-d6 chain.} Nf6
     7. c4 {A wedge of pawns on c4, d5 and e4 gives White a lasting space advantage.}`,

    `1. e4 e5 2. Nf3 Nc6 3. Bc4 Be7 4. d4 exd4
     5. Nxd4 {White has a free hand in the centre and the easier development.} d6
     6. Nc3 Nf6 7. O-O {King safe, pieces out: White can aim for f4 or a kingside attack.}`
  ]
}
