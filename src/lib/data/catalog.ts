import type { Chapter, Manga, MangaState } from "./types";
import { apiGet, resolveImageUrl } from "./remote";
import { sourcesStore } from "./sources.svelte";
import type { PluginChapter, PluginManga, PluginPage } from "./remote";

/**
 * Plugin-backed content catalog.
 *
 * Content is fetched live through the Node.js parser backend (server/) via
 * its REST API — no parser code runs in the browser. The app models use
 * numeric ids, so a persistent bridge maps plugin string uids <-> numeric
 * ids; fetched entities are cached in memory and summarized to localStorage
 * so sync lookups (`getManga` / `getChapters`) keep working across reloads.
 */

/* ---------- persistent id bridge & cache ---------- */

const MANGA_KEY = "usagi-web-plugin-manga-v1";
const CHAPTERS_KEY = "usagi-web-plugin-chapters-v1";
const MAX_MANGAS = 200;
const MAX_CHAPTER_LISTS = 40;
const MAX_CHAPTERS_PER_LIST = 400;

interface PersistedManga {
	id: number;
	plugin: PluginManga; // summary (chapters stripped)
	app: Manga;
}

interface PersistedChapters {
	nextChapterId: number;
	// chapter uid -> numeric id bridge
	uidToId: Record<string, number>;
	// mangaId -> chapters
	lists: Record<number, Chapter[]>;
}

const mangaById = new Map<number, Manga>();
const pluginById = new Map<number, PluginManga>();
const idByMangaUid = new Map<string, number>();
let nextMangaId = 1;

const chaptersByManga = new Map<number, Chapter[]>();
const chapterById = new Map<number, { chapter: Chapter; plugin: PluginChapter }>();
const idByChapterUid = new Map<string, number>();
let nextChapterId = 1;

let saveTimer: ReturnType<typeof setTimeout> | undefined;

function write() {
	if (typeof window === "undefined") return;
	try {
		const mangaData: PersistedManga[] = [];
		for (const app of [...mangaById.values()].slice(-MAX_MANGAS)) {
			const plugin = pluginById.get(app.id);
			if (!plugin) continue;
			const summary: PluginManga = { ...plugin, chapters: undefined };
			mangaData.push({ id: app.id, plugin: summary, app });
		}
		window.localStorage.setItem(MANGA_KEY, JSON.stringify({ nextMangaId, manga: mangaData }));

		const lists: Record<number, Chapter[]> = {};
		const recent = [...chaptersByManga.entries()].slice(-MAX_CHAPTER_LISTS);
		for (const [mangaId, list] of recent) {
			lists[mangaId] = list.slice(0, MAX_CHAPTERS_PER_LIST);
		}
		const uidToId: Record<string, number> = {};
		for (const [uid, id] of idByChapterUid) uidToId[uid] = id;
		const data: PersistedChapters = { nextChapterId, uidToId, lists };
		window.localStorage.setItem(CHAPTERS_KEY, JSON.stringify(data));
	} catch {
		/* storage unavailable / quota — cache stays in memory */
	}
}

function persist() {
	if (typeof window === "undefined") return;
	clearTimeout(saveTimer);
	saveTimer = setTimeout(write, 300);
}

/** Write immediately and cancel the pending debounced write. */
export function flushCatalog() {
	if (typeof window === "undefined") return;
	clearTimeout(saveTimer);
	write();
}

function restore() {
	if (typeof window === "undefined") return;
	try {
		const rawManga = window.localStorage.getItem(MANGA_KEY);
		if (rawManga) {
			const parsed = JSON.parse(rawManga) as { nextMangaId?: number; manga?: PersistedManga[] };
			nextMangaId = parsed.nextMangaId ?? 1;
			for (const entry of parsed.manga ?? []) {
				const plugin: PluginManga = {
					...entry.plugin,
					coverUrl: resolveImageUrl(entry.plugin.coverUrl),
					largeCoverUrl: entry.plugin.largeCoverUrl
						? resolveImageUrl(entry.plugin.largeCoverUrl)
						: undefined
				};
				const app: Manga = {
					...entry.app,
					coverUrl: resolveImageUrl(entry.app.coverUrl),
					largeCoverUrl: resolveImageUrl(entry.app.largeCoverUrl || entry.app.coverUrl)
				};
				mangaById.set(entry.id, app);
				pluginById.set(entry.id, plugin);
				idByMangaUid.set(plugin.uid, entry.id);
			}
			nextMangaId = Math.max(nextMangaId, ...mangaById.keys(), 0) + 1;
		}
		const rawChunks = window.localStorage.getItem(CHAPTERS_KEY);
		if (rawChunks) {
			const parsed = JSON.parse(rawChunks) as PersistedChapters;
			nextChapterId = parsed.nextChapterId ?? 1;
			const idToChapterUid = new Map<number, string>();
			for (const [uid, id] of Object.entries(parsed.uidToId ?? {})) {
				idByChapterUid.set(uid, id);
				idToChapterUid.set(id, uid);
			}
			for (const [mangaId, list] of Object.entries(parsed.lists ?? {})) {
				const mid = Number(mangaId);
				chaptersByManga.set(mid, list);
				for (const c of list) {
					chapterById.set(c.chapterId, {
						chapter: c,
						plugin: {
							uid: idToChapterUid.get(c.chapterId) ?? String(c.chapterId),
							mangaUid: pluginById.get(mid)?.uid ?? String(mid),
							title: c.title,
							number: c.number,
							volume: c.volume,
							url: c.url,
							scanlator: c.scanlator,
							uploadDate: c.uploadDate,
							branch: c.branch,
							source: c.source
						}
					});
				}
			}
			nextChapterId = Math.max(nextChapterId, ...idByChapterUid.values(), 0) + 1;
		}
	} catch {
		/* corrupted storage -> start fresh */
	}
}

