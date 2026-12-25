<script lang="ts">
	import { Button } from "#lib/components/ui/button";
	import ArrowLeftIcon from "@lucide/svelte/icons/arrow-left";

	let { title, description }: { title: string; description?: string } = $props();
</script>

<div class="mb-4 flex items-center gap-2">
	<Button variant="ghost" size="icon" href="/settings" aria-label="Back to settings">
		<ArrowLeftIcon />
	</Button>
	<div>
		<h1 class="text-xl font-bold">{title}</h1>
		{#if description}
			<p class="text-muted-foreground text-sm">{description}</p>
		{/if}
	</div>
</div>
