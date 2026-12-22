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
- Card pictures are `public/images/templates/<id>.jpg`, made from the app's own
  humanized PNG export (the Previews comment on a pull request).

`bun test lib/apartment-templates.test.ts` checks that openings sit on walls,
nothing overlaps a wall, a door swing or another piece, and the editor finds
exactly the listed rooms.
