# Kardex

A patient and bed status tracker for ICU doctors. Each patient is a card that
moves between tabs as their status changes. Kardex is an installable,
offline-capable PWA, designed mobile-first.

## Features

- **Consults**: incoming referrals. Swipe right to admit, swipe left to reject.
  Rejected consults collapse into an accordion at the bottom.
- **In-house**: patients in the unit, sorted by bed. Cards show the days in
  ICU, a planned discharge flag, free-text patient info and a task list. A
  collapsible bed map at the top jumps to any bed. Swipe right to discharge.
- **Discharged**: final disposition (stepped down, transferred, death). Swipe
  left to readmit, swipe right to delete.
- **Overview**: the bed equation (in-house − planned discharges + consults),
  a bed map, and every outstanding task with a link to its card.
- **Quick transfer**: move cards to another device with a QR code. Data is
  end-to-end encrypted and expires after 10 minutes.

Flow actions show an undo toast. Patient data stays on the device in
IndexedDB and leaves it only through quick transfer.

## Getting started

Requires [Bun](https://bun.sh).

```sh
bun install
bun run dev      # dev server on all interfaces
bun run build    # type-check and production build to dist/
bun run preview  # serve the production build
bun run lint     # ESLint + Prettier
```

### Configuration

| Variable                | Purpose                                                                        |
| ----------------------- | ------------------------------------------------------------------------------ |
| `VITE_TRANSFER_API_URL` | Base URL of the quick transfer service. Quick transfer is disabled when unset. |

In development, `/transfer` is proxied to `http://localhost:3000`, so
`VITE_TRANSFER_API_URL=/transfer` uses a transfer service running locally.

The transfer service is a separate project. It stores a string with
`POST {base}` (returning `{ id, expiresAt }`) and returns it with
`GET {base}/{id}`.

### App icons

`public/logo.svg` is the source icon. After changing it, regenerate the PWA
icons:

```sh
bun run generate-pwa-assets
```

## Deployment

The build output in `dist/` is a static site. The host needs to:

- serve `index.html` for unknown paths (SPA routing);
- serve `index.html` and `sw.js` without caching;
- ideally return 404 for missing files under `/assets/`, rather than
  `index.html`.

The service worker rejects updates that would cache a broken page, but a
correctly configured host avoids those failed updates entirely.

Quick transfer and the QR scanner need HTTPS. Encryption is refused, and
nothing is uploaded, on insecure connections.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the project structure and
conventions.
