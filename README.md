# Creator Hub Archive

An archive of the source recovered from the Roblox **Creator Hub** web application (`https://create.roblox.com`) — a Next.js (Pages Router) / React / TypeScript front end — reconstructed from publicly served JavaScript bundles and their source maps (until source map publishing was made private; see [Archive status](#archive-status-and-history)).

> **⚠️ Archiver discontinued.** On 27/12/2026 @ 20:35 GMT the archiver ceased operations. Roblox made source map publishing private, so the code can no longer be recovered and this archive will no longer be updated. The latest snapshot is the final one.

> **This is a read-only archive, not a buildable project.** There is no `package.json`, lockfile or build configuration, so you cannot `npm install` or run it. It exists for reference, research and diffing between Creator Hub releases.

## Disclaimer

All code and assets are the property of Roblox Corporation and their respective authors/third‑party licensors. This repository is not affiliated with or endorsed by Roblox. It is provided for archival and educational purposes only. Third‑party packages under `links/` retain their original licenses.

## Repository layout

| Path | Description |
| --- | --- |
| `apps/` | The Next.js application itself (see below). |
| `packages/` | First-party shared workspace packages (analytics, auth, core utilities, etc.). |
| `links/` | Third‑party npm dependencies (e.g. `@mui`, `@radix-ui`, `@sentry`, `@stripe`, `@tanstack`, `@opentelemetry`, `clsx`, `dompurify`, …) recovered from the bundles, laid out by package name. |
| `archiver_cache_271220262343/` | Raw archiver cache: the downloaded page HTML (per route, e.g. `create.roblox.com/dashboard`, `404`, `500`, `hire`, `inspire`) and static assets (`assets.create.roblox.com/<hash>/_next/static/...`), plus `hashes.json` mapping cache paths to content hashes. |
| `buildId` | The Next.js `buildId` of the archived deployment. |

### `apps/`

The single app contains:

- `pages/` – Next.js routes: `index`, `landing`, `creator`, `creator-programs`, `rewards`, `roadmap`, `inspire`, `data-collection`, `unsubscribe`, `maintenance`, `unsupported-browser`, `error`, `404`, `500`, `_app`, and the directories `dashboard/`, `explore/`, `hire/`, `settings/`, `updates/`.
- `modules/` – Feature modules (one folder per product area), such as `analytics-home-page`, `ai-chat`, `analytics-assistant`, `asset-creation`, `audio-distribution`, `authentication`, `affiliate-program`, `bonus-promotions`, `cloud-services`, `commerce`, `compute-functions`, `creations`, `creator-hub-layout`, `creator-rewards-landing`, `creator-settings`, `creator-wallets`, and more.
- `configs/`, `generated/`, `styles/`, `public/` – Configuration, generated code, CSS/CSS modules and static assets.
- `instrumentation-client.js` – Client-side instrumentation (Sentry/telemetry bootstrap).

### `packages/`

Shared libraries consumed by the app, each generally containing `src/` (and sometimes `dist/`). Examples:

- **Analytics:** `analytics-ui`, `analytics-query-gateway-helpers`, `creator-analytics`, `creator-hub-analytics-config`, `date-range-picker`
- **Platform/core:** `core` (array, cookies, csv, dateTime, debounce, pagination, …), `env-utils`, `flags`, `intl`, `polyfills`, `react-utilities`
- **Auth & account:** `auth`, `settings`, `group-management`, `creator-wallets`, `creator-publishing`
- **UI/UX:** `creator-hub-navigation`, `creator-hub-search`, `creator-hub-history`, `creator-hub-error`, `cookie-banner`, `footer-modals`, `dev-toolbar`, `barista-pages`
- **Telemetry:** `sentry`, `unified-logger`, `web-vitals`, `event-stream`
- **Studio & AI:** `studio`, `studio-webview`, `conv-ai-provider`, `knowledge-feed`
- **Misc:** `signalr-userhub-client`, `wasm-hash`, `ownership-watermark`

## Technology overview

Based on the recovered sources, Creator Hub uses:

- Next.js (Pages Router) with React and TypeScript (`.ts`/`.tsx`, plus compiled `.js`/`.mjs`/`.cjs`)
- UI: MUI, Emotion, Radix UI, dnd-kit, Floating UI, Monaco editor
- Data/forms: TanStack Query, React Hook Form
- Observability: Sentry, OpenTelemetry, Vercel Analytics
- Payments/finance integrations: Stripe, Airwallex, Taxbit
- AI: Vercel AI SDK (`@ai-sdk`)
- Real-time: SignalR

## Working with the archive

Browse and search with normal tools, e.g.:

```sh
# find a feature module
ls apps/modules

# search all first-party source
grep -rn "useCreatorAnalytics" apps packages

# check the archived build
cat buildId
```

Notes:

- Files in `archiver_cache_*/` are cached HTTP responses named by hash; many `.cache` entries are source maps (`*.js.map`) from which the sources in `apps/`, `packages/` and `links/` were extracted.
- File names such as `... (css module)` and `... [client] ...` are artifacts of bundler module identifiers preserved by the extraction process.
- Because sources come from bundles, comments, tests, and some files (env/config, server-only code) are absent; imports of workspace packages may not resolve locally.

## Archive status and history

The archiver is **no longer active**. It stopped on 27/12/2026 @ 20:35 GMT after source maps were made private, which removed the only means of reconstructing the source. No further snapshots will be added.

Each snapshot is a single commit produced by the archiver (e.g. `Archiver cache at 27-12-2026 @ 23:43 GMT`). The cache directory name encodes the capture date (`archiver_cache_DDMMYYYYHHMM`). To compare the snapshots that exist, diff commits and check `buildId`:

```sh
git log --oneline
git diff <old>..<new> --stat -- apps packages
```
