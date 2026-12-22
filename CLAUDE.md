# Working on this repository

- Heavy checks run in GitHub Actions, not on a developer machine or agent session.
  Locally, only cheap checks on the files you touched (`bun test <file>`).
- One idea per commit, commit messages in English, pushed as you go.
- The required check is `ci-ok`. Details in `docs/CI.md`.
- A change that alters what the app draws is judged on the site itself, in the
  branch's Vercel preview. GitHub Actions does not generate pictures. Update the
  docs in the same pull request.
- Merging to `main` publishes the live site, so merge only after the owner approves.
- Pictures shown as the app's result must come from the app itself, never from an
  outside renderer or a drawing.
- 3D models and textures need a license that allows commercial use.
- Ready-made plans: `docs/TEMPLATES.md`.
