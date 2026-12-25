<script lang="ts">
	import { onMount } from "svelte";
	import * as Command from "#lib/components/ui/command";
	import * as Dialog from "#lib/components/ui/dialog";
	import { allCachedManga, searchContent } from "#lib/data/catalog";
	import { sourcesStore } from "#lib/data/sources.svelte";
	import type { Manga } from "#lib/data/types";
	import { sourceTitle } from "#lib/data/format";

	const SOURCES = $derived(sourcesStore.sources);
	import SearchIcon from "@lucide/svelte/icons/search";
	import MangaIcon from "@lucide/svelte/icons/book-open";
	import SourceIcon from "@lucide/svelte/icons/globe";
	import TagIcon from "@lucide/svelte/icons/tag";

	let {
		open = $bindable(false)
	}: {
		open?: boolean;
	} = $props();

	const RECENT_KEY = "usagi-web-recent-searches-v1";

	let query = $state("");
	let recentSearches = $state<string[]>([]);
	let remoteResults = $state<Manga[]>([]);
	let remoteLoading = $state(false);
	let debounceTimer: ReturnType<typeof setTimeout> | undefined;

	onMount(() => {
		try {
			recentSearches = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]") as string[];
		} catch {
			recentSearches = [];
		}
	});

	function recordRecent(q: string) {
		const trimmed = q.trim();
		if (trimmed.length < 2) return;
		recentSearches = [trimmed, ...recentSearches.filter((r) => r !== trimmed)].slice(0, 8);
		try {
			window.localStorage.setItem(RECENT_KEY, JSON.stringify(recentSearches));
		} catch {
			/* storage unavailable */
		}
	}

	const mangaResults = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (q.length < 2) return [];
		return allCachedManga()
			.filter(
				(m) =>
					m.title.toLowerCase().includes(q) ||
					m.altTitle?.toLowerCase().includes(q) ||
					m.authors.some((a) => a.toLowerCase().includes(q))
			)
			.slice(0, 8);
	});

	const tagResults = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (q.length < 2) return [];
		return [...new Set(allCachedManga().flatMap((m) => m.tags))]
			.filter((t) => t.toLowerCase().includes(q))
			.slice(0, 5);
	});

	$effect(() => {
		const q = query.trim();
		clearTimeout(debounceTimer);
		if (q.length < 2) {
			remoteResults = [];
			remoteLoading = false;
			return;
		}
		remoteLoading = true;
		debounceTimer = setTimeout(async () => {
			try {
				remoteResults = (await searchContent(q)).slice(0, 8);
			} catch {
				remoteResults = [];
			} finally {
				remoteLoading = false;
			}
		}, 400);
	});
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="overflow-hidden p-0">
		<Dialog.Header class="sr-only">
			<Dialog.Title>Search manga</Dialog.Title>
			<Dialog.Description>Search across all installed sources</Dialog.Description>
		</Dialog.Header>
		<Command.Root class="border-0">
			<div class="flex items-center gap-2 border-b px-4">
				<SearchIcon class="text-muted-foreground size-4 shrink-0" />
				<input
					bind:value={query}
					placeholder="Search manga…"
					class="placeholder:text-muted-foreground h-12 w-full bg-transparent text-sm outline-none"
				/>
			</div>
			<Command.List class="max-h-[min(60vh,480px)] overflow-y-auto p-2">
				<Command.Empty class="text-muted-foreground py-8 text-center text-sm">
					{query.trim().length < 2
						? "Type to search your library and all sources"
						: "No results found"}
				</Command.Empty>

				{#if query.trim().length >= 2}
					<Command.Group heading="Cached library">
						{#each mangaResults as m (m.id)}
							<a href="/manga/{m.id}" onclick={() => { recordRecent(query); open = false; }}>
								<Command.Item
									value="manga-{m.id}-{m.title}"
									class="gap-3"
									onSelect={() => (open = false)}
								>
									<img
										src={m.coverUrl}
										alt=""
										class="h-11 w-8 shrink-0 rounded-sm object-cover"
									/>
									<div class="flex min-w-0 flex-col">
										<span class="truncate text-sm font-medium">{m.title}</span>
										<span class="text-muted-foreground text-xs">
											{sourceTitle(m.source)} · {m.chaptersCount} chapters
										</span>
									</div>
									<MangaIcon class="text-muted-foreground ml-auto size-4" />
								</Command.Item>
							</a>
						{/each}
					</Command.Group>
					{#if remoteLoading}
						<p class="text-muted-foreground px-3 py-2 text-xs">Searching sources…</p>
					{:else if remoteResults.length > 0}
						<Command.Group heading="Remote results">
							{#each remoteResults as m (m.id)}
								<a href="/manga/{m.id}" onclick={() => { recordRecent(query); open = false; }}>
									<Command.Item value="remote-{m.id}-{m.title}" class="gap-3" onSelect={() => (open = false)}>
										<img
											src={m.coverUrl}
											alt=""
											class="h-11 w-8 shrink-0 rounded-sm object-cover"
										/>
										<div class="flex min-w-0 flex-col">
											<span class="truncate text-sm font-medium">{m.title}</span>
											<span class="text-muted-foreground text-xs">{sourceTitle(m.source)}</span>
										</div>
										<MangaIcon class="text-muted-foreground ml-auto size-4" />
									</Command.Item>
								</a>
							{/each}
						</Command.Group>
					{/if}
					{#if tagResults.length > 0}
						<Command.Group heading="Tags">
							{#each tagResults as t (t)}
								<a href="/search?query={t}&in=tags" onclick={() => (open = false)}>
									<Command.Item value="tag-{t}" class="gap-3" onSelect={() => (open = false)}>
										<TagIcon class="text-muted-foreground size-4" />
										<span class="text-sm">{t}</span>
									</Command.Item>
								</a>
							{/each}
						</Command.Group>
					{/if}
					<Command.Group heading="Search in source">
						{#each SOURCES as s (s.key)}
							<a href="/search?query={encodeURIComponent(query)}&source={s.key}" onclick={() => { recordRecent(query); open = false; }}>
								<Command.Item
									value="source-{s.key}"
									class="gap-3"
									onSelect={() => (open = false)}
								>
									<SourceIcon class="text-muted-foreground size-4" />
									<span class="text-sm">{s.title}</span>
									<span class="text-muted-foreground ml-auto text-xs">Remote search</span>
								</Command.Item>
							</a>
						{/each}
					</Command.Group>
				{:else}
					{#if recentSearches.length > 0}
						<Command.Group heading="Recent searches">
							{#each recentSearches as q (q)}
								<Command.Item value="recent-{q}" class="gap-3" onSelect={() => (query = q)}>
									<SearchIcon class="text-muted-foreground size-4" />
									{q}
								</Command.Item>
							{/each}
						</Command.Group>
					{/if}
					<Command.Group heading="Browse sources">
						{#each SOURCES as s (s.key)}
							<a href="/explore/{s.key}" onclick={() => (open = false)}>
								<Command.Item value="browse-{s.key}" class="gap-3" onSelect={() => (open = false)}>
									<SourceIcon class="text-muted-foreground size-4" />
									{s.title}
								</Command.Item>
							</a>
						{/each}
					</Command.Group>
				{/if}
			</Command.List>
		</Command.Root>
	</Dialog.Content>
</Dialog.Root>
