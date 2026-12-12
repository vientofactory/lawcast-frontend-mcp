import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFile } from 'node:fs/promises';
import type { checkProject } from '../src/validation/project.js';
import type { ReviewResult } from '../src/design/types.js';

const [directory, report] = process.argv.slice(2);
if (!directory || !report) throw new Error('Usage: verify-frontend FRONTEND REPORT.json');
const client = new Client({ name: 'frontend-workspace-verification', version: '1.0.0' });
try {
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [fileURLToPath(new URL('../src/entrypoints/server.js', import.meta.url))],
      env: {
        ...(process.env as Record<string, string>),
        LAWCAST_FRONTEND_ROOT: resolve(directory),
      },
      stderr: 'pipe',
    }),
  );
  const tools = await client.listTools();
  const rules = await client.callTool({ name: 'get_design_system', arguments: { topic: 'rules' } });
  const component = await client.callTool({
    name: 'get_component',
    arguments: { name: 'ModalShell.svelte' },
  });
  const project = await client.callTool({ name: 'review_project', arguments: {} });
  const control = await client.callTool({
    name: 'review_svelte',
    arguments: {
      source: '<button class="bg-red-500">Save</button>',
      filename: 'NegativeControl.svelte',
    },
  });
  const cssControl = await client.callTool({
    name: 'review_css',
    arguments: { source: '.lc-control{color:#ff0000;outline:none;box-shadow:0 1px 9px #000}' },
  });
  if ([rules, component, project, control, cssControl].some((r) => r.isError))
    throw new Error('MCP tool error');
  const result = project.structuredContent as Awaited<ReturnType<typeof checkProject>>;
  const negative = control.structuredContent as ReviewResult;
  const summary = {
    server: client.getServerVersion(),
    frontend: resolve(directory),
    tools: tools.tools.map((t) => t.name),
    basis: result.validationBasis,
    fingerprint: result.fingerprint,
    files: result.results.length,
    svelteFiles: result.results.filter((r) => r.filename.endsWith('.svelte')).length,
    cssFiles: result.results.filter((r) => r.filename.endsWith('.css')).length,
    mechanicalPassed: result.mechanicalPassed,
    reviewComplete: result.reviewComplete,
    pendingReviews: result.pendingReviewCount,
    legacyDebtCount: result.legacyDebtCount,
    activeErrors: result.results.reduce(
      (n, r) => n + r.activeFindings.filter((f) => f.severity === 'error').length,
      0,
    ),
    errors: result.results.reduce((n, r) => n + r.errors, 0),
    reviews: result.results.reduce((n, r) => n + r.reviews, 0),
    allowedFiles: result.results.filter((r) => r.allowed).length,
    unapproved: result.results
      .filter((r) => r.verdict !== 'pass' && !r.allowed)
      .map((r) => r.filename),
    passed: result.passed,
    negativeControl: negative.verdict,
    cssNegativeControl: (cssControl.structuredContent as ReviewResult).verdict,
  };
  await writeFile(
    resolve(report),
    JSON.stringify({ summary, rules, component, project, control, cssControl }, null, 2) + '\n',
  );
  console.log(JSON.stringify(summary, null, 2));
  process.exitCode =
    result.passed &&
    negative.verdict === 'fail' &&
    (cssControl.structuredContent as ReviewResult).verdict === 'fail'
      ? 0
      : 1;
} finally {
  await client.close();
}
