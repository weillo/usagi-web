/**
 * Domain models — ported from the Usagi Android app (org.draken.usagi).
 *
 * MangaEntity  -> Manga (core/db/entity/MangaEntity.kt)
 * ChapterEntity -> Chapter (core/db/entity/ChapterEntity.kt)
 * FavouriteCategory -> Category (core/model/FavouriteCategory.kt)
 * HistoryWithManga -> HistoryEntry (history/data/HistoryWithManga.kt)
 */

export type MangaState = "ongoing" | "finished" | "abandoned" | "paused" | "unknown";

export interface Manga {
	id: number;
	title: string;
	altTitle: string | null;
	url: string;
	publicUrl: string;
	/** normalized [0..1] or -1 when unknown */
	rating: number;
	isNsfw: boolean;
	contentRating: string | null;
	coverUrl: string;
	largeCoverUrl: string;
	state: MangaState;
	authors: string[];
	source: string;
	description: string;
	tags: string[];
	/** total chapters known for this manga */
	chaptersCount: number;
}

export interface Chapter {
	chapterId: number;
	mangaId: number;
	title: string;
	number: number;
	volume: number;
	url: string;
	scanlator: string | null;
	uploadDate: number;
	branch: string | null;
	source: string;
	index: number;
	pageCount: number;
}

export type ChapterFilter = "all" | "unread" | "bookmarked" | "downloaded";

export type SortDirection = "asc" | "desc";

export type MangaListSortOrder =
	| "alphabetical"
	| "last_read"
	| "progress"
	| "added"
	| "updated"
	| "rating"
	| "source";

export type HistoryListSortOrder = "newest" | "oldest" | "alphabetical" | "progress";

export type ListMode = "grid" | "compact_grid" | "comfortable_list" | "compact_list";

export type ReaderMode = "single_ltr" | "single_rtl" | "vertical" | "webtoon";

export type ReaderBackground = "black" | "gray" | "white";

export type ThemeMode = "light" | "dark" | "system";

export interface Category {
	id: number;
	name: string;
	order: number;
}

export interface Progress {
	chapterId: number;
	page: number;
}

export interface Favourite {
	mangaId: number;
	categoryIds: number[];
	addedAt: number;
}

export interface HistoryEntry {
	mangaId: number;
	chapterId: number;
	/** 1-based last page read within the chapter */
	page: number;
	readAt: number;
}

export interface Bookmark {
	id: number;
	mangaId: number;
	chapterId: number;
	page: number;
	note: string;
	createdAt: number;
}

export type DownloadState = "queued" | "running" | "paused" | "done" | "error";

export interface DownloadItem {
	id: number;
	mangaId: number;
	chapterId: number;
	state: DownloadState;
	progress: number;
	addedAt: number;
}

export interface MangaSource {
	key: string;
	title: string;
	lang: string;
	iconHue: number;
}

export interface ScrobblingInfo {
	service: "AniList" | "MyAnimeList" | "Kitsu" | "Shikimori";
	mangaId: number;
	score: number | null;
	progress: number;
	status: "reading" | "planned" | "completed" | "paused";
	loggedAt: number;
}

export interface FeedUpdate {
	mangaId: number;
	chapterId: number;
	chapterNumber: number;
	chapterTitle: string;
	updatedAt: number;
}

/** Per-manga persisted prefs (details/MangaPrefs.kt) */
export interface MangaPrefs {
	sortOrder: MangaListSortOrder | "chapter_number" | "upload_date";
	sortDirection: SortDirection;
	showUnreadBadge: boolean;
	filter: ChapterFilter;
}

export interface AppSettings {
	theme: ThemeMode;
	listMode: ListMode;
	gridColumns: number;
	showNsfw: boolean;
	unreadBadge: boolean;
	incognito: boolean;
	readerMode: ReaderMode;
	readerBackground: ReaderBackground;
	readerFullscreenBars: boolean;
	readerPageTransition: boolean;
	dualPageSplit: boolean;
	brightnessOverlay: number;
	keepScreenOn: boolean;
	showPageNumber: boolean;
	isFloatingNav: boolean;
	downloadAsCbz: boolean;
	removeReadChapters: boolean;
}
