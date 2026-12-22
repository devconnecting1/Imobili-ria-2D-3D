# GitHub Actions

| Workflow | When | What |
| --- | --- | --- |
| `ci.yml` | pull requests, `main` | lint, type check, tests, production build; `ci-ok` sums them up |
| `previews.yml` | pull requests that can change the app's pictures | builds base and change, captures every ready-made plan and the PDF, posts them on the pull request |
| `actionlint.yml` | workflow changes | lints the workflows |

Require only `ci-ok` on `main` (repository Settings → Branches), so adding or
renaming a job never needs a settings change.

The previews are not a gate. They run the pull request's code with a read-only
token; a second job, which runs none of it, pushes the pictures to the
`ci-previews` branch (that branch is rewritten each time and is not deployed)
and keeps one comment up to date. Pull requests from forks are skipped.

Deploys are done by Vercel's Git integration, not by these workflows.
