# Releasing

Releases are built and published by GitHub Actions when a version tag is pushed. Nothing is built or uploaded by hand.

## Steps

1. On a branch, set the new version without tagging:

   ```bash
   npm version 1.0.0 --no-git-tag-version
   ```

   Open a pull request. Because it changes `package.json`, the **Package** workflow builds and smoke-tests the installers on Windows, macOS and Linux. Merge it when CI is green.

2. Tag the merge commit on `main` and push the tag:

   ```bash
   git checkout main && git pull
   git tag v1.0.0
   git push origin v1.0.0
   ```

3. The **Release** workflow then:
   - checks that the tag matches the version in `package.json` (a mismatch stops it before anything is built)
   - runs the Package workflow: installers for all three systems, each launched in smoke-test mode (database and engine must work)
   - publishes a GitHub Release for the tag with the installers, `SHA256SUMS.txt`, the notes from [release-notes.md](release-notes.md) and the changes since the last release

## What gets published

| System                 | File                                        |
| ---------------------- | ------------------------------------------- |
| Windows 10/11 (64-bit) | `chess-opening-trainer-<version>-setup.exe` |
| macOS, Apple silicon   | `chess-opening-trainer-<version>-arm64.dmg` |
| macOS, Intel           | `chess-opening-trainer-<version>-x64.dmg`   |
| Linux                  | `chess-opening-trainer-<version>.AppImage`  |
| Debian / Ubuntu        | `chess-opening-trainer_<version>_amd64.deb` |

The installers are unsigned (a non-goal in the spec); [release-notes.md](release-notes.md) tells users how to get past the warnings.

## If a release fails

Fix the problem on a branch and merge it. Then delete the tag and push it again, on the new commit:

```bash
git tag -d v1.0.0 && git push origin :refs/tags/v1.0.0
git tag v1.0.0 && git push origin v1.0.0
```

If a release was already created, delete it on GitHub first, or the next run will add files to it.
