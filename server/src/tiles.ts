import sharp from "sharp";

/**
 * Server-side port of the AsuraScans bitmap unscramble (Kotlin Interceptor).
 * Rearranges tile grid positions in a raw pixel buffer — no browser/canvas needed.
 *
 * tiles[from] = to maps each source tile position to its destination position.
 */
export async function unscrambleTiles(
	input: Buffer,
	columns: number,
	rows: number,
	tiles: number[]
): Promise<Buffer> {
	const image = sharp(input);
	const meta = await image.metadata();
	const width = meta.width;
	const height = meta.height;
	if (!width || !height || columns <= 0 || rows <= 0) return input;

	const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
	const channels = info.channels;
	const tileWidth = Math.floor(width / columns);
	const tileHeight = Math.floor(height / rows);

	const out = Buffer.alloc(data.length);
	for (let from = 0; from < tiles.length; from++) {
		const to = tiles[from];
		if (to < 0 || to >= columns * rows) return input;
		const srcX = (from % columns) * tileWidth;
		const srcY = Math.floor(from / columns) * tileHeight;
		const dstX = (to % columns) * tileWidth;
		const dstY = Math.floor(to / columns) * tileHeight;
		for (let y = 0; y < tileHeight; y++) {
			const srcStart = ((srcY + y) * width + srcX) * channels;
			const dstStart = ((dstY + y) * width + dstX) * channels;
			data.copy(out, dstStart, srcStart, srcStart + tileWidth * channels);
		}
	}

	return sharp(out, { raw: { width, height, channels } }).jpeg({ quality: 92 }).toBuffer();
}
