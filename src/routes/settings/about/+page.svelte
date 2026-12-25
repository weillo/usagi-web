<script lang="ts">
	import SettingsHeader from "#lib/components/shell/SettingsHeader.svelte";
	import * as Card from "#lib/components/ui/card";
	import { Badge } from "#lib/components/ui/badge";
	import { Separator } from "#lib/components/ui/separator";

	const info = [
		{ label: "App name", value: "Usagi — Web" },
		{ label: "Version", value: "1.0.0 (web port)" },
		{ label: "Ported from", value: "org.draken.usagi (Android, GPLv3)" },
		{ label: "Framework", value: "SvelteKit + Svelte 5 + shadcn-svelte (nova)" },
		{ label: "Data", value: "Live sources via ported tsuki parser plugins" }
	];
</script>

<div class="mx-auto max-w-3xl px-4 py-4">
	<SettingsHeader title="About" description="About this app" />

	<Card.Root class="mb-4">
		<Card.Content class="flex flex-col items-center gap-2 py-8 text-center">
			<span
				class="from-primary to-primary/60 text-primary-foreground flex size-16 items-center justify-center rounded-2xl bg-gradient-to-br text-3xl font-black shadow-lg"
			>
				U
			</span>
			<p class="text-lg font-bold">Usagi</p>
			<p class="text-muted-foreground text-sm">
				A free and open-source manga reader — ported to the web with shadcn-svelte
			</p>
			<Badge variant="secondary">GPLv3</Badge>
		</Card.Content>
	</Card.Root>

	<Card.Root class="mb-4">
		<Card.Content class="py-2">
			{#each info as row, i (row.label)}
				<div class="flex items-start justify-between gap-6 px-2 py-3">
					<span class="text-muted-foreground text-sm">{row.label}</span>
					<span class="text-right text-sm font-medium">{row.value}</span>
				</div>
				{#if i < info.length - 1}
					<Separator />
				{/if}
			{/each}
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Header>
			<Card.Title>Disclaimer</Card.Title>
		</Card.Header>
		<Card.Content class="text-muted-foreground text-sm">
			This web port fetches content through a Node.js parser backend running the ported tsuki
			(Kotatsu fork) parsers — currently MangaDex, MangaPill, Asura Scans and Kagane. All external
			requests happen server-side; the frontend only calls the backend REST API. The original Usagi
			app includes no built-in content; sources are provided by plugins. All trademarks belong to
			their respective owners.
		</Card.Content>
	</Card.Root>
</div>
