import type { Session, User } from "@supabase/supabase-js";
import {
	cacheManga,
	cachePluginChapter,
	getChapter,
	getPluginChapter,
	getPluginManga
} from "./catalog";
import type { PluginChapter, PluginManga } from "./remote";
import { store } from "./store.svelte";
import { supabase } from "./supabase";

export { isSupabaseConfigured } from "./supabase";

interface ReadingProgressRow {
	user_id: string;
	manga_uid: string;
	chapter_uid: string;
	source: string;
	manga: PluginManga;
	chapter: PluginChapter;
	page: number;
	page_count: number;
	completed: boolean;
	read_at: string;
	updated_at: string;
}

type SyncState = "idle" | "syncing" | "synced" | "error";

class SupabaseAuthStore {
	user = $state<User | null>(null);
	session = $state<Session | null>(null);
	loading = $state(true);
	error = $state<string | null>(null);
	syncState = $state<SyncState>("idle");
	syncError = $state<string | null>(null);
	lastSyncedAt = $state<number | null>(null);
}

export const supabaseAuth = new SupabaseAuthStore();

let initialized = false;
let applyingRemote = false;
let syncTimer: ReturnType<typeof setTimeout> | undefined;
let activeSync: Promise<void> | null = null;

function message(error: unknown): string {
	return error instanceof Error ? error.message : "Supabase request failed";
}

function setSession(session: Session | null) {
	supabaseAuth.session = session;
	supabaseAuth.user = session?.user ?? null;
}

function rowKey(mangaUid: string, chapterUid: string): string {
	return `${mangaUid}::${chapterUid}`;
}

function scheduleSync() {
	if (!supabaseAuth.session) return;
	clearTimeout(syncTimer);
	syncTimer = setTimeout(() => void syncNow(), 1200);
}

export async function initSupabase(): Promise<void> {
	if (initialized) return;
	initialized = true;

	store.subscribeReading(() => {
		if (!applyingRemote && supabaseAuth.session) scheduleSync();
	});

	if (!supabase) {
		supabaseAuth.loading = false;
		return;
	}

	supabase.auth.onAuthStateChange((_event, session) => {
		setSession(session);
		supabaseAuth.loading = false;
		supabaseAuth.error = null;
		if (session) {
			setTimeout(() => void syncNow(), 0);
		} else {
			supabaseAuth.syncState = "idle";
			supabaseAuth.syncError = null;
			supabaseAuth.lastSyncedAt = null;
		}
	});

	const { data, error } = await supabase.auth.getSession();
	if (error) supabaseAuth.error = message(error);
	setSession(data.session);
	supabaseAuth.loading = false;
	if (data.session) await syncNow();
}

export async function signUp(
	email: string,
	password: string
): Promise<{ error: string | null; needsConfirmation: boolean }> {
	if (!supabase) return { error: "Supabase is not configured", needsConfirmation: false };
	supabaseAuth.error = null;
	const { data, error } = await supabase.auth.signUp({
		email,
		password,
		options: {
			emailRedirectTo: typeof window === "undefined" ? undefined : `${window.location.origin}/account`
		}
	});
	if (error) {
		supabaseAuth.error = message(error);
		return { error: supabaseAuth.error, needsConfirmation: false };
	}
	return { error: null, needsConfirmation: !data.session };
}

export async function signIn(email: string, password: string): Promise<string | null> {
	if (!supabase) return "Supabase is not configured";
	supabaseAuth.error = null;
	const { error } = await supabase.auth.signInWithPassword({ email, password });
	if (error) {
		supabaseAuth.error = message(error);
		return supabaseAuth.error;
	}
	return null;
}

export async function signOut(): Promise<string | null> {
	if (!supabase) return "Supabase is not configured";
	const { error } = await supabase.auth.signOut();
	if (error) {
		supabaseAuth.error = message(error);
		return supabaseAuth.error;
	}
	return null;
}

function isValidRow(row: ReadingProgressRow): boolean {
	return Boolean(
		row &&
			typeof row.manga_uid === "string" &&
			typeof row.chapter_uid === "string" &&
			row.manga?.uid === row.manga_uid &&
			row.chapter?.uid === row.chapter_uid &&
			row.chapter.mangaUid === row.manga_uid &&
			typeof row.page === "number" &&
			typeof row.page_count === "number" &&
			Number.isFinite(Date.parse(row.read_at))
	);
}

