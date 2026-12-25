<script lang="ts">
	import { toast } from "svelte-sonner";
	import SettingsHeader from "#lib/components/shell/SettingsHeader.svelte";
	import * as Card from "#lib/components/ui/card";
	import { Switch } from "#lib/components/ui/switch";
	import { Separator } from "#lib/components/ui/separator";
	import { store } from "#lib/data/store.svelte";
</script>

<div class="mx-auto max-w-3xl px-4 py-4">
	<SettingsHeader title="Downloads" description="Download behaviour and formats" />

	<Card.Root>
		<Card.Content class="flex flex-col gap-1 py-2">
			<div class="flex items-center justify-between gap-4 px-2 py-3">
				<div>
					<p class="text-sm font-medium">Archive as CBZ</p>
					<p class="text-muted-foreground text-xs">Store each downloaded chapter as a CBZ archive</p>
				</div>
				<Switch
					checked={store.settings.downloadAsCbz}
					onCheckedChange={(v) => {
						store.update({ downloadAsCbz: v });
						toast(v ? "Chapters will be archived as CBZ" : "Chapters stored as folder of images");
					}}
				/>
			</div>
			<Separator />
			<div class="flex items-center justify-between gap-4 px-2 py-3">
				<div>
					<p class="text-sm font-medium">Remove read chapters</p>
					<p class="text-muted-foreground text-xs">
						Automatically delete local chapters once they are fully read
					</p>
				</div>
				<Switch
					checked={store.settings.removeReadChapters}
					onCheckedChange={(v) => store.update({ removeReadChapters: v })}
				/>
			</div>
		</Card.Content>
	</Card.Root>

	<p class="text-muted-foreground mt-4 px-1 text-xs">
		Downloaded chapters appear under “On device” and stay readable without a connection.
	</p>
</div>
