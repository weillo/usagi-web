/** Server port of tsuki.site.id.Komiku (GPL-3.0), using cheerio for Jsoup. */
import { load, type Cheerio, type CheerioAPI } from "cheerio";
import type { Element } from "domhandler";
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

const DOMAIN = "komiku.org";
const BASE = `https://${DOMAIN}`;
const API_BASE = `https://api.${DOMAIN}`;

function absoluteUrl(value: string, base = BASE): string {
	return new URL(value, base).href;
}

function sourceUrl(value: string): string {
	const url = new URL(value, BASE);
	if (url.protocol !== "https:" || (url.hostname !== DOMAIN && url.hostname !== `www.${DOMAIN}`)) {
		throw new Error(`Invalid Komiku source URL: ${value}`);
	}
	return url.href;
}

function relativeUrl(value: string): string {
	const url = new URL(value, BASE);
	return url.origin === new URL(BASE).origin
		? `${url.pathname}${url.search}${url.hash}`
		: value;
}

function imageUrl(value: string | undefined): string {
	if (!value) return "";
	return absoluteUrl(value.split("?")[0]);
}

function titleCase(value: string): string {
	return value.replace(/\b\p{L}/gu, (char) => char.toUpperCase());
}

function parseDate(value: string): number {
	if (!value) return 0;
	const relative = /(\d+)\s+(detik|menit|jam|hari|minggu|bulan|tahun)\s+lalu/i.exec(value);
	if (relative) {
		const amount = Number(relative[1]);
		const unit = relative[2].toLowerCase();
		const now = Date.now();
		if (unit === "detik") return now - amount * 1000;
		if (unit === "menit") return now - amount * 60_000;
		if (unit === "jam") return now - amount * 3_600_000;
		if (unit === "hari") return now - amount * 86_400_000;
		if (unit === "minggu") return now - amount * 7 * 86_400_000;
		const date = new Date(now);
		if (unit === "bulan") date.setMonth(date.getMonth() - amount);
		if (unit === "tahun") date.setFullYear(date.getFullYear() - amount);
		return date.getTime();
	}
	const date = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(value);
	if (date) return Date.UTC(Number(date[3]), Number(date[2]) - 1, Number(date[1]));
	const parsed = Date.parse(value);
	return Number.isNaN(parsed) ? 0 : parsed;
}

