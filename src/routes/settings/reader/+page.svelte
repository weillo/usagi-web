<script lang="ts">
	import SettingsHeader from "#lib/components/shell/SettingsHeader.svelte";
	import * as Card from "#lib/components/ui/card";
	import { Switch } from "#lib/components/ui/switch";
	import { Slider } from "#lib/components/ui/slider";
	import * as Field from "#lib/components/ui/field";
	import * as ToggleGroup from "#lib/components/ui/toggle-group";
	import { Separator } from "#lib/components/ui/separator";
	import { store } from "#lib/data/store.svelte";
	import type { ReaderBackground, ReaderMode } from "#lib/data/types";
	import ChevronDownIcon from "@lucide/svelte/icons/chevron-down";
</script>

<div class="mx-auto max-w-3xl px-4 py-4">
	<SettingsHeader title="Reader" description="How manga pages are displayed" />

	<Card.Root class="mb-4">
		<Card.Content class="flex flex-col gap-5 py-4">
			<Field.Field orientation="horizontal">
				<Field.FieldTitle id="readermode-label">Reading mode</Field.FieldTitle>
				<ToggleGroup.Root
					type="single"
					aria-labelledby="readermode-label"
					value={store.settings.readerMode}
					onValueChange={(v) => v && store.setReaderMode(v as ReaderMode)}
					spacing={2}
				>
					<ToggleGroup.Item value="single_ltr">LTR</ToggleGroup.Item>
					<ToggleGroup.Item value="single_rtl">RTL</ToggleGroup.Item>
					<ToggleGroup.Item value="vertical">Vertical</ToggleGroup.Item>
					<ToggleGroup.Item value="webtoon">Webtoon</ToggleGroup.Item>
				</ToggleGroup.Root>
			</Field.Field>
			<Field.FieldDescription>
				LTR/RTL page like a book · Vertical scrolls down · Webtoon removes page gaps.
			</Field.FieldDescription>
			<Separator />
			<Field.Field orientation="horizontal">
				<Field.FieldTitle id="readerbg-label">Background</Field.FieldTitle>
				<ToggleGroup.Root
					type="single"
					aria-labelledby="readerbg-label"
					value={store.settings.readerBackground}
					onValueChange={(v) => v && store.setReaderBackground(v as ReaderBackground)}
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
		</Card.Content>
	</Card.Root>

	<Card.Root>
		<Card.Content class="flex flex-col gap-1 py-2">
			<div class="flex items-center justify-between gap-4 px-2 py-3">
				<div>
					<p class="text-sm font-medium">Animated page transitions</p>
					<p class="text-muted-foreground text-xs">Fade between pages in paged modes</p>
				</div>
				<Switch
					checked={store.settings.readerPageTransition}
					onCheckedChange={(v) => store.update({ readerPageTransition: v })}
				/>
			</div>
			<Separator />
			<div class="flex items-center justify-between gap-4 px-2 py-3">
				<div>
					<p class="text-sm font-medium">Show page number</p>
					<p class="text-muted-foreground text-xs">Overlay the current page counter</p>
				</div>
				<Switch
					checked={store.settings.showPageNumber}
					onCheckedChange={(v) => store.update({ showPageNumber: v })}
				/>
			</div>
			<Separator />
			<div class="flex items-center justify-between gap-4 px-2 py-3">
				<div>
					<p class="text-sm font-medium">Keep screen on</p>
					<p class="text-muted-foreground text-xs">Prevent the screen from sleeping while reading</p>
				</div>
				<Switch
					checked={store.settings.keepScreenOn}
					onCheckedChange={(v) => store.update({ keepScreenOn: v })}
				/>
			</div>
		</Card.Content>
	</Card.Root>

	<p class="text-muted-foreground mt-4 flex items-center gap-1.5 text-xs">
		<ChevronDownIcon class="size-3.5" />
		Tap zones: left/right thirds turn pages, centre toggles the controls. Arrow keys work too.
	</p>
</div>
