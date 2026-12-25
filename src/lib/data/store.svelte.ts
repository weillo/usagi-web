import type {
	AppSettings,
	Bookmark,
	Category,
	Chapter,
	DownloadItem,
	DownloadState,
	HistoryEntry,
	ListMode,
	Manga,
	ReaderBackground,
	ReaderMode,
	ThemeMode
} from "./types";
import { getChapter, getChapters, getManga } from "./catalog";

/**
 * Global application state — the web counterpart of Usagi's Room database
 * + DataStore preferences. Persisted to localStorage on every mutation.
 */

const STORAGE_KEY = "usagi-web-state-v1";

export interface AppState {
	favourites: Record<number, { categoryIds: number[]; addedAt: number }>;
	categories: Category[];
	history: Record<number, HistoryEntry>;
	readChapters: Record<number, number[]>;
	bookmarks: Bookmark[];
	downloads: DownloadItem[];
	dailyMinutes: Record<string, number>;
	nextBookmarkId: number;
}

function defaultState(): AppState {
	const state: AppState = {
		favourites: {},
		categories: [
			{ id: 1, name: "Reading", order: 0 },
			{ id: 2, name: "Plan to read", order: 1 },
			{ id: 3, name: "Completed", order: 2 }
		],
		history: {},
		readChapters: {},
		bookmarks: [],
		downloads: [],
		dailyMinutes: {},
		nextBookmarkId: 1
	};

	return state;
}

function defaultSettings(): AppSettings {
	return {
		theme: "system",
		listMode: "grid",
		gridColumns: 3,
		showNsfw: false,
		unreadBadge: true,
		incognito: false,
		readerMode: "single_ltr",
		readerBackground: "black",
		readerFullscreenBars: true,
		readerPageTransition: true,
		dualPageSplit: false,
		brightnessOverlay: 0,
		keepScreenOn: false,
		showPageNumber: true,
		isFloatingNav: false,
		downloadAsCbz: false,
		removeReadChapters: false
	};
}

function load(): { state: AppState; settings: AppSettings } {
	if (typeof window === "undefined") {
		return { state: defaultState(), settings: defaultSettings() };
	}
	try {
		const raw = window.localStorage.getItem(STORAGE_KEY);
		if (raw) {
			const parsed = JSON.parse(raw) as { state?: AppState; settings?: AppSettings };
			return {
				state: { ...defaultState(), ...parsed.state, ...parsed.state },
				settings: { ...defaultSettings(), ...parsed.settings }
			};
		}
	} catch {
		// corrupted storage -> fall back to defaults
	}
	return { state: defaultState(), settings: defaultSettings() };
}

const loaded = load();

class UsagiStore {
	state = $state<AppState>(loaded.state);
	settings = $state<AppSettings>(loaded.settings);

	#saveTimer: ReturnType<typeof setTimeout> | undefined;
	#readingListeners = new Set<() => void>();

	constructor() {
		if (typeof window !== "undefined") {
			// pause/kill the download queue on page load
			this.#tickDownloads();
		}
	}

