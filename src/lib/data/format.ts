import type { Chapter, MangaState } from "./types";
import { sourcesStore } from "./sources.svelte";

const MINUTE = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

export function relativeTime(ts: number): string {
	const diff = Date.now() - ts;
	if (diff < MINUTE) return "just now";
	if (diff < HOUR) {
		const m = Math.floor(diff / MINUTE);
		return `${m} minute${m === 1 ? "" : "s"} ago`;
	}
	if (diff < DAY) {
		const h = Math.floor(diff / HOUR);
		return `${h} hour${h === 1 ? "" : "s"} ago`;
	}
	if (diff < 7 * DAY) {
		const d = Math.floor(diff / DAY);
		return `${d} day${d === 1 ? "" : "s"} ago`;
	}
	if (diff < 30 * DAY) {
		const w = Math.floor(diff / (7 * DAY));
		return `${w} week${w === 1 ? "" : "s"} ago`;
	}
	const date = new Date(ts);
	return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function dayLabel(ts: number): string {
	const now = new Date();
	const d = new Date(ts);
	const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
	const days = Math.round((startOfDay(now) - startOfDay(d)) / DAY);
	if (days === 0) return "Today";
	if (days === 1) return "Yesterday";
	if (days < 7) return d.toLocaleDateString(undefined, { weekday: "long" });
	return d.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
}

export function chapterNumber(n: number): string {
	return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

export function chapterMeta(ch: Chapter): string {
	const d = new Date(ch.uploadDate);
	return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function ratingLabel(rating: number): string {
	if (rating < 0) return "—";
	return (rating * 5).toFixed(1);
}

export const STATE_LABELS: Record<MangaState, string> = {
	ongoing: "Ongoing",
	finished: "Finished",
	abandoned: "Abandoned",
	paused: "On hiatus",
	unknown: "Unknown"
};

export function sourceTitle(key: string): string {
	return sourcesStore.byKey(key)?.title ?? key;
}

export function languageName(lang: string): string {
	const map: Record<string, string> = {
		en: "English",
		ja: "Japanese",
		ru: "Russian",
		multi: "Multilingual"
	};
	return map[lang] ?? lang;
}

export function formatMinutes(min: number): string {
	if (min < 60) return `${Math.round(min)} min`;
	const h = Math.floor(min / 60);
	const m = Math.round(min % 60);
	return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export function todayKey(): string {
	return new Date().toISOString().slice(0, 10);
}

export function dateKeyOffset(daysBack: number): string {
	return new Date(Date.now() - daysBack * DAY).toISOString().slice(0, 10);
}
