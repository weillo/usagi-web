<script lang="ts">
	import { onMount } from "svelte";
	import favicon from "#lib/assets/favicon.svg";
	import "../app.css";
	import { ModeWatcher } from "mode-watcher";
	import { Toaster } from "#lib/components/ui/sonner";
	import Shell from "#lib/components/shell/Shell.svelte";
	import { sourcesStore } from "#lib/data/sources.svelte";
	import { initSupabase } from "#lib/data/supabase.svelte";
	import type { LayoutProps } from "./$types";

	let { children }: LayoutProps = $props();

	onMount(() => {
		void sourcesStore.load();
		void initSupabase();
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Usagi — Web</title>
	<meta name="viewport" content="width=device-width, initial-scale=1" />
</svelte:head>

<ModeWatcher />
<Shell>
	{@render children()}
</Shell>
<Toaster position="top-center" />
