import { Router, type Request, type Response } from "express";
import { getParser, listSources } from "./parser/registry";
import { createImageContext, serveImage } from "./images";
import { sanitizeId } from "./http";
import type { PluginChapter, PluginManga } from "./models";

/**
 * REST API — the single surface the frontend talks to.
 * All parser execution happens behind these endpoints, on the server.
 */

export const apiRouter = Router();

type AsyncHandler = (req: Request, res: Response) => Promise<void>;

function wrap(handler: AsyncHandler) {
	return (req: Request, res: Response) => {
		handler(req, res).catch((err) => {
			const message = err instanceof Error ? err.message : "Unknown parser error";
			res.status(err?.name === "NotFound" ? 404 : 502).json({ error: message });
		});
	};
}

function requireParser(sourceId: string) {
	const parser = getParser(sourceId);
	if (!parser) {
		const err = new Error(`Unknown source: ${sourceId}`);
		err.name = "NotFound";
		throw err;
	}
	return parser;
}

function pageParam(req: Request): number {
	const page = Number(req.query.page ?? "1");
	return Number.isFinite(page) && page >= 1 ? Math.min(Math.floor(page), 1000) : 1;
}

/** Express may leave %2F-encoded slashes in path params — decode defensively. */
function decodeParam(value: string): string {
	try {
		return decodeURIComponent(value);
	} catch {
		return value;
	}
}

/** Rebuild a minimal plugin manga from route params (uid + original url). */
function mangaFromParams(sourceId: string, mangaId: string, url?: string): PluginManga {
	const uid = sanitizeId(decodeParam(mangaId));
	return {
		uid,
		title: "",
		altTitles: [],
		url: url ? sanitizeId(url) : uid,
		publicUrl: "",
		rating: -1,
		isNsfw: false,
		contentRating: null,
		coverUrl: "",
		state: null,
		authors: [],
		source: sourceId,
		tags: []
	};
}

function chapterFromParams(sourceId: string, chapterId: string, url: string): PluginChapter {
	return {
		uid: sanitizeId(decodeParam(chapterId)),
		mangaUid: "",
		title: null,
		number: 0,
		volume: 0,
		url: sanitizeId(url),
		scanlator: null,
		uploadDate: 0,
		branch: null,
		source: sourceId
	};
}

apiRouter.get("/sources", (_req, res) => {
	res.json({ items: listSources() });
});

apiRouter.get(
	"/sources/:sourceId/popular",
	wrap(async (req, res) => {
		const parser = requireParser(req.params.sourceId);
		const result = await parser.browse(
			"popular",
			{
				page: pageParam(req),
				sort: typeof req.query.sort === "string" ? req.query.sort : undefined
			},
			createImageContext(`${req.protocol}://${req.get("host")}`)
		);
		res.json({ ...result, page: pageParam(req) });
	})
);

apiRouter.get(
	"/sources/:sourceId/latest",
	wrap(async (req, res) => {
		const parser = requireParser(req.params.sourceId);
		const result = await parser.browse(
			"latest",
			{
				page: pageParam(req),
				sort: typeof req.query.sort === "string" ? req.query.sort : undefined
			},
			createImageContext(`${req.protocol}://${req.get("host")}`)
		);
		res.json({ ...result, page: pageParam(req) });
	})
);

apiRouter.get(
	"/sources/:sourceId/search",
	wrap(async (req, res) => {
		const parser = requireParser(req.params.sourceId);
		const q = String(req.query.q ?? "").trim();
		if (!q) {
			res.json({ items: [], page: 1 });
			return;
		}
		const result = await parser.search(q.slice(0, 200), pageParam(req), createImageContext(`${req.protocol}://${req.get("host")}`));
		res.json({ ...result, page: pageParam(req) });
	})
);

apiRouter.get(
	"/sources/:sourceId/filters",
	wrap(async (req, res) => {
		const parser = requireParser(req.params.sourceId);
		const withTags = parser as unknown as { getTags?: () => unknown[] | Promise<unknown[]> };
		const tags = typeof withTags.getTags === "function" ? await withTags.getTags() : undefined;
		res.json({ ...parser.capabilities, tags });
	})
);

apiRouter.get(
	"/sources/:sourceId/manga/:mangaId",
	wrap(async (req, res) => {
		const parser = requireParser(req.params.sourceId);
		const manga = mangaFromParams(
			req.params.sourceId,
			req.params.mangaId,
			typeof req.query.url === "string" ? req.query.url : undefined
		);
		res.json(await parser.getDetails(manga, createImageContext(`${req.protocol}://${req.get("host")}`)));
	})
);

apiRouter.get(
	"/sources/:sourceId/manga/:mangaId/chapters",
	wrap(async (req, res) => {
		const parser = requireParser(req.params.sourceId);
		const manga = mangaFromParams(
			req.params.sourceId,
			req.params.mangaId,
			typeof req.query.url === "string" ? req.query.url : undefined
		);
		const details = await parser.getDetails(manga, createImageContext(`${req.protocol}://${req.get("host")}`));
		res.json({ items: details.chapters ?? [] });
	})
);

apiRouter.get(
	"/sources/:sourceId/chapters/:chapterId/pages",
	wrap(async (req, res) => {
		const parser = requireParser(req.params.sourceId);
		const chapterUrl = String(req.query.url ?? "");
		if (!chapterUrl) {
			res.status(400).json({ error: "Missing chapter url query parameter" });
			return;
		}
		const chapter = chapterFromParams(req.params.sourceId, req.params.chapterId, chapterUrl);
		const pages = await parser.getPages(chapter, createImageContext(`${req.protocol}://${req.get("host")}`));
		res.json({ items: pages });
	})
);

apiRouter.get(
	"/img/:token",
	wrap(async (req, res) => {
		await serveImage(req.params.token, res);
	})
);
