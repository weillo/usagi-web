<script lang="ts">
	import { goto } from "$app/navigation";
	import { toast } from "svelte-sonner";
	import { Button } from "#lib/components/ui/button";
	import { Slider } from "#lib/components/ui/slider";
	import { Switch } from "#lib/components/ui/switch";
	import * as Sheet from "#lib/components/ui/sheet";
	import * as ToggleGroup from "#lib/components/ui/toggle-group";
	import * as Field from "#lib/components/ui/field";
	import { Separator } from "#lib/components/ui/separator";
	import { Badge } from "#lib/components/ui/badge";
	import { store } from "#lib/data/store.svelte";
	import type { PageProps } from "./$types";
	import ArrowLeftIcon from "@lucide/svelte/icons/arrow-left";
	import ChevronLeftIcon from "@lucide/svelte/icons/chevron-left";
	import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
	import BookmarkIcon from "@lucide/svelte/icons/bookmark";
	import BookmarkCheckIcon from "@lucide/svelte/icons/bookmark-check";
	import SettingsIcon from "@lucide/svelte/icons/settings";
	import EyeOffIcon from "@lucide/svelte/icons/eye-off";
	import SkipForwardIcon from "@lucide/svelte/icons/skip-forward";
	import SkipBackIcon from "@lucide/svelte/icons/skip-back";
	import { untrack } from "svelte";

	let { data }: PageProps = $props();

	const manga = $derived(data.manga);
	const chapter = $derived(data.chapter);

	let page = $state(1);
	let controlsVisible = $state(true);
	let settingsOpen = $state(false);
	let scrollEl = $state<HTMLElement | null>(null);

	const pages = $derived(data.pages);
	const pageCount = $derived(pages.length);
	const mode = $derived(store.settings.readerMode);
	const isWebtoon = $derived(mode === "webtoon");
	const isVertical = $derived(mode === "vertical");
	const isPaged = $derived(!isWebtoon && !isVertical);

	const bookmarkedPages = $derived(store.bookmarkedPages(manga.id, chapter.chapterId));
	const pageBookmarked = $derived(bookmarkedPages.has(page));

	// reset when navigating to another chapter
	$effect(() => {
		page = data.startPage;
		if (scrollEl) scrollEl.scrollTop = 0;
		// seed webtoon scroll to start position
		untrack(() => {
			if (isWebtoon && scrollEl && data.startPage > 1) {
				requestAnimationFrame(() => scrollToWebtoonPage(data.startPage, "auto"));
			}
		});
	});

	// persist reading progress (and reading time)
	$effect(() => {
		const p = page;
		const timer = setInterval(() => store.addReadingMinutes(0.5), 30_000);
		return () => {
			clearInterval(timer);
			store.recordProgress(manga.id, chapter.chapterId, p, pageCount);
		};
	});

	function scrollToWebtoonPage(pageNumber: number, behavior: ScrollBehavior = "smooth") {
		if (!scrollEl || !isWebtoon) return;
		const target = scrollEl.querySelector<HTMLElement>(`[data-page="${pageNumber}"]`);
		if (!target) return;
		scrollEl.scrollTo({ top: target.offsetTop, behavior });
	}

	// webtoon scroll -> derive current page from the viewport midpoint
	function onWebtoonScroll() {
		if (!scrollEl || !isWebtoon) return;
		const container = scrollEl.getBoundingClientRect();
		const midpoint = container.top + scrollEl.clientHeight / 2;
		const elements = scrollEl.querySelectorAll<HTMLElement>("[data-page]");
		let currentPage = page;
		for (const element of elements) {
			const rect = element.getBoundingClientRect();
			if (rect.top <= midpoint && rect.bottom > midpoint) {
				currentPage = Number(element.dataset.page);
				break;
			}
			if (rect.top > midpoint) break;
		}
		if (currentPage !== page) page = currentPage;
	}

	function go(delta: number) {
		const next = page + delta;
		if (next < 1) {
			if (data.prev) goto(`/reader/${manga.id}/${data.prev.chapterId}`);
			else toast("Beginning of the chapter");
			return;
		}
		if (next > pageCount) {
			if (data.next) goto(`/reader/${manga.id}/${data.next.chapterId}`);
			else toast("This was the last chapter");
			return;
		}
		page = next;
		if (isWebtoon) scrollToWebtoonPage(next);
	}

	function onKeydown(e: KeyboardEvent) {
		if (e.key === "ArrowRight" || e.key === "d") {
			if (mode === "single_rtl") go(-1);
			else go(1);
		} else if (e.key === "ArrowLeft" || e.key === "a") {
			if (mode === "single_rtl") go(1);
			else go(-1);
		} else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && (isVertical || isWebtoon)) {
			e.preventDefault();
			scrollEl?.scrollBy({ top: e.key === "ArrowUp" ? -600 : 600, behavior: "smooth" });
		} else if (e.key === "Escape") {
			goto(`/manga/${manga.id}`);
		}
	}

	function toggleBookmark() {
		if (pageBookmarked) {
			const bm = store
				.bookmarksFor(manga.id)
				.find((b) => b.chapterId === chapter.chapterId && b.page === page);
			if (bm) store.removeBookmark(bm.id);
			toast("Bookmark removed");
		} else {
			store.addBookmark(manga.id, chapter.chapterId, page);
			toast.success(`Page ${page} bookmarked`);
		}
	}

	function onTapArea(area: "left" | "center" | "right") {
		if (area === "center") {
			controlsVisible = !controlsVisible;
			return;
		}
		if (!isPaged) {
			controlsVisible = !controlsVisible;
			return;
		}
		const forward = mode === "single_rtl" ? area === "left" : area === "right";
		if (forward) go(1);
		else go(-1);
	}

	const bgClass = $derived(
		store.settings.readerBackground === "black"
			? "bg-black"
			: store.settings.readerBackground === "gray"
				? "bg-neutral-800"
				: "bg-neutral-200"
	);
