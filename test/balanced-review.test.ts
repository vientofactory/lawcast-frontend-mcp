import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { reviewCss } from '../src/validation/css.js';
import { reviewSvelte } from '../src/validation/svelte.js';
import { reviewSubject } from '../src/validation/review-subject.js';
import { snapshot } from '../src/design/catalog.js';
import { checkProject, type ReviewBaseline } from '../src/validation/project.js';
import type { AgentEvidence } from '../src/validation/review-tasks.js';

async function fixture(action: (root: string) => Promise<void>) {
  const root = await mkdtemp(join(tmpdir(), 'lawcast-balanced-'));
  try {
    await mkdir(join(root, 'src'), { recursive: true });
    await writeFile(join(root, 'package.json'), '{"version":"0.0.0"}');
    await action(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
const empty: ReviewBaseline = { schemaVersion: 1, files: {} };
const unsafe = '.lc-control {color:#ff0000;outline:none;box-shadow:0 2px 9px #000}';

test('uses identical declaration rules in shared, component-local and inline CSS', () => {
  const shared = reviewCss(unsafe);
  const component = reviewSvelte(
    `<button data-testid="control" class="lc-control">Save</button><style>${unsafe}</style>`,
  );
  const inline = reviewSvelte(
    '<button data-testid="control" style="color:#ff0000;outline:none;box-shadow:0 2px 9px #000">Save</button>',
  );
  for (const result of [shared, component, inline]) {
    assert.equal(result.verdict, 'fail');
    for (const rule of ['raw-color', 'focus-hidden', 'decoration'])
      assert.ok(
        result.findings.some((f) => f.rule === rule),
        rule,
      );
  }
});

test('rejects new shared CSS violations in project mode and standalone CLI', () =>
  fixture(async (root) => {
    await writeFile(join(root, 'src/style.css'), unsafe);
    await writeFile(
      join(root, 'src/Control.svelte'),
      '<button data-testid="control" class="lc-control">Save</button>',
    );
    const result = await checkProject(root, empty);
    assert.equal(result.mechanicalPassed, false);
    assert.equal(result.passed, false);
    assert.ok(
      result.results
        .find((r) => r.filename === 'src/style.css')!
        .activeFindings.some((f) => f.rule === 'focus-hidden'),
    );
    const cli = spawnSync(process.execPath, [resolve('src/cli.js'), join(root, 'src/style.css')], {
      encoding: 'utf8',
    });
    assert.equal(cli.status, 1, cli.stderr);
    assert.equal(JSON.parse(cli.stdout).results[0].verdict, 'fail');
  }));

test('keeps semantic token definitions and semantic color mixes in the correct review category', () => {
  const result = reviewCss(
    ':root{--lc-new-color:#ff0000}.lc-control{color:color-mix(in srgb, var(--lc-new-color) 80%, transparent)}',
  );
  assert.equal(result.errors, 0);
  assert.ok(result.findings.some((f) => f.rule === 'custom-style'));
  assert.ok(reviewCss('.lc-control{color:color-mix(in srgb, red 80%, transparent)}').errors > 0);
  assert.ok(
    reviewCss('.lc-control{color:var(--lc-does-not-exist)}').findings.some(
      (f) => f.rule === 'unknown-token',
    ),
  );
});

test('ignores line and comment trivia but binds review subjects to actual styles and expressions', () => {
  const source = snapshot.sources['src/lib/components/AIBriefingCard.svelte'].source;
  assert.equal(
    reviewSubject(source, 'A.svelte'),
    reviewSubject('<!-- Review comment -->\n\n' + source, 'A.svelte'),
  );
  assert.notEqual(
    reviewSubject(source, 'A.svelte'),
    reviewSubject(
      source.replace('box-shadow: none;', 'box-shadow:none;width:99999px;'),
      'A.svelte',
    ),
  );
  assert.notEqual(
    reviewSubject('<pre>  </pre>', 'A.svelte'),
    reviewSubject('<pre> </pre>', 'A.svelte'),
  );
  assert.notEqual(
    reviewSubject('<pre>a  b</pre>', 'A.svelte'),
    reviewSubject('<pre>a b</pre>', 'A.svelte'),
  );
  const dynamic =
    '<script>let {visible}=$props();</script><div style:width={visible ? "1rem" : "2rem"}>Content</div>';
  assert.notEqual(
    reviewSubject(dynamic, 'A.svelte'),
    reviewSubject(dynamic.replace('"2rem"', '"99rem"'), 'A.svelte'),
  );
  assert.equal(
    reviewSubject('.x{padding:1rem}', 'a.css'),
    reviewSubject('/* note */\n.x { padding: 1rem; }', 'a.css'),
  );
});

test('reopens stale reviews even when findings and their occurrence counts are identical', () =>
  fixture(async (root) => {
    const filename = 'src/lib/components/AIBriefingCard.svelte';
    const entry = snapshot.sources[filename];
    for (const [path, value] of Object.entries(snapshot.sources))
      if (path.endsWith('.css') || path === filename) {
        await mkdir(dirname(join(root, path)), { recursive: true });
        await writeFile(join(root, path), value.source);
      }
    const baseline: ReviewBaseline = {
      schemaVersion: 1,
      files: {
        [filename]: {
          sha256: entry.sha256,
          findings: reviewSvelte(entry.source, filename).findings,
          reason: 'Original approved inventory',
          evidence: 'Original adoption inventory',
        },
      },
    };
    assert.equal((await checkProject(root, baseline)).passed, true);
    await writeFile(join(root, filename), '\n<!-- Comment -->\n' + entry.source);
    assert.equal((await checkProject(root, baseline)).passed, true);
    await writeFile(
      join(root, filename),
      entry.source.replace('box-shadow: none;', 'box-shadow: none;\n\t\twidth: 99999px;'),
    );
    const changed = await checkProject(root, baseline);
    const target = changed.results.find((r) => r.filename === filename)!;
    assert.deepEqual(target.findings, baseline.files[filename].findings);
    assert.equal(changed.mechanicalPassed, true);
    assert.equal(changed.passed, false);
    assert.equal(changed.reviewComplete, false);
    assert.ok(
      changed.reviewTasks.some(
        (t) =>
          t.filename === filename &&
          t.status === 'pending' &&
          t.requiredChecks.includes('responsive-matrix'),
      ),
    );
  }));

test('limits shared CSS migration debt to exact declaration subjects and occurrence counts', () =>
  fixture(async (root) => {
    const path = 'src/app.css',
      source = snapshot.sources[path].source;
    await writeFile(join(root, path), source);
    const original = await checkProject(root, empty);
    assert.equal(original.mechanicalPassed, true);
    assert.ok(original.legacyDebtCount > 0);
    await writeFile(join(root, path), source + '\n.lc-new-control{outline:none}');
    const changed = await checkProject(root, empty);
    assert.equal(changed.mechanicalPassed, false);
    assert.ok(changed.results[0].activeFindings.some((f) => f.rule === 'focus-hidden'));
    await writeFile(join(root, path), source + '\n' + source);
    assert.equal((await checkProject(root, empty)).mechanicalPassed, false);
  }));

test('tracks source-bound evidence without treating an agent claim as approval', () =>
  fixture(async (root) => {
    await writeFile(
      join(root, 'src/Control.svelte'),
      '<p class="custom">Content</p><style>.custom{padding:1rem}</style>',
    );
    const initial = await checkProject(root, empty);
    const task = initial.reviewTasks[0];
    assert.ok(task);
    await writeFile(join(root, 'report.json'), '{"passed":true}');
    const bytes = Buffer.from('{"passed":true}');
    const evidence: AgentEvidence = {
      taskId: task.id,
      subjectFingerprint: task.subjectFingerprint,
      conclusion: 'accepted',
      rationale: 'Agent examined the style in the browser.',
      artifacts: [
        {
          path: 'report.json',
          sha256: createHash('sha256').update(bytes).digest('hex'),
          kind: 'browser-report',
        },
      ],
    };
    const submitted = await checkProject(root, empty, [evidence]);
    assert.equal(submitted.reviewTasks[0].status, 'submitted');
    assert.equal(submitted.reviewTasks[0].evidenceStatus, 'valid-artifacts');
    assert.equal(submitted.reviewComplete, false);
    assert.equal(submitted.passed, false);
    assert.equal(submitted.approvalStatus, 'independent-review-required');
    const mismatched = await checkProject(root, empty, [
      { ...evidence, subjectFingerprint: '0'.repeat(64) },
    ]);
    assert.equal(mismatched.reviewTasks[0].evidenceStatus, 'invalid');
    assert.ok(mismatched.evidenceErrors.length);
    await writeFile(join(root, 'report.json'), '{"passed":false}');
    assert.equal(
      (await checkProject(root, empty, [evidence])).reviewTasks[0].evidenceStatus,
      'invalid',
    );
    await writeFile(
      join(root, 'src/Control.svelte'),
      '<p class="custom">Content</p><style>.custom{padding:2rem}</style>',
    );
    assert.ok(
      (await checkProject(root, empty, [evidence])).evidenceErrors.some((e) => e.includes('stale')),
    );
  }));

test('rejects escaped paths, missing files, fake screenshots and duplicate evidence', () =>
  fixture(async (root) => {
    await writeFile(
      join(root, 'src/Control.svelte'),
      '<p class="custom">Content</p><style>.custom{padding:1rem}</style>',
    );
    const {
      reviewTasks: [task],
    } = await checkProject(root, empty);
    const evidence: AgentEvidence = {
      taskId: task.id,
      subjectFingerprint: task.subjectFingerprint,
      conclusion: 'accepted',
      rationale: 'Test assessment',
      artifacts: [{ path: 'missing.json', sha256: '0'.repeat(64), kind: 'browser-report' }],
    };
    for (const path of ['../package.json', '/etc/hosts', 'missing.json']) {
      const result = await checkProject(root, empty, [
        { ...evidence, artifacts: [{ ...evidence.artifacts[0], path }] },
      ]);
      assert.equal(result.reviewTasks[0].evidenceStatus, 'invalid');
    }
    await symlink(resolve('package.json'), join(root, 'outside.json'));
    assert.equal(
      (
        await checkProject(root, empty, [
          { ...evidence, artifacts: [{ ...evidence.artifacts[0], path: 'outside.json' }] },
        ])
      ).reviewTasks[0].evidenceStatus,
      'invalid',
    );
    await writeFile(join(root, 'fake.png'), 'not PNG');
    const fake = {
      ...evidence,
      artifacts: [
        {
          path: 'fake.png',
          kind: 'screenshot' as const,
          sha256: createHash('sha256').update('not PNG').digest('hex'),
        },
      ],
    };
    assert.equal(
      (await checkProject(root, empty, [fake])).reviewTasks[0].evidenceStatus,
      'invalid',
    );
    assert.ok(
      (await checkProject(root, empty, [evidence, evidence])).evidenceErrors.some((e) =>
        e.includes('Duplicate'),
      ),
    );
  }));
