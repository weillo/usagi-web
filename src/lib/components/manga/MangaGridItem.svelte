<script lang="ts">
	import { cn } from "#lib/utils";
	import { Badge } from "#lib/components/ui/badge";
	import { store } from "#lib/data/store.svelte";
	import type { Manga } from "#lib/data/types";

	let {
		manga,
		class: className,
		showBadge = true,
		showProgress = false
	}: {
		manga: Manga;
		class?: string;
		showBadge?: boolean;
		showProgress?: boolean;
	} = $props();

	const unread = $derived(showBadge && store.settings.unreadBadge ? store.unreadCount(manga.id) : 0);
	const pct = $derived(showProgress ? store.progressPercent(manga.id) : 0);
	const badgeText = $derived(unread > 99 ? "99+" : String(unread));
</script>

<a
	href="/manga/{manga.id}"
	class={cn(
		"group relative block rounded-xl transition-transform duration-300 group-hover:-translate-y-1 motion-reduce:transform-none",
		className
	)}
>
	<div class="relative aspect-[13/18] w-full overflow-hidden rounded-xl bg-muted">
		<img
			src={manga.coverUrl}
			alt={manga.title}
			loading="lazy"
			class="size-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
		/>
		{#if unread > 0}
			<Badge
				class="absolute top-2 right-2 h-5 min-w-5 rounded-full px-1.5 text-[11px] tabular-nums"
			>
				{badgeText}
			</Badge>
		{/if}
		{#if showProgress && pct > 0}
			<div
				class="absolute right-2 bottom-2 flex size-9 items-center justify-center rounded-full bg-black/65 text-[10px] font-semibold text-white"
			>
				{pct}%
			</div>
		{/if}
	</div>
	<p class="mt-1.5 line-clamp-2 text-sm leading-snug font-medium group-hover:text-primary">
		{manga.title}
	</p>
</a>
