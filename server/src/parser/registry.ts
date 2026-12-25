import { readdirSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import type { MangaParser, SourceInfo } from "../models";

/**
 * Parser registry with automatic discovery.
 *
 * Every file in src/parsers/ that exports a `parser` instance of MangaParser
 * is registered automatically at startup — no manual source list to maintain
 * (the Kotlin original used the @MangaSourceParser KSP annotation processor).
 */

const parsers = new Map<string, MangaParser>();

export async function discoverParsers(): Promise<void> {
	const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "parsers");
	const files = readdirSync(dir).filter((f) => /\.(ts|js)$/.test(f) && !f.endsWith(".d.ts"));
	for (const file of files) {
		const module = await import(pathToFileURL(path.join(dir, file)).href);
		const parser = module.parser as MangaParser | undefined;
		if (!parser || typeof parser.sourceKey !== "string" || typeof parser.getDetails !== "function") {
			console.warn(`[registry] skipping ${file}: no valid parser export`);
			continue;
		}
		if (parsers.has(parser.sourceKey)) {
			console.warn(`[registry] duplicate source key ${parser.sourceKey} in ${file}`);
			continue;
		}
		parsers.set(parser.sourceKey, parser);
		console.log(`[registry] registered ${parser.sourceKey} (${parser.title})`);
	}
}

export function getParser(key: string): MangaParser | undefined {
	return parsers.get(key);
}

export function listParsers(): MangaParser[] {
	return [...parsers.values()];
}

export function listSources(): SourceInfo[] {
	return listParsers().map((p) => ({
		key: p.sourceKey,
		title: p.title,
		lang: p.lang,
		iconHue: p.iconHue,
		capabilities: p.capabilities
	}));
}
