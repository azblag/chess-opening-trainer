# UI polish checklist (task 19)

Run through this before a release. Each item says how it was last checked: by an end-to-end test (which runs in CI) or by eye in the built app. Checked on 2026-12-10, at 1280×800 and 1024×640.

## Engine-down banner

- [x] When the engine can't run, a banner across the top says what still works (book-only drills) and what's off (sparring, eval, review). _e2e: `judge.spec.ts`_
- [x] The banner has a Restart engine button, and the side panel's eval line just says there's no eval. _e2e + by eye_
- [x] Sparring is off at the end of a line while the engine is down. _e2e: `spar.spec.ts`_
- [x] The review says there's no review instead of showing a partial one. _unit: `useGameReview` states; by eye_

## Keyboard

- [x] ← and → step back and forward through the moves in drill, spar and free play; Home goes to the start, End back to the live position. _e2e: `browse.spec.ts`_
- [x] While looking back, the board is read-only and the move list says how to return. _e2e_
- [x] A new move (the bot's reply) returns to the live position. _by eye_
- [x] Clicking a move in the list shows the position after it. _e2e_
- [x] Arrow keys still move a focused slider and aren't taken by the move browser. _e2e_
- [x] Escape closes the promotion picker, the play-on popup, and a reviewed move on the board. _e2e: `spar.spec.ts`, `review.spec.ts`_
- [x] Enter starts a spar from the end of a line (the button has focus). _e2e: `spar.spec.ts`_
- [x] Every control shows a brass focus ring when reached by keyboard. _by eye_

## Empty and edge states

- [x] Home with no repertoires asks you to import one. _by eye_
- [x] Home with nothing due says so and names the next opening to start with. _e2e: `home.spec.ts`_
- [x] The drill tab with no repertoires offers to import a PGN file. _by eye_
- [x] An empty move list says how to start. _by eye_
- [x] A PGN with nothing to import explains why and creates nothing. _e2e: `import.spec.ts`_
- [x] A spar with no moves of yours says there's nothing to review. _unit_

## Motion

- [x] Pieces animate in 180 ms; feedback, the spar card, the review and the play-on popup ease in when they appear, in answer to a move or a click. Nothing moves on its own. _by eye_
- [x] With the OS set to reduce motion, the board and every animation and transition are instant. _by code: chessground animation off, and a `prefers-reduced-motion` rule_

## Spacing and layout

- [x] At 1024×640 the side panel fits everything after a spar with its review; the move list keeps some height and scrolls. _by eye_
- [x] Panel buttons wrap to a second row instead of breaking their labels. _by eye_
- [x] The panel scrolls as a last resort, so controls are never cut off. _by eye_
- [x] Clicks land on the right square after the layout shifts (the banner appearing, the eval bar toggled): the board re-measures itself. _e2e: the engine-down spar test failed without this_
