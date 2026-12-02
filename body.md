Findings from a Renovate audit of all 127 public repos on 2026-12-01, with the owner-approved fixes.

## Changes to `default.json`
- **`rebaseWhen: "behind-base-branch"`.** The `merge-ready` rulesets require PRs to be up to date with the base branch. Renovate didn't rebase green PRs that fell behind, so native auto-merge waited indefinitely. Examples: philosophy-lab#29 (green and behind for 29 days), video-analysis-studio#28, native-whisperx#472, kirigami#110. `docs/trusted-auto-merge.md` already asks for "an up-to-date branch requirement and rebasing", so this makes the rebasing part explicit.
- **Toolchain majors no longer need Dashboard approval.** This covers GitHub Actions, mise, nvm, bun-version, pyenv and the runtime images: node, rust, python, bun, golang, temurin and deno. They still don't automerge, so an explicit owner merge stays required (owner decision 2026-12-01). Today 86 dashboards have majors waiting for approval that no one gives.
- **npm lookups for `@moritzbrantner/**` are off.** These packages are git-pinned and intentionally not published to npm, so the lookups only produced "Package lookup failures" warnings (moonlight, platform-packages, subtitle-merger, media-similarity, visual-analysis).
- **`moenarch-*` crates are grouped into one Cargo PR per repo.** They depend on each other, so moving them one at a time split the version graph (owner decision 2026-12-01; consumers move to caret ranges separately).

## Docs
- `docs/trusted-auto-merge.md` and DEP-015 now describe the toolchain-major exception and the rebasing.
- DEP-015 now says not to push commits to Renovate branches. Renovate stops managing a branch that someone else has edited. Today 8 PRs across 7 repos are frozen that way (dashboard section "PR Edited (Blocked)").

## Not changed
`platformAutomerge` stays `false` in the shared preset, per the per-repo graduation rule.

## Validation
`renovate-config-validator default.json` passes. oxfmt passes on the changed files; `main` already has unrelated format drift in 17 other files.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
