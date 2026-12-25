<script lang="ts">
	import { toast } from "svelte-sonner";
	import * as Tabs from "#lib/components/ui/tabs";
	import { Badge } from "#lib/components/ui/badge";
	import { Button } from "#lib/components/ui/button";
	import * as DropdownMenu from "#lib/components/ui/dropdown-menu";
	import * as Dialog from "#lib/components/ui/dialog";
	import * as Field from "#lib/components/ui/field";
	import { Input } from "#lib/components/ui/input";
	import * as Empty from "#lib/components/ui/empty";
	import MangaGrid from "#lib/components/manga/MangaGrid.svelte";
	import { store } from "#lib/data/store.svelte";
	import { favouritesList } from "#lib/data/store.svelte";
	import type { Manga, MangaListSortOrder } from "#lib/data/types";
	import HeartIcon from "@lucide/svelte/icons/heart";
	import MoreVerticalIcon from "@lucide/svelte/icons/ellipsis-vertical";
	import PlusIcon from "@lucide/svelte/icons/plus";
	import CompassIcon from "@lucide/svelte/icons/compass";
	import ArrowUpDownIcon from "@lucide/svelte/icons/arrow-up-down";

	let activeTab = $state("all");
	let categoryDialogOpen = $state(false);
	let newCategoryName = $state("");
	let sortMenuOpen = $state(false);

	type SortOption = { value: MangaListSortOrder; label: string };
	const sortOptions: SortOption[] = [
		{ value: "alphabetical", label: "Name" },
		{ value: "last_read", label: "Last read" },
		{ value: "progress", label: "Progress" },
		{ value: "added", label: "Date added" },
		{ value: "updated", label: "Last updated" },
		{ value: "rating", label: "Rating" },
		{ value: "source", label: "Source" }
	];

	let sortOption = $state<SortOption>(sortOptions[0]);
	let quickFilter = $state<"all" | "started" | "unread" | "downloaded">("all");

	const all = $derived(
		favouritesList().map((f) => ({ ...f, manga: f.manga as Manga }))
	);

	const forTab = $derived.by(() => {
		let list = all;
		if (activeTab !== "all") {
			const catId = Number(activeTab);
			list = list.filter((x) => x.fav.categoryIds.includes(catId));
		}
		switch (quickFilter) {
			case "started":
				list = list.filter((x) => store.readCount(x.manga.id) > 0);
				break;
			case "unread":
				list = list.filter((x) => store.unreadCount(x.manga.id) > 0);
				break;
			case "downloaded":
				list = list.filter((x) =>
					store.state.downloads.some((d) => d.mangaId === x.manga.id && d.state === "done")
				);
				break;
			default:
				break;
		}
		const sorted = [...list];
		switch (sortOption.value) {
			case "alphabetical":
				sorted.sort((a, b) => a.manga.title.localeCompare(b.manga.title));
				break;
			case "last_read":
				sorted.sort(
					(a, b) => (store.state.history[b.manga.id]?.readAt ?? 0) - (store.state.history[a.manga.id]?.readAt ?? 0)
				);
				break;
			case "progress":
				sorted.sort((a, b) => store.progressPercent(b.manga.id) - store.progressPercent(a.manga.id));
				break;
			case "added":
				sorted.sort((a, b) => a.fav.addedAt - b.fav.addedAt);
				break;
			case "updated":
				sorted.sort((a, b) => b.manga.chaptersCount - a.manga.chaptersCount);
				break;
			case "rating":
				sorted.sort((a, b) => b.manga.rating - a.manga.rating);
				break;
			case "source":
				sorted.sort((a, b) => a.manga.source.localeCompare(b.manga.source));
				break;
		}
		return sorted.map((x) => x.manga);
	});

	function addCategory() {
		const id = store.addCategory(newCategoryName);
		if (id !== null) {
			toast.success(`Category “${newCategoryName.trim()}” created`);
			newCategoryName = "";
		}
	}
</script>

