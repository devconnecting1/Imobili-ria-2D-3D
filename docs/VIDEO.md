# Video of the 3D model

The 3D view has a button that films one whole turn around the plan and
downloads it, to be sent in a chat.

- 15 seconds at 30 frames a second, square: 1080 px, or 720 px where the device
  cannot encode the larger one. About 7 MB.
- It films the app's own scene and camera, so walls between the camera and the
  rooms are hidden as they are on screen. The turn starts from the side on
  screen and keeps its tilt, within 30° to 55° from above, and stands far enough
  for the whole plan to stay in the picture (`lib/video/orbit.ts`).
- The preview mark is on every video until "record without the mark" is chosen,
  which is for after the client has paid.
- MP4 (H.264) is encoded frame by frame, so a slower device only takes longer.
  Browsers that cannot do that record the view while it plays; if such a browser
  only writes WebM, the screen says so.
- `?modelo=<id>` on the address opens a ready-made plan straight in 3D
  (`lib/templates`), for example `?modelo=apto-3q-suite-99`.

`node scripts/video-e2e.mjs` (after `bun run build`) records one in a real
browser and checks the file.
