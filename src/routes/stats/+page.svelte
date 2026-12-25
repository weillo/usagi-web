<script lang="ts">
	import * as Card from "#lib/components/ui/card";
	import { Badge } from "#lib/components/ui/badge";
	import * as Tabs from "#lib/components/ui/tabs";
	import MangaCoverLink from "#lib/components/manga/MangaCoverLink.svelte";
	import { store } from "#lib/data/store.svelte";
	import { allCachedManga, getManga, getChapters } from "#lib/data/catalog";
	import { formatMinutes, dateKeyOffset } from "#lib/data/format";
	import BarChartIcon from "@lucide/svelte/icons/chart-column-big";
	import ClockIcon from "@lucide/svelte/icons/clock";
	import BookOpenIcon from "@lucide/svelte/icons/book-open";
	import FlameIcon from "@lucide/svelte/icons/flame";

	const daily = $derived(
		Array.from({ length: 14 }, (_, i) => {
			const key = dateKeyOffset(13 - i);
			return { key, minutes: store.state.dailyMinutes[key] ?? 0 };
		})
	);

	const totalMinutes = $derived(Object.values(store.state.dailyMinutes).reduce((a, b) => a + b, 0));
	const todayMinutes = $derived(store.state.dailyMinutes[dateKeyOffset(0)] ?? 0);
	const readChaptersTotal = $derived(
		Object.values(store.state.readChapters).reduce((a, arr) => a + arr.length, 0)
	);
	const streak = $derived.by(() => {
		let s = 0;
		for (let i = 0; i < 30; i++) {
			if ((store.state.dailyMinutes[dateKeyOffset(i)] ?? 0) > 0) s++;
			else if (i > 0) break;
		}
		return s;
	});

	const maxMinutes = $derived(Math.max(30, ...daily.map((d) => d.minutes)));

	/** per-manga stats */
	const perManga = $derived(
		Object.keys(store.state.readChapters)
			.map((id) => {
				const manga = getManga(Number(id));
				if (!manga) return null;
				const read = store.readCount(manga.id);
				const chapters = getChapters(manga.id);
				const lastRead = store.historyEntries(manga.id)[0]?.readAt ?? 0;
				return {
					manga,
					read,
					total: manga.chaptersCount,
					pct: manga.chaptersCount > 0 ? Math.round((read / manga.chaptersCount) * 100) : 0,
					lastRead
				};
			})
			.filter((x): x is NonNullable<typeof x> => x !== null)
			.sort((a, b) => b.read - a.read)
	);

	const trackedCount = $derived(store.state.favourites ? Object.keys(store.state.favourites).length : 0);
	const librarySize = $derived(allCachedManga().length);
</script>

<div class="mx-auto max-w-5xl px-4 py-4">
	<h1 class="mb-1 text-xl font-bold">Statistics</h1>
	<p class="text-muted-foreground mb-4 text-sm">Your reading activity over time.</p>

	<div class="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
		<Card.Root>
			<Card.Header class="pb-1">
				<Card.Description class="flex items-center gap-1.5 text-xs">
					<ClockIcon class="size-3.5" />
					Total reading time
				</Card.Description>
			</Card.Header>
			<Card.Content>
				<p class="text-2xl font-bold tabular-nums">{formatMinutes(totalMinutes)}</p>
			</Card.Content>
		</Card.Root>
		<Card.Root>
			<Card.Header class="pb-1">
				<Card.Description class="flex items-center gap-1.5 text-xs">
					<BarChartIcon class="size-3.5" />
					Chapters read
				</Card.Description>
			</Card.Header>
			<Card.Content>
				<p class="text-2xl font-bold tabular-nums">{readChaptersTotal}</p>
			</Card.Content>
		</Card.Root>
		<Card.Root>
			<Card.Header class="pb-1">
				<Card.Description class="flex items-center gap-1.5 text-xs">
					<FlameIcon class="size-3.5" />
					Day streak
				</Card.Description>
			</Card.Header>
			<Card.Content>
				<p class="text-2xl font-bold tabular-nums">{streak}</p>
			</Card.Content>
		</Card.Root>
		<Card.Root>
			<Card.Header class="pb-1">
				<Card.Description class="flex items-center gap-1.5 text-xs">
					<BookOpenIcon class="size-3.5" />
					Library
				</Card.Description>
			</Card.Header>
			<Card.Content>
				<p class="text-2xl font-bold tabular-nums">
					{trackedCount}<span class="text-muted-foreground text-base font-normal">/{librarySize}</span>
				</p>
			</Card.Content>
		</Card.Root>
	</div>

	<Card.Root class="mb-4">
		<Card.Header>
			<Card.Title>Last 14 days</Card.Title>
			<Card.Description>Minutes read per day · today {formatMinutes(todayMinutes)}</Card.Description>
		</Card.Header>
		<Card.Content>
			<div class="flex h-40 items-end gap-1.5" role="img" aria-label="Reading minutes per day, last 14 days">
				{#each daily as d (d.key)}
					{@const pct = Math.round((d.minutes / maxMinutes) * 100)}
					<div class="flex min-w-0 flex-1 flex-col items-center gap-1">
						<div class="flex h-32 w-full items-end">
							<div
								class="bg-primary/85 w-full rounded-t-sm transition-all {d.key === dateKeyOffset(0) ? 'ring-ring ring-2' : ''}"
								style="height: {Math.max(pct, d.minutes > 0 ? 6 : 2)}%"
								title="{d.key}: {d.minutes} min"
							></div>
						</div>
						<span class="text-muted-foreground text-[10px] tabular-nums">{d.key.slice(8)}</span>
					</div>
				{/each}
			</div>
		</Card.Content>
	</Card.Root>

	<Tabs.Root value="all">
		<Tabs.List class="mb-3">
			<Tabs.Trigger value="all">By manga</Tabs.Trigger>
			<Tabs.Trigger value="week">This week</Tabs.Trigger>
		</Tabs.List>
		<Tabs.Content value="all">
			<div class="flex flex-col gap-2">
				{#each perManga as entry (entry.manga.id)}
					<Card.Root class="py-3">
						<Card.Content class="flex items-center gap-3">
							<MangaCoverLink manga={entry.manga} />
							<div class="min-w-0 flex-1">
								<p class="truncate text-sm font-semibold">{entry.manga.title}</p>
								<p class="text-muted-foreground text-xs">
									{entry.read}/{entry.total} chapters
								</p>
							</div>
							<Badge variant="secondary" class="shrink-0 tabular-nums">{entry.pct}%</Badge>
						</Card.Content>
					</Card.Root>
				{/each}
			</div>
		</Tabs.Content>
		<Tabs.Content value="week">
			<Card.Root>
				<Card.Content class="py-4 text-sm">
					<p class="text-muted-foreground">
						{formatMinutes(daily.slice(7).reduce((a, d) => a + d.minutes, 0))} read this week across
						{perManga.length} manga.
					</p>
				</Card.Content>
			</Card.Root>
		</Tabs.Content>
	</Tabs.Root>
</div>
