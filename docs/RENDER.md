# Realistic render

`/render` turns the plan into a top-down picture of one room, in the browser,
using the app's own plan data. An ordinary rasterized preview appears first and
the path tracer then refines it on the same canvas; it can be downloaded at any
point.

- Open it from the humanized 2D mode ("Render realista 3D"), which hands over the
  plan on screen, or directly: `/render?comodo=Sala`.
- Query parameters: `comodo` (room label), `largura` (px, default 1600), `amostras`
  (samples per pixel, default 128), `tempo` (stop after N seconds of tracing),
  `piso=planta` (use the plan's floor instead of wood), `modelo` (template id).
- From code: `renderRoom()` in `src/render3d/render.ts`. A script can also wait
  for `window.__render3d.status === 'done'` and read the canvas, as
  `tools/capture/capture.mjs` does.

## Parts (`src/render3d`)

| File | Job |
| --- | --- |
| `plan.ts` | reads the room, walls, openings and furniture from the plan |
| `staging.ts` | which real model and decoration stand for each catalog piece |
| `shell.ts` | floor, walls cut at 1.28 m, doors and windows |
| `scene.ts` | assembles models, daylight and camera |
| `preview.ts` | the instant rasterized frame |
| `render.ts` | path tracing, denoising and the model credit |

Only pieces listed in `staging.ts` are drawn; the page names any it had to leave
out. So far that covers the living room.

## Speed

Path tracing runs on the graphics card of whoever opens the page. GitHub's
standard runners have none, so the pull request preview is a smaller, noisier
draft of what a device with a GPU produces. Actions is there to test the app, not
to produce customers' pictures.

## Models

`tools/render3d/prepare_assets.py` downloads the source models and writes the web
versions to `public/render3d/models` (needs `bpy` from PyPI). Licenses are in
`public/render3d/CREDITS.md`; the credit line drawn on every picture comes from
there and must stay while those models are used.

## Path tracer

`three-gpu-pathtracer` is pinned to 0.0.28, the last release with the WebGL
renderer. Later releases only support WebGPU.
