import { readdir, readFile, writeFile } from 'node:fs/promises';
import { URL } from 'node:url';

// Only catalogue-named WebP files are surfaced; the original JSON and SVGs stay untouched.
const products = JSON.parse(await readFile(new URL('../data/products.json', import.meta.url), 'utf8'));
const files = new Set(await readdir(new URL('./public/products/', import.meta.url)));
const paths = products.map((product) => `/products/${product.slug}.webp`)
  .filter((path) => files.has(path.split('/').at(-1)));
await writeFile(new URL('./src/data/productPhotos.json', import.meta.url), `${JSON.stringify(paths, null, 2)}\n`);
