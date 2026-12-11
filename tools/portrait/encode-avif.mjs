/**
 * Encode all PNG portrait variants in public/portrait/ to crisp AVIF using sharp.
 */

import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORTRAIT_DIR = path.resolve(__dirname, '../../public/portrait');

const TARGET_STEMS = [
  'vanhnasook-cutout',
  'vanhnasook-duotone',
  'vanhnasook-halftone',
  'vanhnasook-noir',
  'vanhnasook-badge',
];

async function main() {
  const entries = await readdir(PORTRAIT_DIR);
  for (const stem of TARGET_STEMS) {
    const pngName = `${stem}.png`;
    if (!entries.includes(pngName)) {
      throw new Error(`Missing source portrait PNG: ${path.join(PORTRAIT_DIR, pngName)}`);
    }
    const inputPath = path.join(PORTRAIT_DIR, pngName);
    const avifPath = path.join(PORTRAIT_DIR, `${stem}.avif`);

    await sharp(inputPath)
      .avif({ quality: 72, effort: 5, chromaSubsampling: '4:4:4' })
      .toFile(avifPath);

    const info = await stat(avifPath);
    console.log(`[avif] Encoded ${stem}.avif (${info.size.toLocaleString()} bytes)`);
  }
}

await main();