const ALL_GENRES: Array<[string, string]> = [
	["action", "Action"], ["adult", "Adult"], ["adventure", "Adventure"],
	["comedy", "Comedy"], ["cooking", "Cooking"], ["drama", "Drama"],
	["ecchi", "Ecchi"], ["fantasy", "Fantasy"], ["gender-bender", "Gender Bender"],
	["harem", "Harem"], ["historical", "Historical"], ["horror", "Horror"],
	["isekai", "Isekai"], ["josei", "Josei"], ["magic", "Magic"],
	["manga", "Manga"], ["manhwa", "Manhwa"], ["martial-arts", "Martial Arts"],
	["mature", "Mature"], ["mecha", "Mecha"], ["medical", "Medical"],
	["military", "Military"], ["mystery", "Mystery"], ["one-shot", "One Shot"],
	["psychological", "Psychological"], ["romance", "Romance"],
	["school-life", "School Life"], ["sci-fi", "Sci-fi"], ["seinen", "Seinen"],
	["shoujo", "Shoujo"], ["shounen", "Shounen"], ["slice-of-life", "Slice of Life"],
	["sports", "Sports"], ["supernatural", "Supernatural"], ["tragedy", "Tragedy"],
	["yaoi", "Yaoi"], ["yuri", "Yuri"],
	["academy", "Academy"], ["adaptation", "Adaptation"], ["apocalypse", "Apocalypse"],
	["beasts", "Beasts"], ["blacksmith", "Blacksmith"], ["comic", "Comic"],
	["crime", "Crime"], ["crossdressing", "Crossdressing"],
	["dark-fantasy", "Dark Fantasy"], ["demons", "Demons"],
	["doujinshi", "Doujinshi"], ["entertainment", "Entertainment"],
	["game", "Game"], ["genderswap", "Genderswap"], ["genius", "Genius"],
	["ghosts", "Ghosts"], ["gore", "Gore"], ["gyaru", "Gyaru"],
	["hentai", "Hentai"], ["knight", "Knight"], ["long-strip", "Long Strip"],
	["magical-girls", "Magical Girls"], ["mangatoon", "Mangatoon"],
	["martial-art", "Martial Art"], ["mc-rebirth", "MC Rebirth"],
	["monster", "Monster"], ["monster-girls", "Monster Girls"],
	["monsters", "Monsters"], ["murim", "Murim"], ["music", "Music"],
	["office-workers", "Office Workers"], ["oneshot", "Oneshot"],
	["police", "Police"], ["regression", "Regression"],
	["reincarnation", "Reincarnation"], ["revenge", "Revenge"],
	["school", "School"], ["sexual-violence", "Sexual Violence"],
	["shotacon", "Shotacon"], ["shoujo-ai", "Shoujo Ai"],
	["shounen-ai", "Shounen Ai"], ["slow-life", "Slow Life"],
	["smut", "Smut"], ["sport", "Sport"], ["strategy", "Strategy"],
	["super-power", "Super Power"], ["survival", "Survival"],
	["sword-fight", "Sword Fight"], ["sword-master", "Sword Master"],
	["swormanship", "Swormanship"], ["system", "System"],
	["thriller", "Thriller"], ["trauma", "Trauma"], ["vampire", "Vampire"],
	["villainess", "Villainess"], ["violence", "Violence"],
	["web-comic", "Web Comic"], ["webtoon", "Webtoon"],
	["webtoons", "Webtoons"], ["xianxia", "Xianxia"], ["xuanhuan", "Xuanhuan"]
];

export class KomikuParser extends AbstractMangaParser {
	readonly sourceKey = "komiku";
	readonly title = "Komiku";
	readonly lang = "id";
	readonly domain = DOMAIN;
	readonly iconHue = 120;
	readonly capabilities: SourceCapabilities = {
		search: true,
		sortOrders: ["updated", "popular", "newest", "alphabetical"]
	};

	private readonly headers = {
		Referer: `${BASE}/`,
		"Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7"
	};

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

	private mangaFromElement($: CheerioAPI, element: Element): PluginManga | null {
		const root = $(element);
		let link = root.find("div.bgei a[href*='/manga/']").first();
		if (link.length === 0) link = root.find("a[href*='/manga/']").first();
		const href = link.attr("href");
		if (!href) return null;
		const title = root.find("div.kan h3").first().text().trim();
		if (!title) return null;
		const image = root.find("div.bgei img").first();
		const cover = imageUrl(image.attr("data-src") || image.attr("src") || "");
		const url = relativeUrl(href);
		return {
			uid: url,
			title,
			altTitles: [],
			url,
			publicUrl: absoluteUrl(href),
			rating: -1,
			isNsfw: false,
			contentRating: null,
			coverUrl: cover,
			state: null,
			authors: [],
			source: this.sourceKey,
			description: root.find("div.kan p").first().text().trim() || undefined,
			tags: []
		};
	}

	private async fetchList(
		page: number,
		order: string,
		query: string | undefined,
		images: ImageContext
	): Promise<BrowseResult> {
		let url: URL;
		if (query?.trim()) {
			url = new URL(`${API_BASE}/`);
			url.searchParams.set("post_type", "manga");
			url.searchParams.set("s", query.trim());
			if (page > 1) url.searchParams.set("page", String(page));
		} else {
			url = new URL(`${API_BASE}/manga/page/${page}/`);
			url.searchParams.set("orderby", order);
		}
		const $ = await this.fetchDoc(url.toString());
		const items = $("div.bge")
			.toArray()
			.map((element) => this.mangaFromElement($, element))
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
		const order =
			requested === "popular"
				? "meta_value_num"
				: requested === "newest"
					? "date"
					: requested === "alphabetical"
						? "title"
						: "modified";
		return this.fetchList(options.page, order, undefined, images);
	}

