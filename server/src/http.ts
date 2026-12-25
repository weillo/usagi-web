/**
 * Server-side HTTP networking for parsers — replaces OkHttp.
 *
 * - custom User-Agent / Referer / Origin / Cookie headers (full control, unlike browsers)
 * - request timeouts and bounded retries
 * - small in-memory GET cache
 * - SSRF guard: only public HTTPS hosts may be requested
 */

/**
 * Identify as the app itself rather than impersonating a browser — several
 * sources (e.g. MangaDex) reject datacenter requests that pretend to be Chrome.
 * Sources that require a Referer receive it per-parser via RequestOptions.
 */
const USER_AGENT = "Usagi-Web/1.0 (manga reader; GPL-3.0)";

const DEFAULT_TIMEOUT_MS = 20_000;
const MAX_RETRIES = 2;
const CACHE_TTL_MS = 5 * 60_000;

export class HttpError extends Error {
	constructor(
		message: string,
		readonly url: string,
		readonly status?: number
	) {
		super(message);
		this.name = "HttpError";
	}
}

const PRIVATE_HOST_RE =
	/^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|::1|\[::1\]|fc|fd|fe80)/i;

/** SSRF guard: reject non-HTTPS or private/loopback hosts. */
export function assertPublicUrl(rawUrl: string): URL {
	let url: URL;
	try {
		url = new URL(rawUrl);
	} catch {
		throw new HttpError("Invalid URL", rawUrl);
	}
	if (url.protocol !== "https:") {
		throw new HttpError("Only HTTPS URLs are allowed", rawUrl);
	}
	if (PRIVATE_HOST_RE.test(url.hostname)) {
		throw new HttpError("Private/loopback hosts are not allowed", rawUrl);
	}
	return url;
}

/** Sanitize a user-controlled id/url fragment before embedding it in a request. */
export function sanitizeId(value: string): string {
	if (!value || value.length > 500) throw new HttpError("Invalid id", value);
	if (/\.\.|%2e%2e|[%\x00-\x1f\x7f]/i.test(value)) {
		throw new HttpError("Invalid characters in id", value);
	}
	if (!/^[A-Za-z0-9._~:/?#@!$&'()*+,;=-]+$/.test(value)) {
		throw new HttpError("Invalid characters in id", value);
	}
	return value;
}

interface CacheEntry {
	expires: number;
	body: string;
}
const getCache = new Map<string, CacheEntry>();

function cachedGet(key: string): string | undefined {
	const entry = getCache.get(key);
	if (!entry) return undefined;
	if (entry.expires < Date.now()) {
		getCache.delete(key);
		return undefined;
	}
	return entry.body;
}

function cacheSet(key: string, body: string) {
	if (getCache.size > 500) getCache.clear(); // simple bound
	getCache.set(key, { expires: Date.now() + CACHE_TTL_MS, body });
}

export interface RequestOptions {
	method?: "GET" | "POST";
	headers?: Record<string, string>;
	body?: unknown;
	/** skip the in-memory cache (default false for GET) */
	noCache?: boolean;
	timeoutMs?: number;
}

async function doFetch(url: string, options: RequestOptions): Promise<string> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
	try {
		const headers: Record<string, string> = {
			"User-Agent": USER_AGENT,
			Accept: "*/*",
			...options.headers
		};
		const init: RequestInit = {
			method: options.method ?? "GET",
			headers,
			signal: controller.signal,
			redirect: "follow"
		};
		if (options.body !== undefined) {
			headers["Content-Type"] = "application/json";
			init.body = JSON.stringify(options.body);
		}
		const res = await fetch(url, init);
		if (!res.ok) {
			throw new HttpError(`HTTP ${res.status}`, url, res.status);
		}
		return await res.text();
	} finally {
		clearTimeout(timer);
	}
}

function isRetryable(err: unknown): boolean {
	if (err instanceof HttpError) {
		// retry only server errors, never client errors
		return err.status !== undefined && err.status >= 500;
	}
	// network errors / aborts
	return err instanceof TypeError || (err instanceof Error && err.name === "AbortError");
}

/** Perform a request with timeout, bounded retries and GET caching. */
export async function request(url: string, options: RequestOptions = {}): Promise<string> {
	const parsed = assertPublicUrl(url);
	const method = options.method ?? "GET";
	const cacheKey = `${method} ${parsed.toString()}`;
	if (method === "GET" && !options.noCache) {
		const hit = cachedGet(cacheKey);
		if (hit !== undefined) return hit;
	}

	let lastError: unknown = new Error("Request failed");
	for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
		try {
			const body = await doFetch(parsed.toString(), options);
			if (method === "GET" && !options.noCache) cacheSet(cacheKey, body);
			return body;
		} catch (err) {
			lastError = err;
			if (!isRetryable(err) || attempt === MAX_RETRIES) break;
			await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
		}
	}
	throw lastError instanceof HttpError
		? lastError
		: new HttpError(lastError instanceof Error ? lastError.message : "Request failed", url);
}

export async function requestJson<T = unknown>(url: string, options: RequestOptions = {}): Promise<T> {
	const text = await request(url, options);
	try {
		return JSON.parse(text) as T;
	} catch {
		throw new HttpError("Invalid JSON response", url);
	}
}

/** Fetch a binary body (images). Returns the buffer and content type. */
export async function requestBinary(
	url: string,
	options: RequestOptions = {}
): Promise<{ buffer: Buffer; contentType: string }> {
	const parsed = assertPublicUrl(url);
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
	try {
		const res = await fetch(parsed.toString(), {
			method: "GET",
			headers: { "User-Agent": USER_AGENT, ...options.headers },
			signal: controller.signal
		});
		if (!res.ok) throw new HttpError(`HTTP ${res.status}`, url, res.status);
		const buffer = Buffer.from(await res.arrayBuffer());
		return { buffer, contentType: res.headers.get("content-type") ?? "application/octet-stream" };
	} finally {
		clearTimeout(timer);
	}
}
