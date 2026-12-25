<script lang="ts">
	import { goto } from "$app/navigation";
	import { toast } from "svelte-sonner";
	import * as Card from "#lib/components/ui/card";
	import { Badge } from "#lib/components/ui/badge";
	import { Button } from "#lib/components/ui/button";
	import { Progress } from "#lib/components/ui/progress";
	import { Separator } from "#lib/components/ui/separator";
	import * as Sheet from "#lib/components/ui/sheet";
	import * as Tabs from "#lib/components/ui/tabs";
	import * as Dialog from "#lib/components/ui/dialog";
	import * as DropdownMenu from "#lib/components/ui/dropdown-menu";
	import * as Field from "#lib/components/ui/field";
	import { Checkbox } from "#lib/components/ui/checkbox";
	import { Input } from "#lib/components/ui/input";
	import MangaGridItem from "#lib/components/manga/MangaGridItem.svelte";
	import { untrack } from "svelte";
	import { store } from "#lib/data/store.svelte";
	import { loadChapterPages } from "#lib/data/catalog";
	import { sourceTitle, ratingLabel, STATE_LABELS, chapterMeta } from "#lib/data/format";
	import type { Chapter } from "#lib/data/types";
	import type { PageProps } from "./$types";
	import ArrowLeftIcon from "@lucide/svelte/icons/arrow-left";
	import HeartIcon from "@lucide/svelte/icons/heart";
	import PlayIcon from "@lucide/svelte/icons/play";
	import DownloadIcon from "@lucide/svelte/icons/download";
	import CheckCircle2Icon from "@lucide/svelte/icons/check-circle-2";
	import ClockIcon from "@lucide/svelte/icons/clock";
	import BookmarkIcon from "@lucide/svelte/icons/bookmark";
	import GlobeIcon from "@lucide/svelte/icons/globe";
	import StarIcon from "@lucide/svelte/icons/star";
	import MoreVerticalIcon from "@lucide/svelte/icons/ellipsis-vertical";
	import EyeOffIcon from "@lucide/svelte/icons/eye-off";
	import ShareIcon from "@lucide/svelte/icons/share-2";

	let { data }: PageProps = $props();

	const manga = $derived(data.manga);
	const chapters = $derived(data.chapters);

	let descriptionExpanded = $state(false);
	let sheetOpen = $state(false);
	let chapterTab = $state("all");
	let favDialogOpen = $state(false);
	let favSelection = $state<number[]>([]);
	let newCategoryName = $state("");

	const isFav = $derived(store.isFavourite(manga.id));
	const readCount = $derived(store.readCount(manga.id));
	const unread = $derived(store.unreadCount(manga.id));
	const progressPct = $derived(store.progressPercent(manga.id));
	const downloadedCount = $derived(
		store.state.downloads.filter((d) => d.mangaId === manga.id && d.state === "done").length
	);
	const bookmarksCount = $derived(store.bookmarksFor(manga.id).length);

	const history = $derived(store.historyEntries(manga.id)[0]);

	/** resume target: current chapter next page, or first unread chapter */
	const continueTarget = $derived.by(() => {
		if (history) {
			const ch = chapters.find((c) => c.chapterId === history.chapterId);
			if (ch && history.page < ch.pageCount) {
				return { chapter: ch, page: history.page + 1 };
			}
		}
		const next = chapters.find((c) => !store.isRead(manga.id, c.chapterId));
		return next ? { chapter: next, page: 1 } : undefined;
	});

	/** related = shared tags / same author, computed in load */
	const relatedList = $derived(data.relatedManga);

	let chapterQuery = $state("");

	const shownChapters = $derived.by(() => {
		let list = [...chapters].sort((a, b) => b.number - a.number);
		const q = chapterQuery.trim().toLowerCase();
		if (q) list = list.filter((c) => c.title.toLowerCase().includes(q) || String(c.number).includes(q));
		if (chapterTab === "unread") list = list.filter((c) => !store.isRead(manga.id, c.chapterId));
		if (chapterTab === "downloaded")
			list = list.filter((c) => store.downloadState(manga.id, c.chapterId) === "done");
		if (chapterTab === "bookmarked")
			list = list.filter((c) => chaptersWithBookmarks.has(c.chapterId));
		return list;
	});

	const chaptersWithBookmarks = $derived(
		new Set(store.bookmarksFor(manga.id).map((b) => b.chapterId))
	);

	const pagesChapter = $derived(
		history
			? (chapters.find((c) => c.chapterId === history.chapterId) ?? chapters[0])
			: chapters[0]
	);

	/** real reader page thumbnails, fetched when the sheet opens */
	let pagePreviews = $state<string[]>([]);
	let pagesLoading = $state(false);

	$effect(() => {
		if (!sheetOpen) return;
		const ch = pagesChapter;
		if (!ch) return;
		untrack(() => {
			pagesLoading = true;
			loadChapterPages(manga.id, ch.chapterId)
				.then((pages) => {
					pagePreviews = pages.map((p) => p.url);
				})
				.catch(() => {
					pagePreviews = [];
				})
				.finally(() => {
					pagesLoading = false;
				});
		});
	});

	function openFavDialog() {
		favSelection = [...store.favouriteCategories(manga.id)];
		favDialogOpen = true;
	}

	function saveFavourite() {
		store.setFavourite(manga.id, favSelection);
		toast.success(
			favSelection.length > 0 ? "Added to favourites" : "Removed from favourites"
		);
		favDialogOpen = false;
	}

	function queueChapter(c: Chapter) {
		store.queueDownload(c);
		toast.success(`Queued “${c.title}” for download`);
	}

	function markPrevious(c: Chapter) {
		const n = store.markPreviousRead(manga.id, c.index);
		toast.success(n > 0 ? `Marked ${n} previous chapter${n === 1 ? "" : "s"} as read` : "Nothing to mark");
	}
