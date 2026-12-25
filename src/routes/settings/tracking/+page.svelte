<script lang="ts">
	import { toast } from "svelte-sonner";
	import SettingsHeader from "#lib/components/shell/SettingsHeader.svelte";
	import * as Card from "#lib/components/ui/card";
	import { Button } from "#lib/components/ui/button";
	import { Badge } from "#lib/components/ui/badge";
	import * as Item from "#lib/components/ui/item";

	const services = [
		{ key: "anilist", name: "AniList", hue: 150, color: "#02A9FF", note: "Track progress & scores automatically" },
		{ key: "mal", name: "MyAnimeList", hue: 240, color: "#2E51A2", note: "Sync reading status with MAL" },
		{ key: "kitsu", name: "Kitsu", hue: 340, color: "#F65440", note: "Kitsu library sync" },
		{ key: "shikimori", name: "Shikimori", hue: 200, color: "#283062", note: "Shikimori library sync" }
	];
</script>

<div class="mx-auto max-w-3xl px-4 py-4">
	<SettingsHeader title="Tracking" description="Scrobbling services" />

	<div class="flex flex-col gap-3">
		{#each services as s (s.key)}
			<Card.Root>
				<Card.Content class="flex items-center gap-3 py-4">
					<span
						class="flex size-10 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white"
						style="background: {s.color}"
					>
						{s.name.slice(0, 2)}
					</span>
					<div class="min-w-0 flex-1">
						<p class="text-sm font-semibold">{s.name}</p>
						<p class="text-muted-foreground text-xs">{s.note}</p>
					</div>
					<Badge variant="outline">Not logged in</Badge>
					<Button
						variant="outline"
						size="sm"
						onclick={() =>
							toast(`OAuth sign-in for ${s.name} is not available in the web port.`)}
					>
						Connect
					</Button>
				</Card.Content>
			</Card.Root>
		{/each}
	</div>

	<Item.Root variant="muted" class="mt-4">
		<Item.Content>
			<Item.Title>How tracking works</Item.Title>
			<Item.Description>
				When a service is connected, Usagi updates chapter progress and reading status as you read.
				Signing in uses OAuth in the Android app; the web port ships the same settings surface with
				services disconnected.
			</Item.Description>
		</Item.Content>
	</Item.Root>
</div>
