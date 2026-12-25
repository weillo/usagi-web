/**
 * Shared parser data models — server-side TypeScript port of the tsuki
 * (Kotatsu fork "uma") models. GPL-3.0, see repository LICENSE.
 *
 * The frontend mirrors these shapes in src/lib/data/remote.ts.
 */

export type PluginMangaState =
	| "ongoing"
	| "finished"
	| "abandoned"
	| "paused"
	| "upcoming"
	| null;

export interface PluginTag {
	key: string;
	title: string;
}

export interface PluginManga {
	uid: string;
	title: string;
	altTitles: string[];
	url: string;
	publicUrl: string;
	rating: number;
	isNsfw: boolean;
	contentRating: string | null;
	coverUrl: string;
	largeCoverUrl?: string;
	state: PluginMangaState;
	authors: string[];
	source: string;
	description?: string;
	tags: PluginTag[];
	chapters?: PluginChapter[];
}

export interface PluginChapter {
	uid: string;
	mangaUid: string;
	title: string | null;
	number: number;
	volume: number;
	url: string;
	scanlator: string | null;
	uploadDate: number;
	branch: string | null;
	source: string;
}

export interface PluginPage {
	/** backend image URL (/api/img/<token>) — safe to hand to the frontend */
	url: string;
}

export interface BrowseResult {
	items: PluginManga[];
	total?: number;
}

export interface SourceCapabilities {
	search: boolean;
	/** sort keys understood by browse(): "updated" | "popular" | ... */
	sortOrders: string[];
}

export interface SourceInfo {
	key: string;
	title: string;
	lang: string;
	iconHue: number;
	capabilities: SourceCapabilities;
}

/** Context passed to getPages so parsers can register images for safe delivery. */
export interface ImageContext {
	/**
	 * Register a remote image for backend-mediated delivery.
	 * Returns the frontend-safe URL (/api/img/<token>).
	 */
	registerImage(url: string, options?: {
		headers?: Record<string, string>;
		/** transcode to JPEG (e.g. JPEG XL) before serving */
		transcodeToJpeg?: boolean;
	}): string;
	/** Register an already-processed image buffer (e.g. unscrambled tiles). */
	registerBuffer(buffer: Buffer, contentType?: string): string;
}

/**
 * A content source parser — the Node.js counterpart of
 * tsuki.core.AbstractMangaParser. All external I/O happens here, on the server.
 */
export interface MangaParser {
	readonly sourceKey: string;
	readonly title: string;
	readonly lang: string;
	readonly iconHue: number;
	readonly domain: string;
	readonly capabilities: SourceCapabilities;

	browse(
		kind: "popular" | "latest",
		options: { page: number; sort?: string },
		images: ImageContext
	): Promise<BrowseResult>;
	search(query: string, page: number | undefined, images: ImageContext): Promise<BrowseResult>;
	getDetails(manga: PluginManga, images: ImageContext): Promise<PluginManga>;
	getPages(chapter: PluginChapter, images: ImageContext): Promise<PluginPage[]>;
}
