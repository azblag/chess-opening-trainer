import type { CuratedOpening } from './types'

export const slavDefence: CuratedOpening = {
  id: 'slav-defence',
  name: 'Slav Defence',
  color: 'black',
  eco: 'D10–D19',
  summary: 'Black guards d5 with ...c6, keeping the c8 bishop free to develop to f5 before ...e6.',
  lines: [
    `1. d4 d5 2. c4 c6 {Holds d5 without blocking the c8 bishop.}
     3. Nf3 Nf6 4. Nc3 dxc4 {Now Black takes, with ...b5 to hold the pawn if White is slow.}
     5. a4 Bf5 {The point of the Slav: the bishop comes out before ...e6.}
     6. e3 e6 7. Bxc4 Bb4 8. O-O O-O {Black is solid, with ...Nbd7 and ...Qe7 to follow against e4.}`,

    `1. d4 d5 2. c4 c6 3. cxd5 {The Exchange Slav: symmetrical and slightly better for White, but very drawish.} cxd5
     4. Nc3 Nf6 5. Bf4 Nc6 6. e3 Bf5 {Black copies White, keeping the position level.}`,

    `1. d4 d5 2. c4 c6 3. Nc3 Nf6 4. e3 Bf5 5. cxd5 cxd5
     6. Qb3 {Attacks b7 now that the bishop has left c8.} Qb6 {Offers the trade: Black's pawn structure would be sound either way.}`,

    `1. d4 d5 2. c4 c6 3. Nf3 Nf6 4. e3 Bf5 5. Nc3 e6
     6. Nh4 {White chases the bishop to win the bishop pair.} Bg6 {Black lets it happen: after Nxg6 hxg6 the h-file is half-open for Black's rook.}`
  ]
}
