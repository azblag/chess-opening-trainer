import type { CuratedOpening } from './types'

export const ruyLopez: CuratedOpening = {
  id: 'ruy-lopez',
  name: 'Ruy Lopez',
  color: 'white',
  eco: 'C60–C99',
  summary:
    'Pressure on the knight that guards e5, then a long manoeuvring game in which White slowly builds for d4.',
  lines: [
    `1. e4 e5 2. Nf3 Nc6 3. Bb5 {The Spanish bishop attacks the defender of e5. The threat is not immediate, but it never goes away.}
     a6 {The Morphy Defence: Black asks the bishop at once.}
     4. Ba4 {Keeps the pin-like pressure. Taking on c6 now wins nothing, since ...Qd4 would win the pawn back.} Nf6
     5. O-O {Castling first: e4 is defended indirectly, as ...Nxe4 runs into Re1 and d4.} Be7
     6. Re1 {Now e4 is truly protected, so Bxc6 and Nxe5 becomes a real threat.} b5
     7. Bb3 d6 8. c3 {The key move of the Closed Ruy: a retreat square on c2 for the bishop and support for d4.} O-O
     9. h3 {Stops ...Bg4 before White plays d4, so the f3 knight keeps defending the centre.}`,

    `1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 O-O
     8. c3 d5 {The Marshall Attack: Black gives a pawn for fast development and a kingside attack.}
     9. exd5 Nxd5 10. Nxe5 Nxe5 11. Rxe5 c6
     12. d4 {The main line: d4 frees the c1 bishop to help defend the kingside, where Black's attack is coming.}`,

    `1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6 {The Berlin Defence, the solid choice of world champions.}
     4. O-O Nxe4 5. d4 {Opens the centre while Black's king is still in it.} Nd6
     6. Bxc6 dxc6 7. dxe5 Nf5
     8. Qxd8+ Kxd8 {The Berlin endgame: Black has the bishop pair, White the better pawns and a kingside majority.}
     9. Nc3 {Develops and keeps the option of Rd1+ to harass the uncastled king.}`,

    `1. e4 e5 2. Nf3 Nc6 3. Bb5 Bc5 {The Classical Defence: active, but the bishop can be hit by c3 and d4.}
     4. O-O Nd4 5. Nxd4 Bxd4 6. c3 Bb6 7. d4 {White gains the centre with tempo on the bishop.} c6
     8. Ba4 {Keeps the bishop on the a4-e8 diagonal, where it stops ...d5 from coming easily.}`
  ]
}
