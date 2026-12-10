# Chess Opening Trainer

[![CI](https://github.com/azblag/chess-opening-trainer/actions/workflows/ci.yml/badge.svg)](https://github.com/azblag/chess-opening-trainer/actions/workflows/ci.yml)

A desktop app for learning chess openings. Drill your repertoire move by move against a bot that plays the book replies, get corrected as you go, then keep playing the position against Stockfish and review your mistakes.

> **Status:** early development. See the [spec](docs/specs/chess-opening-trainer-spec.md) for the plan.

## Features (planned for v1)

- Curated opening library plus PGN repertoire import
- Drill mode with spaced repetition (SM-2) that targets your weakest lines
- Off-book moves judged by Stockfish: "playable, not your line" vs. a refutation
- Spar mode against Stockfish at an adjustable Elo, then a post-game review
- Dark, board-centric UI

## Development

Requires Node.js 22 or newer.

```bash
npm install
npm run dev        # start the app with hot reload
npm test           # Vitest unit tests (npm run test:watch to watch)
npm run test:e2e   # builds the app and drives it with Playwright
npm run lint       # ESLint
npm run typecheck  # TypeScript
npm run format     # Prettier
```

### Build installers

```bash
npm run build:win
npm run build:mac
npm run build:linux
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the branch and commit conventions.

## License

[GPL-3.0-or-later](LICENSE). The app bundles chessground and Stockfish, which are GPL-3.0 licensed.
