import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewSvelte } from '../src/validation/svelte.js';
import { reviewCss } from '../src/validation/css.js';

for (const utility of [
  'bg-(--lc-missing)',
  'dark:hover:text-(color:--lc-missing)/80',
  '[&:hover]:border-(--lc-missing)!',
  'bg-[var(--lc-missing)]',
]) {
  test(`checks token references in ${utility} across markup and CSS apply`, () => {
    for (const result of [
      reviewSvelte(`<p class="${utility}">Text</p>`),
      reviewSvelte(`<p>Text</p><style>p{@apply ${utility};}</style>`),
      reviewCss(`.x{@apply ${utility};}`),
    ])
      assert.ok(
        result.findings.some((f) => f.rule === 'unknown-token'),
        utility,
      );
  });
}

test('applies palette, focus and decoration rules to CSS apply without duplicate policy', () => {
  const result = reviewCss('.x{@apply bg-red-500 focus:outline-none shadow-lg}');
  for (const rule of ['raw-color', 'focus-hidden', 'decoration'])
    assert.ok(result.findings.some((f) => f.rule === rule));
});

test('accepts defined and local tokens in both Tailwind syntaxes without parsing variants as tokens', () => {
  for (const result of [
    reviewSvelte(
      '<p class="hover:bg-(--lc-surface-primary) text-(color:--lc-text-primary)">Text</p>',
    ),
    reviewCss(
      '.x{--lc-local:var(--lc-surface-primary);@apply bg-(--lc-local) text-[var(--lc-text-primary)]}',
    ),
    reviewSvelte(
      '<p class="bg-(--lc-local)">Text</p><style>p{--lc-local:var(--lc-surface-primary)}</style>',
    ),
  ])
    assert.equal(result.errors, 0, JSON.stringify(result.findings));
});

test('exposes complete rule inventory and rejects utility bypasses in project mode', async () => {
  const { mkdtemp, mkdir, writeFile, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { checkProject } = await import('../src/validation/project.js');
  const root = await mkdtemp(join(tmpdir(), 'lawcast-utility-audit-'));
  try {
    await mkdir(join(root, 'src'));
    await writeFile(join(root, 'package.json'), '{"version":"0.0.0"}');
    await writeFile(join(root, 'src/app.css'), '.x{@apply bg-red-500;}');
    await writeFile(join(root, 'src/Page.svelte'), '<p class="bg-(--lc-missing)">Text</p>');
    const result = await checkProject(root, { schemaVersion: 1, files: {} });
    assert.equal(result.mechanicalPassed, false);
    assert.equal(result.passed, false);
    assert.equal(result.inventory.svelteFiles, 1);
    assert.equal(result.inventory.cssFiles, 1);
    for (const rule of ['unknown-token', 'raw-color'])
      assert.deepEqual(result.inventory.byRule[rule], { total: 1, active: 1, legacy: 0 });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('rejects shorthand and CSS apply bypasses over real MCP stdio', async () => {
  const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
  const { StdioClientTransport } = await import('@modelcontextprotocol/sdk/client/stdio.js');
  const client = new Client({ name: 'utility-parity-test', version: '1.0.0' });
  try {
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: ['src/server.js'],
        stderr: 'pipe',
      }),
    );
    for (const [name, source, rule] of [
      ['review_svelte', '<p class="bg-(--lc-missing)">Text</p>', 'unknown-token'],
      ['review_css', '.x{@apply bg-red-500;}', 'raw-color'],
    ]) {
      const response = await client.callTool({ name, arguments: { source } });
      assert.ok(!response.isError);
      const result = response.structuredContent as ReturnType<typeof reviewCss>;
      assert.equal(result.verdict, 'fail');
      assert.ok(result.findings.some((f) => f.rule === rule));
    }
  } finally {
    await client.close();
  }
});
