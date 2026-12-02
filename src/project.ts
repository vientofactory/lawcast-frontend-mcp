import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { snapshot } from './design.js';
import { createSnapshot } from './snapshot.js';
import { reviewSvelte } from './review.js';
import type { Finding } from './types.js';

export interface ReviewAllowance {
  sha256: string;
  findings: Finding[];
  reason: string;
  evidence: string;
}
export interface ReviewBaseline {
  schemaVersion: 1;
  files: Record<string, ReviewAllowance>;
}
const trustedBaseline: { schemaVersion: 1; files: Record<string, string> } = JSON.parse(
  await readFile(new URL('../../design/review-allowances.json', import.meta.url), 'utf8'),
);
export async function checkProject(directory: string, baseline: ReviewBaseline) {
  if (baseline.schemaVersion !== 1 || !baseline.files || typeof baseline.files !== 'object')
    throw new Error('Invalid design review baseline.');
  const current = await createSnapshot(resolve(directory));
  if (
    current.fingerprint !== snapshot.fingerprint ||
    current.frontendVersion !== snapshot.frontendVersion
  )
    throw new Error('Stale design snapshot: regenerate and review the bundled frontend snapshot.');
  const results = [];
  const used = new Set<string>();
  for (const [filename, entry] of Object.entries(current.sources)) {
    if (!filename.endsWith('.svelte')) continue;
    const result = reviewSvelte(entry.source, filename);
    const allowance = Object.hasOwn(baseline.files, filename)
      ? baseline.files[filename]
      : undefined;
    const allowed = Boolean(
      !result.findings.some(
        (finding) => finding.rule === 'section-divider' && finding.severity === 'error',
      ) &&
      allowance &&
      Object.hasOwn(trustedBaseline.files, filename) &&
      trustedBaseline.files[filename] ===
        createHash('sha256')
          .update(JSON.stringify({ sha256: entry.sha256, findings: result.findings }))
          .digest('hex') &&
      allowance.sha256 === entry.sha256 &&
      typeof allowance.reason === 'string' &&
      allowance.reason.trim().length &&
      typeof allowance.evidence === 'string' &&
      allowance.evidence.trim().length &&
      JSON.stringify(allowance.findings) === JSON.stringify(result.findings),
    );
    if (allowed) used.add(filename);
    results.push({ ...result, allowed });
  }
  const unusedAllowances = Object.keys(baseline.files).filter((filename) => !used.has(filename));
  return {
    fingerprint: current.fingerprint,
    results,
    unusedAllowances,
    passed:
      !unusedAllowances.length &&
      results.every((result) => result.verdict === 'pass' || result.allowed),
  };
}
export async function readBaseline(path: string): Promise<ReviewBaseline> {
  return JSON.parse(await readFile(path, 'utf8'));
}