	async search(query: string, page: number | undefined, images: ImageContext): Promise<BrowseResult> {
		return this.fetchList(page ?? 1, "modified", query, images);
	}

	async getDetails(manga: PluginManga, images: ImageContext): Promise<PluginManga> {
		const $ = await this.fetchDoc(sourceUrl(manga.url));
		const rows = $("#Daftar_Chapter tr")
			.filter((_index, row) => $(row).find("td.judulseries").length > 0)
			.toArray()
			.reverse();
		const chapters: PluginChapter[] = rows.map((row, index) => {
			const element = $(row);
			const link = element.find("td.judulseries a").first();
			const href = link.attr("href") ?? "";
			const url = relativeUrl(href);
			const title = link.find("span").first().text().trim() || link.text().trim();
			return {
				uid: url,
				mangaUid: manga.uid,
				title,
				number: index + 1,
				volume: 0,
				url,
				scanlator: null,
				uploadDate: parseDate(element.find("td.tanggalseries").first().text().trim()),
				branch: null,
				source: this.sourceKey
			};
		});

		const tags: PluginTag[] = [];
		const seenTags = new Set<string>();
		$("ul.genre li.genre a, table.inftable a[href*='/genre/']").each((_index, element) => {
			const href = $(element).attr("href") ?? "";
			const match = /\/genre\/([^/?#]+)/.exec(href);
			if (!match || seenTags.has(match[1])) return;
			seenTags.add(match[1]);
			const title = $(element).find("span[itemprop='genre']").first().text().trim() || $(element).text().trim();
			if (title) tags.push({ key: match[1], title: titleCase(title) });
		});

		const infoRow = (label: string) =>
			$("table.inftable tr")
				.filter((_index, row) => $(row).find("td").first().text().includes(label))
				.first();
		const statusText = infoRow("Status").find("td").last().text();
		const state: PluginManga["state"] = /ongoing/i.test(statusText)
			? "ongoing"
			: /completed|tamat|end/i.test(statusText)
				? "finished"
				: null;
		const author = infoRow("Pengarang").find("td").last().text().trim();
		const altTitle = infoRow("Judul Indonesia").find("td").last().text().trim();
		const thumbnail = imageUrl($("div.ims > img").first().attr("data-src") || $("div.ims > img").first().attr("src") || "");
		const description = $("#Sinopsis > p").first().text().trim() || manga.description;
		const title = $("#Judul h1 span[itemprop='name']").first().text().trim() || manga.title;

		return this.present(
			{
				...manga,
				title,
				publicUrl: absoluteUrl(manga.url),
				altTitles: altTitle ? [altTitle] : [],
				description,
				state: state ?? manga.state,
				authors: author ? [author] : [],
				tags,
				chapters,
				coverUrl: thumbnail || manga.coverUrl
			},
			images
		);
	}

	async getPages(chapter: PluginChapter, images: ImageContext): Promise<PluginPage[]> {
		const chapterUrl = sourceUrl(chapter.url);
		const $ = await this.fetchDoc(chapterUrl);
		return $("#Baca_Komik img")
			.toArray()
			.map((element) => {
				const image = $(element);
				const raw = image.attr("data-src") || image.attr("src") || "";
				if (!raw) return null;
				return { url: images.registerImage(absoluteUrl(raw, chapterUrl), { headers: this.headers }) };
			})
			.filter((page): page is PluginPage => page !== null);
	}

	getTags(): PluginTag[] {
		return ALL_GENRES.map(([key, title]) => ({ key, title }));
	}
}

export const parser = new KomikuParser();
