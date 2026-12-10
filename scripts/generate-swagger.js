import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { spec } from '../src/swagger/spec.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, '..');
const docsDir = path.join(projectRoot, 'docs');

/**
 * Tulis docs/swagger.json dan docs/swagger.yaml dari definisi src/swagger/spec.js.
 */
async function main() {
  await fs.mkdir(docsDir, { recursive: true });

  const json = `${JSON.stringify(spec, null, 2)}\n`;
  const yaml = YAML.stringify(spec);

  await fs.writeFile(path.join(docsDir, 'swagger.json'), json, 'utf8');
  await fs.writeFile(path.join(docsDir, 'swagger.yaml'), yaml, 'utf8');

  const paths = Object.keys(spec.paths).length;
  console.log(`swagger dibangun: ${paths} path -> docs/swagger.json, docs/swagger.yaml`);
}

main().catch((error) => {
  console.error(`gagal membangun swagger: ${error.message}`);
  process.exitCode = 1;
});
