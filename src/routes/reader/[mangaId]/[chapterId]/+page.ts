import { error } from "@sveltejs/kit";
import type { PageLoad } from "./$types";
import {
	getChapter,
	getChapters,
	getManga,
	loadChapterPages,
	loadMangaDetails
} from "#lib/data/catalog";

export const load: PageLoad = async ({ params, url }) => {
	const mangaId = Number(params.mangaId);
	const chapterId = Number(params.chapterId);
	if (!getManga(mangaId)) error(404, "Manga not found");

	if (getChapters(mangaId).length === 0) {
		try {
			await loadMangaDetails(mangaId);
		} catch {
			error(502, "Failed to load chapters");
		}
	}

	const manga = getManga(mangaId)!;
	let chapter = getChapter(mangaId, chapterId);
	if (!chapter) error(404, "Chapter not found");

	let pages: string[] = [];
	try {
		pages = (await loadChapterPages(mangaId, chapterId)).map((p) => p.url);
	} catch {
		error(502, "Failed to load chapter pages");
	}
	// reload so the cached chapter picks up the resolved page count
	chapter = getChapter(mangaId, chapterId)!;

	const all = getChapters(mangaId);
	const idx = all.findIndex((c) => c.chapterId === chapterId);
	const prev = idx > 0 ? all[idx - 1] : null;
	const next = idx >= 0 && idx < all.length - 1 ? all[idx + 1] : null;

	const pageParam = Number(url.searchParams.get("page") ?? "1");
	const startPage =
		Number.isFinite(pageParam) && pageParam >= 1 ? Math.min(pageParam, Math.max(pages.length, 1)) : 1;

	return { manga, chapter, prev, next, startPage, pages };
};
