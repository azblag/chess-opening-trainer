# Contributing

## Branches and pull requests

- `main` is always releasable. Don't commit to it directly.
- Create one branch per task, named after the commit type, for example `feat/board-ui` or `chore/ci`.
- Open a pull request, wait for CI to pass, then **squash-merge**.

## Commit messages

This repo uses [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<optional scope>): <short summary in the imperative>
```

Common types:

| Type       | Use for                                |
| ---------- | -------------------------------------- |
| `feat`     | a new user-facing feature              |
| `fix`      | a bug fix                              |
| `refactor` | a code change with no behaviour change |
| `test`     | adding or fixing tests                 |
| `docs`     | documentation only                     |
| `chore`    | tooling, dependencies, config          |
| `ci`       | GitHub Actions workflows               |

Examples:

```
feat(drill): reject off-book moves and let the user retry
fix(engine): restart Stockfish after a worker crash
chore: scaffold electron-vite with React and TypeScript
```

The squash-merge commit title on `main` should follow the same format.

## Before pushing

```bash
npm test
npm run test:e2e   # builds the app, then runs the Playwright tests
npm run lint
npm run typecheck
npm run format
```

## Troubleshooting

- **PowerShell says "running scripts is disabled on this system"** when you run `npm`. Windows blocks PowerShell scripts by default, and `npm` is one. Either run `npm.cmd` instead (`npm.cmd run dev`), or allow local scripts for your user once:

  ```powershell
  Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
  ```

- **`npm ci` fails compiling better-sqlite3** (for example "The Windows SDK version … was not found"). The compile isn't needed, because the package ships prebuilt binaries. Install without scripts, then run the project's own setup:

  ```bash
  npm ci --ignore-scripts
  npm run postinstall
  ```

- **Every test fails with "Cannot read properties of undefined (reading 'config')"** on Windows. The terminal's working directory starts with a lowercase drive letter (`c:\...`), which makes Vitest load itself twice. Open the terminal at the `C:\...` path (`cd C:\Users\...`) and run the tests again.
