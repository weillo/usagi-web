/**
 * Server port of tsuki.parsers.HeanCmsParser and tsuki.site.en.nsfw.OmegaScan
 * (GPL-3.0). OmegaScans uses the HeanCms JSON API for series/chapters and the
 * server-rendered reader HTML for page images.
 */
import { load } from "cheerio";
import { AbstractMangaParser } from "../parser/base";
import type {
	BrowseResult,
	ImageContext,
	PluginChapter,
	PluginManga,
	PluginPage,
	PluginTag,
	SourceCapabilities
} from "../models";

const SOURCE_KEY = "omegascans";
const DOMAIN = "omegascans.org";
const BASE = `https://${DOMAIN}`;
const API = `https://api.${DOMAIN}`;
const PAGE_SIZE = 20;

type JsonObject = Record<string, any>;

function asObject(value: unknown): JsonObject {
	return (value ?? {}) as JsonObject;
}

function asArray(value: unknown): unknown[] {
	return Array.isArray(value) ? value : [];
}

function str(value: unknown): string | null {
	if (typeof value !== "string") return null;
	const text = value.trim();
	return text === "" ? null : text;
}

function num(value: unknown): number | null {
	if (typeof value === "number" && Number.isFinite(value)) return value;
	if (typeof value === "string" && value.trim() !== "") {
		const parsed = Number(value);
		if (Number.isFinite(parsed)) return parsed;
	}
	return null;
}

function absoluteUrl(value: string, base = BASE): string {
	if (value.startsWith("//")) return `https:${value}`;
	return new URL(value, base).href;
}

function sourceUrl(value: string): string {
	const url = new URL(value, BASE);
	if (url.protocol !== "https:" || (url.hostname !== DOMAIN && url.hostname !== `www.${DOMAIN}`)) {
		throw new Error(`Invalid OmegaScans source URL: ${value}`);
	}
	return url.href;
}

