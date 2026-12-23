# Ready-made plans

Three apartments (`lib/templates/apartments.ts`) and three houses
(`lib/templates/houses.ts`). Each one only describes its rooms, openings and
furniture; `lib/templates/builder.ts` derives corners, walls, room areas and
floors from them.

- Rooms are rectilinear polygons in cm on the wall centre lines (x east, y
  south), so areas include half of each wall.
- An opening is placed by its centre on a wall; swing doors name the hinge side
  and the side they open into.
- Furniture is placed by its centre and the side its front faces.
- Card pictures are not files: the browser draws each plan's 3D model when the
  list opens (`components/blueprint3d/useTemplateThumbnails.ts`), so a new or
  changed plan needs no image.

`bun test lib/apartment-templates.test.ts` checks that openings sit on walls,
nothing overlaps a wall, a door swing or another piece, and the editor finds
exactly the listed rooms.

`bun test src/three/topdown_fit.test.ts` checks that nothing is drawn outside
the walls: the humanized camera has no perspective, every piece's real geometry
stays in its room there and in the 3D model, and no door swings out of the house.

Land developments are a template of another kind, with their own page and their
data in the address: see `docs/LOTEAMENTO.md`.
