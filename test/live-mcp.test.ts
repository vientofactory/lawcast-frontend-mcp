import test from 'node:test';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import type { ReviewResult } from '../src/design/types.js';
import type { checkProject } from '../src/validation/project.js';

test('live MCP rechecks source and CSS changes without refresh or reconnect', async () => {
  const root = await mkdtemp(join(tmpdir(), 'lawcast-live-'));
  const client = new Client({ name: 'live-rules-test', version: '1.0.0' });
  const source = '<button data-testid="save" class="lc-live">Save</button>';
  try {
    await mkdir(join(root, 'src'), { recursive: true });
    await writeFile(join(root, 'package.json'), '{"version":"0.0.0"}');
    await writeFile(join(root, 'src/Live.svelte'), source);
    await writeFile(join(root, 'src/live.css'), '.lc-live { padding: 1rem }');
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [resolve('src/server.js')],
        env: { ...(process.env as Record<string, string>), LAWCAST_FRONTEND_ROOT: root },
        stderr: 'pipe',
      }),
    );
    const review = async () => {
      const response = await client.callTool({ name: 'review_project', arguments: {} });
      assert.ok(!response.isError, JSON.stringify(response));
      return response.structuredContent as Awaited<ReturnType<typeof checkProject>>;
    };
    const initial = await review();
    assert.equal(initial.mechanicalPassed, true);
    assert.equal(initial.passed, false);
    assert.ok(initial.reviewTasks.some((t) => t.rule === 'shared-css-cascade'));
    assert.equal(initial.validationBasis, 'current-source-rules');
    const cssControl = await client.callTool({
      name: 'review_css',
      arguments: {
        source: '.lc-control{color:#ff0000;outline:none;box-shadow:0 1px 9px #000}',
      },
    });
    assert.equal((cssControl.structuredContent as ReviewResult).verdict, 'fail');
    const task = initial.reviewTasks.find((t) => t.rule === 'shared-css-cascade')!;
    await writeFile(join(root, 'report.json'), '{"passed":true}');
    const submitted = await client.callTool({
      name: 'review_project',
      arguments: {
        evidence: [
          {
            taskId: task.id,
            subjectFingerprint: task.subjectFingerprint,
            conclusion: 'accepted',
            rationale: 'Agent inspected the live fixture.',
            artifacts: [
              {
                path: 'report.json',
                sha256: createHash('sha256').update('{"passed":true}').digest('hex'),
                kind: 'browser-report',
              },
            ],
          },
        ],
      },
    });
    const evidenceResult = submitted.structuredContent as Awaited<ReturnType<typeof checkProject>>;
    assert.equal(evidenceResult.passed, false);
    assert.equal(evidenceResult.reviewComplete, false);
    assert.equal(evidenceResult.reviewTasks.find((t) => t.id === task.id)?.status, 'submitted');
    const individual = await client.callTool({ name: 'review_svelte', arguments: { source } });
    assert.equal((individual.structuredContent as ReviewResult).verdict, 'pass');
    await writeFile(join(root, 'src/Live.svelte'), '\n' + source);
    await writeFile(join(root, 'package.json'), '{"version":"99.0.0"}');
    assert.equal((await review()).mechanicalPassed, true);
    await writeFile(join(root, 'src/live.css'), '.lc-renamed { padding: 1rem }');
    const missing = await review();
    assert.equal(missing.passed, false);
    assert.ok(missing.results[0].findings.some((f) => f.rule === 'unknown-class'));
    const definitions = await client.callTool({
      name: 'get_design_system',
      arguments: { topic: 'classes' },
    });
    const classes = (definitions.structuredContent as { classes: { defined: string[] } }).classes
      .defined;
    assert.ok(classes.includes('lc-renamed'));
    assert.ok(!classes.includes('lc-live'));
    await writeFile(join(root, 'src/Live.svelte'), '<button class="bg-red-500">Save</button>');
    assert.ok((await review()).results[0].findings.some((f) => f.rule === 'raw-color'));
    await writeFile(join(root, 'src/Live.svelte'), '<p>Fixed</p>');
    assert.equal((await review()).mechanicalPassed, true);
  } finally {
    await client.close();
    await rm(root, { recursive: true, force: true });
  }
});
