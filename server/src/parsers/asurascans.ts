/**
 * Server port of tsuki.site.en.AsuraScan (AsuraScansParser) (GPL-3.0).
 * JSON API based. Requires Referer/Origin headers (the server can send them,
 * unlike a browser). Tiled chapter images are unscrambled server-side with
 * sharp (port of the original OkHttp interceptor) and delivered as processed
 * buffers through /api/img.
 */
import { AbstractMangaParser } from "../parser/base";
import { requestBinary } from "../http";
import { unscrambleTiles } from "../tiles";
import type {
	BrowseResult,
	ImageContext,
	PluginChapter,
	PluginManga,
	PluginPage,
	PluginTag
} from "../models";

const DOMAIN = "asurascans.com";
const API = `https://api.${DOMAIN}/api`;
const PAGE_SIZE = 20;
const CHAPTER_URL_RE = /\/(?:comics|series)\/([^/]+)\/chapter\/([^/?#]+)/;

type JsonObject = Record<string, any>;

function asObject(value: unknown): JsonObject {
	return (value ?? {}) as JsonObject;
}

function asArray(value: unknown): unknown[] {
	return Array.isArray(value) ? value : [];
}

function str(value: unknown): string | null {
	if (typeof value !== "string") return null;
	const t = value.trim();
	return t === "" ? null : t;
}

/** "yyyy-MM-dd'T'HH:mm:ss" is UTC in the original. */
function parseUtcDate(value: string | null): number {
	if (!value) return 0;
	const iso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(value) ? `${value}Z` : value;
	const t = Date.parse(iso);
	return Number.isNaN(t) ? 0 : t;
}

function toSeriesSlug(url: string): string {
	const clean = url.split("?")[0].split("#")[0];
	const segments = clean.split("/").filter(Boolean);
	const index = segments.findIndex((s) => s === "comics" || s === "series");
	const slug = index >= 0 ? segments[index + 1] : undefined;
	if (!slug) throw new Error(`Unexpected series url: ${url}`);
	return slug;
}

function toTags(json: unknown): PluginTag[] {
	return asArray(json)
		.map((entry) => {
			const jo = asObject(entry);
			const key = str(jo["slug"]);
			const title = str(jo["name"]);
			return key && title ? { key, title } : null;
		})
		.filter((t): t is PluginTag => t !== null);
}

function toManga(json: unknown): PluginManga | null {
	const jo = asObject(json);
	const slug = str(jo["slug"]);
	const title = str(jo["title"]);
	if (!slug || !title) return null;
	const url = `/comics/${slug}`;
	const rating = typeof jo["rating"] === "number" ? jo["rating"] : 0;
	const authors = new Set<string>();
	const author = str(jo["author"]);
	const artist = str(jo["artist"]);
	if (author) authors.add(author);
	if (artist) authors.add(artist);
	const status = String(jo["status"] ?? "").toLowerCase();
	return {
		uid: url,
		title,
		altTitles: asArray(jo["alt_titles"]).map((a) => String(a)).filter(Boolean),
		url,
		publicUrl: `https://${DOMAIN}${url}`,
		rating: rating > 0 ? Math.min(rating / 10, 1) : -1,
		isNsfw: false,
		contentRating: null,
		coverUrl: str(jo["cover"]) ?? "",
		state:
			status === "ongoing"
				? "ongoing"
				: status === "completed"
					? "finished"
					: status === "hiatus"
						? "paused"
						: status === "dropped" || status === "axed"
							? "abandoned"
							: null,
		authors: [...authors],
		source: "asurascans",
		description: str(jo["description"]) ?? undefined,
		tags: toTags(jo["genres"])
	};
}

export class AsuraScansParser extends AbstractMangaParser {
	readonly sourceKey = "asurascans";
	readonly title = "Asura Scans";
	readonly lang = "en";
	readonly domain = DOMAIN;
	readonly iconHue = 20;

	/** the API rejects requests without these headers */
	private readonly headers = {
		Referer: `https://${DOMAIN}/`,
		Origin: `https://${DOMAIN}`
	};

	private present(manga: PluginManga, images: ImageContext): PluginManga {
		return {
			...manga,
			coverUrl: manga.coverUrl
				? images.registerImage(manga.coverUrl, { headers: this.headers })
				: ""
		};
	}

	private async fetchList(
		params: Record<string, string>,
		page: number,
		images: ImageContext
	): Promise<BrowseResult> {
		const url = new URL(`${API}/series`);
		url.searchParams.set("offset", String((page - 1) * PAGE_SIZE));
		url.searchParams.set("limit", String(PAGE_SIZE));
		for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
		const json = asObject(await this.getJson(url.toString(), this.headers));
		const items = asArray(json["data"])
			.map((d) => toManga(d))
			.filter((m): m is PluginManga => m !== null)
			.map((m) => this.present(m, images));
		return { items };
	}

	async browse(
		kind: "popular" | "latest",
		options: { page: number; sort?: string },
		images: ImageContext
	): Promise<BrowseResult> {
		const sort = options.sort === "popular" || kind === "popular" ? "popular" : "latest";
		return this.fetchList({ sort, order: "desc" }, options.page, images);
	}

	async search(query: string, page: number | undefined, images: ImageContext): Promise<BrowseResult> {
		return this.fetchList({ search: query, sort: "latest", order: "desc" }, page ?? 1, images);
	}

	async getDetails(manga: PluginManga, images: ImageContext): Promise<PluginManga> {
		const slug = toSeriesSlug(manga.url);
		const response = asObject(await this.getJson(`${API}/series/${slug}`, this.headers));
		const data = asObject(response["data"] ?? response);
		const json = asObject(data["series"]);
		const details = toManga(json);
		if (!details) throw new Error(`No series in the response: ${manga.url}`);
		const chapters = await this.loadChapters(slug);
		return this.present({ ...details, chapters }, images);
	}

	private async loadChapters(slug: string): Promise<PluginChapter[]> {
		const json = asObject(await this.getJson(`${API}/series/${slug}/chapters`, this.headers));
		const now = Date.now();
		const chapters: PluginChapter[] = [];
		for (const entry of asArray(json["data"])) {
			const jo = asObject(entry);
			const earlyAccess = parseUtcDate(str(jo["early_access_until"]));
			const isLocked = jo["is_premium"] === true || jo["is_locked"] === true || earlyAccess > now;
			if (isLocked) continue;
			// org.json optString() also stringifies numbers — accept both
			const rawNumber =
				str(jo["number"]) ??
				(typeof jo["number"] === "number" ? String(jo["number"]) : null);
			if (!rawNumber) continue;
			const numberText = rawNumber.replace(/\.0$/, "");
			const number = Number(numberText);
			if (!Number.isFinite(number)) continue;
			const url = `/comics/${slug}/chapter/${numberText}`;
			const title = str(jo["title"]);
			chapters.push({
				uid: url,
				mangaUid: `/comics/${slug}`,
				title: title ? `Chapter ${numberText} - ${title}` : `Chapter ${numberText}`,
				number,
				volume: 0,
				url,
				scanlator: null,
				uploadDate: parseUtcDate(str(jo["published_at"]) ?? str(jo["created_at"])),
				branch: null,
				source: "asurascans"
			});
		}
		return chapters.reverse(); // API returns newest first
	}

	async getPages(chapter: PluginChapter, images: ImageContext): Promise<PluginPage[]> {
		const match = CHAPTER_URL_RE.exec(chapter.url);
		if (!match) throw new Error(`Unexpected chapter url: ${chapter.url}`);
		const [, slug, number] = match;
		const response = asObject(
			await this.getJson(`${API}/series/${slug}/chapters/${number}`, this.headers)
		);
		const data = asObject(response["data"] ?? response);
		const pages = asArray(asObject(data["chapter"])["pages"]);
		if (pages.length === 0) {
			if (data["is_locked"] === true) {
				throw new Error("This chapter is in early access and requires a paid account");
			}
			return [];
		}

		const result = await Promise.all(
			pages.map(async (entry): Promise<PluginPage | null> => {
				const jo = asObject(entry);
				const url = str(jo["url"]);
				if (!url) return null;
				const tiles = asArray(jo["tiles"]).map((t) => Number(t));
				if (tiles.length > 1) {
					const columns = typeof jo["tile_cols"] === "number" ? jo["tile_cols"] : 4;
					const rows = typeof jo["tile_rows"] === "number" ? jo["tile_rows"] : 5;
					// download + unscramble entirely on the server
					const { buffer } = await requestBinary(url, { headers: this.headers });
					const processed = await unscrambleTiles(buffer, columns, rows, tiles);
					return { url: images.registerBuffer(processed, "image/jpeg") };
				}
				return { url: images.registerImage(url, { headers: this.headers }) };
			})
		);
		return result.filter((p): p is PluginPage => p !== null);
	}
}

export const parser = new AsuraScansParser();
