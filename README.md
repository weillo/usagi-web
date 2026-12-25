# Usagi — Web

A faithful web port of **Usagi** (org.draken.usagi), the free and open-source manga reader for Android, rebuilt as a SvelteKit app with **shadcn-svelte** (nova style, lucide icons, Tailwind CSS v4).

## Screens ported

| Android (Usagi) | Web route | Notes |
| --- | --- | --- |
| History | `/history` | day-grouped history, per-manga progress, Continue FAB |
| Favourites | `/favourites` | category tabs + counts, quick filters, sort dialog, category management |
| On device | `/local` | downloaded chapters, storage card |
| Explore | `/explore`, `/explore/[source]` | pinned sources, per-source catalog with filter sheet |
| Suggestions | `/suggestions` | tag filters + rating recommendations |
| Feed | `/feed` | updates grouped by day, unread tab, mark-all-read |
| Updated | `/updated` | library entries with newest chapter |
| Bookmarks | `/bookmarks` | saved pages, jump back to the exact page |
| More | `/more` | mirrors the app's overflow screen incl. incognito switch |
| DetailsActivity | `/manga/[id]` | backdrop, info table, tags, tracking services, related manga, chapters & pages bottom sheet, favourite-categories dialog, per-chapter download + mark-previous-read |
| ReaderActivity | `/reader/[mangaId]/[chapterId]` | LTR/RTL pager, vertical & webtoon modes, tap zones, page slider, bookmarks, brightness dimming, settings sheet, keyboard nav |
| Search | `/search` + Command palette | local + per-source results, tags |
| Downloads | `/downloads` | live queue simulation (pause/resume/remove) |
| Statistics | `/stats` | totals, 14-day bar chart, per-manga breakdown |
| Settings | `/settings/*` | Appearance, Reader, Downloads, Tracking, Data & backups (JSON export), About |

Domain model mirrors the Android entities (`MangaEntity`, `ChapterEntity`, `FavouriteCategory`) in `src/lib/data/types.ts`; the navigation set mirrors `core/prefs/NavItem.kt` in `src/lib/data/nav.svelte.ts`.

## Architecture: Node.js parser backend

All content fetching and parsing runs **server-side** in `server/` (Express + TypeScript). The frontend is a static SPA that only calls the backend REST API — no browser-side parser execution, no CORS issues for external sites.

```
Frontend (this app) → REST API → Parser Registry → Source Parsers → External Websites
```

Ported parsers (from the tsuki/Kotatsu "uma" dump, GPL-3.0): **MangaDex, MangaPill, Asura Scans, Kagane, DoujinDesu, Komiku, OmegaScans** (Kagane is currently Cloudflare-blocked for server IPs and reports that honestly). 192 more parsers are inventoried in `server/PARSER-INVENTORY.md`; new ports are auto-registered by dropping a file into `server/src/parsers/`.

## Data & persistence

Library state (favourites, history, bookmarks, settings) persists to `localStorage` (`usagi-web-state-v1`); incognito mode pauses history exactly like the original. Fetched manga/chapter summaries are cached in `localStorage` (`usagi-web-plugin-*`) so library views survive reloads.

## Stack

Frontend: SvelteKit (Svelte 5 runes) + TypeScript · shadcn-svelte `nova` style · Tailwind CSS v4 · mode-watcher · svelte-sonner · bits-ui

Backend (`server/`): Node.js + Express + TypeScript · cheerio (HTML parsing) · sharp (image processing)

## Run

```bash
# terminal 1 — parser backend
npm --prefix server install
npm --prefix server run dev      # http://localhost:3001

# terminal 2 — frontend
npm install
npm run dev          # http://localhost:5173
npm run build        # portable static site in build/ (SPA fallback)
npm run preview
```

Set `VITE_API_BASE` (see `.env.example`) if the backend is not at `http://localhost:3001`.
See `server/README.md` for the API reference and security model.

> Note: this project uses SvelteKit 3, where `$lib` was replaced by the `#lib` package-import alias (see package.json `imports` and tsconfig `paths`).
