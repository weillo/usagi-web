import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Response } from "express";
import sharp from "sharp";
import { assertPublicUrl, requestBinary } from "./http";
import type { ImageContext } from "./models";

/**
 * Backend-mediated image delivery.
 *
 * Parsers never hand raw remote URLs to the frontend. Instead they register
 * images here and receive opaque, ABSOLUTE tokens URLs (<backend>/api/img/<token>).
 * The frontend can therefore never make the server fetch an arbitrary URL
 * (SSRF-safe), and the server can attach source-specific Referer headers and
 * transcode formats (e.g. JPEG XL) that browsers cannot display.
 *
 * Registrations persist to disk so cached thumbnails survive backend restarts.
 */

const TOKEN_TTL_MS = 7 * 24 * 60 * 60_000; // 7 days
const MAX_ENTRIES = 5000;
const CACHE_DIR = path.join(
	path.dirname(fileURLToPath(import.meta.url)),
	"..",
	".cache",
	"images"
);
const INDEX_FILE = path.join(CACHE_DIR, "index.json");

interface ImageEntry {
	url?: string;
	headers?: Record<string, string>;
	transcodeToJpeg?: boolean;
	file?: string; // processed buffer stored on disk
	buffer?: Buffer; // memory fallback when disk write fails (never persisted)
	contentType?: string;
	expires: number;
}

const images = new Map<string, ImageEntry>();

function loadIndex() {
	try {
		if (!existsSync(INDEX_FILE)) return;
		const data = JSON.parse(readFileSync(INDEX_FILE, "utf8")) as Record<string, ImageEntry>;
		const now = Date.now();
		for (const [token, entry] of Object.entries(data)) {
			if (entry.expires > now) images.set(token, entry);
		}
	} catch {
		/* corrupted index -> start empty */
	}
}

function saveIndex() {
	try {
		mkdirSync(CACHE_DIR, { recursive: true });
		const serializable = Object.fromEntries(
			[...images].map(([token, entry]) => [token, { ...entry, buffer: undefined }])
		);
		writeFileSync(INDEX_FILE, JSON.stringify(serializable));
	} catch {
		/* read-only filesystem — tokens just won't survive restarts */
	}
}

loadIndex();

function newToken(): string {
	return randomBytes(12).toString("base64url");
}

function sweep() {
	const now = Date.now();
	for (const [token, entry] of images) {
		if (entry.expires < now) images.delete(token);
	}
	if (images.size > MAX_ENTRIES) images.clear();
}

export function createImageContext(baseUrl: string): ImageContext {
	const imageUrl = (token: string) => `${baseUrl}/api/img/${token}`;
	return {
		registerImage(url, options) {
			assertPublicUrl(url); // parser-supplied URLs are validated too
			sweep();
			const token = newToken();
			images.set(token, {
				url,
				headers: options?.headers,
				transcodeToJpeg: options?.transcodeToJpeg,
				expires: Date.now() + TOKEN_TTL_MS
			});
			saveIndex();
			return imageUrl(token);
		},
		registerBuffer(buffer, contentType = "image/jpeg") {
			sweep();
			const token = newToken();
			const entry: ImageEntry = { contentType, expires: Date.now() + TOKEN_TTL_MS };
			try {
				mkdirSync(CACHE_DIR, { recursive: true });
				const file = path.join(CACHE_DIR, token);
				writeFileSync(file, buffer);
				entry.file = file;
			} catch {
				entry.buffer = buffer; // memory fallback (not persisted)
			}
			images.set(token, entry);
			saveIndex();
			return imageUrl(token);
		}
	};
}

export async function serveImage(token: string, res: Response): Promise<void> {
	const entry = images.get(token);
	if (!entry || entry.expires < Date.now()) {
		res.status(404).json({ error: "Image not found or expired — reopen the chapter" });
		return;
	}
	try {
		let buffer = entry.buffer;
		if (!buffer && entry.file && existsSync(entry.file)) {
			buffer = readFileSync(entry.file);
		}
		let contentType = entry.contentType ?? "application/octet-stream";
		if (!buffer && entry.url) {
			const fetched = await requestBinary(entry.url, { headers: entry.headers });
			buffer = fetched.buffer;
			contentType = fetched.contentType;
			const wantsJxl =
				entry.transcodeToJpeg ||
				contentType.includes("jxl") ||
				/\.jxl($|\?)/i.test(entry.url);
			if (wantsJxl) {
				buffer = await sharp(buffer).jpeg({ quality: 90 }).toBuffer();
				contentType = "image/jpeg";
			}
		}
		if (!buffer) {
			res.status(404).json({ error: "Image has no content" });
			return;
		}
		res.set("Content-Type", contentType);
		res.set("Cache-Control", "public, max-age=86400");
		res.send(buffer);
	} catch (err) {
		res.status(502).json({
			error: `Failed to fetch image: ${err instanceof Error ? err.message : "unknown error"}`
		});
	}
}
