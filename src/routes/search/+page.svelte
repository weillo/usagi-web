<script lang="ts">
	import { page } from "$app/state";
	import { Badge } from "#lib/components/ui/badge";
	import { Button } from "#lib/components/ui/button";
	import * as Card from "#lib/components/ui/card";
	import * as Select from "#lib/components/ui/select";
	import { Input } from "#lib/components/ui/input";
	import * as Empty from "#lib/components/ui/empty";
	import * as Tabs from "#lib/components/ui/tabs";
	import MangaGrid from "#lib/components/manga/MangaGrid.svelte";
	import MangaListItem from "#lib/components/manga/MangaListItem.svelte";
	import { allCachedManga, searchContent } from "#lib/data/catalog";
	import { sourcesStore } from "#lib/data/sources.svelte";
	import type { Manga } from "#lib/data/types";
	import { sourceTitle } from "#lib/data/format";

	const SOURCES = $derived(sourcesStore.sources);
	import SearchIcon from "@lucide/svelte/icons/search";
	import ArrowLeftIcon from "@lucide/svelte/icons/arrow-left";

	let query = $state(page.url.searchParams.get("query") ?? "");
	let sourceFilter = $derived(page.url.searchParams.get("source") ?? "all");
	let view = $state("grid");

	const q = $derived(query.trim().toLowerCase());

	/** cached library (previously fetched manga) matching the query */
	const localResults = $derived.by(() => {
		if (q.length < 2) return [];
		let list = allCachedManga().filter(
			(m) =>
				m.title.toLowerCase().includes(q) ||
				m.altTitle?.toLowerCase().includes(q) ||
				m.authors.some((a) => a.toLowerCase().includes(q)) ||
				m.tags.some((t) => t.toLowerCase().includes(q))
		);
		if (sourceFilter !== "all") list = list.filter((m) => m.source === sourceFilter);
		return list;
	});

	const tagMatches = $derived.by(() => {
		if (q.length < 2) return [];
		return [...new Set(allCachedManga().flatMap((m) => m.tags))].filter((t) =>
			t.toLowerCase().includes(q)
		);
	});

	/* ---------- remote plugin search ---------- */

	let remoteResults = $state<Manga[]>([]);
	let remoteLoading = $state(false);
	let remoteError = $state<string | null>(null);
	let debounceTimer: ReturnType<typeof setTimeout> | undefined;

	async function runRemoteSearch() {
		const qRaw = query.trim();
		if (qRaw.length < 2) {
			remoteResults = [];
			remoteError = null;
			return;
		}
		remoteLoading = true;
		remoteError = null;
		try {
			remoteResults = await searchContent(qRaw, sourceFilter === "all" ? undefined : sourceFilter);
		} catch (err) {
			remoteResults = [];
			remoteError = err instanceof Error ? err.message : "Search failed";
		} finally {
			remoteLoading = false;
		}
	}

	$effect(() => {
		// track query + source filter, debounce the actual request
		void query;
		void sourceFilter;
		clearTimeout(debounceTimer);
		debounceTimer = setTimeout(() => runRemoteSearch(), 400);
	});
</script>

<div class="mx-auto max-w-5xl px-4 py-4">
	<div class="mb-4 flex items-center gap-2">
		<Button variant="ghost" size="icon" href="/history" aria-label="Back">
			<ArrowLeftIcon />
		</Button>
		<h1 class="text-lg font-bold">Search</h1>
		{#if sourceFilter !== "all"}
			<Badge variant="secondary">{sourceTitle(sourceFilter)}</Badge>
		{/if}
	</div>

	<div class="mb-3 flex flex-col gap-2 sm:flex-row">
		<Input
			type="search"
			bind:value={query}
			placeholder="Title, author or tag…"
			class="h-10"
		/>
		<Select.Root
			type="single"
			value={sourceFilter}
			onValueChange={(v) => {
				const url = new URL(window.location.href);
				if (v === "all") url.searchParams.delete("source");
				else url.searchParams.set("source", v);
				window.location.href = url.href;
			}}
		>
			<Select.Trigger class="w-full sm:w-52" id="source-filter">
				{sourceFilter === "all" ? "All sources" : sourceTitle(sourceFilter)}
			</Select.Trigger>
			<Select.Content>
				<Select.Group>
					<Select.Item value="all">All sources</Select.Item>
					{#each SOURCES as s (s.key)}
						<Select.Item value={s.key}>{s.title}</Select.Item>
					{/each}
				</Select.Group>
			</Select.Content>
		</Select.Root>
	</div>

	{#if q.length < 2}
		<Empty.Root class="border-0 py-20">
			<Empty.Header>
				<Empty.Media variant="icon"><SearchIcon /></Empty.Media>
				<Empty.Title>Search your library and sources</Empty.Title>
				<Empty.Description>
					Type at least two characters. Results include your cached library and live source catalogs.
				</Empty.Description>
			</Empty.Header>
		</Empty.Root>
	{:else}
		<Tabs.Root bind:value={view}>
			<div class="mb-3 flex items-center justify-between">
				<Tabs.List>
					<Tabs.Trigger value="grid">Grid</Tabs.Trigger>
					<Tabs.Trigger value="list">List</Tabs.Trigger>
				</Tabs.List>
				<div class="text-muted-foreground text-sm">
					{localResults.length} cached · {remoteResults.length} remote
				</div>
			</div>
			<Tabs.Content value={view}>
				{#if tagMatches.length > 0}
					<Card.Root class="mb-4">
						<Card.Content class="flex flex-wrap items-center gap-2 py-3">
							<span class="text-muted-foreground text-xs font-medium uppercase">Tags</span>
							{#each tagMatches as t (t)}
								<a href="/search?query={t}&in=tags">
									<Badge variant="outline" class="hover:bg-accent">{t}</Badge>
								</a>
							{/each}
						</Card.Content>
					</Card.Root>
				{/if}

				<h2 class="text-muted-foreground mb-2 text-xs font-semibold uppercase tracking-wide">
					Cached library
				</h2>
				{#if view === "grid"}
					<MangaGrid
						manga={localResults}
						emptyTitle="No cached results"
						emptyDescription="Nothing in your cached library matches your query."
					/>
				{:else}
					<div class="flex flex-col gap-1">
						{#each localResults as m (m.id)}
							<MangaListItem manga={m} subtitle="author" class="p-3" />
						{/each}
					</div>
				{/if}

				<h2 class="text-muted-foreground mt-6 mb-2 text-xs font-semibold uppercase tracking-wide">
					Remote results
				</h2>
				{#if remoteLoading}
					<p class="text-muted-foreground py-6 text-center text-sm">Searching sources…</p>
				{:else if remoteError}
					<Empty.Root class="py-6">
						<Empty.Header>
							<Empty.Title>Search failed</Empty.Title>
							<Empty.Description>{remoteError}</Empty.Description>
						</Empty.Header>
						<Empty.Content>
							<Button variant="outline" onclick={runRemoteSearch}>Retry</Button>
						</Empty.Content>
					</Empty.Root>
				{:else if remoteResults.length > 0}
					<MangaGrid manga={remoteResults} />
				{:else}
					<p class="text-muted-foreground py-6 text-center text-sm">No remote results found.</p>
				{/if}
			</Tabs.Content>
		</Tabs.Root>
	{/if}
</div>
