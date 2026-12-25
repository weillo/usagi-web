<script lang="ts">
	import { Badge } from "#lib/components/ui/badge";
	import { Button } from "#lib/components/ui/button";
	import * as Empty from "#lib/components/ui/empty";
	import MangaGrid from "#lib/components/manga/MangaGrid.svelte";
	import { store } from "#lib/data/store.svelte";
	import { allCachedManga } from "#lib/data/catalog";
	import LightbulbIcon from "@lucide/svelte/icons/lightbulb";
	import { ratingLabel } from "#lib/data/format";

	let selectedTags = $state<string[]>([]);
	let minRating = $state(0);

	const allTags = $derived([...new Set(allCachedManga().flatMap((m) => m.tags))].sort());

	const suggestions = $derived.by(() => {
		return allCachedManga()
			.filter((m) => {
				if (store.isFavourite(m.id)) return false;
				if (minRating > 0 && (m.rating < 0 || m.rating < minRating)) return false;
				if (selectedTags.length && !selectedTags.some((t) => m.tags.includes(t))) return false;
				return true;
			})
			.sort((a, b) => b.rating - a.rating);
	});
</script>

<div class="mx-auto max-w-5xl px-4 py-4">
	<div class="mb-1 flex items-center justify-between">
		<h1 class="text-xl font-bold">Suggestions</h1>
		<Badge variant="secondary">{suggestions.length} recommendations</Badge>
	</div>
	<p class="text-muted-foreground mb-4 text-sm">
		Based on your favourites and reading history, excluding what you already have.
	</p>

	<div class="mb-4 flex flex-wrap gap-2">
		{#each allTags as tag (tag)}
			<Button
				variant={selectedTags.includes(tag) ? "default" : "outline"}
				size="sm"
				class="rounded-full"
				onclick={() => {
					selectedTags = selectedTags.includes(tag)
						? selectedTags.filter((t) => t !== tag)
						: [...selectedTags, tag];
				}}
			>
				{tag}
			</Button>
		{/each}
	</div>

	{#if suggestions.length === 0}
		<Empty.Root class="border-0 py-20">
			<Empty.Header>
				<Empty.Media variant="icon"><LightbulbIcon /></Empty.Media>
				<Empty.Title>No suggestions</Empty.Title>
				<Empty.Description>Relax your filters — or read more, and check back later.</Empty.Description>
			</Empty.Header>
		</Empty.Root>
	{:else}
		<div class="mb-3 grid gap-3 sm:grid-cols-2">
			{#each suggestions.slice(0, 4) as m (m.id)}
				<a href="/manga/{m.id}" class="bg-card hover:bg-accent/40 flex gap-3 rounded-xl border p-3">
					<img src={m.coverUrl} alt={m.title} class="h-24 w-17 shrink-0 rounded-md object-cover" />
					<div class="flex min-w-0 flex-1 flex-col gap-1">
						<p class="truncate text-sm font-semibold">{m.title}</p>
						<p class="text-muted-foreground line-clamp-3 text-xs">{m.description}</p>
						<div class="mt-auto flex items-center gap-2">
							<Badge variant="secondary">★ {ratingLabel(m.rating)}</Badge>
							<Badge variant="outline">{m.chaptersCount} ch.</Badge>
						</div>
					</div>
				</a>
			{/each}
		</div>
		<MangaGrid manga={suggestions.slice(4)} />
	{/if}
</div>
