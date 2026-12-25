/**
 * Server port of tsuki.site.all.MangaDexParser (GPL-3.0).
 * Uses the public MangaDex JSON API. All requests run on the Node.js server.
 */
import { AbstractMangaParser } from "../parser/base";
import type {
	BrowseResult,
	ImageContext,
	PluginChapter,
	PluginManga,
	PluginPage,
	PluginTag
} from "../models";

const API = "https://api.mangadex.org";
const DOMAIN = "mangadex.org";
const PAGE_SIZE = 20;
const CHAPTERS_PAGE_SIZE = 500;
const CHAPTERS_MAX_COUNT = 10_000;
const CONTENT_RATING_PARAMS =
	"&contentRating[]=safe&contentRating[]=suggestive&contentRating[]=erotica&contentRating[]=pornographic";

type JsonObject = Record<string, any>;

function asObject(value: unknown): JsonObject {
	return (value ?? {}) as JsonObject;
}

function asArray(value: unknown): unknown[] {
	return Array.isArray(value) ? value : [];
}

function selectByLocale(obj: JsonObject | null | undefined): string | null {
	if (!obj) return null;
	for (const key of ["en", "ja"]) {
		const v = obj[key];
		if (typeof v === "string" && v.trim() !== "") return v;
	}
	for (const v of Object.values(obj)) {
		if (typeof v === "string" && v.trim() !== "") return v;
	}
	return null;
}

function relationshipsByType(json: JsonObject): Map<string, JsonObject[]> {
	const map = new Map<string, JsonObject[]>();
	for (const rel of asArray(json["relationships"])) {
		const r = asObject(rel);
		const type = String(r["type"] ?? "");
		const list = map.get(type) ?? [];
		list.push(r);
		map.set(type, list);
	}
	return map;
}

function mapTag(tag: unknown): PluginTag {
	const t = asObject(tag);
	const attrs = asObject(t["attributes"]);
	return {
		key: String(t["id"] ?? ""),
		title: selectByLocale(asObject(attrs["name"])) ?? String(t["id"] ?? "")
	};
}

function fetchManga(json: JsonObject, chapters?: PluginChapter[]): PluginManga {
	const id = String(json["id"] ?? "");
	const attrs = asObject(json["attributes"]);
	const rels = relationshipsByType(json);

	const coverRel = rels.get("cover_art")?.[0];
	const coverFile = coverRel ? String(asObject(coverRel["attributes"])["fileName"] ?? "") : "";
	const cover = coverFile ? `https://uploads.${DOMAIN}/covers/${id}/${coverFile}` : "";

	const authors = new Set<string>();
	for (const type of ["author", "artist"]) {
		for (const rel of rels.get(type) ?? []) {
			const name = asObject(rel["attributes"])["name"];
			if (typeof name === "string" && name) authors.add(name);
		}
	}

	const altTitles = new Set<string>();
	for (const alt of asArray(attrs["altTitles"])) {
		const v = selectByLocale(asObject(alt));
		if (v) altTitles.add(v);
	}

	const contentRatingRaw = String(attrs["contentRating"] ?? "");
	const isNsfw = contentRatingRaw === "pornographic";

	return {
		uid: id,
		title: selectByLocale(asObject(attrs["title"])) ?? "Unknown title",
		altTitles: [...altTitles],
		url: id,
		publicUrl: `https://${DOMAIN}/title/${id}`,
		rating: -1,
		isNsfw,
		contentRating: isNsfw ? "18+" : contentRatingRaw === "safe" ? null : contentRatingRaw || null,
		coverUrl: cover ? `${cover}.256.jpg` : "",
		largeCoverUrl: cover || undefined,
		state:
			attrs["status"] === "ongoing"
				? "ongoing"
				: attrs["status"] === "completed"
					? "finished"
					: attrs["status"] === "hiatus"
						? "paused"
						: attrs["status"] === "cancelled"
							? "abandoned"
							: null,
		authors: [...authors],
		source: "mangadex",
		description: selectByLocale(asObject(attrs["description"])) ?? undefined,
		tags: asArray(attrs["tags"]).map((t) => mapTag(t)),
		chapters
	};
}

