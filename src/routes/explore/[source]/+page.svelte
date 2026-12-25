<script lang="ts">
	import { untrack } from "svelte";
	import { page } from "$app/state";
	import { Button } from "#lib/components/ui/button";
	import * as Select from "#lib/components/ui/select";
	import { Input } from "#lib/components/ui/input";
	import * as Empty from "#lib/components/ui/empty";
	import MangaGrid from "#lib/components/manga/MangaGrid.svelte";
	import { browseSource } from "#lib/data/catalog";
	import { sourcesStore } from "#lib/data/sources.svelte";
	import type { Manga } from "#lib/data/types";
	import { languageName } from "#lib/data/format";
	import ArrowLeftIcon from "@lucide/svelte/icons/arrow-left";

	const sourceKey = $derived(page.params.source ?? "");
	const source = $derived(sourcesStore.byKey(sourceKey));

	let items = $state<Manga[]>([]);
	let total = $state<number | undefined>(undefined);
	let currentPage = $state(1);
	let loading = $state(true);
	let loadingMore = $state(false);
	let error = $state<string | null>(null);
	let query = $state("");
	let sort = $state("updated");
	let debounceTimer: ReturnType<typeof setTimeout> | undefined;

	async function load(reset: boolean) {
		if (reset) {
			loading = true;
			error = null;
			currentPage = 1;
			items = [];
		} else {
			loadingMore = true;
		}
		try {
			const page = await browseSource(sourceKey, reset ? 1 : currentPage + 1, {
				query: query.trim() || undefined,
				sort
			});
			items = reset ? page.items : [...items, ...page.items];
			total = page.total;
			currentPage = reset ? 1 : currentPage + 1;
		} catch (err) {
			error = err instanceof Error ? err.message : "Failed to load";
		} finally {
			loading = false;
			loadingMore = false;
		}
	}

	// initial load + reload when the route's source changes
	let loadedKey = "";
	$effect(() => {
		const key = sourceKey;
		if (key !== loadedKey) {
			loadedKey = key;
			untrack(() => load(true));
		}
	});

	function onQueryInput() {
		clearTimeout(debounceTimer);
		debounceTimer = setTimeout(() => load(true), 400);
	}

	function onSortChange(value: string) {
		sort = value;
		load(true);
	}

	const hasMore = $derived(total === undefined || items.length < total);
</script>

<div class="mx-auto max-w-5xl px-4 py-4">
	<div class="mb-4 flex items-center gap-2">
		<Button variant="ghost" size="icon" href="/explore" aria-label="Back to explore">
			<ArrowLeftIcon />
		</Button>
		<div class="min-w-0 flex-1">
			<h1 class="truncate text-lg font-bold">{source?.title ?? sourceKey}</h1>
			<p class="text-muted-foreground text-xs">
				{languageName(source?.lang ?? "en")} source · {total !== undefined ? `${items.length} of ${total} titles` : `${items.length} titles`}
			</p>
		</div>
		<Select.Root type="single" value={sort} onValueChange={onSortChange}>
			<Select.Trigger class="w-36" id="sort">
				{sort === "popular" ? "Popular" : "Latest"}
			</Select.Trigger>
			<Select.Content>
				<Select.Item value="updated">Latest updates</Select.Item>
				<Select.Item value="popular">Popular</Select.Item>
			</Select.Content>
		</Select.Root>
	</div>

	<div class="mb-4">
		<Input
			type="search"
			placeholder={`Search ${source?.title ?? sourceKey}…`}
			bind:value={query}
			oninput={onQueryInput}
		/>
	</div>

	{#if error}
		<Empty.Root class="py-10">
			<Empty.Header>
				<Empty.Title>Failed to load</Empty.Title>
				<Empty.Description>{error}</Empty.Description>
			</Empty.Header>
			<Empty.Content>
				<Button variant="outline" onclick={() => load(true)}>Retry</Button>
			</Empty.Content>
		</Empty.Root>
	{:else if loading}
		<p class="text-muted-foreground py-10 text-center text-sm">Loading…</p>
	{:else}
		<MangaGrid
			manga={items}
			showProgress
			emptyTitle="No titles found"
			emptyDescription="Try a different search or check back later."
		/>
		{#if items.length > 0 && hasMore}
			<div class="mt-4 flex justify-center">
				<Button variant="outline" onclick={() => load(false)} disabled={loadingMore}>
					{loadingMore ? "Loading…" : "Load more"}
				</Button>
			</div>
		{/if}
	{/if}
</div>
