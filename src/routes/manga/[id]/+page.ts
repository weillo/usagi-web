import { error } from "@sveltejs/kit";
import type { PageLoad } from "./$types";
import { allCachedManga, getChapters, getManga, loadMangaDetails } from "#lib/data/catalog";

export const load: PageLoad = async ({ params }) => {
	const id = Number(params.id);
	if (!getManga(id)) error(404, "Manga not found");

	try {
		await loadMangaDetails(id);
	} catch {
		// keep serving cached data when the refresh fails
		if (getChapters(id).length === 0) error(502, "Failed to load manga details");
	}

	const manga = getManga(id)!;

	// related: same source, shared tags first, then same author
	const relatedManga = allCachedManga()
		.filter((m) => m.id !== manga.id && m.source === manga.source)
		.map((m) => ({
			m,
			score:
				m.tags.filter((t) => manga.tags.includes(t)).length * 2 +
				(m.authors[0] && manga.authors.includes(m.authors[0]) ? 3 : 0)
		}))
		.filter((x) => x.score > 0)
		.sort((a, b) => b.score - a.score)
		.slice(0, 12)
		.map((x) => x.m);

	return { manga, chapters: getChapters(id), relatedManga };
};
