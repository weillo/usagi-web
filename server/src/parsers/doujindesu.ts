/**
 * Server port of tsuki.parsers.DoujinDesuParser / tsuki.site.id.nsfw.DoujinDesu
 * (GPL-3.0). The API response encryption and source-specific headers are ported
 * from Kotlin. Node's normal DNS resolver is used; the original custom DoH/DNS
 * fallback cannot be attached to fetch() and is not emulated here.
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

const DOMAIN = "doujin.desu.xxx";
const BASE = `https://${DOMAIN}`;
const PAGE_SIZE = 18;
const APP_SECRET = "dfdf72051dbfdc7d76889ebd31324e74";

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

function absoluteUrl(value: string): string {
	if (value.startsWith("//")) return `https:${value}`;
	if (/^https?:\/\//i.test(value)) return value;
	return new URL(value.startsWith("/") ? value : `/${value}`, BASE).href;
}

function htmlText(value: string): string {
	return load(`<div id="decoded">${value}</div>`)("#decoded").text();
}

function parseDate(value: string | null): number {
	if (!value) return 0;
	const parsed = Date.parse(value);
	return Number.isNaN(parsed) ? 0 : parsed;
}

function stateFromStatus(value: unknown): PluginManga["state"] {
	switch (String(value ?? "").toLowerCase()) {
		case "completed":
		case "finished":
			return "finished";
		case "ongoing":
		case "publishing":
			return "ongoing";
		default:
			return null;
	}
}

/** Kotlin's (a shl 5) - a is a 31x multiplier with signed 32-bit overflow. */
function keyComponent(e: number): string {
	const input = `doujindesu-scrapers-cannot-read-this-super-secret-salt-2026-v2_${e}`;
	let a = 0;
	for (const char of input) a = (Math.imul(a, 31) + char.charCodeAt(0)) | 0;
	let state = a !== 0 ? BigInt(a === -2147483648 ? a : Math.abs(a)) : 123456789n;
	let output = "";
	for (let i = 0; i < 32; i++) {
		state = (state * 1664525n + 1013904223n) % 4294967296n;
		output += String.fromCharCode(Number(33n + (state % 93n)));
	}
	return output;
}

function decryptionKeys(): string[] {
	const hour = Math.floor(Date.now() / 3_600_000);
	return [keyComponent(hour), keyComponent(hour - 1), keyComponent(hour + 1)];
}

function decryptBytes(encryptedHex: string, key: string): string {
	const bytes: number[] = [];
	for (let i = 0; i < encryptedHex.length; i += 2) {
		const chunk = encryptedHex.slice(i, i + 2);
		if (/^[0-9a-fA-F]{1,2}$/.test(chunk)) bytes.push(parseInt(chunk, 16));
	}
	let d = 42;
	let output = "";
	for (let index = 0; index < bytes.length; index++) {
		const byte = bytes[index];
		const value =
			(byte ^ key.charCodeAt(index % key.length) ^ ((index * 13) | 0) ^ d) & 0xff;
		output += String.fromCharCode(value);
		d = (d + byte) % 256;
	}
	return output;
}

/** Port of the source's yre + URLDecoder sequence. */
export function decryptDoujinDesu(encryptedHex: string): string {
	for (const key of decryptionKeys()) {
		try {
			return decodeURIComponent(decryptBytes(encryptedHex, key).replace(/\+/g, " "));
		} catch {
			// Try the previous/next hourly key, just like the Kotlin implementation.
		}
	}
	throw new Error("DoujinDesu decryption failed");
}

