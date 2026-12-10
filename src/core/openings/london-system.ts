import type { CuratedOpening } from './types'

export const londonSystem: CuratedOpening = {
  id: 'london-system',
  name: 'London System',
  color: 'white',
  eco: 'D02, A46–A48',
  summary:
    'The same solid set-up against almost anything: d4, Bf4, e3, c3 and Nf3, with the dark-squared bishop out before the pawn chain closes it in.',
  lines: [
    `1. d4 d5 2. Bf4 {The bishop comes out before e3, which would shut it in.} Nf6
     3. e3 e6 4. Nf3 c5 5. c3 {A pyramid of pawns on c3, d4 and e3: hard to break, and the c1 bishop is already outside it.} Nc6
     6. Nbd2 Bd6 7. Bg3 {Keeps the bishop: taking on d6 would help Black's development.} O-O
     8. Bd3 {Aimed at h7, a typical London attacking diagonal.}`,

    `1. d4 Nf6 2. Bf4 g6 {A King's Indian set-up: Black will fianchetto and push ...e5 or ...c5 later.}
     3. e3 Bg7 4. Nf3 O-O 5. Be2 d6
     6. h3 {Gives the f4 bishop a home on h2 if ...Nh5 chases it.} Nbd7
     7. O-O {Solid and simple: White waits for ...e5 and answers it in the centre.}`,

    `1. d4 d5 2. Bf4 c5 {The most testing reply: Black hits d4 before White is set up.}
     3. e3 Nc6 4. c3 Qb6 {Attacks b2, which the bishop on f4 no longer guards.}
     5. Qb3 {Offers a queen trade that would straighten out Black's pawns but leave White comfortable.} c4
     6. Qc2 Bf5 7. Qc1 {An odd-looking retreat that keeps b2 guarded and the queen out of the bishop's reach.}`
  ]
}
