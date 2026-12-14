import { writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSnapshot } from '../src/design/snapshot.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const snapshot = await createSnapshot(resolve(process.argv[2] ?? resolve(root, '../frontend')));
await writeFile(resolve(root, 'design/snapshot.json'), `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(`Snapshot: ${snapshot.components.length} components; ${snapshot.fingerprint}`);
