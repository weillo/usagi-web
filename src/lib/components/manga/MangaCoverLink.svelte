<script lang="ts">
	import { cn } from "#lib/utils";
	import type { Manga } from "#lib/data/types";

	/** small square-ish cover thumbnail used in list rows */
	let { manga, class: className }: { manga: Manga; class?: string } = $props();
</script>

<div class={cn("relative h-14 w-11 shrink-0 overflow-hidden rounded-md bg-muted", className)}>
	<img src={manga.coverUrl} alt={manga.title} loading="lazy" class="size-full object-cover" />
</div>
