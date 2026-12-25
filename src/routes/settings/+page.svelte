<script lang="ts">
	import * as Card from "#lib/components/ui/card";
	import * as Item from "#lib/components/ui/item";
	import { Separator } from "#lib/components/ui/separator";
	import { ChevronRightIcon } from "@lucide/svelte";
	import AppearanceIcon from "@lucide/svelte/icons/palette";
	import BookAudioIcon from "@lucide/svelte/icons/book-open";
	import DownloadIcon from "@lucide/svelte/icons/download";
	import UsersIcon from "@lucide/svelte/icons/users";
	import DatabaseIcon from "@lucide/svelte/icons/database";
	import InfoIcon from "@lucide/svelte/icons/info";
	import UserIcon from "@lucide/svelte/icons/user";

	const sections = [
		{ route: "/account", title: "Account", description: "Email sign-in and reading sync", icon: UserIcon },
		{ route: "/settings/appearance", title: "Appearance", description: "Theme, list mode, grid size", icon: AppearanceIcon },
		{ route: "/settings/reader", title: "Reader", description: "Reading mode, gestures, brightness", icon: BookAudioIcon },
		{ route: "/settings/downloads", title: "Downloads", description: "Formats and storage behaviour", icon: DownloadIcon },
		{ route: "/settings/tracking", title: "Tracking", description: "AniList, MyAnimeList, Kitsu, Shikimori", icon: UsersIcon },
		{ route: "/settings/data", title: "Data & backups", description: "Backup, restore, cleanup", icon: DatabaseIcon },
		{ route: "/settings/about", title: "About", description: "Version, licence and links", icon: InfoIcon }
	];
</script>

{#snippet sectionIcon(Icon: typeof AppearanceIcon)}
	<span class="bg-secondary text-secondary-foreground flex size-9 items-center justify-center rounded-lg">
		<Icon />
	</span>
{/snippet}

<div class="mx-auto max-w-3xl px-4 py-4">
	<h1 class="mb-1 text-xl font-bold">Settings</h1>
	<p class="text-muted-foreground mb-4 text-sm">Usagi Web · v1.0.0 (port of org.draken.usagi)</p>

	<Card.Root>
		<Card.Content class="flex flex-col gap-1 py-2">
			{#each sections as s (s.route)}
				<a href={s.route} class="group block">
					<div class="hover:bg-muted/60 flex items-center gap-3 rounded-lg px-2 py-2.5">
						{@render sectionIcon(s.icon)}
						<div class="min-w-0 flex-1">
							<p class="text-sm font-semibold">{s.title}</p>
							<p class="text-muted-foreground text-xs">{s.description}</p>
						</div>
						<ChevronRightIcon class="text-muted-foreground size-4" />
					</div>
				</a>
				{#if s.route !== "/settings/about"}
					<Separator class="mx-2" />
				{/if}
			{/each}
		</Card.Content>
	</Card.Root>

	<Item.Root variant="muted" class="mt-4">
		<Item.Content>
			<Item.Title>Advanced</Item.Title>
			<Item.Description>Source plugins and network options are not available in the web port.</Item.Description>
		</Item.Content>
	</Item.Root>
</div>
