# Working on this repository

- Heavy checks run in GitHub Actions, not on a developer machine or agent session.
  Locally, only cheap checks on the files you touched (`bun test <file>`).
- One idea per commit, commit messages in English, pushed as you go.
- The required check is `ci-ok`. Details in `docs/CI.md`.
- A change that alters what the app draws is judged by the pictures in the
  "Previews" comment on the pull request. Update the docs in the same pull request.
- Merging to `main` publishes the live site, so merge only after the owner approves.
- Pictures shown as the app's result must come from the app itself (see
  `docs/RENDER.md`), never from an outside renderer or a drawing.
- 3D models and textures need a license that allows commercial use, listed in
  `public/render3d/CREDITS.md`.
