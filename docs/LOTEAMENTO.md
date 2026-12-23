# Land developments (`/loteamento`)

A page that shows one development as two sheets, laid out alike: a 2D line
drawing and a humanized 2D plan, seen straight from above. Both stand upright,
with the public road at the bottom and the square at the top, the way sellers
pass these around, with a title and names in boxes around the land. The app
draws both itself: the line drawing with its own pen, the humanized plan from
its own 3D models (cars, shop fronts and furniture, gatehouse, courts, deck,
playground, trees and palms). "3D" next to the humanized plan shows the
development in perspective, with houses on some lots.

There are two ways to lay the sheets out:

- "To scale" (the default): one metre is one metre everywhere, on one long,
  narrow page (1:500, smaller for very long lands), with the measures written
  beside what they measure and a scale bar. Where a lot is drawn large enough,
  it carries the measure of each side (front on the street, both sides, back)
  and its area. The number of lots, their size, the
  distance to the gatehouse and the total area come from the project; the length
  of the land follows from the area. Everything else takes a usual size (street
  6 m with 1 m sidewalks, shops 6 x 12 m, parking 2.5 x 5 m, courts 8 x 16 m on
  11 x 20 m of sand) and is marked with an asterisk, to be confirmed. The square
  takes what is left of the length: a walking loop with the playground, a gazebo
  and benches inside it, a pergola and picnic tables in its corners. No tree,
  palm or bush is drawn over a wall, a court, the deck, a parking bay or a path.
- "As in the art": a sheet like the one the client drew, with the long
  stretches made short so the whole land fits, and a note that it is not to
  scale. The lots are thin strips there, so one "standard lot" box draws a lot
  large with its four measures and its area.

- "Download picture" saves the sheet as a PNG; "PDF" saves it as a single page
  with the whole sheet on it (long and narrow to scale; A4 as in the art). In
  3D, the download holds the overview and four close-ups (1680 px).
- Every picture and PDF carries the preview mark "PRÉVIA · PLANTA VIVA", on
  screen too, and its file name ends in `-previa`. "No watermark" turns it off
  once the client has paid; it is back after a reload and on another project.
  The lot measures are written over the mark, so they stay sharp.
  With the mark, the PDF page is one picture, so the mark cannot be lifted off;
  without it, the letters and lines of the page to scale stay sharp at any zoom.
- In 3D: drag to turn, pinch or scroll to get closer. Five views: overview,
  entrance, leisure, lots and square. "See inside" takes the roofs off.

The layout is for a long, narrow development: the public road at one end, one
access street along the left, a narrower front with parking and a single row of
shops under a curved roof, a lawn and the gatehouse with its barrier, then a deck
with barbecue, two sand courts, one row of numbered lots and a square with a
playground at the far end. In 3D houses stand on a few lots when the lot is at
least 10 m wide and 18 m deep.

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
| `lib/loteamento/escala.ts` | where each thing goes to scale, and the usual sizes |
| `lib/loteamento/cartaz.ts` | where each thing goes on the sheets as in the art |
| `lib/loteamento/metros.ts` | the same development measured, for the 3D |
| `src/three/loteamento/escala.ts` | the humanized plan to scale, photographed in stretches |
| `src/three/loteamento/cartaz.ts` | the humanized plan as in the art and its top view |
| `src/three/loteamento/cena.ts` | the 3D scene to scale and its camera views |
| `components/loteamento/` | the page, the line drawings, the title, names and measures, the preview mark and the downloads |
