// Known traps and dubious replies the opponent can be made to play in a drill ("You
// choose"), each with how to punish it. A trap belongs to a position, not an opening:
// it's offered wherever a repertoire reaches `after` with the opponent to move.

export interface Trap {
  /** The moves before the trap, in SAN from the start. The opponent is then to move. */
  after: string
  /** The opponent's dubious move, in SAN. */
  reply: string
  name: string
  /** How to punish it. */
  note: string
}

export const traps: readonly Trap[] = [
  // ---- Against 1. e4 e5 2. Nf3 (Italian Game, Ruy Lopez) ----
  {
    after: 'e4 e5 Nf3',
    reply: 'f6',
    name: 'Damiano Defence',
    note: '3. Nxe5! fxe5? 4. Qh5+ wins: 4… g6 5. Qxe5+ forks king and rook, and 4… Ke7 5. Qxe5+ Kf7 6. Bc4+ hunts the king. If Black declines with 3… Qe7, 4. Nf3 Qxe4+ 5. Be2 leaves White well ahead in development.'
  },
  {
    after: 'e4 e5 Nf3',
    reply: 'd5',
    name: 'Elephant Gambit',
    note: '3. exd5 and Black has little for the pawn: 3… e4 4. Qe2 Nf6 5. d3 breaks up the e-pawn, and 3… Qxd5 4. Nc3 gains time on the queen.'
  },
  {
    after: 'e4 e5 Nf3 Nc6 Bc4',
    reply: 'Nd4',
    name: 'Blackburne Shilling Gambit',
    note: 'Don’t grab 4. Nxe5? Qg5!, when 5. Nxf7?? Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3# is the trap. Simply 4. Nxd4 exd4 5. O-O (or 5. c3): the knight has moved twice and White is well ahead in development.'
  },

  // ---- Queen's Gambit ----
  {
    after: 'd4 d5 c4',
    reply: 'Bf5',
    name: 'Baltic Defence',
    note: '3. cxd5 Bxb1 4. Qa4+! After 4… c6 5. dxc6 or 4… Qd7 5. Qxd7+, White takes back on b1 a clean pawn up.'
  },
  {
    after: 'd4 d5 c4 dxc4 Nf3',
    reply: 'b5',
    name: 'Holding the gambit pawn',
    note: '4. a4! c6 5. e3, then axb5 or b3: White hits the pawn chain from both sides and wins the pawn back with a lead in development and the better pawns.'
  },

  // ---- London System ----
  {
    after: 'd4 d5 Bf4',
    reply: 'e5',
    name: 'An early ...e5 gambit',
    note: 'Take it: 3. Bxe5. After 3… Nc6 4. Bg3 or 3… Nf6 4. Nf3, White is simply a pawn up with a solid position.'
  },
  {
    after: 'd4 Nf6 Bf4',
    reply: 'Nh5',
    name: 'Chasing the bishop',
    note: 'Keep the bishop with 3. Bd2 or 3. Be5, then use the time for e4: the knight on the rim is offside and has to come back.'
  },

  // ---- English Opening ----
  {
    after: 'c4',
    reply: 'd5',
    name: 'An early ...d5',
    note: '2. cxd5 Qxd5 3. Nc3 chases the queen. Take the centre with d4 and e4 while it moves again.'
  },
  {
    after: 'c4 Nf6 Nc3 e6 Nf3 Bb4 Qc2 O-O a3',
    reply: 'Be7',
    name: 'The bishop retreats',
    note: 'The bishop went to b4 and back for nothing: two tempi. Take the centre at once with e4 and d4.'
  },

  // ---- Sicilian Defence ----
  {
    after: 'e4 c5',
    reply: 'Bc4',
    name: 'Bowdler Attack',
    note: '2… e6! and … d5 hits the bishop with tempo: Black gets a free centre. Follow up with … Nc6 and … a6 and … b5 to chase the bishop further.'
  },
  {
    after: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6',
    reply: 'Nxc6',
    name: 'The early knight trade',
    note: '6… bxc6: the b-pawn heads for the centre, … e5 and … d5 follow, and the b-file opens for your rook.'
  },

  // ---- Caro-Kann ----
  {
    after: 'e4 c6',
    reply: 'Bc4',
    name: 'Bishop to c4',
    note: '2… d5! 3. exd5 cxd5 hits the bishop, and you have the centre with tempo. 3. Bb3 dxe4 just wins a pawn.'
  },
  {
    after: 'e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 e6',
    reply: 'c5',
    name: 'Releasing the tension',
    note: '6… b6! hits the base of the chain: after … bxc5 White’s d4 pawn is isolated and becomes a target.'
  },

  // ---- French Defence ----
  {
    after: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6',
    reply: 'Bd3',
    name: 'Milner-Barry Gambit',
    note: 'Don’t take twice: 6… cxd4 7. cxd4 Nxd4? 8. Nxd4 Qxd4?? 9. Bb5+ uncovers the queen on d1 and wins yours. Play 7… Bd7 first, then take on d4 safely.'
  },
  {
    after: 'e4 e6 d4 d5 e5 c5',
    reply: 'dxc5',
    name: 'Giving up the centre',
    note: '4… Nc6 and … Bxc5: you win the pawn back with fast development, and White’s e5 pawn has lost its support.'
  },

  // ---- Queen's Gambit Declined ----
  {
    after: 'd4 d5 c4 e6 Nc3 Nf6',
    reply: 'e4',
    name: 'A premature e4',
    note: 'Take it: 4… dxe4. White has no real compensation; develop with … Bb4 and castle, and keep the pawn.'
  },
  {
    after: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7',
    reply: 'Bxf6',
    name: 'Giving up the bishop',
    note: '5… Bxf6: you get the two bishops for free. Keep the centre solid with … c6 and … O-O, and the dark-squared bishop eyes d4.'
  },

  // ---- Slav Defence ----
  {
    after: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4',
    reply: 'e4',
    name: 'Gambiting the centre',
    note: '5… b5! keeps the pawn. After 6. e5 Nd5 the knight is excellent, and White still has to prove the gambit.'
  },

  // ---- King's Indian ----
  {
    after: 'd4 Nf6',
    reply: 'g4',
    name: 'Gibbins-Weidenhagen Gambit',
    note: '2… Nxg4: take the pawn. After 3. e4 d6 4. Be2 Nf6 White has nothing for it.'
  },
  {
    after: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6',
    reply: 'e5',
    name: 'A premature e5',
    note: '5… dxe5 6. dxe5 Qxd1+ 7. Kxd1 Ng4!: the e5 pawn falls, and White’s king has lost the right to castle (8. f4? Nf2+ forks king and rook).'
  }
]

/** The traps for the position after `sans` (the moves from the start). */
export function trapsAt(sans: readonly string[]): Trap[] {
  const key = sans.join(' ')
  return traps.filter((t) => t.after === key)
}
