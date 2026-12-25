/**
 * REST client for the Node.js parser backend (server/).
 *
 * The frontend no longer executes parsers in the browser. All external
 * fetching and extraction happens server-side; this module only mirrors the
 * wire types from server/src/models.ts and calls the REST API.
 */

export const API_BASE: string = import.meta.env.VITE_API_BASE ?? "http://localhost:3001";

/** Resolve backend-mediated image URLs without changing external URLs. */
export function resolveImageUrl(url: string): string {
	if (url.startsWith("/api/")) {
		return `${API_BASE.replace(/\/+$/, "")}${url}`;
	}
	return url;
}

export interface PluginTag {
	key: string;
	title: string;
}

export type PluginMangaState =
	| "ongoing"
	| "finished"
	| "abandoned"
	| "paused"
	| "upcoming"
	| null;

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
	url: string;
}

export interface SourceCapabilities {
	search: boolean;
	sortOrders: string[];
}

export interface SourceInfo {
	key: string;
	title: string;
	lang: string;
	iconHue: number;
	capabilities: SourceCapabilities;
}

export class ApiError extends Error {
	constructor(
		message: string,
		readonly status: number
	) {
		super(message);
		this.name = "ApiError";
	}
}

/** GET JSON from the backend; throws ApiError with the server's message. */
export async function apiGet<T>(path: string): Promise<T> {
	let res: Response;
	try {
		res = await fetch(`${API_BASE}/api${path}`);
	} catch {
		throw new ApiError(
			`Cannot reach the parser backend at ${API_BASE}. Is it running? (npm --prefix server run dev)`,
			0
		);
	}
	const body = (await res.json().catch(() => null)) as { error?: string } | null;
	if (!res.ok) {
		throw new ApiError(body?.error ?? `Backend request failed (HTTP ${res.status})`, res.status);
	}
	return body as T;
}
