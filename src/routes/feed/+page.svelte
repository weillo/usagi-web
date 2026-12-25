<script lang="ts">
	import { Badge } from "#lib/components/ui/badge";
	import { Button } from "#lib/components/ui/button";
	import * as Empty from "#lib/components/ui/empty";
	import * as Tabs from "#lib/components/ui/tabs";
	import MangaCoverLink from "#lib/components/manga/MangaCoverLink.svelte";
	import { store, recentUpdates } from "#lib/data/store.svelte";
	import { dayLabel, relativeTime } from "#lib/data/format";
	import RssIcon from "@lucide/svelte/icons/rss";
	import CheckCheckIcon from "@lucide/svelte/icons/check-check";
	import type { Chapter, Manga } from "#lib/data/types";

	const updates = $derived(recentUpdates(120));

	const groups = $derived.by(() => {
		const map = new Map<string, Array<{ chapter: Chapter; manga: Manga }>>();
		for (const u of updates) {
			const key = dayLabel(u.chapter.uploadDate);
			const arr = map.get(key) ?? [];
			arr.push(u);
			map.set(key, arr);
		}
		return [...map.entries()];
	});

	let tab = $state("all");

	function filtered(list: Array<{ chapter: Chapter; manga: Manga }>) {
		return list.filter((u) => !store.isRead(u.manga.id, u.chapter.chapterId));
	}

	function markAllRead(list: Array<{ chapter: Chapter; manga: Manga }>) {
		for (const u of list) store.markChapterRead(u.manga.id, u.chapter.chapterId);
	}
</script>

<div class="mx-auto max-w-5xl px-4 py-4">
	<div class="mb-3 flex items-center justify-between">
		<h1 class="text-xl font-bold">Feed</h1>
		<Button
			variant="outline"
			size="sm"
			onclick={() => {
				markAllRead(updates);
			}}
		>
			<CheckCheckIcon data-icon="inline-start" />
			Mark all as read
		</Button>
	</div>

	<Tabs.Root bind:value={tab}>
		<Tabs.List class="mb-3">
			<Tabs.Trigger value="all">All</Tabs.Trigger>
			<Tabs.Trigger value="unread">Unread</Tabs.Trigger>
		</Tabs.List>

		{#if updates.length === 0}
			<Empty.Root class="border-0 py-20">
				<Empty.Header>
					<Empty.Media variant="icon"><RssIcon /></Empty.Media>
					<Empty.Title>Feed is empty</Empty.Title>
					<Empty.Description>
						Add favourites and check for updates to see new chapters here.
					</Empty.Description>
				</Empty.Header>
			</Empty.Root>
		{:else}
			{#each groups as [label, list] (label)}
				<section class="mb-5">
					<div class="mb-2 flex items-center justify-between px-1">
						<h2 class="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
							{label}
						</h2>
						<Badge variant="secondary" class="h-5 text-[10px]">{list.length} updates</Badge>
					</div>
					<div class="flex flex-col gap-2">
						{#each tab === "unread" ? filtered(list) : list as { chapter, manga } (chapter.chapterId)}
							{@const read = store.isRead(manga.id, chapter.chapterId)}
							<div
								class="bg-card hover:bg-accent/40 flex items-center gap-3 rounded-xl border p-3 transition-colors {read
									? 'opacity-60'
									: ''}"
							>
								<a href="/manga/{manga.id}" class="shrink-0">
									<MangaCoverLink manga={manga} />
								</a>
								<div class="flex min-w-0 flex-1 flex-col gap-0.5">
									<p class="truncate text-sm font-semibold">{manga.title}</p>
									<p class="text-muted-foreground truncate text-xs">{chapter.title}</p>
									<p class="text-muted-foreground text-xs">
										{relativeTime(chapter.uploadDate)} · {chapter.scanlator}
									</p>
								</div>
								<Button
									variant={read ? "outline" : "default"}
									size="sm"
									href="/reader/{manga.id}/{chapter.chapterId}"
								>
									{read ? "Re-read" : "Read"}
								</Button>
							</div>
						{/each}
					</div>
				</section>
			{/each}
		{/if}
	</Tabs.Root>
</div>
