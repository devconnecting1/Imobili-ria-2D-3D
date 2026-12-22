# The header, the footer and using the app without internet

## Header and footer

The app is one column the height of the screen: header, view, footer. The page
never scrolls, and no panel or floating button sits over the header or footer.

- Header: tabs, the 2D/3D switch and the plan actions (on phones: switch and
  actions, plus the humanized button in 2D).
- Footer: on phones the tabs; on wider screens the open plan and, when there is
  no connection, a notice.

## Offline

`sw/service-worker.js` is the service worker. After `next build`,
`scripts/build-sw.mjs` writes it to `public/sw.js` with the list of every build
file and public file (except `public/assets/`, which the app does not show).

- The first visit saves all of them, then the app says it is ready. After that
  it opens and works without a connection, including the ready-made plans, the
  project's own furniture, doors and windows, PDF export and the plans saved in
  the browser.
- Pages come from the network when there is one, so a new version shows up on
  the next visit. A tab already open is offered an update button; it never
  reloads by itself.
- Things from other servers (catalog items and their pictures, the older wall
  textures) are saved only after they have been used once online. The two wall
  textures every plan uses are saved on the first visit, if their server answers.

`scripts/offline-e2e.mjs` (the `offline` job in CI) builds the site, visits it,
stops the server and uses it again on a phone and a desktop window.