function mangaSlug(url: string): string {
	const match = /\/manga\/([^/?#]+)/.exec(url);
	const slug = match?.[1] ?? url.split(/[/?#]/).filter(Boolean).pop();
	if (!slug) throw new Error(`Invalid DoujinDesu manga URL: ${url}`);
	return slug;
}

function chapterId(url: string): string {
	const match = /\/reader\/([^/?#]+)/.exec(url);
	const id = match?.[1] ?? url.split(/[/?#]/).filter(Boolean).pop();
	if (!id) throw new Error(`Invalid DoujinDesu chapter URL: ${url}`);
	return id;
}

function cleanDescription(value: string | null): string | undefined {
	if (!value || value === "null") return undefined;
	let text = htmlText(value);
	const cutoff = /download\s+(batch|volume)/i.exec(text);
	if (cutoff) text = text.slice(0, cutoff.index);
	return text
		.replace(/^Sinopsis:\s*/i, "")
		.replace(/https?:\/\/\S+/g, "")
		.replace(/\[url=.*?\]|\[\/url\]/g, "")
		.trim() || undefined;
}

function genreTags(value: unknown): PluginTag[] {
	const tags: PluginTag[] = [];
	for (const entry of asArray(value)) {
		const genre = asObject(asObject(entry)["genres"]);
		const key = str(genre["slug"]);
		const title = str(genre["name"]);
		if (key && title) tags.push({ key, title });
	}
	return tags;
}

export class DoujinDesuParser extends AbstractMangaParser {
	readonly sourceKey = "doujindesu";
	readonly title = "DoujinDesu";
	readonly lang = "id";
	readonly domain = DOMAIN;
	readonly iconHue = 350;
	readonly capabilities: SourceCapabilities = {
		search: true,
		sortOrders: ["updated", "popular", "newest", "newest_asc", "alphabetical"]
	};

	private readonly headers = {
		"X-Requested-With": "XMLHttpRequest",
		Referer: `${BASE}/`,
		"X-App-Secret": APP_SECRET
	};

	private async fetchApi(url: string): Promise<unknown> {
		const response = asObject(await this.getJson(url, this.headers));
		const encrypted = str(response["_enc_resp_"]);
		if (!encrypted) throw new Error(`Missing encrypted response from ${url}`);
		try {
			return JSON.parse(decryptDoujinDesu(encrypted));
		} catch (error) {
			if (error instanceof Error && error.message === "DoujinDesu decryption failed") throw error;
			throw new Error(`Invalid decrypted DoujinDesu response from ${url}`);
		}
	}

	private present(manga: PluginManga, images: ImageContext): PluginManga {
		return {
			...manga,
			coverUrl: manga.coverUrl
				? images.registerImage(manga.coverUrl, { headers: this.headers })
				: ""
		};
	}

	private listManga(value: unknown): PluginManga | null {
		const item = asObject(value);
		const slug = str(item["slug"]);
		const title = str(item["title"]);
		if (!slug || !title) return null;
		const url = `/manga/${slug}`;
		const tags = genreTags(item["manga_genres"]);
		if (tags.length === 0) {
			for (const term of str(item["terms"])?.split(",") ?? []) {
				const parts = term.split(":");
				if (parts.length >= 2 && parts[1] === "genre") {
					const name = parts[0].trim();
					if (name) tags.push({ key: name.toLowerCase().replace(/ /g, "-"), title: name });
				}
			}
		}
		const rawRating = num(item["rating"]) ?? 0;
		const cover = str(item["cover_url"]);
		return {
			uid: url,
			title,
			altTitles: [],
			url,
			publicUrl: absoluteUrl(url),
			rating: rawRating > 0 ? rawRating / 10 : -1,
			isNsfw: true,
			contentRating: "18+",
			coverUrl: cover && cover !== "null" ? absoluteUrl(cover) : "",
			state: stateFromStatus(item["status"]),
			authors: [],
			source: this.sourceKey,
			tags
		};
	}

	private async fetchList(
		page: number,
		sort: string,
		query: string | undefined,
		images: ImageContext
	): Promise<BrowseResult> {
		const url = new URL(`${BASE}/api/manga`);
		url.searchParams.set("limit", String(PAGE_SIZE));
		url.searchParams.set("offset", String((page - 1) * PAGE_SIZE));
		url.searchParams.set("sort", sort);
		if (query) url.searchParams.set("search", query);
		const response = await this.fetchApi(url.toString());
		const items = asArray(response)
			.map((entry) => this.listManga(entry))
			.filter((manga): manga is PluginManga => manga !== null)
			.map((manga) => this.present(manga, images));
		return { items };
	}

	async browse(
		kind: "popular" | "latest",
		options: { page: number; sort?: string },
		images: ImageContext
	): Promise<BrowseResult> {
		const requested = options.sort ?? (kind === "popular" ? "popular" : "updated");
		const sort =
			requested === "popular"
				? "rating"
				: requested === "alphabetical"
					? "title_asc"
					: requested === "newest"
						? "newest"
						: requested === "newest_asc"
							? "oldest"
							: "latest_chapter";
		return this.fetchList(options.page, sort, undefined, images);
	}

	async search(query: string, page: number | undefined, images: ImageContext): Promise<BrowseResult> {
		return this.fetchList(page ?? 1, "latest_chapter", query.trim(), images);
	}

	async getDetails(manga: PluginManga, images: ImageContext): Promise<PluginManga> {
		const slug = mangaSlug(manga.url);
		const item = asObject(await this.fetchApi(`${BASE}/api/manga/${encodeURIComponent(slug)}`));
		const termMap = new Map<string, string[]>();
		for (const term of str(item["term_list"])?.split("|") ?? []) {
			const parts = term.split(":");
			if (parts.length === 3) {
				const values = termMap.get(parts[1]) ?? [];
				values.push(parts[0]);
				termMap.set(parts[1], values);
			}
		}

		const authors = new Set<string>();
		const addNames = (value: string | null) => {
			if (!value || value === "null" || value.toLowerCase() === "n/a") return;
			for (const name of value.split(",")) {
				const trimmed = name.trim();
				if (trimmed && trimmed.toLowerCase() !== "n/a") authors.add(trimmed);
			}
		};
		addNames(str(item["author"]));
		addNames(str(item["artist"]));
		if (authors.size === 0) {
			for (const key of ["author", "artist", "creator", "group"]) {
				for (const name of termMap.get(key) ?? []) {
					const trimmed = name.trim();
					if (trimmed && trimmed.toLowerCase() !== "n/a") authors.add(trimmed);
				}
			}
		}

		let tags = genreTags(item["manga_genres"]);
		if (tags.length === 0) {
			for (const term of str(item["term_list"])?.split("|") ?? []) {
				const parts = term.split(":");
				if (parts.length === 3 && parts[1] === "genre") tags.push({ key: parts[2], title: parts[0] });
			}
		}

		const chapters: PluginChapter[] = asArray(item["chapters"]).map((entry): PluginChapter | null => {
			const chapter = asObject(entry);
			const id = str(chapter["id"]);
			if (!id) return null;
			const number = num(chapter["chapter_number"]) ?? 0;
			const rawTitle = str(chapter["title"]);
			const title =
				rawTitle ??
				(Number.isInteger(number) ? `Chapter ${number.toFixed(0)}` : `Chapter ${number}`);
			const url = `/reader/${id}`;
			return {
				uid: url,
				mangaUid: manga.uid,
				title,
				number,
				volume: 0,
				url,
				scanlator: null,
				uploadDate: parseDate(str(chapter["created_at"])),
				branch: null,
				source: this.sourceKey
			};
		}).filter((chapter): chapter is PluginChapter => chapter !== null);
		chapters.sort((a, b) => a.number - b.number || a.uploadDate - b.uploadDate);

		const rawRating = num(item["rating"]) ?? 0;
		const cover = str(item["cover_url"]);
		const altTitles = (str(item["alt_titles"])?.split(/[|,]/) ?? [])
			.map((title) => title.trim())
			.filter(Boolean);
		return this.present(
			{
				...manga,
				title: str(item["title"]) ?? manga.title,
				publicUrl: absoluteUrl(manga.url),
				isNsfw: true,
				contentRating: "18+",
				authors: [...authors],
				altTitles,
				description: cleanDescription(str(item["description"])),
				state: stateFromStatus(item["status"]) ?? manga.state,
				rating: rawRating > 0 ? rawRating / 10 : manga.rating,
				tags,
				coverUrl: cover && cover !== "null" ? absoluteUrl(cover) : manga.coverUrl,
				chapters
			},
			images
		);
	}

	async getPages(chapter: PluginChapter, images: ImageContext): Promise<PluginPage[]> {
		const id = chapterId(chapter.url);
		const item = asObject(await this.fetchApi(`${BASE}/api/chapters/${encodeURIComponent(id)}`));
		let rawUrls = asArray(item["content_urls"]).map((url) => str(url)).filter((url): url is string => Boolean(url));
		if (rawUrls.length === 0) {
			const signed = item["signed_content_urls"];
			if (Array.isArray(signed)) {
				rawUrls = signed.map((url) => str(url)).filter((url): url is string => Boolean(url));
			} else if (typeof signed === "string" && signed) {
				try {
					rawUrls = asArray(JSON.parse(signed))
						.map((url) => str(url))
						.filter((url): url is string => Boolean(url));
				} catch {
					rawUrls = [];
				}
			}
		}
		return rawUrls.map((raw) => {
			const url = absoluteUrl(htmlText(raw));
			return { url: images.registerImage(url, { headers: this.headers }) };
		});
	}

	async getTags(): Promise<PluginTag[]> {
		const response = await this.fetchApi(`${BASE}/api/terms?taxonomy=genre`);
		const tags = asArray(response)
			.map((entry) => {
				const item = asObject(entry);
				const key = str(item["slug"]);
				const title = str(item["name"]);
				return key && title ? { key, title } : null;
			})
			.filter((tag): tag is PluginTag => tag !== null);
		return [
			...tags,
			...(["MANGA", "DOUJINSHI", "MANHWA"] as const).map((type) => ({
				key: `xtype:${type}`,
				title: `Exclude: ${type[0]}${type.slice(1).toLowerCase()}`
			}))
		];
	}
}

export const parser = new DoujinDesuParser();
