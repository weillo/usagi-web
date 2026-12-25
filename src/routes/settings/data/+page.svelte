<script lang="ts">
	import { toast } from "svelte-sonner";
	import SettingsHeader from "#lib/components/shell/SettingsHeader.svelte";
	import * as Card from "#lib/components/ui/card";
	import { Button } from "#lib/components/ui/button";
	import { Separator } from "#lib/components/ui/separator";
	import * as Item from "#lib/components/ui/item";
	import * as AlertDialog from "#lib/components/ui/alert-dialog";
	import {
		createBackupPayload,
		resetLocalData,
		restoreBackupPayload
	} from "#lib/data/backup";

	let fileInput = $state<HTMLInputElement | null>(null);
	let restoring = $state(false);

	function exportBackup() {
		try {
			const payload = createBackupPayload();
			const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
			const url = URL.createObjectURL(blob);
			const a = document.createElement("a");
			a.href = url;
			a.download = `usagi-backup-${new Date().toISOString().slice(0, 10)}.json`;
			document.body.appendChild(a);
			a.click();
			a.remove();
			window.setTimeout(() => URL.revokeObjectURL(url), 0);
			toast.success("Backup file created");
		} catch (error) {
			toast.error(error instanceof Error ? error.message : "Could not create the backup");
		}
	}

	async function restoreBackup(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		restoring = true;
		try {
			const payload: unknown = JSON.parse(await file.text());
			restoreBackupPayload(payload);
			toast.success("Backup restored — reloading");
			window.location.reload();
		} catch (error) {
			const message =
				error instanceof SyntaxError
					? "The selected file is not valid JSON."
					: error instanceof Error
						? error.message
						: "Could not restore the backup";
			toast.error(message);
		} finally {
			restoring = false;
			input.value = "";
		}
	}

	function resetAll() {
		resetLocalData();
		window.location.reload();
	}
</script>

<div class="mx-auto max-w-3xl px-4 py-4">
	<SettingsHeader title="Data & backups" description="Backup your library or start fresh" />

	<Card.Root class="mb-4">
		<Card.Content class="flex flex-col gap-3 py-4">
			<div class="flex items-center justify-between gap-3">
				<div>
					<p class="text-sm font-medium">Create backup</p>
					<p class="text-muted-foreground text-xs">
						Library state, settings, source cache, and preferences
					</p>
				</div>
				<Button variant="outline" onclick={exportBackup}>Export</Button>
			</div>
			<Separator />
			<div class="flex items-center justify-between gap-3">
				<div>
					<p class="text-sm font-medium">Restore from backup</p>
					<p class="text-muted-foreground text-xs">Import a previously exported Usagi backup</p>
				</div>
				<Button variant="outline" disabled={restoring} onclick={() => fileInput?.click()}>
					{restoring ? "Restoring…" : "Restore"}
				</Button>
				<input
					bind:this={fileInput}
					class="hidden"
					type="file"
					accept=".json,application/json"
					tabindex="-1"
					onchange={restoreBackup}
				/>
			</div>
		</Card.Content>
	</Card.Root>

	<Card.Root class="border-destructive/30">
		<Card.Content class="flex flex-col gap-3 py-4">
			<div class="flex items-center justify-between gap-3">
				<div>
					<p class="text-destructive text-sm font-medium">Reset all data</p>
					<p class="text-muted-foreground text-xs">
						Removes local library data, source caches, and settings, then reloads the app. Cloud progress is kept.
					</p>
				</div>
				<AlertDialog.Root>
					<AlertDialog.Trigger>
						{#snippet child({ props })}
							<Button {...props} variant="destructive">Reset</Button>
						{/snippet}
					</AlertDialog.Trigger>
					<AlertDialog.Content>
						<AlertDialog.Header>
							<AlertDialog.Title>Reset all local data?</AlertDialog.Title>
							<AlertDialog.Description>
								This removes local library data, source caches, and settings. Your Supabase account and cloud
								reading progress are not deleted and may sync back after the reload.
							</AlertDialog.Description>
						</AlertDialog.Header>
						<AlertDialog.Footer>
							<AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
							<AlertDialog.Action variant="destructive" onclick={resetAll}>
								Reset local data
							</AlertDialog.Action>
						</AlertDialog.Footer>
					</AlertDialog.Content>
				</AlertDialog.Root>
			</div>
		</Card.Content>
	</Card.Root>

	<Item.Root variant="muted" class="mt-4">
		<Item.Content>
			<Item.Title>Storage location</Item.Title>
			<Item.Description>
				Local library data is stored in this browser. Supabase reading progress remains in your account and is not
				deleted by Reset.
			</Item.Description>
		</Item.Content>
	</Item.Root>
</div>