function mapChapter(json: unknown, mangaUid: string): PluginChapter | null {
	const jo = asObject(json);
	const attrs = asObject(jo["attributes"]);
	if (attrs["externalUrl"] !== null && attrs["externalUrl"] !== undefined) return null;
	const id = String(jo["id"] ?? "");
	const rels = relationshipsByType(jo);
	const group = rels.get("scanlation_group")?.[0];
	const scanlator = group ? asObject(group["attributes"])["name"] : null;
	const uploaded = Date.parse(String(attrs["publishAt"] ?? ""));
	return {
		uid: id,
		mangaUid,
		title: typeof attrs["title"] === "string" ? attrs["title"] : null,
		number: typeof attrs["chapter"] === "number" ? attrs["chapter"] : 0,
		volume: typeof attrs["volume"] === "number" ? attrs["volume"] : 0,
		url: id,
		scanlator: typeof scanlator === "string" ? scanlator : null,
		uploadDate: Number.isNaN(uploaded) ? 0 : uploaded,
		branch: null,
		source: "mangadex"
	};
}

export class MangaDexParser extends AbstractMangaParser {
	readonly sourceKey = "mangadex";
	readonly title = "MangaDex";
	readonly lang = "en";
	readonly domain = DOMAIN;
	readonly iconHue = 130;

	private buildListUrl(params: Record<string, string>, offset: number, sort?: string): string {
		const search = new URLSearchParams();
		search.set("limit", String(PAGE_SIZE));
		search.set("offset", String(offset));
		for (const inc of ["cover_art", "author", "artist"]) search.append("includes[]", inc);
		search.set("includedTagsMode", "AND");
		search.set("excludedTagsMode", "OR");
		for (const [k, v] of Object.entries(params)) search.set(k, v);
		const order = sort === "popular" ? "order[followedCount]=desc" : "order[latestUploadedChapter]=desc";
		return `${API}/manga?${search.toString()}${CONTENT_RATING_PARAMS}&${order}`;
	}

	private async fetchList(url: string): Promise<BrowseResult> {
		const json = asObject(await this.getJson(url));
		return {
			items: asArray(json["data"]).map((d) => fetchManga(asObject(d))),
			total: typeof json["total"] === "number" ? json["total"] : undefined
		};
	}

	async browse(
		kind: "popular" | "latest",
		options: { page: number; sort?: string },
		_images: ImageContext
	): Promise<BrowseResult> {
		const sort = options.sort ?? (kind === "popular" ? "popular" : "updated");
		return this.fetchList(this.buildListUrl({}, (options.page - 1) * PAGE_SIZE, sort));
	}

	async search(query: string, page: number | undefined, _images: ImageContext): Promise<BrowseResult> {
		return this.fetchList(this.buildListUrl({ title: query }, ((page ?? 1) - 1) * PAGE_SIZE));
	}

	async getDetails(manga: PluginManga, _images: ImageContext): Promise<PluginManga> {
		const mangaId = manga.url.replace(/^\//, "");
		const json = asObject(
			await this.getJson(`${API}/manga/${mangaId}?includes[]=artist&includes[]=author&includes[]=cover_art`)
		);
		const chapters = await this.loadChapters(mangaId);
		return fetchManga(asObject(json["data"]), chapters);
	}

	private async loadChapters(mangaId: string): Promise<PluginChapter[]> {
		const all: PluginChapter[] = [];
		let total = Infinity;
		let offset = 0;
		while (offset < total && offset < CHAPTERS_MAX_COUNT) {
			const limit = Math.min(CHAPTERS_PAGE_SIZE, CHAPTERS_MAX_COUNT - offset);
			const url =
				`${API}/manga/${mangaId}/feed?limit=${limit}` +
				`&includes[]=scanlation_group&order[volume]=asc&order[chapter]=asc&offset=${offset}` +
				CONTENT_RATING_PARAMS;
			const json = asObject(await this.getJson(url));
			if (json["result"] !== "ok") {
				const errors = asArray(json["errors"]).map((e) => asObject(e)["detail"]).filter(Boolean).join("\n");
				throw new Error(errors || `Failed to load chapters (offset ${offset})`);
			}
			total = typeof json["total"] === "number" ? json["total"] : offset;
			const data = asArray(json["data"]);
			if (data.length === 0) break;
			for (const d of data) {
				const c = mapChapter(d, mangaId);
				if (c) all.push(c);
			}
			offset += data.length;
		}
		return all;
	}

	async getPages(chapter: PluginChapter, _images: ImageContext): Promise<PluginPage[]> {
		const json = asObject(await this.getJson(`${API}/at-home/server/${chapter.url}?forcePort443=false`));
		const chapterJson = asObject(json["chapter"]);
		const baseUrl = String(json["baseUrl"] ?? "");
		const hash = String(chapterJson["hash"] ?? "");
		const prefix = `${baseUrl}/data/${hash}/`;
		// MangaDex's image CDN allows direct hotlinking — return URLs as-is.
		return asArray(chapterJson["data"]).map((p) => ({ url: prefix + String(p) }));
	}
}

export const parser = new MangaDexParser();
