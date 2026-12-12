import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { auditRenderedLayout } from '../src/browser/layout-audit.js';
import { auditButtonCursors } from '../src/browser/cursor-audit.js';
import { auditResponsiveLayout, responsiveCases } from '../src/browser/responsive-audit.js';

for (const [specifier, name, expected] of [
  ['lawcast-frontend-mcp/layout-audit', 'auditRenderedLayout', auditRenderedLayout],
  ['lawcast-frontend-mcp/cursor-audit', 'auditButtonCursors', auditButtonCursors],
  ['lawcast-frontend-mcp/responsive-audit', 'auditResponsiveLayout', auditResponsiveLayout],
] as const) {
  test(`preserves the public ${specifier} export after internal relocation`, async () => {
    const module = (await import(specifier)) as Record<string, unknown>;
    assert.equal(module[name], expected);
    if (name === 'auditResponsiveLayout') assert.equal(module.responsiveCases, responsiveCases);
  });
}

test('keeps existing CLI and stdio launcher paths as compatibility entrypoints', async () => {
  const manifest = JSON.parse(
    await readFile(new URL('../../package.json', import.meta.url), 'utf8'),
  ) as { bin: Record<string, string> };
  assert.equal(manifest.bin['lawcast-frontend-mcp'], 'src/server.js');
  assert.equal(manifest.bin['lawcast-design-check'], 'src/cli.js');
  for (const name of ['server', 'cli']) {
    const launcher = await readFile(new URL(`../../src/${name}.js`, import.meta.url), 'utf8');
    assert.equal(launcher, `#!/usr/bin/env node\nimport '../dist/src/entrypoints/${name}.js';\n`);
  }
});
