# GitHub Actions

| Workflow | When | What |
| --- | --- | --- |
| `ci.yml` | pull requests, `main` | lint, type check, tests, production build, offline use and the `/loteamento` page in a browser; `ci-ok` sums them up |
| `actionlint.yml` | workflow changes | lints the workflows |

Require only `ci-ok` on `main` (repository Settings → Branches), so adding or
renaming a job never needs a settings change.

No workflow generates pictures: what a change looks like is checked on the site
itself, in the Vercel preview of its branch.

Deploys are done by Vercel's Git integration, not by these workflows.
