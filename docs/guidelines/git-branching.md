# Git Branching and Pull Request Guidelines

Consult this checklist before starting any phase or feature, and again before reporting it as done.

## 1. One branch per phase or feature
- Every phase or feature of work starts on its own branch, created before any commit for that work.
- Name branches clearly as `phase-N-short-name` for phases (for example `phase-2-auth-users`) or `feature/short-name` for smaller features.

## 2. No commits directly on main
- `main` only changes through a pull request. Never commit to `main` directly.
- If commits land on `main` by mistake before they are pushed, move them onto the work branch and reset `main` to its last reviewed commit.

## 3. Pull request when the work is complete
- When the phase or feature is finished (build, lint, and all tests pass, and docs/PROGRESS.md is updated), push the branch and open a pull request from it into `main` on GitHub.
- Retain the pull request: do not merge or close it unless Erick explicitly confirms.

## 4. Reviewable pull requests
- A pull request is a series of small, meaningful, single-purpose Conventional Commits that tell a clean story (docs/STANDARDS.md section 5).
- The pull request description summarizes the scope, lists the commits, and records the verification results.

## Commit Checklist
- [ ] Work happens on a `phase-N-short-name` or `feature/short-name` branch, never on `main`.
- [ ] Each commit is one logical step and keeps build, lint, and tests green.
- [ ] A finished phase or feature has an open pull request into `main` that stays open until Erick confirms the merge.
