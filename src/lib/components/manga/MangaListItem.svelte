<script lang="ts">
	import { cn } from "#lib/utils";
	import { Badge } from "#lib/components/ui/badge";
	import { store } from "#lib/data/store.svelte";
	import { sourceTitle, STATE_LABELS } from "#lib/data/format";
	import type { Manga } from "#lib/data/types";
	import DownloadDoneIcon from "@lucide/svelte/icons/check-circle-2";
	import HeartIcon from "@lucide/svelte/icons/heart";

	let {
		manga,
		class: className,
		subtitle = "source"
	}: {
		manga: Manga;
		class?: string;
		subtitle?: "source" | "state" | "author";
	} = $props();

	const unread = $derived(store.settings.unreadBadge ? store.unreadCount(manga.id) : 0);
	const isFav = $derived(store.isFavourite(manga.id));
	const isDownloaded = $derived(
		store.state.downloads.some((d) => d.mangaId === manga.id && d.state === "done")
	);

	const sub = $derived(
		subtitle === "source"
			? sourceTitle(manga.source)
			: subtitle === "state"
				? STATE_LABELS[manga.state]
				: manga.authors.join(", ")
	);
</script>

<a
	href="/manga/{manga.id}"
	class={cn(
		"hover:bg-muted/60 group flex items-center gap-3 rounded-xl p-2 transition-colors",
		className
	)}
>
	<div class="relative h-[86px] w-[60px] shrink-0 overflow-hidden rounded-lg bg-muted">
		<img src={manga.coverUrl} alt={manga.title} loading="lazy" class="size-full object-cover" />
		{#if unread > 0}
			<Badge class="absolute top-1 right-1 h-4 min-w-4 rounded-full px-1 text-[10px] tabular-nums">
				{unread > 99 ? "99+" : unread}
			</Badge>
		{/if}
	</div>
	<div class="flex min-w-0 flex-1 flex-col gap-1">
		<p class="line-clamp-2 text-sm font-medium leading-snug group-hover:text-primary">
			{manga.title}
		</p>
		<p class="text-muted-foreground truncate text-xs">{sub}</p>
		<div class="text-muted-foreground flex items-center gap-2 text-xs">
			{#if isFav}
				<HeartIcon class="size-3.5 text-primary" />
			{/if}
			{#if isDownloaded}
				<span class="flex items-center gap-1"><DownloadDoneIcon class="size-3.5" /> On device</span>
			{/if}
		</div>
	</div>
</a>
