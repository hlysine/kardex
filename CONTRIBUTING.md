# Contributing

## Tooling

- Bun, Vite, React 19 with the React Compiler, TypeScript (strict)
- TanStack Router (file-based routes), Jotai, zod
- Tailwind CSS 4 with DaisyUI 5, react-icons
- vite-plugin-pwa with a custom Workbox service worker

Run `bun run lint` and `bun run build` before committing. Prettier runs as an
ESLint rule, so lint failures include formatting.

## Project structure

```
src/
  model/        Pure data logic: no React, Jotai or browser storage
    card.ts       Card schema, types, labels, newCard()
    dates.ts      Calendar dates, ICU day counting, formatting
    sorting.ts    Per-tab sort orders, bed clash detection
    beds.ts       Bed map slots, bed equation
  state/        Application state (Jotai) and persistence
    store.ts      The single Jotai store
    cards.ts      Card atoms, per-tab derived atoms, mutations
    cardDb.ts     IndexedDB persistence and cross-tab sync
    cardActions.ts  Flow actions with undo toasts
    settings.ts   Settings in localStorage, useSetting(), capacity
    ui.ts         Clock, toast, card focus, dialog/accordion state
    pwa.ts        Service worker registration and update prompt
  routes/       Pages (TanStack Router file routes)
  components/   UI components
  utils/        Quick transfer, encryption, scrolling, small helpers
  sw.ts         Service worker
index.html      Includes the inline load-failure recovery script
```

Dependencies point one way: `routes` and `components` → `state` → `model`.
`model` imports nothing from the app.

## State

- All shared state lives in Jotai atoms in `src/state`. Don't add other
  global stores or React contexts.
- Components read atoms with `useAtomValue` / `useAtom`. Code outside React
  (actions, imports, timers) uses `store.get` / `store.set` from
  `state/store.ts`.
- Card mutations go through the functions in `state/cards.ts`. They update
  `cardsAtom` and queue the IndexedDB write; never write `cardsAtom` directly.
- Prefer derived atoms (`inhouseCardsAtom`, `openTaskCountAtom`, …) over
  filtering and sorting `cardsAtom` in components.
- Mutations that change a card's tab return the previous card. Wrap them in
  `cardActions.ts` to offer undo.

## Data model

- Persisted and imported data is always parsed with zod. Every field has a
  `.catch()` default, so old or partial data loads instead of failing.
  New fields must follow the same pattern.
- `updatedAt` must change on every edit: quick transfer merges by card ID and
  keeps the newest copy.
- `bedAssignedAt` decides bed clashes: the latest assignment keeps the bed and
  older cards in the same bed are flagged.
- Dates are local calendar dates (`YYYY-MM-DD`). The admission day is day 1.

## Privacy and security

- Patient data is stored only on the device (IndexedDB, plus settings in
  localStorage).
- Quick transfer must never upload plaintext. `utils/e2e.ts` encrypts with
  AES-GCM and throws before any request when Web Crypto is unavailable. Keep it
  that way.
- The decryption key travels only in the URL fragment (`#k=…`), which browsers
  don't send to servers. Don't move it into the path or query string, and
  don't log it.
- The QR scanner accepts transfer links from any origin, because the app may
  be hosted in several places. It ignores everything else.

## Offline and updates

- `src/sw.ts` precaches the build, including the QR decoder wasm. Assets the
  app needs offline must not be loaded from a CDN.
- The service worker rejects an update whose files look broken: HTML served
  for an asset, or an `index.html` from another build. The current version
  keeps running.
- Updates wait for the user to tap the update prompt (`registerType: 'prompt'`).
- The inline script in `index.html` recovers once from a failed app load.
  Keep it free of dependencies on the app bundle.

## UI conventions

- Mobile first. Touch targets are at least 32px tall, card header controls
  36px.
- Swipe direction follows tab order: swiping right moves a card towards the
  tab on its right (Consults → In-house → Discharged), and left goes back.
  Swipes don't start from a focused text field.
- Destructive or flow actions are undoable from the toast, or confirmed in a
  dialog when there is no undo.
- Dialogs change nothing until Save. For example, a new In-house card is only
  created when its bed dialog is saved.
- Use DaisyUI components and theme colours so both themes work. Check dark mode
  for any colour change.
- Only Overview and Settings have a header. Other tabs use `PageTitle` and pad
  for the status bar with `CardPage safeTop`.

## Code style

- Keep components small and colocate helpers with their only user. Move logic
  without UI into `model/` so it stays testable.
- The React Compiler handles memoisation, so don't add `useMemo`,
  `useCallback` or `memo` for performance unless a library needs stable
  references.
- Comments explain caveats and implicit assumptions, not what the code does or
  why it was written that way. Doc comments describe how to use an export.

## Routing

- Files in `src/routes` are routes. Files starting with `-` (e.g. `-tabs.ts`)
  are ignored by the router.
- `src/routeTree.gen.ts` is generated by the router plugin; don't edit it.
- While the dev server runs, the router plugin rewrites a route file that is
  briefly empty with a route stub. Edit route files with tools that write in
  place, rather than scripts that truncate them first.

## Testing

There is no automated test suite yet. Before merging UI changes, check on a
phone-sized viewport in both themes:

- adding, editing, swiping and undoing cards in each tab;
- bed number clashes and the bed map (row, scrub, pull-down, grid);
- Overview tasks and jumping to cards;
- data surviving a reload, and staying in sync between two open tabs;
- quick transfer and the QR scanner, when changing transfer code.
