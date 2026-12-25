<script lang="ts">
	import { page } from "$app/state";
	import type { Snippet } from "svelte";
	import { store } from "#lib/data/store.svelte";
	import { navByRoute } from "#lib/data/nav.svelte";
	import NavRail from "./NavRail.svelte";
	import BottomNav from "./BottomNav.svelte";
	import SearchDialog from "./SearchDialog.svelte";
	import SearchIcon from "@lucide/svelte/icons/search";
	import IncognitoIcon from "@lucide/svelte/icons/venetian-mask";

	let { children }: { children?: Snippet } = $props();

	let searchOpen = $state(false);

	const isReader = $derived(page.url.pathname.startsWith("/reader"));
	const isDetails = $derived(page.url.pathname.startsWith("/manga/"));
	const isMainRoute = $derived(
		!isReader && !isDetails && !page.url.pathname.startsWith("/settings")
	);
	const showBottomNav = $derived(isMainRoute && !isDetails);

	const current = $derived(navByRoute(page.url.pathname));
</script>

{#if isReader}
	{@render children?.()}
{:else}
	<div class="min-h-dvh md:pl-16">
		<NavRail />

		{#if isMainRoute}
			<header
				class="bg-background/95 sticky top-0 z-10 border-b backdrop-blur supports-[backdrop-filter]:bg-background/80"
			>
				<div class="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2.5">
					<button
						type="button"
						class="bg-muted hover:bg-accent text-muted-foreground flex h-9 w-full items-center gap-2 rounded-full px-3 text-sm"
						onclick={() => (searchOpen = true)}
					>
						<SearchIcon class="size-4" />
						<span class="truncate">Search manga…</span>
					</button>
					{#if store.settings.incognito}
						<span
							class="bg-secondary text-secondary-foreground flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium"
						>
							<IncognitoIcon class="size-3.5" />
							Incognito
						</span>
					{/if}
					<span class="text-muted-foreground hidden shrink-0 text-sm font-medium sm:block">
						{current?.title ?? "Usagi"}
					</span>
				</div>
			</header>
		{/if}

		<main
			class={isMainRoute ? "pb-20 md:pb-8" : ""}
			class:pb-20={showBottomNav}
		>
			{#key page.url.pathname}
				<div class="route-enter">
					{@render children?.()}
				</div>
			{/key}
		</main>

		{#if showBottomNav}
			<BottomNav />
		{/if}
	</div>
{/if}

<SearchDialog bind:open={searchOpen} />
