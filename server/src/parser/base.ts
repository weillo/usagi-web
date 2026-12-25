import type {
	BrowseResult,
	ImageContext,
	MangaParser,
	PluginChapter,
	PluginManga,
	PluginPage,
	SourceCapabilities
} from "../models";
import { request, requestJson } from "../http";

/**
 * Base class for source parsers — the Node.js counterpart of
 * tsuki.core.AbstractMangaParser. Subclasses implement browse/search/
 * getDetails/getPages; shared source metadata lives here.
 */
export abstract class AbstractMangaParser implements MangaParser {
	abstract readonly sourceKey: string;
	abstract readonly title: string;
	abstract readonly lang: string;
	abstract readonly domain: string;
	readonly iconHue: number = 200;
	readonly capabilities: SourceCapabilities = { search: true, sortOrders: ["updated", "popular"] };

	abstract browse(
		kind: "popular" | "latest",
		options: { page: number; sort?: string },
		images: ImageContext
	): Promise<BrowseResult>;
	abstract search(query: string, page: number | undefined, images: ImageContext): Promise<BrowseResult>;
	abstract getDetails(manga: PluginManga, images: ImageContext): Promise<PluginManga>;
	abstract getPages(chapter: PluginChapter, images: ImageContext): Promise<PluginPage[]>;

	protected getJson<T = unknown>(url: string, headers?: Record<string, string>): Promise<T> {
		return requestJson<T>(url, { headers });
	}

	protected getText(url: string, headers?: Record<string, string>): Promise<string> {
		return request(url, { headers });
	}

	protected postJson<T = unknown>(
		url: string,
		body: unknown,
		headers?: Record<string, string>
	): Promise<T> {
		return requestJson<T>(url, { method: "POST", body, headers });
	}
}