<div class="mx-auto max-w-5xl px-4 py-4">
	{#if all.length === 0}
		<Empty.Root class="border-0 py-20">
			<Empty.Header>
				<Empty.Media variant="icon"><HeartIcon /></Empty.Media>
				<Empty.Title>No favourites yet</Empty.Title>
				<Empty.Description>
					Add manga to favourites from their details page to organise them by categories.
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
		<div class="mb-3 flex items-center justify-between gap-2">
			<div class="flex gap-1">
				<Button variant="outline" size="icon" aria-label="Sort" onclick={() => (sortMenuOpen = true)}>
					<ArrowUpDownIcon />
				</Button>
				<Button
					variant={quickFilter === "all" ? "default" : "outline"}
					size="sm"
					onclick={() => (quickFilter = "all")}
				>
					All
				</Button>
				<Button
					variant={quickFilter === "started" ? "default" : "outline"}
					size="sm"
					onclick={() => (quickFilter = "started")}
				>
					Started
				</Button>
				<Button
					variant={quickFilter === "unread" ? "default" : "outline"}
					size="sm"
					onclick={() => (quickFilter = "unread")}
				>
					Unread
				</Button>
			</div>
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button {...props} variant="outline" size="icon" aria-label="Manage categories">
							<MoreVerticalIcon />
						</Button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end" class="w-48">
					<DropdownMenu.Group>
						<DropdownMenu.Label>Categories</DropdownMenu.Label>
						{#each store.state.categories as cat (cat.id)}
							<DropdownMenu.Item
								onclick={() => {
									store.deleteCategory(cat.id);
									if (activeTab === String(cat.id)) activeTab = "all";
									toast(`Category “${cat.name}” deleted`);
								}}
							>
								{cat.name}
								<DropdownMenu.Shortcut>delete</DropdownMenu.Shortcut>
							</DropdownMenu.Item>
						{/each}
						<DropdownMenu.Separator />
						<DropdownMenu.Item onclick={() => (categoryDialogOpen = true)}>
							<PlusIcon data-icon="inline-start" />
							New category
						</DropdownMenu.Item>
					</DropdownMenu.Group>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</div>

		<Tabs.Root orientation="horizontal" bind:value={activeTab}>
			<Tabs.List class="mb-3 max-w-full overflow-x-auto">
				<Tabs.Trigger value="all">All</Tabs.Trigger>
				{#each store.state.categories as cat (cat.id)}
					<Tabs.Trigger value={String(cat.id)}>
						{cat.name}
						<Badge variant="secondary" class="ml-1 h-4 px-1 text-[10px]">
							{all.filter((x) => x.fav.categoryIds.includes(cat.id)).length}
						</Badge>
					</Tabs.Trigger>
				{/each}
			</Tabs.List>
			<Tabs.Content value={activeTab}>
				<MangaGrid manga={forTab} showProgress emptyTitle="Empty category" emptyDescription="No manga in this category yet." />
			</Tabs.Content>
		</Tabs.Root>
	{/if}
</div>

<Dialog.Root bind:open={sortMenuOpen}>
	<Dialog.Content class="max-w-sm">
		<Dialog.Header>
			<Dialog.Title>Sort favourites</Dialog.Title>
			<Dialog.Description>Choose how the library is ordered.</Dialog.Description>
		</Dialog.Header>
		<Dialog.Footer class="flex-col gap-1 sm:flex-col">
			{#each sortOptions as opt (opt.value)}
				<Button
					variant={sortOption.value === opt.value ? "default" : "ghost"}
					class="w-full justify-start"
					onclick={() => {
						sortOption = opt;
						sortMenuOpen = false;
					}}
				>
					{opt.label}
				</Button>
			{/each}
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

<Dialog.Root bind:open={categoryDialogOpen}>
	<Dialog.Content class="max-w-sm">
		<Dialog.Header>
			<Dialog.Title>New category</Dialog.Title>
			<Dialog.Description>Favourites can belong to one or more categories.</Dialog.Description>
		</Dialog.Header>
		<Field.FieldGroup>
			<Field.Field>
				<Field.FieldLabel for="category-name">Name</Field.FieldLabel>
				<Input id="category-name" bind:value={newCategoryName} placeholder="e.g. Long series" />
			</Field.Field>
		</Field.FieldGroup>
		<Dialog.Footer>
			<Dialog.Close>
				{#snippet child({ props })}
					<Button {...props} variant="outline">Cancel</Button>
				{/snippet}
			</Dialog.Close>
			<Button onclick={addCategory}>
				<PlusIcon data-icon="inline-start" />
				Create
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>

