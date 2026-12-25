<script lang="ts">
	import { Badge } from "#lib/components/ui/badge";
	import { Button } from "#lib/components/ui/button";
	import * as Empty from "#lib/components/ui/empty";
	import MangaGrid from "#lib/components/manga/MangaGrid.svelte";
	import { store, recentUpdates } from "#lib/data/store.svelte";
	import { relativeTime } from "#lib/data/format";
	import type { Manga } from "#lib/data/types";
	import RefreshCcwIcon from "@lucide/svelte/icons/refresh-ccw";

	/** distinct manga with their newest update */
	const updated = $derived.by(() => {
		const map = new Map<number, { manga: Manga; at: number }>();
		for (const u of recentUpdates(200)) {
			const prev = map.get(u.manga.id);
			map.set(u.manga.id, { manga: u.manga, at: Math.max(u.chapter.uploadDate, prev?.at ?? 0) });
		}
		return [...map.values()].sort((a, b) => b.at - a.at);
	});
</script>

<div class="mx-auto max-w-5xl px-4 py-4">
	<div class="mb-4 flex items-center justify-between">
		<h1 class="text-xl font-bold">Updated</h1>
		<Button
			variant="outline"
			size="sm"
			onclick={() => store.update({})}
			aria-label="Check for updates"
		>
			<RefreshCcwIcon data-icon="inline-start" />
			Check now
		</Button>
	</div>

	{#if updated.length === 0}
		<Empty.Root class="border-0 py-20">
			<Empty.Header>
				<Empty.Media variant="icon"><RefreshCcwIcon /></Empty.Media>
				<Empty.Title>No updates yet</Empty.Title>
				<Empty.Description>The tracker checks your library for new chapters periodically.</Empty.Description>
			</Empty.Header>
		</Empty.Root>
	{:else}
		<div class="mb-3 flex flex-col gap-1 px-1">
			{#each updated.slice(0, 6) as entry (entry.manga.id)}
				<div class="text-muted-foreground flex items-center justify-between text-xs">
					<span class="truncate">{entry.manga.title}</span>
					<span class="shrink-0">updated {relativeTime(entry.at)}</span>
				</div>
			{/each}
		</div>
		<MangaGrid manga={updated.map((x) => x.manga)} showProgress />
	{/if}
</div>
