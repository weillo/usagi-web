<script lang="ts">
	import { goto } from "$app/navigation";
	import { Badge } from "#lib/components/ui/badge";
	import { Button } from "#lib/components/ui/button";
	import { Progress } from "#lib/components/ui/progress";
	import * as Empty from "#lib/components/ui/empty";
	import MangaCoverLink from "#lib/components/manga/MangaCoverLink.svelte";
	import { store } from "#lib/data/store.svelte";
	import { getManga, getChapter } from "#lib/data/catalog";
	import { relativeTime, dayLabel } from "#lib/data/format";
	import PlayIcon from "@lucide/svelte/icons/play";
	import SearchXIcon from "@lucide/svelte/icons/search-x";
	import CompassIcon from "@lucide/svelte/icons/compass";

	/** group history by calendar day, newest first */
	const groups = $derived.by(() => {
		const entries = store.historyEntries().map((entry) => ({
			entry,
			manga: getManga(entry.mangaId),
			chapter: getChapter(entry.mangaId, entry.chapterId)
		}));
		const valid = entries.filter((e) => e.manga && e.chapter);
		const map = new Map<string, typeof valid>();
		for (const e of valid) {
			const key = dayLabel(e.entry.readAt);
			const arr = map.get(key) ?? [];
			arr.push(e);
			map.set(key, arr);
		}
		return [...map.entries()];
	});

	const last = $derived(store.lastHistory());
	const lastManga = $derived(last ? getManga(last.mangaId) : undefined);
	const lastChapter = $derived(last ? getChapter(last.mangaId, last.chapterId) : undefined);
</script>

<div class="mx-auto max-w-5xl px-4 py-4">
	{#if groups.length === 0}
		<Empty.Root class="border-0 py-20">
			<Empty.Header>
				<Empty.Media variant="icon"><SearchXIcon /></Empty.Media>
				<Empty.Title>Nothing read yet</Empty.Title>
				<Empty.Description>
					Start reading a manga and it will appear in your history.
				</Empty.Description>
			</Empty.Header>
			<Empty.Content>
				<Button href="/explore">
					<CompassIcon data-icon="inline-start" />
					Explore sources
				</Button>
			</Empty.Content>
		</Empty.Root>
	{:else}
		{#each groups as [label, entries] (label)}
			<section class="mb-6">
				<h2 class="text-muted-foreground mb-2 px-1 text-xs font-semibold tracking-wide uppercase">
					{label}
				</h2>
				<div class="flex flex-col gap-2">
					{#each entries as { entry, manga, chapter } (entry.chapterId + "-" + entry.page)}
						{@const read = store.readCount(manga!.id)}
						{@const total = manga!.chaptersCount}
						<a
							href="/reader/{manga!.id}/{chapter!.chapterId}?page={entry.page + 1 <= chapter!.pageCount ? entry.page + 1 : 1}"
							class="bg-card hover:bg-accent/40 flex items-center gap-3 rounded-xl border p-3 transition-colors"
						>
							<MangaCoverLink manga={manga!} />
							<div class="flex min-w-0 flex-1 flex-col gap-1">
								<div class="flex items-center gap-2">
									<p class="truncate text-sm font-semibold">{manga!.title}</p>
									{#if store.unreadCount(manga!.id) > 0}
										<Badge class="h-4 min-w-4 rounded-full px-1 text-[10px]" variant="secondary">
											{store.unreadCount(manga!.id)}
										</Badge>
									{/if}
								</div>
								<p class="text-muted-foreground truncate text-xs">
									{chapter!.title} · page {entry.page}/{chapter!.pageCount}
								</p>
								<p class="text-muted-foreground text-xs">{relativeTime(entry.readAt)}</p>
								<div class="flex items-center gap-2">
									<Progress value={Math.round((read / total) * 100)} class="h-1.5" />
									<span class="text-muted-foreground shrink-0 text-[11px] tabular-nums">
										{read}/{total}
									</span>
								</div>
							</div>
							<Button size="icon" variant="ghost" aria-label="Resume reading">
								<PlayIcon />
							</Button>
						</a>
					{/each}
				</div>
			</section>
		{/each}
	{/if}
</div>

{#if lastManga && lastChapter}
	<Button
		class="fixed right-5 bottom-20 z-20 rounded-full shadow-lg md:bottom-8"
		size="lg"
		onclick={() => goto(`/reader/${lastManga.id}/${lastChapter.chapterId}`)}
	>
		<PlayIcon data-icon="inline-start" />
		Continue
	</Button>
{/if}

