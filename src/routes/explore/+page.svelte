<script lang="ts">
	import { onMount, untrack } from "svelte";
	import { Badge } from "#lib/components/ui/badge";
	import { Button } from "#lib/components/ui/button";
	import * as Card from "#lib/components/ui/card";
	import * as Empty from "#lib/components/ui/empty";
	import * as Item from "#lib/components/ui/item";
	import { Separator } from "#lib/components/ui/separator";
	import { browseSource } from "#lib/data/catalog";
	import { sourcesStore } from "#lib/data/sources.svelte";
	import { languageName } from "#lib/data/format";
	import GlobeIcon from "@lucide/svelte/icons/globe";
	import SearchIcon from "@lucide/svelte/icons/search";
	import PinIcon from "@lucide/svelte/icons/pin";
	import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";

	const PIN_KEY = "usagi-web-pinned-sources-v1";

	/** sources come from the backend registry (async) */
	const SOURCES = $derived(sourcesStore.sources);

	let pinned = $state<string[]>([]);
	let pinsInitialized = false;

	interface SourceSummary {
		latestTitle?: string;
		total?: number;
		loading: boolean;
		error?: string;
	}
	let summaries = $state<Record<string, SourceSummary>>({});

	onMount(() => {
		try {
			const raw = window.localStorage.getItem(PIN_KEY);
			if (raw) {
				pinned = JSON.parse(raw) as string[];
				pinsInitialized = true;
			}
		} catch {
			/* ignore corrupted value */
		}
		void sourcesStore.load();
	});

	$effect(() => {
		const list = sourcesStore.sources;
		untrack(() => {
			if (list.length === 0) return;
			if (!pinsInitialized) {
				pinsInitialized = true;
				if (pinned.length === 0) pinned = list.map((s) => s.key);
			}
			for (const src of list) {
				if (summaries[src.key]) continue;
				summaries[src.key] = { loading: true };
				browseSource(src.key, 1, { sort: "updated" })
					.then((page) => {
						summaries[src.key] = {
							loading: false,
							latestTitle: page.items[0]?.title,
							total: page.total
						};
					})
					.catch((err) => {
						summaries[src.key] = {
							loading: false,
							error: err instanceof Error ? err.message : "Failed to load"
						};
					});
			}
		});
	});

	function togglePin(key: string) {
		pinned = pinned.includes(key) ? pinned.filter((k) => k !== key) : [...pinned, key];
		try {
			window.localStorage.setItem(PIN_KEY, JSON.stringify(pinned));
		} catch {
			/* storage unavailable */
		}
	}

	function summaryText(key: string): string {
		const s = summaries[key];
		if (!s || s.loading) return "Loading…";
		if (s.error) return "Failed to load";
		const count = s.total !== undefined ? ` · ${s.total} titles` : "";
		return `${s.latestTitle ?? "No titles"}${count}`;
	}
</script>

<div class="mx-auto max-w-5xl px-4 py-4">
	<div class="mb-4 flex items-center justify-between gap-2">
		<h1 class="text-xl font-bold">Explore</h1>
		<Button variant="outline" size="sm" href="/search">
			<SearchIcon data-icon="inline-start" />
			Global search
		</Button>
	</div>

	<h2 class="text-muted-foreground mb-2 text-xs font-semibold uppercase tracking-wide">Pinned</h2>
	<div class="mb-5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
		{#each pinned as key (key)}
			{@const src = SOURCES.find((s) => s.key === key)}
			{#if src}
				<a href="/explore/{key}" class="group">
					<Card.Root class="hover:bg-accent/40 py-3 transition-colors">
						<Card.Content class="flex items-center gap-3">
							<span
								class="flex size-10 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white"
								style="background: hsl({src.iconHue} 62% 45%)"
							>
								{src.title.slice(0, 2)}
							</span>
							<div class="min-w-0 flex-1">
								<p class="truncate text-sm font-semibold">{src.title}</p>
								<p class="text-muted-foreground text-xs">
									{languageName(src.lang)} · {summaries[key]?.total !== undefined
										? `${summaries[key].total} manga`
										: summaries[key]?.loading
											? "Loading…"
											: "Source"}
								</p>
							</div>
							<ChevronRightIcon class="text-muted-foreground size-4" />
						</Card.Content>
					</Card.Root>
				</a>
			{/if}
		{/each}
	</div>

	<Separator class="my-4" />

	<h2 class="text-muted-foreground mb-2 text-xs font-semibold uppercase tracking-wide">
		All sources
	</h2>
	<div class="flex flex-col gap-2">
		{#each SOURCES as src (src.key)}
			<a href="/explore/{src.key}" class="group/item block">
				<Item.Root variant="outline" class="items-center">
					<Item.Media>
						<span
							class="flex size-9 items-center justify-center rounded-md text-xs font-bold text-white"
							style="background: hsl({src.iconHue} 62% 45%)"
						>
							{src.title.slice(0, 2)}
						</span>
					</Item.Media>
					<Item.Content>
						<Item.Title>{src.title}</Item.Title>
						<Item.Description>{summaryText(src.key)}</Item.Description>
					</Item.Content>
					<Item.Actions>
						<Button
							variant="ghost"
							size="icon-sm"
							aria-label="Pin source"
							onclick={(e) => {
								e.preventDefault();
								e.stopPropagation();
								togglePin(src.key);
							}}
						>
							<PinIcon class={pinned.includes(src.key) ? "text-primary" : ""} />
						</Button>
						{#if pinned.includes(src.key)}
							<Badge variant="secondary">pinned</Badge>
						{/if}
					</Item.Actions>
				</Item.Root>
			</a>
		{/each}
	</div>

	{#if pinned.length === 0}
		<Empty.Root class="py-10">
			<Empty.Header>
				<Empty.Media variant="icon"><GlobeIcon /></Empty.Media>
				<Empty.Title>No pinned sources</Empty.Title>
				<Empty.Description>Pin a source to keep it at the top of Explore.</Empty.Description>
			</Empty.Header>
		</Empty.Root>
	{/if}
</div>
