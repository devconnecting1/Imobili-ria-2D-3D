# Land developments (`/loteamento`)

A page that shows one development twice: as a line drawing (before) and as a
humanized 2D plan (after), seen straight from above, with a switch to 3D. Both
"after" views are drawn by the app itself with its own models: the ready-made
houses from `docs/TEMPLATES.md` (walls, doors, windows, furniture and floors),
its furniture outdoors, its shopfronts, plus outdoor models made in code
(streets, walls, gatehouse, courts, playground, trees, palms, cars).

- The humanized plan has the roofs off, so rooms and furniture show. It is cut
  into three rows of the same length, never through a lot, so that a long land
  stays readable. A small map of the whole land comes first, and each row has a
  heading with its part number and what is in it.
  Names of the areas and the lot sizes are written over it. Each shop shows its
  own floor, furniture and awning, and the gatehouse its desk.
- In 3D: drag to turn, pinch or scroll to get closer. Five views: overview,
  entrance, leisure, lots and square. "See inside" takes the roofs off.
- "Download picture" saves a PNG with the drawing and what "after" shows: the
  humanized plan (2400 px wide) or the 3D overview and four close-ups (1680 px).
  With only "before" or "after" on screen, the picture holds just that.

The layout is for a long, narrow development: the public road at one end, one
access street along one side, parking and shops up to the gatehouse, a deck and
sand courts, one row of numbered lots and a square at the far end. The drawing is
not to scale. In 3D lots keep their real width and depth, and houses stand on a
few of them when the lot is at least 10 m wide and 18 m deep.

## Someone's own project

It is a template: the list of ready-made plans has a "Loteamento" card that
opens this page with a made-up example. "Edit" changes the name, the number and
size of the lots, the gatehouse distance and the area, and "Copy link" gives an
address that opens that project. The code holds only the example. A real project
lives in the address, after `#`, which the browser never sends to the server. Do
not add a client's data to the repository.

```
/loteamento#nome=...&local=...&entrada=...&lotes=28&frente=10&prof=25&guarita=100&area=16000
```

| Key | Meaning |
| --- | --- |
| `nome` | name of the development; without it the example is shown |
| `local` | place |
| `entrada` | the public road at the entrance |
| `lotes` | how many lots, numbered from 01 (1 to 100) |
| `frente`, `prof` | lot width and depth in metres |
| `guarita` | metres from the road to the gatehouse |
| `area` | total land area in square metres |

Another layout needs its own drawing next to this one.

## Code

| File | What |
| --- | --- |
| `lib/loteamento/linear.ts` | the data and the positions on the drawing |
| `lib/loteamento/metros.ts` | the same development in metres |
| `src/three/loteamento/` | the 3D scene, its models and camera views |
| `components/loteamento/` | the page, the drawing and the downloaded picture |
