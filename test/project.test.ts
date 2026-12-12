import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm, cp, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { snapshot, policy } from '../src/design/catalog.js';
import { createSnapshot } from '../src/design/snapshot.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import type { ReviewResult } from '../src/design/types.js';
import { reviewSvelte } from '../src/validation/svelte.js';
import { checkProject, type ReviewBaseline } from '../src/validation/project.js';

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
      // The original Header has newly forbidden cursor debt; its rejection is tested separately.
      if (filename === 'src/lib/components/Header.svelte') {
        await writeFile(join(root, filename), '<header>Policy fixture</header>');
        continue;
      }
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

test('accepts eligible adoption subjects and rejects missing or unsupported allowances', () =>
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

test('checks source edits, added and removed routes and versions without snapshot refresh', () =>
  fixture(async (root, baseline) => {
    const filename = Object.keys(snapshot.sources).find((name) => name.endsWith('.svelte'))!;
    await writeFile(join(root, filename), '\n' + snapshot.sources[filename].source);
    assert.equal((await checkProject(root, baseline)).passed, true);
    const added = join(root, 'src/routes/new/+page.svelte');
    await mkdir(dirname(added), { recursive: true });
    await writeFile(added, '<p>New</p>');
    assert.equal((await checkProject(root, baseline)).passed, true);
    await writeFile(join(root, 'package.json'), JSON.stringify({ version: '0.0.0' }));
    assert.equal((await checkProject(root, baseline)).passed, true);
    await rm(added);
    assert.equal((await checkProject(root, baseline)).passed, true);
    await writeFile(join(root, filename), '<button class="bg-red-500">Save</button>');
    assert.equal((await checkProject(root, baseline)).passed, false);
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
  for (const file of ['review-subjects.json', 'css-debt.json'])
    await cp(new URL(`../../design/${file}`, import.meta.url), join(tool, 'design', file));
  await writeFile(join(root, 'design-review-baseline.json'), JSON.stringify(baseline));
  const cli = spawnSync(
    process.execPath,
    [join(tool, 'dist/src/entrypoints/cli.js'), '--project', root],
    {
      encoding: 'utf8',
      maxBuffer: 4 * 1024 * 1024,
    },
  );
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
          args: [join(tool, 'dist/src/entrypoints/server.js')],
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

test('tracks live nested components and CSS and rejects symlinks', () =>
  fixture(async (root, baseline) => {
    const component = join(root, 'src/lib/widgets/deep/Probe.svelte');
    await mkdir(dirname(component), { recursive: true });
    await writeFile(component, '<p>Probe</p>');
    assert.equal((await checkProject(root, baseline)).passed, true);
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
    assert.equal(cli.status, 1, cli.stderr);
    assert.equal(output.mechanicalPassed, true);
    assert.equal(output.reviewComplete, false);
    assert.ok(
      output.reviewTasks.some((t) => t.rule === 'shared-css-cascade' && t.status === 'pending'),
    );
    const run = () =>
      spawnSync(process.execPath, [join(tool, 'dist/src/entrypoints/cli.js'), '--project', root], {
        encoding: 'utf8',
        maxBuffer: 4 * 1024 * 1024,
      });
    await writeFile(component, '<button class="bg-red-500">Save</button>');
    const stale = run();
    assert.equal(stale.status, 1);
    assert.equal(JSON.parse(stale.stdout).passed, false);
    await writeFile(join(tool, 'design/snapshot.json'), JSON.stringify(await createSnapshot(root)));
    const refreshed = run();
    assert.equal(refreshed.status, 1);
    assert.equal(JSON.parse(refreshed.stdout).passed, false);
    await rm(component);
    const removed = run();
    assert.equal(removed.status, 1);
    assert.equal(JSON.parse(removed.stdout).mechanicalPassed, true);
    assert.ok(JSON.parse(removed.stdout).pendingReviewCount > 0);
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

test('uses new CSS definitions without refreshing the reference snapshot', () =>
  fixture(async (root, baseline) => {
    await writeFile(join(root, 'src/lib/Live.svelte'), '<p class="lc-current-only">Live</p>');
    await writeFile(join(root, 'src/live.css'), '.lc-current-only { padding: 1rem }');
    const added = await checkProject(root, baseline);
    assert.equal(added.mechanicalPassed, true);
    assert.equal(added.reviewComplete, false);
    assert.ok(added.reviewTasks.some((t) => t.filename === 'src/live.css'));
    await rm(join(root, 'src/live.css'));
    const checked = await checkProject(root, baseline);
    assert.equal(checked.passed, false);
    assert.ok(
      checked.results
        .find((r) => r.filename === 'src/lib/Live.svelte')
        ?.findings.some((f) => f.rule === 'unknown-class'),
    );
  }));

test('retains trusted diagnostic budgets across harmless edits but rejects added occurrences', () =>
  fixture(async (root, baseline) => {
    const filename = Object.keys(baseline.files).find((name) => {
      const allowance = baseline.files[name];
      return allowance.findings.some(
        (f) => f.rule === 'custom-style' && f.message.includes('text-xs'),
      );
    })!;
    assert.ok(filename);
    const original = snapshot.sources[filename].source;
    await writeFile(join(root, filename), '\n\n' + original);
    assert.equal((await checkProject(root, baseline)).passed, true);
    await writeFile(
      join(root, filename),
      original + '\n<p class="text-xs">Additional small text</p>',
    );
    const checked = await checkProject(root, baseline);
    assert.equal(checked.results.find((r) => r.filename === filename)?.allowed, false);
    assert.equal(checked.passed, false);
    await writeFile(join(root, filename), '<p>Resolved</p>');
    assert.equal((await checkProject(root, baseline)).passed, true);
    await rm(join(root, filename));
    assert.equal((await checkProject(root, baseline)).passed, true);
  }));

test('rejects newly forbidden cursor debt in the original Header without refreshing approval catalogs', () =>
  fixture(async (root, baseline) => {
    const filename = 'src/lib/components/Header.svelte';
    const entry = snapshot.sources[filename];
    await writeFile(join(root, filename), entry.source);
    baseline.files[filename] = {
      sha256: entry.sha256,
      findings: reviewSvelte(entry.source, filename).findings.filter(
        (f) => f.rule !== 'button-cursor',
      ),
      reason: 'Original adoption diagnostics',
      evidence: 'Original source retained; no new cursor approval',
    };
    const result = await checkProject(root, baseline);
    assert.equal(result.mechanicalPassed, false);
    assert.equal(result.passed, false);
    const header = result.results.find((r) => r.filename === filename)!;
    assert.ok(header.activeFindings.some((f) => f.rule === 'button-cursor'));
    assert.equal(header.legacyDebt.length, baseline.files[filename].findings.length);
    baseline.files[filename].findings = reviewSvelte(entry.source, filename).findings;
    assert.equal((await checkProject(root, baseline)).passed, false);
  }));

test('accepts only explicitly registered subject variants and keeps finding budgets unchanged', () =>
  fixture(async (root, baseline) => {
    const filename = 'src/lib/components/AIBriefingCard.svelte';
    const original = snapshot.sources[filename].source;
    const candidate = original.replace('box-shadow: none;', 'box-shadow: none; padding: 1rem;');
    await writeFile(join(root, filename), candidate);
    const { tool, output } = await refreshedTool(root, baseline);
    assert.equal(output.passed, false);
    assert.ok(output.reviewTasks.some((t) => t.filename === filename && t.status === 'pending'));
    const { reviewSubject } = await import('../src/validation/review-subject.js');
    const subjectsPath = join(tool, 'design/review-subjects.json');
    const subjects = JSON.parse(await readFile(subjectsPath, 'utf8'));
    const previous = subjects.files[filename];
    subjects.files[filename] = [previous, reviewSubject(candidate, filename)];
    await writeFile(subjectsPath, JSON.stringify(subjects));
    const run = () =>
      spawnSync(process.execPath, [join(tool, 'dist/src/entrypoints/cli.js'), '--project', root], {
        encoding: 'utf8',
        maxBuffer: 4 * 1024 * 1024,
      });
    assert.equal(run().status, 0);
    await writeFile(join(root, filename), original);
    assert.equal(run().status, 0);
    const mutated = candidate.replace('padding: 1rem;', 'padding: 99rem;');
    await writeFile(join(root, filename), mutated);
    assert.equal(run().status, 1);
    const violation = candidate.replace('padding: 1rem;', 'padding: 1rem; outline: none;');
    subjects.files[filename].push(reviewSubject(violation, filename));
    await writeFile(subjectsPath, JSON.stringify(subjects));
    await writeFile(join(root, filename), violation);
    const rejected = run();
    assert.equal(rejected.status, 1);
    assert.ok(
      JSON.parse(rejected.stdout)
        .results.find((r: { filename: string }) => r.filename === filename)
        .activeFindings.some((f: { rule: string }) => f.rule === 'focus-hidden'),
    );
  }));

test('fails closed for empty, malformed and duplicated trusted subject variants', () =>
  fixture(async (root, baseline) => {
    const { tool } = await refreshedTool(root, baseline);
    const subjectsPath = join(tool, 'design/review-subjects.json');
    const original = JSON.parse(await readFile(subjectsPath, 'utf8'));
    const filename = Object.keys(original.files)[0];
    for (const invalid of [[], ['not-a-sha256'], ['0'.repeat(64), '0'.repeat(64)]]) {
      original.files[filename] = invalid;
      await writeFile(subjectsPath, JSON.stringify(original));
      const result = spawnSync(
        process.execPath,
        [join(tool, 'dist/src/entrypoints/cli.js'), '--project', root],
        { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 },
      );
      assert.notEqual(result.status, 0);
      assert.ok(result.stderr.length > 0);
    }
  }));
