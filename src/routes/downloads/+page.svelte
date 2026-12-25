<script lang="ts">
	import { toast } from "svelte-sonner";
	import { Badge } from "#lib/components/ui/badge";
	import { Button } from "#lib/components/ui/button";
	import * as Card from "#lib/components/ui/card";
	import { Progress } from "#lib/components/ui/progress";
	import * as Empty from "#lib/components/ui/empty";
	import * as AlertDialog from "#lib/components/ui/alert-dialog";
	import MangaCoverLink from "#lib/components/manga/MangaCoverLink.svelte";
	import { store } from "#lib/data/store.svelte";
	import { getManga, getChapter } from "#lib/data/catalog";
	import { relativeTime } from "#lib/data/format";
	import DownloadIcon from "@lucide/svelte/icons/download";
	import PlayIcon from "@lucide/svelte/icons/play";
	import PauseIcon from "@lucide/svelte/icons/pause";
	import Trash2Icon from "@lucide/svelte/icons/trash-2";
	import CheckCircle2Icon from "@lucide/svelte/icons/check-circle-2";
	import CircleDashedIcon from "@lucide/svelte/icons/circle-dashed";
	import LoaderCircleIcon from "@lucide/svelte/icons/loader-circle";
	import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";

	const queue = $derived([...store.state.downloads].sort((a, b) => b.addedAt - a.addedAt));
	const active = $derived(queue.filter((d) => d.state === "running" || d.state === "queued").length);
	const done = $derived(queue.filter((d) => d.state === "done").length);

	const STATE_BADGE: Record<string, { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
		queued: { label: "Queued", variant: "secondary" },
		running: { label: "Downloading", variant: "default" },
		paused: { label: "Paused", variant: "outline" },
		done: { label: "Done", variant: "secondary" },
		error: { label: "Failed", variant: "destructive" }
	};
</script>

<div class="mx-auto max-w-3xl px-4 py-4">
	<div class="mb-4 flex items-center justify-between">
		<h1 class="text-xl font-bold">Downloads</h1>
		{#if queue.length > 0}
			<Button
				variant="outline"
				size="sm"
				onclick={() => {
					store.clearFinishedDownloads();
					toast("Completed downloads cleared");
				}}
			>
				Clear finished
			</Button>
		{/if}
	</div>

	{#if queue.length === 0}
		<Empty.Root class="border-0 py-20">
			<Empty.Header>
				<Empty.Media variant="icon"><DownloadIcon /></Empty.Media>
				<Empty.Title>Download queue is empty</Empty.Title>
				<Empty.Description>
					Queue chapters from a manga's chapter list to read them offline.
				</Empty.Description>
			</Empty.Header>
		</Empty.Root>
	{:else}
		<Card.Root class="mb-4">
			<Card.Content class="flex items-center gap-6 py-3 text-sm">
				<span class="flex items-center gap-1.5">
					<LoaderCircleIcon class="size-4 animate-spin {active === 0 ? 'opacity-40' : ''}" />
					{active} active
				</span>
				<span class="flex items-center gap-1.5">
					<CheckCircle2Icon class="size-4" />
					{done} finished
				</span>
			</Card.Content>
		</Card.Root>

		<div class="flex flex-col gap-2">
			{#each queue as d (d.id)}
				{@const manga = getManga(d.mangaId)}
				{@const chapter = getChapter(d.mangaId, d.chapterId)}
				{#if manga && chapter}
					<Card.Root class="py-3">
						<Card.Content class="flex items-center gap-3">
							<a href="/manga/{manga.id}">
								<MangaCoverLink manga={manga} />
							</a>
							<div class="min-w-0 flex-1">
								<div class="flex items-center gap-2">
									<p class="truncate text-sm font-semibold">{chapter.title}</p>
									<Badge variant={STATE_BADGE[d.state].variant} class="shrink-0 text-[10px]">
										{STATE_BADGE[d.state].label}
									</Badge>
								</div>
								<p class="text-muted-foreground truncate text-xs">
									{manga.title} · {relativeTime(d.addedAt)}
								</p>
								{#if d.state !== "done"}
									<div class="mt-1.5 flex items-center gap-2">
										<Progress value={d.progress} class="h-1.5" />
										<span class="text-muted-foreground shrink-0 text-[11px] tabular-nums">{d.progress}%</span>
									</div>
								{/if}
							</div>
							<div class="flex shrink-0 items-center gap-1">
								{#if d.state === "done"}
									<Button size="icon-sm" variant="ghost" aria-label="Read" href="/reader/{manga.id}/{chapter.chapterId}">
										<PlayIcon />
									</Button>
								{:else if d.state === "running" || d.state === "queued"}
									<Button
										size="icon-sm"
										variant="ghost"
										aria-label="Pause"
										onclick={() => store.setDownloadState(d.id, "paused")}
									>
										<PauseIcon />
									</Button>
								{:else if d.state === "paused"}
									<Button
										size="icon-sm"
										variant="ghost"
										aria-label="Resume"
										onclick={() => store.setDownloadState(d.id, "queued")}
									>
										<PlayIcon />
									</Button>
								{:else}
									<CircleAlertIcon class="text-destructive size-4" />
								{/if}
								<AlertDialog.Root>
									<AlertDialog.Trigger>
										{#snippet child({ props })}
											<Button {...props} size="icon-sm" variant="ghost" aria-label="Remove from queue">
												<Trash2Icon />
											</Button>
										{/snippet}
									</AlertDialog.Trigger>
									<AlertDialog.Content>
										<AlertDialog.Header>
											<AlertDialog.Title>Remove download?</AlertDialog.Title>
											<AlertDialog.Description>
												“{chapter.title}” will be removed from the queue and deleted from the device.
											</AlertDialog.Description>
										</AlertDialog.Header>
										<AlertDialog.Footer>
											<AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
											<AlertDialog.Action
												onclick={() => {
													store.removeDownload(d.id);
													toast("Download removed");
												}}
											>
												Remove
											</AlertDialog.Action>
										</AlertDialog.Footer>
									</AlertDialog.Content>
								</AlertDialog.Root>
							</div>
						</Card.Content>
					</Card.Root>
				{/if}
			{/each}
		</div>
	{/if}
</div>
