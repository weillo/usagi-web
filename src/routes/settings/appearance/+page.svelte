<script lang="ts">
	import { toast } from "svelte-sonner";
	import SettingsHeader from "#lib/components/shell/SettingsHeader.svelte";
	import * as Card from "#lib/components/ui/card";
	import { Switch } from "#lib/components/ui/switch";
	import { Slider } from "#lib/components/ui/slider";
	import * as Field from "#lib/components/ui/field";
	import * as ToggleGroup from "#lib/components/ui/toggle-group";
	import { Separator } from "#lib/components/ui/separator";
	import { store } from "#lib/data/store.svelte";
	import type { ListMode, ThemeMode } from "#lib/data/types";
	import { setMode } from "mode-watcher";

	function setTheme(theme: ThemeMode) {
		store.setTheme(theme);
		setMode(theme);
	}

	function setListMode(mode: ListMode) {
		store.setListMode(mode);
	}
</script>

<div class="mx-auto max-w-3xl px-4 py-4">
	<SettingsHeader title="Appearance" description="Theme and library layout" />

	<Card.Root class="mb-4">
		<Card.Content class="flex flex-col gap-5 py-4">
			<Field.Field orientation="horizontal">
				<Field.FieldTitle id="theme-label">Theme</Field.FieldTitle>
				<ToggleGroup.Root
					type="single"
					aria-labelledby="theme-label"
					value={store.settings.theme}
					onValueChange={(v) => v && setTheme(v as ThemeMode)}
					spacing={2}
				>
					<ToggleGroup.Item value="light">Light</ToggleGroup.Item>
					<ToggleGroup.Item value="dark">Dark</ToggleGroup.Item>
					<ToggleGroup.Item value="system">System</ToggleGroup.Item>
				</ToggleGroup.Root>
			</Field.Field>
			<Separator />
			<Field.Field orientation="horizontal">
				<Field.FieldTitle id="listmode-label">Library list mode</Field.FieldTitle>
				<ToggleGroup.Root
					type="single"
					aria-labelledby="listmode-label"
					value={store.settings.listMode}
					onValueChange={(v) => v && setListMode(v as ListMode)}
					spacing={2}
				>
					<ToggleGroup.Item value="grid">Grid</ToggleGroup.Item>
					<ToggleGroup.Item value="comfortable_list">Comfortable list</ToggleGroup.Item>
					<ToggleGroup.Item value="compact_list">Compact list</ToggleGroup.Item>
				</ToggleGroup.Root>
			</Field.Field>
			<Separator />
			<Field.Field>
				<Field.FieldLabel>Grid columns</Field.FieldLabel>
				<div class="mt-2 flex items-center gap-3">
					<Slider
						type="single"
						value={store.settings.gridColumns}
						max={8}
						min={2}
						step={1}
						onValueChange={(v) => store.update({ gridColumns: v })}
					/>
					<span class="text-muted-foreground w-6 text-right text-sm tabular-nums">
						{store.settings.gridColumns}
					</span>
				</div>
			</Field.Field>
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Content class="flex flex-col gap-1 py-2">
			<div class="flex items-center justify-between gap-4 px-2 py-3">
				<div>
					<p class="text-sm font-medium">Unread badges</p>
					<p class="text-muted-foreground text-xs">Show unread chapter count on covers</p>
				</div>
				<Switch
					checked={store.settings.unreadBadge}
					onCheckedChange={(v) => store.update({ unreadBadge: v })}
				/>
			</div>
			<Separator />
			<div class="flex items-center justify-between gap-4 px-2 py-3">
				<div>
					<p class="text-sm font-medium">Show NSFW content</p>
					<p class="text-muted-foreground text-xs">Display adult titles from sources</p>
				</div>
				<Switch
					checked={store.settings.showNsfw}
					onCheckedChange={(v) => {
						store.update({ showNsfw: v });
						toast(v ? "NSFW titles are now visible" : "NSFW titles hidden");
					}}
				/>
			</div>
			<Separator />
			<div class="flex items-center justify-between gap-4 px-2 py-3">
				<div>
					<p class="text-sm font-medium">Incognito mode</p>
					<p class="text-muted-foreground text-xs">Pause reading history</p>
				</div>
				<Switch
					checked={store.settings.incognito}
					onCheckedChange={(v) => store.update({ incognito: v })}
				/>
			</div>
		</Card.Content>
	</Card.Root>
</div>