</script>

<svelte:window onkeydown={onKeydown} />

<div class="fixed inset-0 z-50 flex flex-col {bgClass}">
	<!-- top controls -->
	{#if controlsVisible}
		<header class="bg-background/95 text-foreground flex items-center gap-2 border-b px-2 py-2">
			<Button variant="ghost" size="icon" href="/manga/{manga.id}" aria-label="Back to details">
				<ArrowLeftIcon />
			</Button>
			<div class="min-w-0 flex-1">
				<p class="truncate text-sm font-semibold">{manga.title}</p>
				<p class="text-muted-foreground truncate text-xs">{chapter.title}</p>
			</div>
			<Badge variant="secondary" class="tabular-nums">{page}/{pageCount}</Badge>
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
				aria-label="Bookmark page"
				onclick={toggleBookmark}
			>
				{#if pageBookmarked}
					<BookmarkCheckIcon />
				{:else}
					<BookmarkIcon />
				{/if}
			</Button>
			<Button variant="ghost" size="icon" aria-label="Reader settings" onclick={() => (settingsOpen = true)}>
				<SettingsIcon />
			</Button>
		</header>
	{/if}

	<!-- content -->
	{#if isPaged}
		<div class="relative flex min-h-0 flex-1 items-center justify-center">
			<button
				type="button"
				class="absolute inset-y-0 left-0 w-1/3 cursor-w-resize"
				aria-label="Previous page"
				onclick={() => onTapArea("left")}
			></button>
			<button
				type="button"
				class="absolute inset-0 -z-0 cursor-pointer"
				aria-label="Toggle controls"
				onclick={() => onTapArea("center")}
			></button>
			<button
				type="button"
				class="absolute inset-y-0 right-0 w-1/3 cursor-e-resize"
				aria-label="Next page"
				onclick={() => onTapArea("right")}
			></button>
			{#key page}
				<img
					src={pages[page - 1]}
					alt="Page {page} of {pageCount}"
					class="relative z-10 pointer-events-none max-h-full max-w-full object-contain {store.settings
						.readerPageTransition
						? 'animate-in fade-in'
						: ''}"
				/>
			{/key}
			{#if store.settings.brightnessOverlay > 0}
				<div
					class="pointer-events-none absolute inset-0 bg-black"
					style="opacity: {store.settings.brightnessOverlay / 100}"
				></div>
			{/if}
		</div>
	{:else if isVertical}
		<div class="relative min-h-0 flex-1 overflow-y-auto" bind:this={scrollEl}>
			<div class="mx-auto flex flex-col items-center">
				{#each pages as url, i (url)}
					{@const pageNo = i + 1}
					<img
						src={url}
						alt="Page {pageNo}"
						loading="lazy"
						class="block h-auto max-w-full"
						onclick={() => (controlsVisible = !controlsVisible)}
					/>
				{/each}
			</div>
		</div>
	{:else}
		<!-- webtoon: continuous, full-width scrolling like the Android reader -->
		<div
			class="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden"
			bind:this={scrollEl}
			onscroll={onWebtoonScroll}
		>
			<div class="mx-auto w-full">
				{#each pages as url, i (url)}
					{@const pageNo = i + 1}
					<div data-page={pageNo} class="relative w-full">
						<img
							src={url}
							alt="Page {pageNo}"
							loading="lazy"
							class="block h-auto w-full"
							onclick={() => (controlsVisible = !controlsVisible)}
						/>
						{#if bookmarkedPages.has(pageNo)}
							<span class="text-foreground absolute top-2 right-2"><BookmarkCheckIcon class="size-5" /></span>
						{/if}
					</div>
				{/each}
			</div>
		</div>
	{/if}

	<!-- bottom controls -->
	{#if controlsVisible}
		<footer class="bg-background/95 text-foreground border-t px-3 py-2">
			<div class="mx-auto flex max-w-2xl items-center gap-2">
				<Button
					variant="ghost"
					size="icon"
					disabled={!data.prev}
					aria-label="Previous chapter"
					onclick={() => data.prev && goto(`/reader/${manga.id}/${data.prev.chapterId}`)}
				>
					<SkipBackIcon />
				</Button>
				<div class="flex min-w-0 flex-1 items-center gap-2">
					<Slider
						type="single"
						value={page}
						max={pageCount}
						min={1}
						step={1}
						onValueChange={(v) => {
							page = v;
							if (isWebtoon) scrollToWebtoonPage(v);
						}}
					/>
					<span class="shrink-0 text-xs tabular-nums">{page}/{pageCount}</span>
				</div>
				<Button
					variant="ghost"
					size="icon"
					disabled={!data.next}
					aria-label="Next chapter"
					onclick={() => data.next && goto(`/reader/${manga.id}/${data.next.chapterId}`)}
				>
					<SkipForwardIcon />
				</Button>
			</div>
		</footer>
	{/if}
</div>

<Sheet.Root bind:open={settingsOpen}>
	<Sheet.Content side="bottom" class="rounded-t-2xl">
		<Sheet.Header>
			<Sheet.Title>Reader settings</Sheet.Title>
			<Sheet.Description>Applied immediately while reading.</Sheet.Description>
		</Sheet.Header>
		<div class="flex flex-col gap-5 pb-6">
			<Field.Field orientation="horizontal">
				<Field.FieldTitle id="mode-label">Reading mode</Field.FieldTitle>
				<ToggleGroup.Root
					type="single"
					aria-labelledby="mode-label"
					bind:value={() => mode, (v) => v && store.setReaderMode(v as typeof mode)}
					spacing={2}
				>
					<ToggleGroup.Item value="single_ltr">LTR</ToggleGroup.Item>
					<ToggleGroup.Item value="single_rtl">RTL</ToggleGroup.Item>
					<ToggleGroup.Item value="vertical">Vertical</ToggleGroup.Item>
					<ToggleGroup.Item value="webtoon">Webtoon</ToggleGroup.Item>
				</ToggleGroup.Root>
			</Field.Field>
			<Separator />
			<Field.Field orientation="horizontal">
				<Field.FieldTitle id="bg-label">Background</Field.FieldTitle>
				<ToggleGroup.Root
					type="single"
					aria-labelledby="bg-label"
					bind:value={() => store.settings.readerBackground, (v) => v && store.setReaderBackground(v as typeof store.settings.readerBackground)}
					spacing={2}
				>
					<ToggleGroup.Item value="black">Black</ToggleGroup.Item>
					<ToggleGroup.Item value="gray">Gray</ToggleGroup.Item>
					<ToggleGroup.Item value="white">White</ToggleGroup.Item>
				</ToggleGroup.Root>
			</Field.Field>
			<Separator />
			<Field.Field>
				<Field.FieldLabel>Brightness dimming</Field.FieldLabel>
				<div class="mt-2 flex items-center gap-3">
					<Slider
						type="single"
						value={store.settings.brightnessOverlay}
						max={70}
						min={0}
						step={5}
						onValueChange={(v) => store.update({ brightnessOverlay: v })}
					/>
					<span class="text-muted-foreground w-10 text-right text-xs tabular-nums">
						{store.settings.brightnessOverlay}%
					</span>
				</div>
			</Field.Field>
			<Separator />
			<div class="flex items-center justify-between">
				<div>
					<p class="text-sm font-medium">Page transition</p>
					<p class="text-muted-foreground text-xs">Animate page changes</p>
				</div>
				<Switch
					checked={store.settings.readerPageTransition}
					onCheckedChange={(v) => store.update({ readerPageTransition: v })}
				/>
			</div>
			<div class="flex items-center justify-between">
				<div>
					<p class="text-sm font-medium">Show page number</p>
					<p class="text-muted-foreground text-xs">Overlay page counter</p>
				</div>
				<Switch
					checked={store.settings.showPageNumber}
					onCheckedChange={(v) => store.update({ showPageNumber: v })}
				/>
			</div>
		</div>
	</Sheet.Content>
</Sheet.Root>
