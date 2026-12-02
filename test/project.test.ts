import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm, cp, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { snapshot, policy } from '../src/design.js';
import { createSnapshot } from '../src/snapshot.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import type { ReviewResult } from '../src/types.js';
import { reviewSvelte } from '../src/review.js';
import { checkProject, type ReviewBaseline } from '../src/project.js';

async function fixture(action: (root: string, baseline: ReviewBaseline) => Promise<void>) {
  const root = await mkdtemp(join(tmpdir(), 'lawcast-snapshot-'));
  try {
    const baseline: ReviewBaseline = { schemaVersion: 1, files: {} };
    await writeFile(
      join(root, 'package.json'),
      JSON.stringify({ version: snapshot.frontendVersion }),
    );
    for (const [filename, entry] of Object.entries(snapshot.sources)) {
      await mkdir(dirname(join(root, filename)), { recursive: true });
      await writeFile(join(root, filename), entry.source);
      if (!filename.endsWith('.svelte')) continue;
      const result = reviewSvelte(entry.source, filename);
      if (result.findings.length)
        baseline.files[filename] = {
          sha256: entry.sha256,
          findings: result.findings,
          reason: 'Unchanged legacy source',
          evidence: 'Adoption inventory; not a new design approval',
        };
    }
    await action(root, baseline);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test('accepts the exact adoption inventory and rejects missing or unsupported allowances', () =>
  fixture(async (root, baseline) => {
    assert.equal((await checkProject(root, baseline)).passed, true);
    const filename = Object.keys(baseline.files)[0];
    const original = baseline.files[filename];
    delete baseline.files[filename];
    assert.equal((await checkProject(root, baseline)).passed, false);
    baseline.files[filename] = { ...original, evidence: '' };
    assert.equal((await checkProject(root, baseline)).passed, false);
    baseline.files[filename] = { ...original, sha256: 'stale' };
    assert.equal((await checkProject(root, baseline)).passed, false);
    baseline.files[filename] = { ...original, findings: [] };
    assert.equal((await checkProject(root, baseline)).passed, false);
  }));

test('rejects stale source, added routes, missing routes and version-only changes', () =>
  fixture(async (root, baseline) => {
    const filename = Object.keys(snapshot.sources).find((name) => name.endsWith('.svelte'))!;
    await writeFile(join(root, filename), snapshot.sources[filename].source + '\n');
    await assert.rejects(checkProject(root, baseline), /Stale design snapshot/);
    await writeFile(join(root, filename), snapshot.sources[filename].source);
    const added = join(root, 'src/routes/new/+page.svelte');
    await mkdir(dirname(added), { recursive: true });
    await writeFile(added, '<p>New</p>');
    await assert.rejects(checkProject(root, baseline), /Stale design snapshot/);
    await rm(dirname(added), { recursive: true });
    await writeFile(join(root, 'package.json'), JSON.stringify({ version: '0.0.0' }));
    await assert.rejects(checkProject(root, baseline), /Stale design snapshot/);
    await writeFile(
      join(root, 'package.json'),
      JSON.stringify({ version: snapshot.frontendVersion }),
    );
    await rm(join(root, filename));
    await assert.rejects(checkProject(root, baseline));
  }));

test('flushes complete project JSON through a pipe before exiting', () =>
  fixture(async (root, baseline) => {
    await writeFile(join(root, 'design-review-baseline.json'), JSON.stringify(baseline));
    const result = spawnSync(process.execPath, [resolve('src/cli.js'), '--project', root], {
      encoding: 'utf8',
      maxBuffer: 4 * 1024 * 1024,
    });
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout.length > 65536);
    const output = JSON.parse(result.stdout);
    assert.equal(output.passed, true);
    assert.deepEqual(output.unusedAllowances, []);
  }));

async function refreshedTool(root: string, baseline: ReviewBaseline) {
  const tool = join(root, 'tool');
  await rm(tool, { recursive: true, force: true });
  await cp(new URL('../src/', import.meta.url), join(tool, 'dist/src'), { recursive: true });
  await cp(new URL('../../package.json', import.meta.url), join(tool, 'package.json'));
  await symlink(resolve('node_modules'), join(tool, 'node_modules'), 'dir');
  await mkdir(join(tool, 'design'), { recursive: true });
  const current = await createSnapshot(root);
  await writeFile(join(tool, 'design/snapshot.json'), JSON.stringify(current));
  await writeFile(join(tool, 'design/policy.json'), JSON.stringify(policy));
  await cp(
    new URL('../../design/review-allowances.json', import.meta.url),
    join(tool, 'design/review-allowances.json'),
  );
  await writeFile(join(root, 'design-review-baseline.json'), JSON.stringify(baseline));
  const cli = spawnSync(process.execPath, [join(tool, 'dist/src/cli.js'), '--project', root], {
    encoding: 'utf8',
    maxBuffer: 4 * 1024 * 1024,
  });
  assert.equal(cli.stderr, '');
  const output = JSON.parse(cli.stdout) as Awaited<ReturnType<typeof checkProject>>;
  return { tool, current, cli, output };
}

test('rejects observed-only classes after real snapshot regeneration in CLI and MCP', () =>
  fixture(async (root, baseline) => {
    const filename = 'src/routes/probe/+page.svelte';
    const source = '<div class="lc-this-class-is-not-defined">Probe</div>';
    await mkdir(dirname(join(root, filename)), { recursive: true });
    await writeFile(join(root, filename), source);
    const { tool, current, cli, output } = await refreshedTool(root, baseline);
    assert.ok(current.observedClasses.includes('lc-this-class-is-not-defined'));
    assert.ok(!current.classes.includes('lc-this-class-is-not-defined'));
    assert.equal(cli.status, 1);
    assert.equal(output.passed, false);
    assert.ok(
      output.results
        .find((item) => item.filename === filename)
        ?.findings.some((finding) => finding.rule === 'unknown-class'),
    );
    const client = new Client({ name: 'snapshot-regression', version: '1.0.0' });
    try {
      await client.connect(
        new StdioClientTransport({
          command: process.execPath,
          args: [join(tool, 'dist/src/server.js')],
          stderr: 'pipe',
        }),
      );
      const response = await client.callTool({
        name: 'review_svelte',
        arguments: { filename, source },
      });
      assert.ok(!response.isError);
      assert.equal((response.structuredContent as ReviewResult).verdict, 'fail');
      assert.ok(
        (response.structuredContent as ReviewResult).findings.some(
          (finding) => finding.rule === 'unknown-class',
        ),
      );
      const classes = await client.callTool({
        name: 'get_design_system',
        arguments: { topic: 'classes' },
      });
      const section = (
        classes.structuredContent as {
          classes: { observed: string[]; hooks: Record<string, unknown> };
        }
      ).classes;
      assert.ok(section.observed.includes('lc-this-class-is-not-defined'));
      assert.ok(!Object.hasOwn(section.hooks, 'lc-this-class-is-not-defined'));
    } finally {
      await client.close();
    }
  }));

test('reviews imported components anywhere in src after snapshot regeneration', () =>
  fixture(async (root, baseline) => {
    const component = 'src/lib/Unchecked.svelte';
    const source = '<button class="bg-red-500">Save</button>';
    await writeFile(join(root, component), source);
    const route = join(root, 'src/routes/probe/+page.svelte');
    await mkdir(dirname(route), { recursive: true });
    await writeFile(
      route,
      '<script>import Unchecked from "#lib/Unchecked.svelte";</script><Unchecked />',
    );
    const { current, cli, output } = await refreshedTool(root, baseline);
    assert.ok(current.sources[component]);
    assert.equal(cli.status, 1);
    assert.equal(output.passed, false);
    assert.equal(
      output.results.find((item) => item.filename === 'src/routes/probe/+page.svelte')?.verdict,
      'pass',
    );
    const findings = output.results.find((item) => item.filename === component)?.findings ?? [];
    assert.ok(findings.some((finding) => finding.rule === 'raw-color'));
    assert.ok(findings.some((finding) => finding.rule === 'missing-testid'));
  }));

test('tracks new nested components and CSS and rejects stale additions, edits, deletions and symlinks', () =>
  fixture(async (root, baseline) => {
    const component = join(root, 'src/lib/widgets/deep/Probe.svelte');
    await mkdir(dirname(component), { recursive: true });
    await writeFile(component, '<p>Probe</p>');
    await assert.rejects(checkProject(root, baseline), /Stale design snapshot/);
    assert.ok((await createSnapshot(root)).sources['src/lib/widgets/deep/Probe.svelte']);
    await writeFile(component, '<p>Edited</p>');
    assert.ok(
      (await createSnapshot(root)).sources['src/lib/widgets/deep/Probe.svelte'].source.includes(
        'Edited',
      ),
    );
    await rm(component);
    assert.ok(!(await createSnapshot(root)).sources['src/lib/widgets/deep/Probe.svelte']);
    const css = join(root, 'src/lib/widgets/probe.css');
    await writeFile(css, '.lc-defined-in-css { padding: 1rem }');
    const current = await createSnapshot(root);
    assert.ok(current.sources['src/lib/widgets/probe.css']);
    assert.ok(current.classes.includes('lc-defined-in-css'));
    await symlink(resolve('package.json'), component);
    await assert.rejects(createSnapshot(root), /Symlink not allowed/);
  }));

test('accepts valid outside components and real CSS definitions but rechecks edits and deletions', () =>
  fixture(async (root, baseline) => {
    const component = join(root, 'src/lib/Unchecked.svelte');
    await writeFile(
      component,
      '<button data-testid="save" class="lc-defined-in-css">Save</button>',
    );
    await writeFile(join(root, 'src/lib/probe.css'), '.lc-defined-in-css { padding: 1rem }');
    const route = join(root, 'src/routes/probe/+page.svelte');
    await mkdir(dirname(route), { recursive: true });
    await writeFile(
      route,
      '<script>import Unchecked from "#lib/Unchecked.svelte"; import "#lib/probe.css";</script><Unchecked />',
    );
    const { tool, cli, output } = await refreshedTool(root, baseline);
    assert.equal(cli.status, 0, cli.stderr);
    assert.equal(output.passed, true);
    const run = () =>
      spawnSync(process.execPath, [join(tool, 'dist/src/cli.js'), '--project', root], {
        encoding: 'utf8',
        maxBuffer: 4 * 1024 * 1024,
      });
    await writeFile(component, '<button class="bg-red-500">Save</button>');
    const stale = run();
    assert.equal(stale.status, 2);
    assert.match(stale.stderr, /Stale design snapshot/);
    await writeFile(join(tool, 'design/snapshot.json'), JSON.stringify(await createSnapshot(root)));
    const refreshed = run();
    assert.equal(refreshed.status, 1);
    assert.equal(JSON.parse(refreshed.stdout).passed, false);
    await rm(component);
    const removed = run();
    assert.equal(removed.status, 2);
    assert.match(removed.stderr, /Stale design snapshot/);
  }));

test('rejects a duplicate-boundary allowance after real snapshot regeneration', () =>
  fixture(async (root, baseline) => {
    const filename = 'src/routes/divider-probe/+page.svelte';
    const source =
      '<section data-testid="probe" style="border-block:1px solid var(--lc-border-soft)">Probe</section>';
    await mkdir(dirname(join(root, filename)), { recursive: true });
    await writeFile(join(root, filename), source);
    const current = await createSnapshot(root);
    const review = reviewSvelte(source, filename);
    assert.ok(review.findings.some((item) => item.rule === 'section-divider'));
    baseline.files[filename] = {
      sha256: current.sources[filename].sha256,
      findings: review.findings,
      reason: 'Attempted approval',
      evidence: 'An allowance must not waive boundary ownership',
    };
    const { cli, output } = await refreshedTool(root, baseline);
    assert.equal(cli.status, 1);
    assert.equal(output.passed, false);
    assert.equal(output.results.find((item) => item.filename === filename)?.allowed, false);
  }));

test('escalates shared CSS panel frames instead of falsely failing their local block borders', () =>
  fixture(async (root, baseline) => {
    const filename = 'src/routes/shared-frame/+page.svelte';
    await mkdir(dirname(join(root, filename)), { recursive: true });
    await writeFile(
      join(root, filename),
      '<section data-testid="panel" class="lc-probe-frame border-y">Panel</section>',
    );
    await writeFile(
      join(root, 'src/frame.css'),
      '.lc-probe-frame{border:1px solid var(--lc-border-soft)}',
    );
    const { output } = await refreshedTool(root, baseline);
    const result = output.results.find((item) => item.filename === filename)!;
    assert.equal(result.errors, 0);
    assert.ok(result.findings.some((item) => item.rule === 'divider-review'));
    assert.ok(!result.findings.some((item) => item.rule === 'section-divider'));
  }));

test('rejects self-approved errors and review findings even after snapshot regeneration', () =>
  fixture(async (root, baseline) => {
    for (const [name, source] of [
      ['Error', '<button class="bg-red-500">Save</button>'],
      ['Review', '<p class="p-[3px]">Content</p>'],
    ]) {
      const filename = `src/lib/${name}Probe.svelte`;
      await writeFile(join(root, filename), source);
      const current = await createSnapshot(root);
      const result = reviewSvelte(source, filename);
      assert.notEqual(result.verdict, 'pass');
      baseline.files[filename] = {
        sha256: current.sources[filename].sha256,
        findings: result.findings,
        reason: 'Self-approved candidate',
        evidence: 'Model claimed visual approval',
      };
      const { cli, output } = await refreshedTool(root, baseline);
      assert.equal(cli.status, 1);
      assert.equal(output.passed, false);
      assert.equal(output.results.find((item) => item.filename === filename)?.allowed, false);
    }
  }));
