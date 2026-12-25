<script lang="ts">
	import { Badge } from "#lib/components/ui/badge";
	import { Button } from "#lib/components/ui/button";
	import * as Card from "#lib/components/ui/card";
	import * as Item from "#lib/components/ui/item";
	import { Separator } from "#lib/components/ui/separator";
	import { Switch } from "#lib/components/ui/switch";
	import { store } from "#lib/data/store.svelte";
	import { toast } from "svelte-sonner";
	import DownloadIcon from "@lucide/svelte/icons/download";
	import BarChartIcon from "@lucide/svelte/icons/chart-column-big";
	import SettingsIcon from "@lucide/svelte/icons/settings";
	import BookmarkIcon from "@lucide/svelte/icons/bookmark";
	import RefreshCcwIcon from "@lucide/svelte/icons/refresh-ccw";
	import LightbulbIcon from "@lucide/svelte/icons/lightbulb";
	import HardDriveIcon from "@lucide/svelte/icons/hard-drive";
	import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
	import VenetianMaskIcon from "@lucide/svelte/icons/venetian-mask";
	import RssIcon from "@lucide/svelte/icons/rss";

	const downloadsActive = $derived(
		store.state.downloads.filter((d) => d.state === "running" || d.state === "queued").length
	);

	const unreadBookmarks = $derived(store.state.bookmarks.length);

	function toggleIncognito(checked: boolean) {
		store.update({ incognito: checked });
		toast(checked ? "Incognito mode enabled — history is paused" : "Incognito mode disabled");
	}
</script>

<div class="mx-auto max-w-3xl px-4 py-4">
	<h1 class="mb-4 text-xl font-bold">More</h1>

	<Card.Root class="mb-4">
		<Card.Content class="flex flex-col gap-1 py-2">
			<a href="/downloads" class="block">
				<Item.Root variant="muted" class="border-0">
					<Item.Media><DownloadIcon /></Item.Media>
					<Item.Content>
						<Item.Title>Downloads</Item.Title>
						<Item.Description>
							{downloadsActive > 0 ? `${downloadsActive} in queue` : "Queue is empty"}
						</Item.Description>
					</Item.Content>
					{#if downloadsActive > 0}
						<Badge>{downloadsActive}</Badge>
					{/if}
					<Item.Actions><ChevronRightIcon class="text-muted-foreground size-4" /></Item.Actions>
				</Item.Root>
			</a>

			<a href="/stats" class="block">
				<Item.Root variant="muted" class="border-0">
					<Item.Media><BarChartIcon /></Item.Media>
					<Item.Content>
						<Item.Title>Statistics</Item.Title>
						<Item.Description>Reading time and progress</Item.Description>
					</Item.Content>
					<Item.Actions><ChevronRightIcon class="text-muted-foreground size-4" /></Item.Actions>
				</Item.Root>
			</a>

			<a href="/bookmarks" class="block">
				<Item.Root variant="muted" class="border-0">
					<Item.Media><BookmarkIcon /></Item.Media>
					<Item.Content>
						<Item.Title>Bookmarks</Item.Title>
						<Item.Description>Saved pages across your library</Item.Description>
					</Item.Content>
					{#if unreadBookmarks > 0}
						<Badge variant="secondary">{unreadBookmarks}</Badge>
					{/if}
					<Item.Actions><ChevronRightIcon class="text-muted-foreground size-4" /></Item.Actions>
				</Item.Root>
			</a>

			<a href="/updated" class="block">
				<Item.Root variant="muted" class="border-0">
					<Item.Media><RefreshCcwIcon /></Item.Media>
					<Item.Content>
						<Item.Title>Updated</Item.Title>
						<Item.Description>Library entries with new chapters</Item.Description>
					</Item.Content>
					<Item.Actions><ChevronRightIcon class="text-muted-foreground size-4" /></Item.Actions>
				</Item.Root>
			</a>

			<a href="/suggestions" class="block">
				<Item.Root variant="muted" class="border-0">
					<Item.Media><LightbulbIcon /></Item.Media>
					<Item.Content>
						<Item.Title>Suggestions</Item.Title>
						<Item.Description>Recommended based on your library</Item.Description>
					</Item.Content>
					<Item.Actions><ChevronRightIcon class="text-muted-foreground size-4" /></Item.Actions>
				</Item.Root>
			</a>

			<a href="/local" class="block">
				<Item.Root variant="muted" class="border-0">
					<Item.Media><HardDriveIcon /></Item.Media>
					<Item.Content>
						<Item.Title>On device</Item.Title>
						<Item.Description>Downloaded & local manga</Item.Description>
					</Item.Content>
					<Item.Actions><ChevronRightIcon class="text-muted-foreground size-4" /></Item.Actions>
				</Item.Root>
			</a>

			<a href="/feed" class="block">
				<Item.Root variant="muted" class="border-0">
					<Item.Media><RssIcon /></Item.Media>
					<Item.Content>
						<Item.Title>Feed</Item.Title>
						<Item.Description>Latest chapters from your sources</Item.Description>
					</Item.Content>
					<Item.Actions><ChevronRightIcon class="text-muted-foreground size-4" /></Item.Actions>
				</Item.Root>
			</a>
		</Card.Content>
	</Card.Root>

	<Card.Root class="mb-4">
		<Card.Content class="py-2">
			<div class="flex items-center justify-between gap-4 px-2 py-3">
				<div class="flex items-center gap-3">
					<VenetianMaskIcon class="text-muted-foreground size-5" />
					<div>
						<p class="text-sm font-semibold">Incognito mode</p>
						<p class="text-muted-foreground text-xs">Pause reading history</p>
					</div>
				</div>
				<Switch checked={store.settings.incognito} onCheckedChange={toggleIncognito} />
			</div>
			<Separator />
			<a href="/settings" class="block">
				<div class="hover:bg-muted/60 flex items-center justify-between gap-4 rounded-lg px-2 py-3">
					<div class="flex items-center gap-3">
						<SettingsIcon class="text-muted-foreground size-5" />
						<div>
							<p class="text-sm font-semibold">Settings</p>
							<p class="text-muted-foreground text-xs">Appearance, reader, backups and more</p>
						</div>
					</div>
					<ChevronRightIcon class="text-muted-foreground size-4" />
				</div>
			</a>
		</Card.Content>
	</Card.Root>

	<p class="text-muted-foreground px-1 text-center text-xs">
		Usagi Web — a faithful web port of the Usagi manga reader for Android
	</p>

	<Button variant="link" class="mx-auto" href="/settings/about">About Usagi</Button>
</div>
