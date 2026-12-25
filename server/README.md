# Usagi Parser Backend

Node.js (TypeScript) server-side execution of the parser ecosystem ported from
the tsuki / Kotatsu fork **"uma"** (GPL-3.0). The SvelteKit frontend is a static
SPA and communicates with this server exclusively through the REST API — no
parser code runs in the browser.

```
Frontend (SvelteKit static SPA) → REST API → Parser Registry → Source Parsers → External Websites
```

## Setup

```bash
npm install          # in server/
npm run dev          # tsx watch, listens on http://localhost:3001 (PORT env to change)
npm run check        # type check
```

Frontend configuration: set `VITE_API_BASE` at build time if the backend is not
at `http://localhost:3001` (see `.env.example` in the project root). For production,
reverse-proxy `/api` and `/api/img` to this server or set `VITE_API_BASE` to its URL.

## Architecture

- `src/index.ts` — Express app, CORS at the API boundary, route mounting
- `src/routes.ts` — REST endpoints (below)
- `src/parser/registry.ts` — **auto-discovery**: every file in `src/parsers/`
  exporting a `parser` instance is registered at startup (replaces the Kotlin
  `@MangaSourceParser` KSP annotation processor — no manual source list)
- `src/parser/base.ts` — `AbstractMangaParser`, the port of
  `tsuki.core.AbstractMangaParser`
- `src/http.ts` — Node fetch wrapper replacing OkHttp: custom User-Agent /
  Referer / Origin / Cookie headers, 20s timeouts, bounded retries, in-memory
  GET cache, SSRF guard (HTTPS + public hosts only) and id sanitization
- `src/images.ts` — backend-mediated image delivery (see below)
- `src/tiles.ts` — sharp port of the AsuraScans bitmap unscramble interceptor
- `src/parsers/` — individual source parsers (cheerio replaces Jsoup for HTML)

## REST API

| Endpoint | Description |
|---|---|
| `GET /api/sources` | List registered sources + capabilities |
| `GET /api/sources/:sourceId/popular?page=&sort=` | Popular listing |
| `GET /api/sources/:sourceId/latest?page=&sort=` | Latest updates |
| `GET /api/sources/:sourceId/search?q=&page=` | Search |
| `GET /api/sources/:sourceId/filters` | Sort orders + tags (when the source offers them) |
| `GET /api/sources/:sourceId/manga/:mangaId?url=` | Manga details incl. chapters |
| `GET /api/sources/:sourceId/manga/:mangaId/chapters?url=` | Chapter list |
| `GET /api/sources/:sourceId/chapters/:chapterId/pages?url=` | Reader pages |
| `GET /api/img/:token` | Backend-mediated image delivery |

Collection responses use `{ "items": [...] }`; errors use
`{ "error": "message" }` with appropriate status codes (404 unknown source,
502 parser/upstream failure). `mangaId`, `chapterId` and `url` are
URL-encoded plugin identifiers (they may contain `/`).

## Image delivery and security

Parsers never expose raw remote image URLs to the frontend. They register
images with the backend and receive opaque tokens (`/api/img/<token>`), so:

- the frontend can never make the server fetch an arbitrary URL (SSRF-safe;
  additionally, all outbound requests require public HTTPS hosts),
- the server attaches source-required `Referer` headers (several CDNs return
  403 without them),
- unsupported formats are transcoded server-side (e.g. JPEG XL → JPEG via
  sharp) so the reader can display them.

No cookies or credentials are stored or exposed. Tokens expire after 1 hour;
reopen the chapter to refresh.

## Networking and reliability

- Timeouts (20s) and at most 2 retries (network errors and 5xx only)
- Non-blocking concurrent requests (Node fetch); per-source failures are
  isolated — global search uses all-settled semantics on the frontend
- In-memory GET cache (5 min) and bounded image-token cache
- Anti-bot protection (Cloudflare etc.) is **not** bypassed: blocked sources
  return a clear error message instead of fabricating data

## Migration status

199 site parsers exist in the UMA source dump; **7 are ported and verified**
against their live sources:

| Source | Status |
|---|---|
| MangaDex | Ported, verified end-to-end (list, search, details, chapters, pages, images) |
| MangaPill | Ported, verified end-to-end (cheerio HTML parsing, Referer-proxied images) |
| Asura Scans | Ported, verified end-to-end (required headers, tile unscramble unit-tested) |
| Kagane | Ported; the source currently blocks datacenter IPs with Cloudflare (HTTP 403) — the parser reports this honestly instead of bypassing it |
| DoujinDesu | Ported, verified end-to-end (encrypted API responses, details, chapters, pages, images); the original custom DoH/DNS fallback is not emulated because Node fetch cannot attach a custom DNS resolver |
| Komiku | Ported, verified end-to-end (cheerio HTML parsing, source headers, chapter lists, reader images) |
| OmegaScans | Ported, verified end-to-end (HeanCms API, numeric IDs, chapter extraction, reader pages, tags, proxied images); paid chapters report a restriction instead of fabricating pages |

The remaining 192 parsers are **not ported**. See `PARSER-INVENTORY.md` for the
full list and for shared utilities (decryption, protobuf, Next.js payload
extraction, PersistentWebView) and why some cannot be ported faithfully.

To port another source: create `src/parsers/<name>.ts` extending
`AbstractMangaParser`, export `export const parser = new ...()`, and it is
registered automatically on next startup.
