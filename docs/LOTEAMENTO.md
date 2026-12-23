# Land developments (`/loteamento`)

A page that shows one development as two sheets, laid out alike: a 2D line
drawing and a humanized 2D plan, seen straight from above. Both stand upright,
with the public road at the bottom and the square at the top, the way sellers
pass these around, with a title, names in boxes around the land and a note that
it is not to scale. The app draws both itself: the line drawing as SVG, the
humanized plan from its own 3D models (cars, shop fronts and furniture, gatehouse,
courts, deck, playground, trees and palms). "3D" next to the humanized plan shows
the development to scale, with houses on some lots.

- "Download picture" saves the sheet as a PNG (2080 x 3000); "PDF" saves it as
  a single A4 page with the whole sheet on it. In 3D, the download holds the
  overview and four close-ups (1680 px).
- In 3D: drag to turn, pinch or scroll to get closer. Five views: overview,
  entrance, leisure, lots and square. "See inside" takes the roofs off.

The layout is for a long, narrow development: the public road at one end, one
access street along the left, a narrower front with six parking spaces and a
single row of shops under a curved roof, a lawn and the gatehouse with its
barrier, then a deck with barbecue, two sand courts, one row of numbered lots and
a square with a playground at the far end. On the sheets the long stretches are
made short, so lots are thin strips; in 3D they keep their real width and depth,
and houses stand on a few of them when the lot is at least 10 m wide and 18 m
deep.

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
| `lib/loteamento/linear.ts` | the data and how it is kept in the link |
| `lib/loteamento/cartaz.ts` | where each thing goes on the sheets |
| `lib/loteamento/metros.ts` | the same development to scale, for the 3D |
| `src/three/loteamento/cartaz.ts` | the humanized plan's scene and its top view |
| `src/three/loteamento/cena.ts` | the 3D scene to scale and its camera views |
| `components/loteamento/` | the page, the line drawing, the title and names, and the downloads |
