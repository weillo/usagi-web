import { flushCatalog } from "./catalog";
import { store } from "./store.svelte";

export const STATE_STORAGE_KEY = "usagi-web-state-v1";

/** Non-state keys included in a complete backup. */
export const BACKUP_STORAGE_KEYS = [
	"usagi-web-plugin-manga-v1",
	"usagi-web-plugin-chapters-v1",
	"usagi-web-pinned-sources-v1",
	"usagi-web-recent-searches-v1",
	"mode-watcher-mode",
	"mode-watcher-theme",
	"scn-sidebar"
] as const;

/** All app-owned keys cleared by Reset. Supabase auth keys are deliberately excluded. */
export const RESET_STORAGE_KEYS = [STATE_STORAGE_KEY, ...BACKUP_STORAGE_KEYS] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOwn(value: Record<string, unknown>, key: string): boolean {
	return Object.prototype.hasOwnProperty.call(value, key);
}

function invalidBackup(): Error {
	return new Error("The selected file is not a valid Usagi backup");
}

/** Flush current state and return a complete, versioned backup payload. */
export function createBackupPayload() {
	if (typeof window === "undefined") throw new Error("Backups require browser storage");
	store.flush();
	flushCatalog();

	const storage: Record<string, string | null> = {};
	for (const key of BACKUP_STORAGE_KEYS) storage[key] = window.localStorage.getItem(key);

	return {
		version: 2 as const,
		exportedAt: new Date().toISOString(),
		state: store.state,
		settings: store.settings,
		storage
	};
}

/** Clear local app data without touching the Supabase session or cloud rows. */
export function resetLocalData() {
	if (typeof window === "undefined") return;
	store.flush();
	flushCatalog();
	for (const key of RESET_STORAGE_KEYS) window.localStorage.removeItem(key);
}

/**
 * Restore a v1 state-only backup or a v2 complete backup.
 * The caller reloads afterward so the store and catalog rebuild from storage.
 */
export function restoreBackupPayload(input: unknown) {
	if (typeof window === "undefined") throw new Error("Backups require browser storage");
	if (!isRecord(input)) throw invalidBackup();

	if (input.version === 1) {
		if (!isRecord(input.state)) throw invalidBackup();
		const settings = input.settings === undefined ? store.settings : input.settings;
		if (!isRecord(settings)) throw invalidBackup();

		store.flush();
		flushCatalog();
		for (const key of RESET_STORAGE_KEYS) window.localStorage.removeItem(key);
		window.localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify({ state: input.state, settings }));
		return;
	}

	if (input.version !== 2) throw invalidBackup();
	const { state, settings, storage } = input;
	if (!isRecord(state) || !isRecord(settings) || !isRecord(storage)) throw invalidBackup();

	for (const key of BACKUP_STORAGE_KEYS) {
		if (!hasOwn(storage, key)) throw invalidBackup();
		const value = storage[key];
		if (value !== null && typeof value !== "string") throw invalidBackup();
	}

	store.flush();
	flushCatalog();
	for (const key of RESET_STORAGE_KEYS) window.localStorage.removeItem(key);
	window.localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify({ state, settings }));
	for (const key of BACKUP_STORAGE_KEYS) {
		const value = storage[key];
		if (typeof value === "string") window.localStorage.setItem(key, value);
	}
}
