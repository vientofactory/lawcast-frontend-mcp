import type { Snapshot, SourceEntry, TokenDeclaration, CssRule, CssDeclaration } from './types.js';
import { readFile, readdir, realpath } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import postcss from 'postcss';

export async function createSnapshot(
  directory: string,
  { referenceHelpers = true } = {},
): Promise<Snapshot> {
  const frontend = await realpath(directory);
  const files = new Set<string>();
  async function collect(directory: string): Promise<void> {
    for (const entry of (await readdir(resolve(frontend, directory), { withFileTypes: true })).sort(
      (a, b) => a.name.localeCompare(b.name, 'en'),
    )) {
      const path = `${directory}/${entry.name}`;
      if (entry.isSymbolicLink()) throw new Error(`Symlink not allowed: ${path}`);
      if (entry.isDirectory()) await collect(path);
      else if (path.endsWith('.svelte') || path.endsWith('.css')) files.add(path);
    }
  }
  await collect('src');
  if (referenceHelpers) {
    files.add('src/lib/theme.ts');
    for (const name of [
      'modal-focus.ts',
      'modal-motion.ts',
      'disclosure-motion.ts',
      'notifications.ts',
      'request-failure.ts',
    ])
      files.add(`src/lib/utils/${name}`);
  }
  const sources: Record<string, SourceEntry> = {};
  const classes = new Set<string>();
  const observedClasses = new Set<string>();
  const tokens: Record<string, TokenDeclaration[]> = {};
  const cssRules: CssRule[] = [];
  for (const path of [...files].sort()) {
    const resolved = await realpath(resolve(frontend, path));
    if (!resolved.startsWith(`${frontend}/`)) throw new Error(`Path escaped frontend: ${path}`);
    const source = await readFile(resolved, 'utf8');
    sources[path] = { sha256: createHash('sha256').update(source).digest('hex'), source };
    for (const match of source.matchAll(/\blc-[a-z][a-z0-9-]*\b/g)) observedClasses.add(match[0]);
    if (!path.endsWith('.css')) continue;
    const css = postcss.parse(source, { from: path });
    css.walkRules((rule) => {
      for (const match of rule.selector.matchAll(/\.((?:lc-)[\w-]+)/g)) classes.add(match[1]);
      const declarations: CssDeclaration[] = [];
      rule.each((decl) => {
        if (decl.type !== 'decl') return;
        const item = {
          property: decl.prop,
          value: decl.value,
          important: Boolean(decl.important),
          line: decl.source!.start!.line,
        };
        declarations.push(item);
        if (decl.prop.startsWith('--lc-')) {
          (tokens[decl.prop] ??= []).push({
            selector: rule.selector,
            value: decl.value,
            path,
            line: item.line,
          });
        }
      });
      cssRules.push({
        selector: rule.selector,
        context:
          rule.parent?.type === 'atrule' ? `@${rule.parent.name} ${rule.parent.params}` : null,
        declarations,
        path,
        line: rule.source!.start!.line,
      });
    });
  }
  let commit = 'unknown';
  try {
    commit = execFileSync('git', ['-C', frontend, 'rev-parse', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    /* Source hashes remain authoritative without Git. */
  }
  const snapshot: Snapshot = {
    schemaVersion: 1,
    frontendVersion: JSON.parse(await readFile(resolve(frontend, 'package.json'), 'utf8')).version,
    commit,
    fingerprint: createHash('sha256')
      .update(JSON.stringify(Object.entries(sources).map(([path, entry]) => [path, entry.sha256])))
      .digest('hex'),
    tokens,
    classes: [...classes].sort(),
    observedClasses: [...observedClasses].sort(),
    cssRules,
    components: [...files]
      .sort()
      .filter((path) => path.startsWith('src/lib/components/') && path.endsWith('.svelte')),
    sources,
  };
  return snapshot;
}
