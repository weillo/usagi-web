<script lang="ts">
	import { Button } from "#lib/components/ui/button";
	import * as Empty from "#lib/components/ui/empty";
	import * as Card from "#lib/components/ui/card";
	import MangaCoverLink from "#lib/components/manga/MangaCoverLink.svelte";
	import { store } from "#lib/data/store.svelte";
	import { getManga, getChapter } from "#lib/data/catalog";
	import { relativeTime } from "#lib/data/format";
	import BookmarkIcon from "@lucide/svelte/icons/bookmark";
	import Trash2Icon from "@lucide/svelte/icons/trash-2";

	const bookmarks = $derived([...store.state.bookmarks].sort((a, b) => b.createdAt - a.createdAt));
</script>

<div class="mx-auto max-w-5xl px-4 py-4">
	<h1 class="mb-4 text-xl font-bold">Bookmarks</h1>

	{#if bookmarks.length === 0}
		<Empty.Root class="border-0 py-20">
			<Empty.Header>
				<Empty.Media variant="icon"><BookmarkIcon /></Empty.Media>
				<Empty.Title>No bookmarks</Empty.Title>
				<Empty.Description>Bookmark pages while reading to find them again later.</Empty.Description>
			</Empty.Header>
		</Empty.Root>
	{:else}
		<div class="flex flex-col gap-2">
			{#each bookmarks as bm (bm.id)}
				{@const manga = getManga(bm.mangaId)}
				{@const chapter = getChapter(bm.mangaId, bm.chapterId)}
				{#if manga && chapter}
					<Card.Root class="py-3">
						<Card.Content class="flex items-center gap-3">
							<a href="/manga/{manga.id}">
								<MangaCoverLink manga={manga} />
							</a>
							<div class="min-w-0 flex-1">
								<p class="truncate text-sm font-semibold">{manga.title}</p>
								<p class="text-muted-foreground truncate text-xs">
									{chapter.title} · page {bm.page}
								</p>
								<p class="text-muted-foreground text-xs">{relativeTime(bm.createdAt)}</p>
							</div>
							<div class="flex shrink-0 items-center gap-1">
								<Button size="sm" href="/reader/{manga.id}/{chapter.chapterId}?page={bm.page}">
									Open
								</Button>
								<Button
									variant="ghost"
									size="icon"
									aria-label="Remove bookmark"
									onclick={() => store.removeBookmark(bm.id)}
								>
									<Trash2Icon />
								</Button>
							</div>
						</Card.Content>
					</Card.Root>
				{/if}
			{/each}
		</div>
	{/if}
</div>
