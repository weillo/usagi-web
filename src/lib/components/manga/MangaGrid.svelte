<script lang="ts">
	import MangaGridItem from "./MangaGridItem.svelte";
	import MangaListItem from "./MangaListItem.svelte";
	import * as Empty from "#lib/components/ui/empty";
	import { Button } from "#lib/components/ui/button";
	import { store } from "#lib/data/store.svelte";
	import type { Manga } from "#lib/data/types";
	import SearchXIcon from "@lucide/svelte/icons/search-x";

	let {
		manga: mangaList,
		mode,
		showProgress = false,
		emptyTitle = "Nothing here yet",
		emptyDescription = "Items you add will show up here.",
		emptyActionLabel,
		onEmptyAction
	}: {
		manga: Manga[];
		mode?: "grid" | "comfortable_list" | "compact_list";
		showProgress?: boolean;
		emptyTitle?: string;
		emptyDescription?: string;
		emptyActionLabel?: string;
		onEmptyAction?: () => void;
	} = $props();

	const effectiveMode = $derived(mode ?? store.settings.listMode);
	const gridCols = $derived(store.settings.gridColumns);
</script>

{#if mangaList.length === 0}
	<Empty.Root class="border-0 py-16">
		<Empty.Header>
			<Empty.Media variant="icon"><SearchXIcon /></Empty.Media>
			<Empty.Title>{emptyTitle}</Empty.Title>
			<Empty.Description>{emptyDescription}</Empty.Description>
		</Empty.Header>
		{#if emptyActionLabel && onEmptyAction}
			<Empty.Content>
				<Button variant="outline" onclick={onEmptyAction}>{emptyActionLabel}</Button>
			</Empty.Content>
		{/if}
	</Empty.Root>
{:else if effectiveMode === "grid"}
	<div
		class="grid gap-x-3 gap-y-4"
		style="--cols: {gridCols}; grid-template-columns: repeat(var(--cols), minmax(0, 1fr))"
	>
		{#each mangaList as m (m.id)}
			<MangaGridItem manga={m} showProgress={showProgress} />
		{/each}
	</div>
{:else if effectiveMode === "comfortable_list"}
	<div class="flex flex-col gap-1">
		{#each mangaList as m (m.id)}
			<MangaListItem manga={m} subtitle="state" class="p-3" />
		{/each}
	</div>
{:else}
	<div class="flex flex-col gap-1">
		{#each mangaList as m (m.id)}
			<MangaListItem manga={m} subtitle="source" class="py-2" />
		{/each}
	</div>
{/if}