function localHistoryByKey(): Map<
	string,
	{ mangaId: number; chapterId: number; readAt: number; completed: boolean }
> {
	const result = new Map<
		string,
		{ mangaId: number; chapterId: number; readAt: number; completed: boolean }
	>();
	for (const entry of Object.values(store.state.history)) {
		const manga = getPluginManga(entry.mangaId);
		const chapter = getPluginChapter(entry.mangaId, entry.chapterId);
		if (!manga || !chapter) continue;
		result.set(rowKey(manga.uid, chapter.uid), {
			mangaId: entry.mangaId,
			chapterId: entry.chapterId,
			readAt: entry.readAt,
			completed: store.isRead(entry.mangaId, entry.chapterId)
		});
	}
	return result;
}

function applyRemoteRow(row: ReadingProgressRow) {
	const manga = cacheManga(row.manga);
	const chapter = cachePluginChapter(manga.id, row.chapter);
	store.applyRemoteProgress(
		manga.id,
		chapter.chapterId,
		row.page,
		row.page_count,
		Date.parse(row.read_at),
		row.completed
	);
}

function buildLocalRows(userId: string): ReadingProgressRow[] {
	const rows = new Map<string, ReadingProgressRow>();
	const now = new Date().toISOString();
	const add = (
		mangaId: number,
		chapterId: number,
		page: number,
		pageCount: number,
		readAt: number,
		completed: boolean
	) => {
		const manga = getPluginManga(mangaId);
		const chapter = getPluginChapter(mangaId, chapterId);
		if (!manga || !chapter) return;
		const key = rowKey(manga.uid, chapter.uid);
		if (rows.has(key)) return;
		rows.set(key, {
			user_id: userId,
			manga_uid: manga.uid,
			chapter_uid: chapter.uid,
			source: manga.source,
			manga: { ...manga, chapters: undefined },
			chapter,
			page: Math.max(1, page),
			page_count: Math.max(0, pageCount),
			completed,
			read_at: new Date(readAt).toISOString(),
			updated_at: now
		});
	};

	for (const entry of Object.values(store.state.history)) {
		add(
			entry.mangaId,
			entry.chapterId,
			entry.page,
			getChapter(entry.mangaId, entry.chapterId)?.pageCount ?? 0,
			entry.readAt,
			store.isRead(entry.mangaId, entry.chapterId)
		);
	}
	for (const [mangaId, chapterIds] of Object.entries(store.state.readChapters)) {
		for (const chapterId of chapterIds) {
			const numericMangaId = Number(mangaId);
			const pageCount = getChapter(numericMangaId, chapterId)?.pageCount ?? 0;
			add(numericMangaId, chapterId, Math.max(1, pageCount), pageCount, 0, true);
		}
	}
	return [...rows.values()];
}

async function performSync(): Promise<void> {
	const session = supabaseAuth.session;
	if (!supabase || !session) return;
	if (store.settings.incognito) {
		supabaseAuth.syncState = "idle";
		return;
	}

	supabaseAuth.syncState = "syncing";
	supabaseAuth.syncError = null;
	try {
		const { data, error } = await supabase.from("reading_progress").select("*");
		if (error) throw error;
		const remoteRows = (data ?? []) as ReadingProgressRow[];
		const localHistory = localHistoryByKey();

		applyingRemote = true;
		for (const row of remoteRows) {
			if (!isValidRow(row)) continue;
			const local = localHistory.get(rowKey(row.manga_uid, row.chapter_uid));
			const remoteTime = Date.parse(row.read_at);
			if (!local || remoteTime > local.readAt || (row.completed && !local.completed)) {
				applyRemoteRow(row);
			}
		}
		applyingRemote = false;

		const rows = buildLocalRows(session.user.id);
		if (rows.length > 0) {
			const { error: writeError } = await supabase
				.from("reading_progress")
				.upsert(rows, { onConflict: "user_id,manga_uid,chapter_uid" });
			if (writeError) throw writeError;
		}
		supabaseAuth.lastSyncedAt = Date.now();
		supabaseAuth.syncState = "synced";
	} catch (error) {
		supabaseAuth.syncState = "error";
		supabaseAuth.syncError = message(error);
	} finally {
		applyingRemote = false;
	}
}

export function syncNow(): Promise<void> {
	if (!supabase || !supabaseAuth.session) return Promise.resolve();
	if (activeSync) return activeSync;
	activeSync = performSync().finally(() => {
		activeSync = null;
	});
	return activeSync;
}
