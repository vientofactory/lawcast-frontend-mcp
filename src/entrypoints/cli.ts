#!/usr/bin/env node
import { readFile, stat, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { reviewSvelte, MAX_SOURCE_LENGTH } from '../validation/svelte.js';
import { reviewCss } from '../validation/css.js';
import { evidenceListSchema } from '../validation/review-tasks.js';
import { checkProject, readBaseline } from '../validation/project.js';

const paths = process.argv.slice(2);
if (paths[0] === '--project') {
  try {
    if (paths.length !== 2 && !(paths.length === 4 && paths[2] === '--evidence'))
      throw new Error('Usage: lawcast-design-check --project FRONTEND [--evidence FILE.json]');
    const root = resolve(paths[1]);
    const result = await checkProject(
      root,
      await readBaseline(join(root, 'design-review-baseline.json')),
      paths[3]
        ? evidenceListSchema.parse(JSON.parse(await readFile(resolve(paths[3]), 'utf8')))
        : [],
    );
    await new Promise<void>((resolve, reject) => {
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`, (error) => {
        if (error) reject(error);
        else resolve();
      });
    });
    process.exit(result.passed ? 0 : 1);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(2);
  }
}
if (!paths.length) {
  console.error('Usage: lawcast-design-check FILE.svelte_OR.css [FILE_OR_DIRECTORY ...]');
  process.exit(2);
}
const files = new Set<string>();
async function collect(path: string): Promise<void> {
  const info = await stat(path);
  if (info.isDirectory()) {
    for (const entry of await readdir(path, { withFileTypes: true })) {
      if (
        entry.isSymbolicLink() ||
        ['node_modules', '.git', '.svelte-kit', 'build'].includes(entry.name)
      )
        continue;
      await collect(join(path, entry.name));
    }
  } else if (/\.(svelte|css)$/.test(path)) files.add(path);
}
try {
  for (const path of paths) await collect(resolve(path));
  if (!files.size) throw new Error('No Svelte or CSS files selected.');
  const results = [];
  for (const file of [...files].sort()) {
    if ((await stat(file)).size > MAX_SOURCE_LENGTH * 4)
      throw new Error(`Source too large: ${file}`);
    results.push(
      (file.endsWith('.css') ? reviewCss : reviewSvelte)(await readFile(file, 'utf8'), file),
    );
  }
  console.log(JSON.stringify({ results }, null, 2));
  process.exitCode = results.some((item) => item.verdict === 'fail')
    ? 1
    : results.some((item) => item.verdict === 'review')
      ? 2
      : 0;
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 2;
}
