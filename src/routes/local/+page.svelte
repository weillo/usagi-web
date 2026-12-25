<script lang="ts">
	import { Button } from "#lib/components/ui/button";
	import * as Card from "#lib/components/ui/card";
	import * as Empty from "#lib/components/ui/empty";
	import * as Item from "#lib/components/ui/item";
	import MangaGrid from "#lib/components/manga/MangaGrid.svelte";
	import { store, localMangaIds } from "#lib/data/store.svelte";
	import { getManga, getChapters } from "#lib/data/catalog";
	import HardDriveIcon from "@lucide/svelte/icons/hard-drive";
	import PlusIcon from "@lucide/svelte/icons/plus";
	import Trash2Icon from "@lucide/svelte/icons/trash-2";

	const localIds = $derived(localMangaIds());
	const mangaList = $derived(localIds.map((id) => getManga(id)!));

	const totalChapters = $derived(
		localIds.reduce((acc, id) => acc + store.state.downloads.filter((d) => d.mangaId === id && d.state === "done").length, 0)
	);

</script>

<div class="mx-auto max-w-5xl px-4 py-4">
	<div class="mb-4 flex items-center justify-between">
		<h1 class="text-xl font-bold">On device</h1>
		{#if mangaList.length > 0}
			<Button
				variant="outline"
				size="sm"
				onclick={() => {
					store.clearFinishedDownloads();
				}}
			>
				<Trash2Icon data-icon="inline-start" />
				Cleanup
			</Button>
		{/if}
	</div>

	{#if mangaList.length === 0}
		<Empty.Root class="border-0 py-20">
			<Empty.Header>
				<Empty.Media variant="icon"><HardDriveIcon /></Empty.Media>
				<Empty.Title>No local manga</Empty.Title>
				<Empty.Description>
					Download chapters and they become available offline under On device.
				</Empty.Description>
			</Empty.Header>
			<Empty.Content>
				<Button href="/downloads">
					<PlusIcon data-icon="inline-start" />
					Open downloads
				</Button>
			</Empty.Content>
		</Empty.Root>
	{:else}
		<Card.Root class="mb-4">
			<Card.Header>
				<Card.Title>Storage</Card.Title>
				<Card.Description>Local Usagi folder — cached & downloaded chapters.</Card.Description>
			</Card.Header>
			<Card.Content class="text-muted-foreground text-sm">
				{totalChapters} chapters across {mangaList.length} manga
			</Card.Content>
		</Card.Root>

		<MangaGrid manga={mangaList} showProgress />
	{/if}
</div>