restore();

/* ---------- id bridge ---------- */

function mangaIdForUid(uid: string): number {
	const existing = idByMangaUid.get(uid);
	if (existing !== undefined) return existing;
	const id = nextMangaId++;
	idByMangaUid.set(uid, id);
	persist();
	return id;
}

function chapterIdForUid(uid: string): number {
	const existing = idByChapterUid.get(uid);
	if (existing !== undefined) return existing;
	const id = nextChapterId++;
	idByChapterUid.set(uid, id);
	persist();
	return id;
}

/* ---------- mapping plugin -> app models ---------- */

function mapState(state: PluginManga["state"]): MangaState {
	switch (state) {
		case "ongoing":
		case "finished":
		case "abandoned":
		case "paused":
			return state;
		default:
			return "unknown";
	}
}

function toAppManga(plugin: PluginManga): Manga {
	const id = mangaIdForUid(plugin.uid);
	const existing = mangaById.get(id);
	return {
		id,
		title: plugin.title,
		altTitle: plugin.altTitles[0] ?? null,
		url: plugin.url,
		publicUrl: plugin.publicUrl,
		rating: plugin.rating,
		isNsfw: plugin.isNsfw,
		contentRating: plugin.contentRating,
		coverUrl: resolveImageUrl(plugin.coverUrl),
		largeCoverUrl: resolveImageUrl(plugin.largeCoverUrl ?? plugin.coverUrl),
		state: mapState(plugin.state),
		authors: plugin.authors,
		source: plugin.source,
		description: plugin.description ?? existing?.description ?? "",
		tags: plugin.tags.map((t) => t.title),
		chaptersCount: plugin.chapters?.length ?? existing?.chaptersCount ?? 0
	};
}

function toAppChapter(plugin: PluginChapter, mangaId: number, index: number): Chapter {
	return {
		chapterId: chapterIdForUid(plugin.uid),
		mangaId,
		title: plugin.title ?? `Chapter ${plugin.number}`,
		number: plugin.number,
		volume: plugin.volume,
		url: plugin.url,
		scanlator: plugin.scanlator,
		uploadDate: plugin.uploadDate,
		branch: plugin.branch,
		source: plugin.source,
		index,
		pageCount: 0 // unknown until the reader loads pages
	};
}

/* ---------- caching ---------- */

export function cacheManga(plugin: PluginManga): Manga {
	const app = toAppManga(plugin);
	mangaById.set(app.id, app);
	pluginById.set(app.id, plugin);
	persist();
	return app;
}

function cacheChapters(mangaId: number, plugins: PluginChapter[]): Chapter[] {
	const list = plugins.map((p, i) => toAppChapter(p, mangaId, i));
	chaptersByManga.set(mangaId, list);
	for (const { chapter, plugin } of list.map((chapter, i) => ({ chapter, plugin: plugins[i] }))) {
		chapterById.set(chapter.chapterId, { chapter, plugin });
	}
	// keep chaptersCount in sync
	const manga = mangaById.get(mangaId);
	if (manga) {
		manga.chaptersCount = list.length;
		const plugin = pluginById.get(mangaId);
		if (plugin) pluginById.set(mangaId, { ...plugin, chapters: plugins });
	}
	persist();
	return list;
}

/** Add or replace one chapter without discarding the rest of the cached list. */
export function cachePluginChapter(mangaId: number, plugin: PluginChapter): Chapter {
	const list = chaptersByManga.get(mangaId) ?? [];
	const id = chapterIdForUid(plugin.uid);
	const existingIndex = list.findIndex((chapter) => chapter.chapterId === id);
	const chapter = toAppChapter(
		plugin,
		mangaId,
		existingIndex >= 0 ? list[existingIndex].index : list.length
	);
	if (existingIndex >= 0) list[existingIndex] = chapter;
	else list.push(chapter);
	chaptersByManga.set(mangaId, list);
	chapterById.set(chapter.chapterId, { chapter, plugin });
	const manga = mangaById.get(mangaId);
	if (manga) manga.chaptersCount = Math.max(manga.chaptersCount, list.length);
	persist();
	return chapter;
}

/* ---------- sync lookups (cache-backed) ---------- */

export function getManga(id: number): Manga | undefined {
	return mangaById.get(id);
}

export function getPluginManga(id: number): PluginManga | undefined {
	return pluginById.get(id);
}

export function getChapters(mangaId: number): Chapter[] {
	return chaptersByManga.get(mangaId) ?? [];
}