	#write() {
		if (typeof window === "undefined") return;
		try {
			window.localStorage.setItem(
				STORAGE_KEY,
				JSON.stringify({ state: this.state, settings: this.settings })
			);
		} catch {
			/* storage full / unavailable */
		}
	}

	#persist() {
		if (typeof window === "undefined") return;
		clearTimeout(this.#saveTimer);
		this.#saveTimer = setTimeout(() => this.#write(), 120);
	}

	/** Write immediately and cancel the pending debounced write. */
	flush() {
		if (typeof window === "undefined") return;
		clearTimeout(this.#saveTimer);
		this.#write();
	}

	subscribeReading(listener: () => void): () => void {
		this.#readingListeners.add(listener);
		return () => {
			this.#readingListeners.delete(listener);
		};
	}

	#readingChanged() {
		for (const listener of this.#readingListeners) listener();
	}

	#tickDownloads() {
		setInterval(() => {
			const running = this.state.downloads.filter((d) => d.state === "running");
			for (const d of running) {
				this.#setDownload(d.id, { progress: Math.min(100, d.progress + 6), state: d.progress + 6 >= 100 ? "done" : "running" });
			}
			if (running.length === 0) {
				const next = this.state.downloads.find((d) => d.state === "queued");
				if (next) {
					this.#setDownload(next.id, { state: "running" });
				}
			}
		}, 900);
	}

	#setDownload(id: number, patch: Partial<DownloadItem>) {
		const list = this.state.downloads;
		const idx = list.findIndex((d) => d.id === id);
		if (idx === -1) return;
		list[idx] = { ...list[idx], ...patch };
		this.#persist();
	}

	/* ---------- favourites ---------- */

	isFavourite(mangaId: number): boolean {
		return this.state.favourites[mangaId] !== undefined;
	}

	favouriteCategories(mangaId: number): number[] {
		return this.state.favourites[mangaId]?.categoryIds ?? [];
	}

	setFavourite(mangaId: number, categoryIds: number[]) {
		if (categoryIds.length === 0) {
			delete this.state.favourites[mangaId];
		} else if (this.state.favourites[mangaId]) {
			this.state.favourites[mangaId].categoryIds = [...categoryIds];
		} else {
			this.state.favourites[mangaId] = { categoryIds: [...categoryIds], addedAt: Date.now() };
		}
		this.#persist();
	}

	addCategory(name: string): number | null {
		const trimmed = name.trim();
		if (!trimmed) return null;
		const id = Math.max(0, ...this.state.categories.map((c) => c.id)) + 1;
		this.state.categories.push({ id, name: trimmed, order: this.state.categories.length });
		this.#persist();
		return id;
	}

	renameCategory(id: number, name: string) {
		const c = this.state.categories.find((x) => x.id === id);
		if (c && name.trim()) {
			c.name = name.trim();
			this.#persist();
		}
	}

	deleteCategory(id: number) {
		this.state.categories = this.state.categories.filter((c) => c.id !== id);
		for (const fav of Object.values(this.state.favourites)) {
			fav.categoryIds = fav.categoryIds.filter((cid) => cid !== id);
		}
		for (const [mid, fav] of Object.entries(this.state.favourites)) {
			if (fav.categoryIds.length === 0) delete this.state.favourites[Number(mid)];
		}
		this.#persist();
	}

	/* ---------- history & progress ---------- */

	recordProgress(mangaId: number, chapterId: number, page: number, pageCount: number) {
		if (this.settings.incognito) return;
		const h = this.state.history[mangaId];
		if (h) {
			h.chapterId = chapterId;
			h.page = page;
			h.readAt = Date.now();
		} else {
			this.state.history[mangaId] = { mangaId, chapterId, page, readAt: Date.now() };
		}
		if (page >= pageCount) {
			this.#markRead(mangaId, chapterId);
			this.#addDailyMinutes(2);
		}
		this.#persist();
		this.#readingChanged();
	}

	/** Apply a remote progress row without counting it as new reading time. */
	applyRemoteProgress(
		mangaId: number,
		chapterId: number,
		page: number,
		pageCount: number,
		readAt: number,
		completed: boolean
	) {
		if (this.settings.incognito) return;
		const existing = this.state.history[mangaId];
		if (readAt > 0 && (!existing || readAt >= existing.readAt)) {
			this.state.history[mangaId] = { mangaId, chapterId, page, readAt };
		}
		if (completed || (pageCount > 0 && page >= pageCount)) this.#markRead(mangaId, chapterId);
		this.#persist();
		this.#readingChanged();
	}

	markChapterRead(mangaId: number, chapterId: number) {
		this.#markRead(mangaId, chapterId);
		this.#persist();
		this.#readingChanged();
	}

	#markRead(mangaId: number, chapterId: number) {
		const arr = this.state.readChapters[mangaId] ?? [];
		if (!arr.includes(chapterId)) {
			this.state.readChapters[mangaId] = [...arr, chapterId];
		}
	}

	markUnread(mangaId: number, chapterId: number) {
		const arr = this.state.readChapters[mangaId] ?? [];
		this.state.readChapters[mangaId] = arr.filter((id) => id !== chapterId);
		this.#persist();
		this.#readingChanged();
	}

	/** mark every chapter up to (excluding) the given one as read */
	markPreviousRead(mangaId: number, upToIndexExclusive: number) {
		const arr = this.state.readChapters[mangaId] ?? [];
		const chapters = getChapters(mangaId);
		const extra = chapters
			.filter((c) => c.index < upToIndexExclusive && !arr.includes(c.chapterId))
			.map((c) => c.chapterId);
		if (extra.length) {
			this.state.readChapters[mangaId] = [...arr, ...extra];
			this.#persist();
			this.#readingChanged();
		}
		return extra.length;
	}

	isRead(mangaId: number, chapterId: number): boolean {
		return (this.state.readChapters[mangaId] ?? []).includes(chapterId);
	}

	readCount(mangaId: number): number {
		return (this.state.readChapters[mangaId] ?? []).length;
	}

	unreadCount(mangaId: number): number {
		const m = getManga(mangaId);
		if (!m) return 0;
		return Math.max(0, m.chaptersCount - this.readCount(mangaId));
	}

	progressPercent(mangaId: number): number {
		const m = getManga(mangaId);
		if (!m || m.chaptersCount === 0) return 0;
		return Math.round((this.readCount(mangaId) / m.chaptersCount) * 100);
	}

	lastHistory(): HistoryEntry | undefined {
		const all = Object.values(this.state.history);
		return all.sort((a, b) => b.readAt - a.readAt)[0];
	}

	historyEntries(mangaId?: number): HistoryEntry[] {
		const all = Object.values(this.state.history);
		const filtered = mangaId === undefined ? all : all.filter((h) => h.mangaId === mangaId);
		return filtered.sort((a, b) => b.readAt - a.readAt);
	}

	#addDailyMinutes(min: number) {
		const key = new Date().toISOString().slice(0, 10);
		this.state.dailyMinutes[key] = (this.state.dailyMinutes[key] ?? 0) + min;
	}

	addReadingMinutes(min: number) {
		if (this.settings.incognito || min <= 0) return;
		this.#addDailyMinutes(min);
		this.#persist();
	}

	/* ---------- bookmarks ---------- */

	addBookmark(mangaId: number, chapterId: number, page: number, note = ""): Bookmark {
		const bm: Bookmark = {
			id: this.state.nextBookmarkId++,
			mangaId,
			chapterId,
			page,
			note,
			createdAt: Date.now()
		};
		this.state.bookmarks = [bm, ...this.state.bookmarks];
		this.#persist();
		return bm;
	}

	removeBookmark(id: number) {
		this.state.bookmarks = this.state.bookmarks.filter((b) => b.id !== id);
		this.#persist();
	}

	bookmarksFor(mangaId: number): Bookmark[] {
		return this.state.bookmarks.filter((b) => b.mangaId === mangaId);
	}

	bookmarkedPages(mangaId: number, chapterId: number): Set<number> {
		return new Set(
			this.state.bookmarks.filter((b) => b.mangaId === mangaId && b.chapterId === chapterId).map((b) => b.page)
		);
	}

	/* ---------- downloads ---------- */

	downloadState(mangaId: number, chapterId: number): DownloadState | undefined {
		return this.state.downloads.find((d) => d.mangaId === mangaId && d.chapterId === chapterId)?.state;
	}

	queueDownload(chapter: Chapter) {
		if (this.state.downloads.some((d) => d.chapterId === chapter.chapterId)) return;
		this.state.downloads = [
			{
				id: chapter.chapterId,
				mangaId: chapter.mangaId,
				chapterId: chapter.chapterId,
				state: "queued",
				progress: 0,
				addedAt: Date.now()
			},
			...this.state.downloads
		];
		this.#persist();
	}

	queueDownloads(chapters: Chapter[]) {
		for (const c of chapters) this.queueDownload(c);
	}

	setDownloadState(id: number, state: DownloadState) {
		this.#setDownload(id, { state });
	}

	removeDownload(id: number) {
		this.state.downloads = this.state.downloads.filter((d) => d.id !== id);
		this.#persist();
	}

	removeDownloads(ids: number[]) {
		this.state.downloads = this.state.downloads.filter((d) => !ids.includes(d.id));
		this.#persist();
	}

	clearFinishedDownloads() {
		this.state.downloads = this.state.downloads.filter((d) => d.state !== "done");
		this.#persist();
	}

	/* ---------- settings ---------- */

	update(patch: Partial<AppSettings>) {
		Object.assign(this.settings, patch);
		this.#persist();
	}

	setTheme(theme: ThemeMode) {
		this.update({ theme });
	}

	setListMode(mode: ListMode) {
		this.update({ listMode: mode });
	}

	setReaderMode(mode: ReaderMode) {
		this.update({ readerMode: mode });
	}

	setReaderBackground(bg: ReaderBackground) {
		this.update({ readerBackground: bg });
	}
}

