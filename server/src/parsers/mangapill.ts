/**
 * Server port of tsuki.site.en.MangaPill (GPL-3.0).
 * HTML scraping with cheerio (the Node.js equivalent of Jsoup).
 * Images require a Referer header, so they are delivered via /api/img.
 */
import { load, type Cheerio, type CheerioAPI } from "cheerio";
import type { Element } from "domhandler";
import { AbstractMangaParser } from "../parser/base";
import type {
	BrowseResult,
	ImageContext,
	PluginChapter,
	PluginManga,
	PluginPage,
	PluginTag
} from "../models";

const DOMAIN = "mangapill.com";
const BASE = `https://${DOMAIN}`;
const GROUP_RE = /^Group (\d+)\s/;

function abs(href: string): string {
	return new URL(href, BASE).href;
}

function extractChapterNumber(value: string): number {
	const patterns = [
		/(?:chapter|ch\.?|episode|ep\.?)\s*([0-9]+(?:\.[0-9]+)?)/i,
		/([0-9]+(?:\.[0-9]+)?)\s*(?:-|–|—)?\s*$/,
		/([0-9]+(?:\.[0-9]+)?)/
	];
	for (const re of patterns) {
		const m = re.exec(value);
		if (m) {
			const n = Number(m[1]);
			if (Number.isFinite(n)) return n;
		}
	}
	return 0;
}

export class MangaPillParser extends AbstractMangaParser {
	readonly sourceKey = "mangapill";
	readonly title = "MangaPill";
	readonly lang = "en";
	readonly domain = DOMAIN;
	readonly iconHue = 300;

	private readonly headers = { Referer: `${BASE}/` };

	// Trending and /chapters are single pages; cache raw items (covers are
	// proxied per-response so cached entries never hold expired image tokens).
	private popularCache: PluginManga[] = [];
	private latestCache: PluginManga[] = [];

	private async fetchDoc(url: string): Promise<CheerioAPI> {
		return load(await this.getText(url, this.headers));
	}

	private present(manga: PluginManga, images: ImageContext): PluginManga {
		return {
			...manga,
			coverUrl: manga.coverUrl
				? images.registerImage(manga.coverUrl, { headers: this.headers })
				: ""
		};
	}

	private mangaFromElement(el: Cheerio<Element>): PluginManga | null {
		const a = el.find("a[href^='/manga/']").first();
		const href = (a.attr("href") ?? "").replace(/\/$/, "");
		if (!href) return null;
		const title = el.find("div.line-clamp-2").first().text().trim() || "Unknown title";
		const img = el.find("img").first();
		const coverRaw = img.attr("data-src") || img.attr("src") || "";
		return {
			uid: href,
			title,
			altTitles: [],
			url: href,
			publicUrl: abs(href),
			rating: -1,
			isNsfw: false,
			contentRating: null,
			coverUrl: coverRaw ? abs(coverRaw) : "",
			state: null,
			authors: [],
			source: "mangapill",
			tags: []
		};
	}

	private cardsFromGrid($: CheerioAPI): PluginManga[] {
		const seen = new Set<string>();
		const out: PluginManga[] = [];
		$(".grid > div:not([class])")
			.toArray()
			.forEach((el) => {
				const manga = this.mangaFromElement($(el));
				if (manga && !seen.has(manga.uid)) {
					seen.add(manga.uid);
					out.push(manga);
				}
			});
		return out;
	}

	private async fetchPopular(): Promise<PluginManga[]> {
		const $ = await this.fetchDoc(`${BASE}/`);
		// jsoup: div:has(h4:contains(Trending)) > .grid > div:not([class])
		const h4 = $("h4")
			.filter((_i, el) => $(el).text().includes("Trending"))
			.first();
		const section = h4.closest("div");
		if (section.length === 0) return [];
		const seen = new Set<string>();
		const out: PluginManga[] = [];
		section
			.find(".grid > div:not([class])")
			.toArray()
			.forEach((el) => {
				const manga = this.mangaFromElement($(el));
				if (manga && !seen.has(manga.uid)) {
					seen.add(manga.uid);
					out.push(manga);
				}
			});
		return out;
	}

	private async fetchLatest(): Promise<PluginManga[]> {
		const $ = await this.fetchDoc(`${BASE}/chapters`);
		return this.cardsFromGrid($);
	}

	private async fetchSearch(page: number, query: string): Promise<PluginManga[]> {
		const url = new URL(`${BASE}/search`);
		url.searchParams.set("page", String(page));
		if (query.trim()) url.searchParams.set("q", query.trim());
		const $ = await this.fetchDoc(url.toString());
		return this.cardsFromGrid($);
	}

