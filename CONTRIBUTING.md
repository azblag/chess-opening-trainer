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
npm run lint
npm run typecheck
npm run format
```
