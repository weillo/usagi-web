<script lang="ts">
	import { cn } from "#lib/utils";
	import { page } from "$app/state";
	import { NAV_ITEMS } from "#lib/data/nav.svelte";
	import SettingsIcon from "@lucide/svelte/icons/settings";
	import DownloadIcon from "@lucide/svelte/icons/download";
	import BarChartIcon from "@lucide/svelte/icons/chart-column-big";
	import { Separator } from "#lib/components/ui/separator";

	const railItems = [...NAV_ITEMS.slice(0, 2), NAV_ITEMS[3], NAV_ITEMS[5]];
	const overflowItems = [NAV_ITEMS[2], NAV_ITEMS[4], NAV_ITEMS[6], NAV_ITEMS[7]];

	const isActive = (route: string) =>
		page.url.pathname === route || page.url.pathname.startsWith(route + "/");
</script>

<aside
	class="bg-background fixed inset-y-0 left-0 z-20 hidden w-16 flex-col items-center gap-1 border-r py-4 md:flex"
	aria-label="Navigation rail"
>
	<a href="/history" class="mb-3 flex flex-col items-center" aria-label="Usagi home">
		<span
			class="from-primary to-primary/60 text-primary-foreground flex size-9 items-center justify-center rounded-xl bg-gradient-to-br text-lg font-black"
		>
			U
		</span>
	</a>
	{#each [...railItems, ...overflowItems] as item (item.id)}
		{@const Icon = item.icon}
		<a
			href={item.route}
			title={item.title}
			class={cn(
				"flex w-14 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium",
				isActive(item.route) ? "text-primary" : "text-muted-foreground hover:text-foreground"
			)}
			aria-current={isActive(item.route) ? "page" : undefined}
		>
			<span
				class={cn(
					"flex size-9 items-center justify-center rounded-full transition-colors",
					isActive(item.route) && "bg-primary/10"
				)}
			>
				<Icon />
			</span>
			<span class="truncate leading-tight">{item.title}</span>
		</a>
	{/each}

	<Separator class="my-2 w-8" />

	{#each [{ route: "/downloads", icon: DownloadIcon, label: "Downloads" }, { route: "/stats", icon: BarChartIcon, label: "Statistics" }, { route: "/settings", icon: SettingsIcon, label: "Settings" }] as item (item.route)}
		{@const Icon = item.icon}
		<a
			href={item.route}
			title={item.label}
			class={cn(
				"flex w-14 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium",
				isActive(item.route) ? "text-primary" : "text-muted-foreground hover:text-foreground"
			)}
		>
			<span
				class={cn(
					"flex size-9 items-center justify-center rounded-full transition-colors",
					isActive(item.route) && "bg-primary/10"
				)}
			>
				<Icon />
			</span>
			<span class="leading-tight">{item.label}</span>
		</a>
	{/each}
</aside>