	private slicePage(list: PluginManga[], page: number, pageSize: number): PluginManga[] {
		return list.slice((page - 1) * pageSize, page * pageSize);
	}

	async browse(
		kind: "popular" | "latest",
		options: { page: number; sort?: string },
		images: ImageContext
	): Promise<BrowseResult> {
		if (options.sort === "updated" || kind === "latest") {
			if (options.page === 1 || this.latestCache.length === 0) {
				this.latestCache = await this.fetchLatest();
			}
			return {
				items: this.slicePage(this.latestCache, options.page, 50).map((m) =>
					this.present(m, images)
				)
			};
		}
		if (options.page === 1 || this.popularCache.length === 0) {
			this.popularCache = await this.fetchPopular();
		}
		return {
			items: this.slicePage(this.popularCache, options.page, 50).map((m) =>
				this.present(m, images)
			)
		};
	}

	async search(query: string, page: number | undefined, images: ImageContext): Promise<BrowseResult> {
		const items = await this.fetchSearch(page ?? 1, query);
		return { items: items.map((m) => this.present(m, images)) };
	}

	async getDetails(manga: PluginManga, images: ImageContext): Promise<PluginManga> {
		const $ = await this.fetchDoc(abs(manga.url));

		const coverImg = $("div.container > div:first-child > div:first-child > img").first();
		const coverRaw = coverImg.attr("data-src") || coverImg.attr("src") || "";
		const cover = coverRaw ? abs(coverRaw) : manga.coverUrl;
		const altTitle = $("div.text-sm.text-secondary").first().text().trim() || null;
		const description =
			$("div.container > div:first-child > div:last-child > div:nth-child(2) > p")
				.text()
				.trim() || undefined;

		let state: PluginManga["state"] = null;
		const statusLabel = $("label.text-secondary")
			.filter((_i, el) => $(el).text().trim() === "Status")
			.first();
		const statusText = statusLabel.next().text().trim();
		if (statusText === "publishing") state = "ongoing";
		else if (statusText === "finished") state = "finished";
		else if (statusText === "discontinued") state = "abandoned";
		else if (statusText === "on hiatus") state = "paused";
		else if (statusText === "not yet published") state = "upcoming";

		let tags: PluginTag[] = [];
		const genreBlock = $("div")
			.filter(
				(_i, el) =>
					$(el).find("label.text-secondary").first().text().trim() === "Genres"
			)
			.first();
		if (genreBlock.length > 0) {
			tags = genreBlock
				.find("a.text-sm.mr-1.text-brand")
				.toArray()
				.map((el) => {
					const href = $(el).attr("href") ?? "";
					return { key: href.split("/search?genre=")[1] ?? "", title: $(el).text().trim() };
				});
		}

		const chapters: PluginChapter[] = $("div#chapters a")
			.toArray()
			.map((el) => {
				const href = $(el).attr("href") ?? "";
				const rawTitle = $(el).text().trim();
				const group = GROUP_RE.exec(rawTitle)?.[1];
				return {
					uid: href,
					mangaUid: manga.uid,
					title: rawTitle,
					number: extractChapterNumber(rawTitle),
					volume: 0,
					url: href,
					scanlator: null,
					uploadDate: 0,
					branch: group ? `Group ${group}` : null,
					source: "mangapill"
				};
			});
		chapters.reverse(); // site lists newest first -> chronological

		const title = $("div.container h1").first().text().trim();
		const presented = this.present(
			{
				...manga,
				title: title || manga.title,
				coverUrl: cover,
				altTitles: altTitle ? [altTitle] : [],
				description,
				state,
				tags,
				chapters
			},
			images
		);
		return presented;
	}

	async getPages(chapter: PluginChapter, images: ImageContext): Promise<PluginPage[]> {
		const $ = await this.fetchDoc(abs(chapter.url));
		return $("picture img")
			.toArray()
			.map((el) => {
				const raw = $(el).attr("data-src") || $(el).attr("src") || "";
				if (!raw) return null;
				return { url: images.registerImage(abs(raw), { headers: this.headers }) };
			})
			.filter((p): p is PluginPage => p !== null);
	}

	/** available genre tags, scraped from the search page */
	async getTags(): Promise<PluginTag[]> {
		const $ = await this.fetchDoc(`${BASE}/search`);
		return $("div.m-1 label input")
			.toArray()
			.map((el) => {
				const title = $(el).attr("value") ?? "";
				return { key: title.replace(/ /g, "+"), title };
			})
			.filter((t) => t.title !== "");
	}
}

export const parser = new MangaPillParser();