export function getChapter(mangaId: number, chapterId: number): Chapter | undefined {
	const direct = chapterById.get(chapterId);
	if (direct && direct.chapter.mangaId === mangaId) return direct.chapter;
	return getChapters(mangaId).find((c) => c.chapterId === chapterId);
}

/** all manga currently in the cache (replaces the old demo CATALOG for lists) */
export function allCachedManga(): Manga[] {
	return [...mangaById.values()];
}

/** plugin chapter entity for a cached app chapter (used to fetch reader pages) */
export function getPluginChapter(mangaId: number, chapterId: number): PluginChapter | undefined {
	const direct = chapterById.get(chapterId);
	if (direct && direct.chapter.mangaId === mangaId) return direct.plugin;
	const list = chaptersByManga.get(mangaId);
	if (!list) return undefined;
	const idx = list.findIndex((c) => c.chapterId === chapterId);
	if (idx === -1) return undefined;
	const plugin = pluginById.get(mangaId)?.chapters?.[idx];
	return plugin;
}

/* ---------- async plugin API ---------- */

export interface BrowsePage {
	items: Manga[];
	total?: number;
}

/** browse one source page via the backend; caches summaries */
export async function browseSource(
	key: string,
	page = 1,
	options: { query?: string; sort?: string } = {}
): Promise<BrowsePage> {
	const query = options.query?.trim();
	const sort = options.sort ?? "updated";
	const path = query
		? `/sources/${encodeURIComponent(key)}/search?q=${encodeURIComponent(query)}&page=${page}`
		: `/sources/${encodeURIComponent(key)}/${sort === "popular" ? "popular" : "latest"}?page=${page}&sort=${encodeURIComponent(sort)}`;
	const res = await apiGet<{ items: PluginManga[]; total?: number }>(path);
	return { items: res.items.map(cacheManga), total: res.total };
}

/** search one source, or all sources when no key is given */
export async function searchContent(query: string, sourceKey?: string): Promise<Manga[]> {
	const q = query.trim();
	if (!q) return [];
	if (sourceKey && sourceKey !== "all") {
		const page = await browseSource(sourceKey, 1, { query: q });
		return page.items;
	}
	await sourcesStore.load();
	const results = await Promise.allSettled(
		sourcesStore.sources.map((s) =>
			apiGet<{ items: PluginManga[] }>(
				`/sources/${encodeURIComponent(s.key)}/search?q=${encodeURIComponent(q)}&page=1`
			)
		)
	);
	const out: Manga[] = [];
	for (const r of results) {
		if (r.status === "fulfilled") out.push(...r.value.items.map(cacheManga));
	}
	return out;
}

/** fetch full details + chapter list for a cached manga */
export async function loadMangaDetails(id: number): Promise<Manga> {
	const plugin = pluginById.get(id);
	if (!plugin) throw new Error("Manga not in cache — browse it first");
	const details = await apiGet<PluginManga>(
		`/sources/${encodeURIComponent(plugin.source)}/manga/${encodeURIComponent(plugin.uid)}?url=${encodeURIComponent(plugin.url)}`
	);
	const merged: PluginManga = {
		...details,
		title: details.title || plugin.title,
		altTitles: details.altTitles.length > 0 ? details.altTitles : plugin.altTitles,
		publicUrl: details.publicUrl || plugin.publicUrl,
		rating: details.rating >= 0 ? details.rating : plugin.rating,
		isNsfw: details.isNsfw || plugin.isNsfw,
		contentRating: details.contentRating ?? plugin.contentRating,
		coverUrl: details.coverUrl || plugin.coverUrl,
		largeCoverUrl: details.largeCoverUrl ?? plugin.largeCoverUrl,
		state: details.state ?? plugin.state,
		authors: details.authors.length > 0 ? details.authors : plugin.authors,
		description: details.description ?? plugin.description,
		tags: details.tags.length > 0 ? details.tags : plugin.tags
	};
	const app = cacheManga(merged);
	if (merged.chapters) cacheChapters(id, merged.chapters);
	return app;
}

/** fetch reader pages for a cached chapter */
export async function loadChapterPages(mangaId: number, chapterId: number): Promise<PluginPage[]> {
	const pluginChapter = getPluginChapter(mangaId, chapterId);
	if (!pluginChapter) throw new Error("Chapter not in cache — load the manga details first");
	const res = await apiGet<{ items: PluginPage[] }>(
		`/sources/${encodeURIComponent(pluginChapter.source)}/chapters/${encodeURIComponent(pluginChapter.uid)}/pages?url=${encodeURIComponent(pluginChapter.url)}`
	);
	const pages = res.items.map((page) => ({ ...page, url: resolveImageUrl(page.url) }));
	// record the real page count on the cached chapter
	const entry = chapterById.get(chapterId);
	if (entry) {
		entry.chapter.pageCount = pages.length;
		const list = chaptersByManga.get(mangaId);
		const idx = list?.findIndex((c) => c.chapterId === chapterId) ?? -1;
		if (list && idx !== -1) list[idx] = entry.chapter;
		persist();
	}
	return pages;
}