export const store = new UsagiStore();

/* ---------- derived helpers ---------- */

export function favouritesList(): Array<{ manga: Manga; fav: { categoryIds: number[]; addedAt: number } }> {
	return Object.entries(store.state.favourites)
		.map(([id, fav]) => ({ manga: getManga(Number(id))!, fav }))
		.filter((x) => x.manga !== undefined);
}

export function localChapters(mangaId: number): Chapter[] {
	return store.state.downloads
		.filter((d) => d.mangaId === mangaId && d.state === "done")
		.map((d) => getChapter(mangaId, d.chapterId))
		.filter((c): c is Chapter => c !== undefined)
		.sort((a, b) => b.number - a.number);
}

export function localMangaIds(): number[] {
	return [...new Set(store.state.downloads.filter((d) => d.state === "done").map((d) => d.mangaId))];
}

export function continueReading(): { manga: Manga; entry: HistoryEntry; chapter: Chapter } | undefined {
	const entry = store.lastHistory();
	if (!entry) return undefined;
	const manga = getManga(entry.mangaId);
	const chapter = getChapter(entry.mangaId, entry.chapterId);
	if (!manga || !chapter) return undefined;
	return { manga, entry, chapter };
}

/** latest chapter per manga (updates feed) */
export function recentUpdates(limit = 80): Array<{ chapter: Chapter; manga: Manga }> {
	const tracked = new Set<number>([
		...Object.keys(store.state.favourites).map(Number),
		...Object.keys(store.state.history).map(Number)
	]);
	const out: Array<{ chapter: Chapter; manga: Manga }> = [];
	for (const mangaId of tracked) {
		const manga = getManga(mangaId);
		if (!manga) continue;
		const latest = getChapters(mangaId).slice(0, 3);
		for (const c of latest) out.push({ chapter: c, manga });
	}
	return out.sort((a, b) => b.chapter.uploadDate - a.chapter.uploadDate).slice(0, limit);
}
