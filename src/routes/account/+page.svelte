<script lang="ts">
	import { Badge } from "#lib/components/ui/badge";
	import { Button } from "#lib/components/ui/button";
	import * as Card from "#lib/components/ui/card";
	import { Input } from "#lib/components/ui/input";
	import {
		isSupabaseConfigured,
		signIn,
		signOut,
		signUp,
		supabaseAuth,
		syncNow
	} from "#lib/data/supabase.svelte";

	let email = $state("");
	let password = $state("");
	let mode = $state<"signin" | "signup">("signin");
	let message = $state<string | null>(null);
	let busy = $state(false);

	async function submit() {
		busy = true;
		message = null;
		try {
			if (mode === "signin") {
				const error = await signIn(email.trim(), password);
				message = error ?? "Signed in. Reading progress will sync automatically.";
			} else {
				const result = await signUp(email.trim(), password);
				message =
					result.error ??
					(result.needsConfirmation
						? "Check your email to confirm your account, then sign in."
						: "Account created. Reading progress will sync automatically.");
			}
		} finally {
			busy = false;
		}
	}

	async function logout() {
		busy = true;
		message = await signOut();
		busy = false;
	}

	function syncTime(): string {
		return supabaseAuth.lastSyncedAt
			? new Date(supabaseAuth.lastSyncedAt).toLocaleString()
			: "Not synced yet";
	}
</script>

<div class="mx-auto max-w-xl px-4 py-6">
	<div class="mb-5">
		<h1 class="text-xl font-bold">Account</h1>
		<p class="text-muted-foreground mt-1 text-sm">
			Email/password sign-in and cross-device reading-progress sync.
		</p>
	</div>

	{#if !isSupabaseConfigured}
		<Card.Root>
			<Card.Content class="py-5">
				<p class="font-medium">Supabase is not configured</p>
				<p class="text-muted-foreground mt-1 text-sm">
					Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to your env file.
				</p>
			</Card.Content>
		</Card.Root>
	{:else}
		<Card.Root>
			<Card.Content class="py-5">
				{#if supabaseAuth.user}
					<div class="flex items-center justify-between gap-3">
						<div class="min-w-0">
							<p class="truncate text-sm font-semibold">{supabaseAuth.user.email}</p>
							<p class="text-muted-foreground text-xs">Email/password account</p>
						</div>
						<Badge variant="secondary">Signed in</Badge>
					</div>

					<div class="mt-5 flex flex-wrap gap-2">
						<Button
							variant="outline"
							disabled={supabaseAuth.syncState === "syncing"}
							onclick={() => void syncNow()}
						>
							{supabaseAuth.syncState === "syncing" ? "Syncing…" : "Sync now"}
						</Button>
						<Button variant="ghost" disabled={busy} onclick={logout}>Sign out</Button>
					</div>

					<div class="text-muted-foreground mt-4 text-xs">
						<p>Status: {supabaseAuth.syncState}</p>
						<p>Last synced: {syncTime()}</p>
						{#if supabaseAuth.syncError}
							<p class="text-destructive mt-1">{supabaseAuth.syncError}</p>
						{/if}
					</div>
				{:else}
					<form
						class="flex flex-col gap-4"
						onsubmit={(event) => {
							event.preventDefault();
							void submit();
						}}
					>
						<div class="grid gap-2">
							<label class="text-sm font-medium" for="account-email">Email</label>
							<Input
								id="account-email"
								type="email"
								bind:value={email}
								autocomplete="email"
								required
							/>
						</div>
						<div class="grid gap-2">
							<label class="text-sm font-medium" for="account-password">Password</label>
							<Input
								id="account-password"
								type="password"
								bind:value={password}
								autocomplete={mode === "signin" ? "current-password" : "new-password"}
								minlength={6}
								required
							/>
						</div>
						<Button type="submit" disabled={busy || supabaseAuth.loading}>
							{busy
								? "Please wait…"
								: mode === "signin"
									? "Sign in"
									: "Create account"}
						</Button>
					</form>
					<Button
						variant="ghost"
						size="sm"
						class="mt-3"
						onclick={() => {
							mode = mode === "signin" ? "signup" : "signin";
							message = null;
						}}
					>
						{mode === "signin" ? "Need an account? Create one" : "Already have an account? Sign in"}
					</Button>
				{/if}
				{#if message}
					<p class="text-muted-foreground mt-4 text-sm">{message}</p>
				{/if}
				{#if supabaseAuth.error}
					<p class="text-destructive mt-2 text-sm">{supabaseAuth.error}</p>
				{/if}
			</Card.Content>
		</Card.Root>
	{/if}
</div>
