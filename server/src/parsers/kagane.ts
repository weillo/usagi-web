/**
 * Server port of tsuki.site.all.Kagane (GPL-3.0).
 *
 * Unlike the browser version, the Node.js server CAN send the Origin/Referer
 * and x-integrity-token headers the API expects. Cloudflare challenges still
 * cannot be solved server-side — they surface as a clear error instead of the
 * Android WebView prompt, matching the original's failure mode.
 */
import { AbstractMangaParser } from "../parser/base";
import { HttpError, request } from "../http";
import type {
	BrowseResult,
	ImageContext,
	PluginChapter,
	PluginManga,
	PluginPage,
	PluginTag
} from "../models";

const DOMAIN = "kagane.moe";
const API = `https://${DOMAIN}`;
const PAGE_SIZE = 35;

const UUID_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

const KAGANE_LANGS = [
	"en", "ja", "ko", "zh-Hans", "zh-Hant", "es", "es-419", "fr", "de", "pt", "pt-BR",
	"ru", "it", "id", "vi", "th", "pl", "hi", "ar"
];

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

function num(value: unknown): number | null {
	if (typeof value === "number" && Number.isFinite(value)) return value;
	if (typeof value === "string" && value.trim() !== "") {
		const n = Number(value);
		if (Number.isFinite(n)) return n;
	}
	return null;
}

function intOrNull(value: string | null): number | null {
	if (!value || !/^-?\d+$/.test(value.trim())) return null;
	return parseInt(value.trim(), 10);
}

function isCloudflareChallenge(text: string): boolean {
	const t = text.toLowerCase();
	return (
		t.includes("cf-mitigated") ||
		t.includes("just a moment") ||
		t.includes("challenges.cloudflare.com") ||
		t.includes("/cdn-cgi/challenge-platform/") ||
		t.includes("sorry, you have been blocked") ||
		t.includes("cf-error-details") ||
		t.includes("cf-chl-bypass")
	);
}

function parseJsonResponse(text: string, url: string): JsonObject {
	if (isCloudflareChallenge(text)) {
		throw new Error(
			`Cloudflare verification required for ${DOMAIN}. Open the site in a browser to obtain a clearance cookie; server-side fetching cannot bypass it.`
		);
	}
	try {
		return JSON.parse(text) as JsonObject;
	} catch {
		throw new Error(`Invalid JSON response from ${url}`);
	}
}

function parseContentRating(value: string | null): string | null {
	switch (value?.toLowerCase()) {
		case "safe":
			return "safe";
		case "suggestive":
			return "suggestive";
		case "adult":
		case "erotica":
		case "pornographic":
			return "18+";
		default:
			return null;
	}
}

function chapterNumberOrNull(value: string | null): number | null {
	if (!value) return null;
	const n = Number(value.trim().replace(",", "."));
	return Number.isFinite(n) ? n : null;
}

function parseDate(value: string | null): number {
	if (!value) return 0;
	const t = Date.parse(value);
	return Number.isNaN(t) ? 0 : t;
}

interface ManifestPage {
	pageNumber: number;
	pageUuid: string;
	ext: string | null;
}

export class KaganeParser extends AbstractMangaParser {
	readonly sourceKey = "kagane";
	readonly title = "Kagane";
	readonly lang = "multi";
	readonly domain = DOMAIN;
	readonly iconHue = 280;

	/** data-saver image variant (Kotlin config key, defaults to false) */
	dataSaver = false;

	private readonly headers = {
		Referer: `${API}/`,
		Origin: API
	};

	private integrityToken = "";
	private integrityTokenExp = 0;

	private get isIntegrityTokenValid(): boolean {
		return this.integrityToken !== "" && Date.now() < this.integrityTokenExp;
	}

	private async jsonGet(url: string, headers: Record<string, string> = {}): Promise<JsonObject> {
		return parseJsonResponse(await this.checkedRequest(url, { headers: { ...this.headers, ...headers } }), url);
	}

	private async jsonPost(
		url: string,
		body: unknown,
		headers: Record<string, string> = {}
	): Promise<JsonObject> {
		return parseJsonResponse(
			await this.checkedRequest(url, { method: "POST", body, headers: { ...this.headers, ...headers } }),
			url
		);
	}

