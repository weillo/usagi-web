import { apiGet, type SourceInfo } from "./remote";

/**
 * Reactive list of content sources, fetched from the backend's /api/sources.
 * The backend registry auto-discovers parsers, so this list is never
 * maintained by hand on the frontend.
 */
class SourcesStore {
	sources = $state<SourceInfo[]>([]);
	loaded = $state(false);
	loading = $state(false);
	error = $state<string | null>(null);

	async load(force = false): Promise<void> {
		if (this.loading || (this.loaded && !force)) return;
		this.loading = true;
		this.error = null;
		try {
			const res = await apiGet<{ items: SourceInfo[] }>("/sources");
			this.sources = res.items;
			this.loaded = true;
		} catch (err) {
			this.error = err instanceof Error ? err.message : "Failed to load sources";
		} finally {
			this.loading = false;
		}
	}

	byKey(key: string): SourceInfo | undefined {
		return this.sources.find((s) => s.key === key);
	}
}

export const sourcesStore = new SourcesStore();