</script>

<div class="relative min-h-dvh">
	<!-- backdrop -->
	<div class="absolute inset-x-0 top-0 h-72 overflow-hidden" aria-hidden="true">
		<img src={manga.largeCoverUrl} alt="" class="size-full scale-110 object-cover blur-xl" />
		<div class="from-background absolute inset-0 bg-gradient-to-b via-background/40 to-transparent"></div>
	</div>

	<!-- toolbar -->
	<div class="sticky top-0 z-10">
		<div class="mx-auto flex max-w-4xl items-center gap-2 px-3 py-2">
			<Button variant="ghost" size="icon" href="/history" aria-label="Back">
				<ArrowLeftIcon />
			</Button>
			<div class="flex-1"></div>
			<Button
				variant="ghost"
				size="icon"
				aria-label="Toggle incognito"
				onclick={() => {
					store.update({ incognito: !store.settings.incognito });
					toast(store.settings.incognito ? "Incognito on" : "Incognito off");
				}}
			>
				<EyeOffIcon />
			</Button>
			<Button
				variant="ghost"
				size="icon"
				aria-label="Share"
				onclick={() => {
					void navigator.clipboard?.writeText(window.location.href);
					toast("Link copied to clipboard");
				}}
			>
				<ShareIcon />
			</Button>
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button {...props} variant="ghost" size="icon" aria-label="More options">
							<MoreVerticalIcon />
						</Button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end" class="w-56">
					<DropdownMenu.Group>
						<DropdownMenu.Item onclick={openFavDialog}>
							<HeartIcon data-icon="inline-start" />
							{isFav ? "Edit categories" : "Add to favourites"}
						</DropdownMenu.Item>
						<DropdownMenu.Item
							onclick={() => {
								const first = shownChapters[0];
								if (first) queueChapter(first);
							}}
						>
							<DownloadIcon data-icon="inline-start" />
							Download next chapter
						</DropdownMenu.Item>
						<DropdownMenu.Separator />
						<DropdownMenu.Item
							onclick={() => {
								for (const c of chapters) store.markChapterRead(manga.id, c.chapterId);
								toast("Marked all as read");
							}}
						>
							Mark all as read
						</DropdownMenu.Item>
						<DropdownMenu.Item
							onclick={() => {
								store.state.readChapters[manga.id] = [];
								toast("Marked all as unread");
							}}
						>
							Mark all as unread
						</DropdownMenu.Item>
					</DropdownMenu.Group>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</div>
	</div>

	<!-- content -->
	<div class="relative mx-auto max-w-4xl px-4">
		<div class="mt-20 flex gap-4 sm:gap-5">
			<img
				src={manga.largeCoverUrl}
				alt={manga.title}
				class="h-56 w-40 shrink-0 rounded-xl object-cover shadow-lg"
			/>
			<div class="flex min-w-0 flex-1 flex-col gap-2">
				<h1 class="text-xl leading-tight font-bold sm:text-2xl">{manga.title}</h1>
				{#if manga.altTitle}
					<p class="text-muted-foreground text-sm">{manga.altTitle}</p>
				{/if}
				<p class="text-muted-foreground text-sm">{manga.authors.join(", ")}</p>
				<div class="flex flex-wrap items-center gap-2">
					<Badge variant="secondary">
						<StarIcon data-icon="inline-start" />
						{ratingLabel(manga.rating)}
					</Badge>
					<Badge variant="outline">{STATE_LABELS[manga.state]}</Badge>
					{#if unread > 0}
						<Badge>{unread} unread</Badge>
					{/if}
				</div>
				<div class="mt-auto flex flex-wrap gap-2 pt-2">
					{#if continueTarget}
						<Button
							onclick={() => goto(`/reader/${manga.id}/${continueTarget.chapter.chapterId}?page=${continueTarget.page}`)}
						>
							<PlayIcon data-icon="inline-start" />
							Continue · Ch.{continueTarget.chapter.number}
						</Button>
					{:else if chapters.length > 0}
						<Button onclick={() => goto(`/reader/${manga.id}/${chapters[0].chapterId}`)}>
							<PlayIcon data-icon="inline-start" />
							Start reading
						</Button>
					{/if}
					<Button variant="outline" onclick={openFavDialog}>
						<HeartIcon data-icon="inline-start" />
						{isFav ? "In favourites" : "Favourite"}
					</Button>
				</div>
			</div>
		</div>

		<!-- details table -->
		<Card.Root class="mt-5">
			<Card.Content class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
				<span class="font-semibold">Source</span>
				<a href="/explore/{manga.source}" class="text-primary flex items-center gap-1.5 hover:underline">
					<GlobeIcon class="size-4" />
					{sourceTitle(manga.source)}
				</a>
				<span class="font-semibold">Author</span>
				<span>{manga.authors.join(", ")}</span>
				<span class="font-semibold">Rating</span>
				<span class="flex items-center gap-2">
					{manga.rating >= 0 ? `${ratingLabel(manga.rating)}/5` : "—"}
					{#if manga.rating >= 0}
						<span class="text-muted-foreground">({Math.round(manga.rating * 100)}%)</span>
					{/if}
				</span>
				<span class="font-semibold">State</span>
				<span>{STATE_LABELS[manga.state]}</span>
				<span class="font-semibold">Chapters</span>
				<span class="tabular-nums">{readCount} of {manga.chaptersCount}</span>
				<span class="font-semibold">On device</span>
				<span>{downloadedCount} chapters</span>
				<span class="font-semibold">Progress</span>
				<span class="flex items-center gap-3">
					<Progress value={progressPct} class="h-2" />
					<span class="text-muted-foreground shrink-0 tabular-nums">{progressPct}%</span>
				</span>
			</Card.Content>
		</Card.Root>

		<!-- description -->
		<section class="mt-5">
			<h2 class="mb-2 px-1 text-base font-semibold">Description</h2>
			<p class="text-muted-foreground px-1 text-sm leading-relaxed">
				{manga.description}
				{#if !descriptionExpanded}
					<button
						type="button"
						class="text-primary ml-1 inline hover:underline"
						onclick={() => (descriptionExpanded = true)}
					>
						More
					</button>
				{/if}
			</p>
		</section>

		<!-- tags -->
		<section class="mt-4">
			<div class="flex flex-wrap gap-2 px-1">
				{#each manga.tags as tag (tag)}
					<a href="/search?query={tag}&in=tags">
						<Badge variant="outline" class="hover:bg-accent">{tag}</Badge>
					</a>
				{/each}
			</div>
		</section>

		<!-- tracking -->
		<section class="mt-6">
			<h2 class="mb-2 px-1 text-base font-semibold">Tracking</h2>
			<Card.Root>
				<Card.Content class="flex flex-col gap-3 py-4">
					{#each ["AniList", "MyAnimeList", "Kitsu", "Shikimori"] as service (service)}
						<div class="flex items-center justify-between gap-3">
							<div class="flex items-center gap-2">
								<span class="bg-secondary text-secondary-foreground flex size-7 items-center justify-center rounded-md text-xs font-bold">
									{service.slice(0, 2)}
								</span>
								<div>
									<p class="text-sm font-medium">{service}</p>
									<p class="text-muted-foreground text-xs">
										{isFav ? "Not logged in — connect in Settings › Tracking" : "Not tracked"}
									</p>
								</div>
							</div>
							<Button
								variant="outline"
								size="sm"
								href="/settings/tracking"
							>
								Manage
							</Button>
						</div>
					{/each}
				</Card.Content>
			</Card.Root>
		</section>

		<!-- related -->
		{#if relatedList.length > 0}
			<section class="mt-6">
				<h2 class="mb-2 px-1 text-base font-semibold">Related manga</h2>
				<div class="scroll-area flex gap-3 overflow-x-auto pb-2">
					{#each relatedList as m (m.id)}
						<div class="w-28 shrink-0">
							<MangaGridItem manga={m} />
						</div>
					{/each}
				</div>
			</section>
		{/if}

		<div class="h-24"></div>
	</div>

	<!-- bottom sheet trigger bar -->
	<div class="bg-background/95 fixed inset-x-0 bottom-0 z-10 border-t backdrop-blur md:pl-16">
		<div class="mx-auto flex max-w-4xl items-center gap-2 px-4 py-3">
			<Button variant="outline" class="flex-1" onclick={() => (sheetOpen = true)}>
				<BookmarkIcon data-icon="inline-start" />
				Chapters ({manga.chaptersCount})
				{#if unread > 0}
					<Badge class="ml-1">{unread}</Badge>
				{/if}
			</Button>
			<Button variant="outline" class="flex-1" onclick={() => (sheetOpen = true)}>
				Pages · {pagesChapter?.pageCount ?? 0}
			</Button>
		</div>
	</div>
</div>

<!-- chapters & pages sheet -->
<Sheet.Root bind:open={sheetOpen}>
	<Sheet.Content
		side="bottom"
		class="h-[85dvh] flex-col rounded-t-2xl p-0 sm:max-w-none"
	>
		<Sheet.Header class="px-4 pt-4">
			<Sheet.Title class="text-base">{manga.title}</Sheet.Title>
			<Sheet.Description class="text-xs">
				{readCount}/{manga.chaptersCount} read · {bookmarksCount} bookmarks
			</Sheet.Description>
		</Sheet.Header>
		<Tabs.Root bind:value={chapterTab} class="flex min-h-0 flex-1 flex-col">
			<div class="px-4">
				<Tabs.List>
					<Tabs.Trigger value="all">All</Tabs.Trigger>
					<Tabs.Trigger value="unread">Unread</Tabs.Trigger>
					<Tabs.Trigger value="downloaded">Downloaded</Tabs.Trigger>
					<Tabs.Trigger value="bookmarked">Bookmarked</Tabs.Trigger>
				</Tabs.List>
			</div>
			<div class="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
				{#snippet chapterRows(list: Chapter[])}
					<div class="flex flex-col">
						{#each list as c (c.chapterId)}
							{@const read = store.isRead(manga.id, c.chapterId)}
							{@const dl = store.downloadState(manga.id, c.chapterId)}
							{@const bm = chaptersWithBookmarks.has(c.chapterId)}
							<div
								class="hover:bg-muted/50 flex items-center gap-3 rounded-lg px-2 py-2.5 {read
									? 'text-muted-foreground'
									: ''}"
							>
								<div class="min-w-0 flex-1">
									<p class="truncate text-sm font-medium {read ? 'line-through opacity-70' : ''}">
										{c.title}
									</p>
									<div class="text-muted-foreground mt-0.5 flex items-center gap-2 text-xs">
										<span>{chapterMeta(c)}</span>
										<span>· {c.scanlator}</span>
										{#if bm}
											<BookmarkIcon class="size-3" />
										{/if}
										{#if dl === "done"}
											<CheckCircle2Icon class="size-3" />
										{:else if dl === "running"}
											<ClockIcon class="size-3 animate-pulse" />
										{/if}
									</div>
								</div>
								<Button
									variant="ghost"
									size="icon-sm"
									aria-label="Mark previous chapters read"
									onclick={() => markPrevious(c)}
								>
									<EyeOffIcon />
								</Button>
								<Button
									variant="ghost"
									size="icon-sm"
									aria-label={dl ? "Downloaded" : "Download"}
									disabled={dl !== undefined}
									onclick={() => queueChapter(c)}
								>
									{#if dl === "done"}
										<CheckCircle2Icon />
									{:else if dl}
										<ClockIcon />
									{:else}
										<DownloadIcon />
									{/if}
								</Button>
								<Button
									variant="outline"
									size="sm"
									href={`/reader/${manga.id}/${c.chapterId}${history?.chapterId === c.chapterId ? `?page=${history.page}` : ""}`}
								>
									{read ? "Re-read" : "Read"}
								</Button>
							</div>
						{/each}
					</div>
				{/snippet}

				{#if shownChapters.length === 0}
					<p class="text-muted-foreground py-8 text-center text-sm">No chapters match.</p>
				{:else}
					{@render chapterRows(shownChapters)}
				{/if}
			</div>
		</Tabs.Root>
		<div class="border-t px-4 py-3">
			<h3 class="mb-2 text-sm font-semibold">Pages — {pagesChapter?.title}</h3>
			{#if pagesLoading}
				<p class="text-muted-foreground py-4 text-center text-sm">Loading pages…</p>
			{:else if pagesChapter && pagePreviews.length > 0}
				<div class="grid grid-cols-5 gap-2 sm:grid-cols-8">
					{#each pagePreviews as url, i (url)}
						{@const pageNo = i + 1}
						{@const bookmarked = store.bookmarkedPages(manga.id, pagesChapter.chapterId).has(pageNo)}
						<a
							href="/reader/{manga.id}/{pagesChapter.chapterId}?page={pageNo}"
							class="relative overflow-hidden rounded-md border"
						>
							<img
								src={url}
								alt="Page {pageNo}"
								loading="lazy"
								class="aspect-[3/4] w-full object-cover"
							/>
							{#if bookmarked}
								<span class="absolute top-1 right-1">
									<BookmarkIcon class="size-3.5 fill-current" />
								</span>
							{/if}
						</a>
					{/each}
				</div>
			{:else}
				<p class="text-muted-foreground py-4 text-center text-sm">No page previews available.</p>
			{/if}
		</div>
	</Sheet.Content>
</Sheet.Root>

<!-- favourite categories dialog -->
<Dialog.Root bind:open={favDialogOpen}>
	<Dialog.Content class="max-w-sm">
		<Dialog.Header>
			<Dialog.Title>Favourite categories</Dialog.Title>
			<Dialog.Description>
				Pick at least one category to add “{manga.title}” to favourites.
			</Dialog.Description>
		</Dialog.Header>
		<Field.FieldSet>
			<Field.FieldLegend variant="label">Categories</Field.FieldLegend>
			<Field.FieldGroup class="gap-2">
				{#each store.state.categories as cat (cat.id)}
					<Field.Field orientation="horizontal">
						<Checkbox
							id="cat-{cat.id}"
							checked={favSelection.includes(cat.id)}
							onCheckedChange={(checked) => {
								favSelection = checked
									? [...favSelection, cat.id]
									: favSelection.filter((id) => id !== cat.id);
							}}
						/>
						<Field.FieldLabel for="cat-{cat.id}" class="font-normal">{cat.name}</Field.FieldLabel>
					</Field.Field>
				{/each}
			</Field.FieldGroup>
		</Field.FieldSet>
		<Field.FieldGroup class="mt-3">
			<Field.Field orientation="horizontal">
				<Input bind:value={newCategoryName} placeholder="New category name…" id="new-category" />
				<Button
					variant="outline"
					onclick={() => {
						const id = store.addCategory(newCategoryName);
						if (id !== null) {
							favSelection = [...favSelection, id];
							newCategoryName = "";
						}
					}}
				>
					Add
				</Button>
			</Field.Field>
		</Field.FieldGroup>
		<Dialog.Footer>
			<Dialog.Close>
				{#snippet child({ props })}
					<Button {...props} variant="outline">Cancel</Button>
				{/snippet}
			</Dialog.Close>
			<Button onclick={saveFavourite}>Save</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