	/** Kagane answers Cloudflare blocks with HTTP 403 — surface that honestly. */
	private async checkedRequest(
		url: string,
		options: Parameters<typeof request>[1]
	): Promise<string> {
		try {
			return await request(url, options);
		} catch (err) {
			if (err instanceof HttpError && err.status === 403) {
				throw new Error(
					`Access to ${DOMAIN} is blocked (HTTP 403, Cloudflare). Server-side fetching cannot bypass anti-bot protection — this source requires a clearance cookie obtained in a browser, or a server on an allowed network.`
				);
			}
			throw err;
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

	/* ---------- browse / search ---------- */

	async browse(
		kind: "popular" | "latest",
		options: { page: number; sort?: string },
		images: ImageContext
	): Promise<BrowseResult> {
		return this.fetchList(options.page, options.sort ?? (kind === "popular" ? "popular" : "updated"), undefined, images);
	}

	async search(query: string, page: number | undefined, images: ImageContext): Promise<BrowseResult> {
		return this.fetchList(page ?? 1, undefined, query, images);
	}

	private async fetchList(
		page: number,
		sort: string | undefined,
		query: string | undefined,
		images: ImageContext
	): Promise<BrowseResult> {
		const sortParam = sort === "popular" ? "total_views,desc" : "updated_at,desc";

		const url = new URL(`${API}/api/v2/search/series`);
		url.searchParams.set("page", String(page - 1));
		url.searchParams.set("size", String(PAGE_SIZE));
		url.searchParams.set("sort", sortParam);
		if (query) url.searchParams.set("exact", "1");

		const body: JsonObject = {
			source_type: ["Official", "Unofficial", "Mixed"],
			content_lang: KAGANE_LANGS,
			content_rating: ["Safe", "Suggestive", "Erotica", "Pornographic"]
		};
		if (query) body["title"] = query;

		const response = await this.jsonPost(url.toString(), body);
		const content = asArray(response["content"] ?? asObject(response["result"])["items"]);
		const items: PluginManga[] = [];
		for (const entry of content) {
			const item = asObject(entry);
			const id = str(item["id"]) ?? str(item["series_id"]);
			const name = str(item["name"]) ?? str(item["title"]);
			if (!id || !name) continue;
			const src = str(item["source"]) ?? str(item["source_name"]);
			const coverImageId = str(item["cover_image_id"]) ?? str(item["coverImageId"]);
			const coverUrl = coverImageId
				? `${API}/api/v2/image/${coverImageId}`
				: `${API}/api/v2/series/${id}/thumbnail`;
			items.push(
				this.present(
					{
						uid: id,
						title: src ? `${name} [${src}]` : name,
						altTitles: [],
						url: id,
						publicUrl: `https://${DOMAIN}/series/${id}`,
						rating: -1,
						isNsfw: false,
						contentRating: parseContentRating(str(item["content_rating"])),
						coverUrl,
						state: null,
						authors: [],
						source: "kagane",
						tags: []
					},
					images
				)
			);
		}
		return { items };
	}

	/** static genre list shipped with the source */
	getTags(): PluginTag[] {
		return GENRES.filter(([id]) => UUID_RE.test(id)).map(([id, title]) => ({ key: id, title }));
	}

	/* ---------- details ---------- */

	async getDetails(manga: PluginManga, images: ImageContext): Promise<PluginManga> {
		const seriesId = manga.url;
		const json = await this.jsonGet(`${API}/api/v2/series/${seriesId}`);

		const statusRaw = (
			str(json["publication_status"]) ??
			str(json["upload_status"]) ??
			str(json["status"]) ??
			""
		).toUpperCase();
		const state: PluginManga["state"] =
			statusRaw === "ONGOING"
				? "ongoing"
				: statusRaw === "COMPLETED" || statusRaw === "ENDED"
					? "finished"
					: statusRaw === "HIATUS"
						? "paused"
						: ["ABANDONED", "CANCELLED", "CANCELED", "DROPPED"].includes(statusRaw)
							? "abandoned"
							: null;

		const tags: PluginTag[] = [];
		for (const entry of asArray(json["genres"])) {
			if (typeof entry === "string") {
				if (UUID_RE.test(entry)) tags.push({ key: entry, title: entry });
			} else {
				const item = asObject(entry);
				const key = str(item["genre_id"]) ?? str(item["id"]);
				const name =
					str(item["genre_name"]) ??
					str(item["genreName"]) ??
					str(item["name"]) ??
					str(item["title"]);
				if (key && name) tags.push({ key, title: name });
			}
		}

		const authors = new Set<string>();
		for (const entry of asArray(json["authors"])) {
			if (typeof entry === "string") {
				const name = str(entry);
				if (name) authors.add(name);
			} else {
				const item = asObject(entry);
				const name = str(item["name"]) ?? str(item["title"]);
				if (name) authors.add(name);
			}
		}
		if (authors.size === 0) {
			for (const entry of asArray(json["series_staff"])) {
				const staff = asObject(entry);
				const role = String(staff["role"] ?? "").toLowerCase();
				if (["author", "story", "artist", "art"].some((r) => role.includes(r))) {
					const name = str(staff["name"]);
					if (name) authors.add(name);
				}
			}
		}

		const altTitles: string[] = [];
		for (const entry of asArray(json["series_alternate_titles"])) {
			const title = str(asObject(entry)["title"]);
			if (title) altTitles.push(title);
		}

		let description: string | undefined = str(json["description"]) ?? str(json["summary"]) ?? undefined;
		if (description) description = description.trim();
		if (altTitles.length > 0) {
			description =
				(description ? `${description}\n\n` : "") + `Associated Name(s):\n${altTitles.join("\n")}\n`;
		}
		description = description?.trim() || undefined;

		const firstCover = asArray(json["series_covers"])[0];
		const imageId = firstCover ? str(asObject(firstCover)["image_id"]) : null;
		const coverUrl = imageId ? `${API}/api/v2/image/${imageId}` : manga.coverUrl;

		let chapters = this.parseChapters(
			asArray(json["series_books"] ?? json["seriesBooks"] ?? json["books"] ?? json["content"]),
			seriesId
		);

		if (chapters.length === 0) {
			try {
				const listJson = await this.jsonGet(`${API}/api/v2/series/${seriesId}/books/list`);
				chapters = this.parseChapters(
					asArray(listJson["series_books"] ?? listJson["seriesBooks"] ?? listJson["content"]),
					seriesId
				);
			} catch {
				/* fall through to compact index */
			}
		}

		if (chapters.length === 0) {
			try {
				const indexJson = await this.jsonGet(`${API}/api/v2/series/${seriesId}/books/index?fields=List`);
				chapters = this.parseCompactChapterIndex(indexJson, seriesId);
			} catch {
				/* no chapters available */
			}
		}

		const ratingRaw = num(json["average_rating"] ?? json["averageRating"]);
		const rating = ratingRaw !== null && ratingRaw > 0 ? Math.min(Math.max(ratingRaw / 100, 0), 1) : -1;

		return this.present(
			{
				...manga,
				title: str(json["title"]) ?? manga.title,
				altTitles,
				coverUrl,
				description,
				state,
				authors: [...authors],
				tags,
				chapters,
				contentRating: parseContentRating(str(json["content_rating"])) ?? manga.contentRating,
				rating
			},
			images
		);
	}

	private parseChapters(content: unknown[], seriesId: string): PluginChapter[] {
		const chapters: PluginChapter[] = [];
		for (const entry of content) {
			const ch = asObject(entry);
			const chId = str(ch["book_id"]) ?? str(ch["id"]) ?? str(ch["bookId"]);
			if (!chId) continue;
			const chapterNo = str(ch["chapter_no"]);
			const chapterNumber = chapterNumberOrNull(chapterNo);
			const sortNumber = num(ch["sort_no"]) ?? num(ch["number_sort"]) ?? num(ch["numberSort"]);
			const number =
				sortNumber !== null && chapterNumber !== null && sortNumber >= chapterNumber
					? sortNumber
					: sortNumber !== null && chapterNumber === null
						? sortNumber
						: (chapterNumber ?? 0);
			const rawTitle = (str(ch["title"]) ?? str(ch["name"]) ?? "").trim();
			const chTitle = rawTitle || (chapterNo ? `Ch.${chapterNo}` : "") || `Chapter ${number}`;
			const volume = intOrNull(str(ch["volume_no"]) ?? str(ch["volume"])) ?? 0;
			const dateStr =
				str(ch["published_on"]) ??
				str(ch["release_date"]) ??
				str(ch["releaseDate"]) ??
				str(ch["created_at"]) ??
				null;
			const groups = asArray(ch["groups"])
				.map((g) => str(asObject(g)["title"]))
				.filter((t): t is string => t !== null);
			chapters.push({
				uid: `${seriesId}:${chId}`,
				mangaUid: seriesId,
				title: chTitle,
				number,
				volume,
				url: `/series/${seriesId}/reader/${chId}`,
				scanlator: groups.length > 0 ? groups.join(", ") : null,
				uploadDate: parseDate(dateStr),
				branch: null,
				source: "kagane"
			});
		}
		return this.sortChapters(chapters);
	}

	private parseCompactChapterIndex(json: JsonObject, seriesId: string): PluginChapter[] {
		const fieldsArr = asArray(json["fields"]);
		const booksArr = asArray(json["books"]);
		const groupsArr = asArray(json["groups"]);
		if (fieldsArr.length === 0 || booksArr.length === 0) return [];

		const fields = fieldsArr.map((f) => (typeof f === "string" && f.trim() ? f : null));
		if (fields.some((f) => f === null)) return [];
		const fieldNames = fields as string[];

		const groupTitles = groupsArr.map((g) => str(asObject(g)["title"]) ?? "");

		const chapters: PluginChapter[] = [];
		for (const entry of booksArr) {
			if (!Array.isArray(entry)) continue;
			const row = entry;
			const valueMap: JsonObject = {};
			for (let j = 0; j < fieldNames.length; j++) {
				if (j >= row.length) continue;
				const v = row[j];
				if (v === null || v === undefined) continue;
				valueMap[fieldNames[j]] = v;
			}

			const chId = str(valueMap["book_id"]);
			if (!chId) continue;
			const title = str(valueMap["title"]) ?? "";
			const releasedAt = num(valueMap["released_at"]);
			const sortNo = num(valueMap["sort_no"]) ?? 0;
			const chapterNo = str(valueMap["chapter_no"]);
			const volumeNo = str(valueMap["volume_no"]);

			const groupIx = asArray(valueMap["group_ix"])
				.map((v) => num(v))
				.filter((v): v is number => v !== null && v >= 0);
			const scanlators = groupIx
				.map((ix) => groupTitles[ix] ?? "")
				.filter((t) => t !== "")
				.join(", ");

			const number = chapterNumberOrNull(chapterNo) ?? sortNo;
			const volume = intOrNull(volumeNo) ?? 0;
			const chapterTitle = title || (chapterNo ? `Ch.${chapterNo}` : `Chapter ${number}`);

			chapters.push({
				uid: `${seriesId}:${chId}`,
				mangaUid: seriesId,
				title: chapterTitle,
				number,
				volume,
				url: `/series/${seriesId}/reader/${chId}`,
				scanlator: scanlators || null,
				uploadDate: releasedAt !== null ? releasedAt * 1000 : 0,
				branch: null,
				source: "kagane"
			});
		}
		return this.sortChapters(chapters);
	}

	private sortChapters(chapters: PluginChapter[]): PluginChapter[] {
		return chapters.sort(
			(a, b) =>
				a.number - b.number || a.volume - b.volume || (a.title ?? "").localeCompare(b.title ?? "")
		);
	}

	/* ---------- reader pages ---------- */

	private async getIntegrityToken(): Promise<string> {
		if (this.isIntegrityTokenValid) return this.integrityToken;
		const response = await this.jsonPost(`${API}/api/integrity`, {});
		const token = str(response["token"]);
		if (!token) throw new Error("Failed to retrieve integrity token");
		this.integrityToken = token;
		this.integrityTokenExp = (num(response["exp"]) ?? 0) * 1000;
		return token;
	}

	private async getChallengeResponse(chapterId: string): Promise<JsonObject> {
		const integrityToken = await this.getIntegrityToken();
		return this.jsonPost(
			`${API}/api/v2/books/${chapterId}?is_datasaver=${this.dataSaver}`,
			{},
			{ "x-integrity-token": integrityToken }
		);
	}

	private parseManifestPages(challenge: JsonObject): ManifestPage[] {
		const pagesJson = asArray(asObject(challenge["manifest"])["pages"] ?? challenge["pages"]);
		const pages: ManifestPage[] = [];
		for (let i = 0; i < pagesJson.length; i++) {
			const page = asObject(pagesJson[i]);
			const pageUuid =
				str(page["page_id"]) ??
				str(page["pageId"]) ??
				str(page["page_uuid"]) ??
				str(page["pageUuid"]);
			if (!pageUuid) continue;
			pages.push({
				pageNumber:
					num(page["page_no"]) ?? num(page["pageNo"]) ?? num(page["page_number"]) ?? i + 1,
				pageUuid,
				ext: str(page["ext"])
			});
		}
		return pages;
	}

	async getPages(chapter: PluginChapter, images: ImageContext): Promise<PluginPage[]> {
		const pathParts = chapter.url.split("/").filter(Boolean);
		if (pathParts.length < 4) throw new Error(`Invalid chapter URL format: ${chapter.url}`);
		const chapterId = pathParts[pathParts.length - 1];

		const challenge = await this.getChallengeResponse(chapterId);
		const accessToken = str(challenge["access_token"]) ?? str(challenge["accessToken"]);
		const cacheUrl = str(challenge["cache_url"]) ?? str(challenge["cacheUrl"]);
		if (!accessToken) throw new Error("Invalid challenge response: missing access token");
		if (!cacheUrl) throw new Error("Invalid challenge response: missing cache url");

		const pages = this.parseManifestPages(challenge);
		if (pages.length === 0) throw new Error("Invalid challenge response: missing pages manifest");
		pages.sort((a, b) => a.pageNumber - b.pageNumber);

		return pages.map((page) => {
			const ext = page.ext || "jxl";
			const url =
				`${cacheUrl}/api/v2/books/page` +
				`${this.dataSaver ? "/datasaver" : ""}` +
				`/${chapterId}/${page.pageUuid}.${ext}?token=${encodeURIComponent(accessToken)}`;
			return {
				url: images.registerImage(url, {
					headers: this.headers,
					// JPEG XL is not displayable in most browsers — transcode server-side
					transcodeToJpeg: ext.toLowerCase() === "jxl"
				})
			};
		});
	}
}

/** genre id -> title, as shipped in the Kotlin companion object */
const GENRES: Array<[string, string]> = [
	["019bef86-56a6-71a1-af75-c1e43f48fba4", "4-koma"],
	["019c3a02-5288-777a-b5d8-1bf9f79163ae", "AI"],
	["019c1fe4-fabf-7242-a0a8-7866f98f705e", "Action"],
	["019c1b6f-b682-7fee-9a9b-86e648b77e9e", "Adventure"],
	["019c1fea-1b14-72d5-b2f8-c3194c4e1efe", "Award Winning"],
	["019c1fe5-51fe-7f26-aee3-f057ac50f81d", "Comedy"],
	["019c3a02-b00d-731d-884c-41460acc81e4", "Coming of Age"],
	["019c2043-f726-7f78-9c58-7caf4662bf1f", "Cooking"],
	["019c2043-d238-744b-8d5a-21bbc5166bd7", "Crime"],
	["019c1fe8-cad1-7842-82a7-db5a87fc0a5a", "Demons"],
	["019c1fea-2ddc-7e74-9935-a8b1b7782dd2", "Doujinshi"],
	["019c1b6f-3d3b-7528-a3e2-a791cfdcc4f7", "Drama"],
	["019c200d-6238-7364-9422-c50bd75e4e0d", "Ecchi"],
	["019c1fe9-da2f-7938-a795-2b862b221cb3", "Fan Colored"],
	["019c1b6f-51ed-7991-a796-a8ca26e86666", "Fantasy"],
	["019c1fe9-9527-7f47-bf28-36ab2d6d4acd", "Full Color"],
	["019c1fe7-5189-7619-9094-6e4b85c139ec", "Gender Bender"],
	["019c1fe6-6717-77fa-8205-85d8e8a8755c", "Gore"],
	["019c1fe8-74eb-73e6-840e-7916f145012e", "Harem"],
	["019c3a01-d241-7d44-836d-095b98d4dc1e", "Hentai"],
	["019c1fe6-7ea3-7741-9191-5ba94f6e9552", "Historical"],
	["019c1b6f-c2e3-7909-93cf-0a48a2f2278f", "Horror"],
	["019c1fe6-3ba5-7e76-aa0d-8756c314e2fa", "Isekai"],
	["019c1b70-101d-7c9c-a28c-cc2439104443", "Josei"],
	["019c1feb-8388-7c89-8c2d-ddfb530065e6", "LGBTQIA+"],
	["019c1fe8-2221-7d69-9cd2-b67d64924994", "Magic"],
	["019c1fe7-13fa-7019-a5a6-e7bbceb200f2", "Magical Girls"],
	["019c1fe8-4c93-7f12-a6f0-e805fe4ade21", "Martial Arts"],
	["019c2044-1fd9-7e84-b9c9-cbf20945a664", "Mecha"],
	["019c1fe7-2c1e-730c-af33-ca3bef3a161d", "Medical"],
	["019c1fe8-e822-7938-a04c-dee0a24f022c", "Military"],
	["019c1fe8-3261-7c3d-9103-428f9a54eb41", "Monsters"],
	["019c200f-1825-738c-b7c1-67266b9520b1", "Music"],
	["019c1b6f-7991-7edb-8c7f-df6876f09a94", "Mystery"],
	["019c1fe8-a048-7453-a06d-212678bf777a", "Office Workers"],
	["019c1fe9-f0a1-71c6-bbe0-6afc3822647a", "Official Colored"],
	["019c22cd-bb85-7541-9db6-7e6ea3394d0b", "Omegaverse"],
	["019c1fe9-ae8d-7294-bcc8-9bd4269b94d7", "Oneshot"],
	["019c1fe7-380c-72a5-8668-930c5e90ec44", "Philosophical"],
	["019c1fe9-4fe3-776a-b11c-a14d76a52e7d", "Police"],
	["019c1fe9-0e7c-7782-8265-c29ee6c19e79", "Post-Apocalyptic"],
	["019c1ee5-dfa9-7b69-86a8-16831c1d81fe", "Psychological"],
	["019c1fe8-5a6d-73bd-835d-16ae059bce6e", "Reincarnation"],
	["019c1fe8-8837-78de-a911-f54754c2e713", "Reverse Harem"],
	["019beb9a-a36a-718c-b551-d917a0818cc7", "Romance"],
	["019c1fe7-db44-77a1-acc2-28c2bbb49ae1", "School Life"],
	["019c1fe5-b704-72a6-a676-a8ad87ebcdd8", "Sci-Fi"],
	["019c1fea-983f-7279-944e-8fb6e2cccdbc", "Seinen"],
	["019c1b6f-fe1c-7eed-b93b-e1bf6dff63fd", "Shoujo"],
	["019c1ee5-626f-7284-b5e8-8f3df5c5f76b", "Shoujo Ai"],
	["019c1fea-85c7-76a7-996a-b41ce0cb05f8", "Shounen"],
	["019c1ee5-4be9-766d-b545-5b87d7cdff96", "Shounen Ai"],
	["019c1fe5-84d9-7a67-9240-1f303dc231bc", "Slice of Life"],
	["019c2042-2a6f-7bcb-9c29-6098b8426aee", "Smut"],
	["019c1fe6-bc40-7aa4-bac6-29a6cc29b559", "Sports"],
	["019c1b6f-9c7b-77a0-8b54-e62925422b91", "Supernatural"],
	["019c1fe8-b2ab-7e15-a55b-9fb28901cc9d", "Survival"],
	["019c1fe6-0228-7052-98a2-fe6df7994d93", "Thriller"],
	["019c1fe8-f932-7a19-a502-4ad6a2adfae4", "Time Travel"],
	["019c1fe6-211d-7e73-927d-3c54b66a9055", "Tragedy"],
	["019c1fe9-78cc-7d2e-be56-cc3f8442ccf0", "Vampires"],
	["019c1fe9-21a7-7bbd-9763-10a5855a8e5c", "Video Games"],
	["019c1fe9-3609-73d2-b4bf-8420cc15c5b2", "Villainess"],
	["019c1fe7-0344-755b-b4df-c019f4cdbc21", "Wuxia"],
	["019c1ee5-38f9-7324-9f7d-07a01dbf88a6", "Yaoi"],
	["019c1ee5-7e79-7fd2-8fcc-de739858c851", "Yuri"]
];

export const parser = new KaganeParser();
