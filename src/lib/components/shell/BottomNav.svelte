<script lang="ts">
	import { cn } from "#lib/utils";
	import { page } from "$app/state";
	import { BOTTOM_NAV, navByRoute } from "#lib/data/nav.svelte";

	const current = $derived(navByRoute(page.url.pathname));
</script>

<nav
	class="bg-background/95 fixed inset-x-0 bottom-0 z-20 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
	aria-label="Main navigation"
>
	<ul class="mx-auto grid max-w-xl grid-cols-5">
		{#each BOTTOM_NAV as item (item.id)}
			{@const Icon = item.icon}
			{@const active = current?.id === item.id}
			<li class="contents">
				<a
					href={item.route}
					class={cn(
						"flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[11px] font-medium",
						active ? "text-primary" : "text-muted-foreground hover:text-foreground"
					)}
					aria-current={active ? "page" : undefined}
				>
					<span
						class={cn(
							"flex h-8 w-14 items-center justify-center rounded-full transition-colors",
							active && "bg-primary/10"
						)}
					>
						<Icon />
					</span>
					{item.title}
				</a>
			</li>
		{/each}
	</ul>
</nav>