function parseDate(value: string | null): number {
	const match = value ? /^(\d{4})-(\d{2})-(\d{2})/.exec(value) : null;
	if (!match) return 0;
	return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/** Port of tsuki.util.extractChapterNumber. */
function extractChapterNumber(value: string): number {
	const labelled = /\b(?:chapter|ch\.?|chapitre|capítulo|cap\.?|episode|ep\.?)\s*(\d+(?:\.\d+)?)/i.exec(value);
	const fallback = /(\d+(?:\.\d+)?)/.exec(value);
	return Number(labelled?.[1] ?? fallback?.[1] ?? 0);
}

function stateFromStatus(value: unknown): PluginManga["state"] {
	switch (String(value ?? "").toLowerCase()) {
		case "ongoing":
			return "ongoing";
		case "completed":
			return "finished";
		case "dropped":
			return "abandoned";
		case "hiatus":
			return "paused";
		default:
			return null;
	}
}

function titleCase(value: string): string {
	return value.replace(/\b\p{L}/gu, (char) => char.toUpperCase());
}

function seriesId(manga: PluginManga): string {
	const value = /^\d+$/.test(manga.url) ? manga.url : manga.uid;
	if (!/^\d+$/.test(value)) throw new Error(`Invalid OmegaScans series id: ${manga.url}`);
	return value;
}

function mangaFromJson(value: unknown): PluginManga | null {
	const item = asObject(value);
	const id = num(item["id"]);
	const slug = str(item["series_slug"]);
	const title = str(item["title"]);
	if (id === null || !slug || !title) return null;

	const thumbnail = str(item["thumbnail"]);
	const coverUrl = thumbnail
		? thumbnail.startsWith("https://")
			? thumbnail
			: absoluteUrl(thumbnail, `${API}/`)
		: "";
	const alternative = str(item["alternative_names"]);
	const rating = num(item["rating"]);
	const url = String(id);
	return {
		uid: url,
		title,
		altTitles: alternative ? [alternative] : [],
		url,
		publicUrl: `${BASE}/series/${slug}`,
		rating: rating === null ? -1 : rating / 5,
		isNsfw: true,
		contentRating: "18+",
		coverUrl,
		state: stateFromStatus(item["status"]),
		authors: [],
		source: SOURCE_KEY,
		description: str(item["description"]) ?? undefined,
		tags: []
	};
}

/** Extract the tag array embedded in OmegaScans' Next.js script payload. */
function tagsFromHtml(html: string): PluginTag[] {
	const $ = load(html);
	const scripts = $("script")
		.toArray()
		.map((element) => $(element).html())
		.join("");
	const normalized = scripts.replace(/\\"/g, '"');
	const match = /"tags"\s*:\s*(\[.*?\])\s*[},]/s.exec(normalized);
	if (!match) return [];
	try {
		return asArray(JSON.parse(match[1]))
			.map((entry) => {
				const tag = asObject(entry);
				const id = num(tag["id"]);
				const name = str(tag["name"]);
				return id !== null && name ? { key: String(id), title: titleCase(name) } : null;
			})
			.filter((tag): tag is PluginTag => tag !== null);
	} catch {
		return [];
	}
}

export class OmegaScansParser extends AbstractMangaParser {
	readonly sourceKey = SOURCE_KEY;
	readonly title = "OmegaScans";
	readonly lang = "en";
	readonly domain = DOMAIN;
	readonly iconHue = 210;
	readonly capabilities: SourceCapabilities = {
		search: true,
		sortOrders: [
			"updated",
			"updated_asc",
			"newest",
			"newest_asc",
			"popular",
			"popular_asc",
			"alphabetical",
			"alphabetical_desc"
		]
	};

	private readonly headers = { Referer: `${BASE}/` };

	private present(manga: PluginManga, images: ImageContext): PluginManga {
		return {
			...manga,
			coverUrl: manga.coverUrl
				? images.registerImage(manga.coverUrl, { headers: this.headers })
				: ""
		};
	}

	private sortParams(sort: string): { orderBy: string; order: "asc" | "desc" } {
		switch (sort) {
			case "popular":
				return { orderBy: "total_views", order: "desc" };
			case "popular_asc":
				return { orderBy: "total_views", order: "asc" };
			case "updated_asc":
				return { orderBy: "latest", order: "asc" };
			case "newest":
				return { orderBy: "created_at", order: "desc" };
			case "newest_asc":
				return { orderBy: "created_at", order: "asc" };
			case "alphabetical":
				return { orderBy: "title", order: "asc" };
			case "alphabetical_desc":
				return { orderBy: "title", order: "desc" };
			default:
				return { orderBy: "latest", order: "desc" };
		}
	}

	private async fetchList(
		page: number,
		sort: string,
		query: string | undefined,
		images: ImageContext
	): Promise<BrowseResult> {
		const url = new URL(`${API}/query`);
		url.searchParams.set("query_string", query?.trim() ?? "");
		url.searchParams.set("series_type", "Comic");
		url.searchParams.set("perPage", String(PAGE_SIZE));
		const { orderBy, order } = this.sortParams(sort);
		url.searchParams.set("orderBy", orderBy);
		url.searchParams.set("order", order);
		url.searchParams.set("tags_ids", "[]");
		url.searchParams.set("page", String(page));

		const response = asObject(await this.getJson(url.toString(), this.headers));
		const items = asArray(response["data"])
			.map((entry) => mangaFromJson(entry))
			.filter((manga): manga is PluginManga => manga !== null)
			.map((manga) => this.present(manga, images));
		const total = num(asObject(response["meta"])["total"]);
		return { items, total: total ?? undefined };
	}

	async browse(
		kind: "popular" | "latest",
		options: { page: number; sort?: string },
		images: ImageContext
	): Promise<BrowseResult> {
		return this.fetchList(
			options.page,
			options.sort ?? (kind === "popular" ? "popular" : "updated"),
			undefined,
			images
		);
	}

	async search(query: string, page: number | undefined, images: ImageContext): Promise<BrowseResult> {
		return this.fetchList(page ?? 1, "updated", query, images);
	}

	async getDetails(manga: PluginManga, images: ImageContext): Promise<PluginManga> {
		const id = seriesId(manga);
		const response = asObject(
			await this.getJson(
				`${API}/chapter/query?page=1&perPage=9999&series_id=${encodeURIComponent(id)}`,
				this.headers
			)
		);
		const chapters = asArray(response["data"])
			.map((entry): PluginChapter | null => {
				const chapter = asObject(entry);
				const chapterId = num(chapter["id"]);
				const slug = str(asObject(chapter["series"])["series_slug"]);
				const chapterSlug = str(chapter["chapter_slug"]);
				if (chapterId === null || !slug || !chapterSlug) return null;
				const title = str(chapter["chapter_name"]) ?? `Chapter ${extractChapterNumber(chapterSlug)}`;
				const url = `/series/${slug}/${chapterSlug}`;
				return {
					uid: String(chapterId),
					mangaUid: manga.uid,
					title,
					number: extractChapterNumber(title),
					volume: 0,
					url,
					scanlator: null,
					uploadDate: parseDate(str(chapter["created_at"])),
					branch: null,
					source: SOURCE_KEY
				};
			})
			.filter((chapter): chapter is PluginChapter => chapter !== null)
			.sort((a, b) => a.number - b.number);
		return this.present({ ...manga, chapters }, images);
	}

	async getPages(chapter: PluginChapter, images: ImageContext): Promise<PluginPage[]> {
		const chapterUrl = sourceUrl(chapter.url);
		const html = await this.getText(chapterUrl, this.headers);
		const $ = load(html);
		const pages = $(".flex > img:not([alt])")
			.toArray()
			.map((element) => {
				const image = $(element);
				const raw =
					image.attr("src") ||
					image.attr("data-src") ||
					image.attr("data-original") ||
					image.attr("data-lazy-src") ||
					"";
				if (!raw) throw new Error("OmegaScans reader page is missing an image URL");
				return absoluteUrl(raw, chapterUrl);
			});
		if (pages.length === 0 && /paywall.{0,100}true|paid chapter|purchase/i.test(html)) {
			throw new Error("This OmegaScans chapter is paid or restricted and cannot be read without access");
		}
		return pages.map((url) => ({
			url: images.registerImage(url, { headers: this.headers })
		}));
	}

	async getTags(): Promise<PluginTag[]> {
		const html = await this.getText(`${BASE}/comics`, this.headers);
		return tagsFromHtml(html);
	}
}

export const parser = new OmegaScansParser();
