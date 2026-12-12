import { createHash } from 'node:crypto';
import { z } from 'zod';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createSnapshot } from '../design/snapshot.js';
import { reviewSvelte } from './svelte.js';
import type { Finding, ReviewResult } from '../design/types.js';
import { reviewCss } from './css.js';
import { reviewSubject } from './review-subject.js';
import {
  createReviewTasks,
  attachEvidence,
  findingIdentity,
  evidenceListSchema,
  type AgentEvidence,
  type ReviewTask,
} from './review-tasks.js';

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
  await readFile(new URL('../../../design/review-allowances.json', import.meta.url), 'utf8'),
);
const subjectHash = z.string().regex(/^[a-f0-9]{64}$/);
const trustedSubjects = z
  .object({
    schemaVersion: z.literal(1),
    files: z.record(
      z.string(),
      z.union([
        subjectHash,
        z
          .array(subjectHash)
          .min(1)
          .refine((subjects) => new Set(subjects).size === subjects.length, {
            message: 'Duplicate reviewed subjects are not allowed.',
          }),
      ]),
    ),
  })
  .parse(
    JSON.parse(
      await readFile(new URL('../../../design/review-subjects.json', import.meta.url), 'utf8'),
    ),
  );
const cssDebt: { schemaVersion: number; files: Record<string, Record<string, number>> } =
  JSON.parse(await readFile(new URL('../../../design/css-debt.json', import.meta.url), 'utf8'));
// Diagnostic identity/counts prevent additions; semantic subjects prevent stale review reuse.
function consumeFindings(
  approved: Finding[] | Record<string, number>,
  current: Finding[],
): boolean[] {
  const counts = new Map<string, number>();
  if (Array.isArray(approved))
    for (const f of approved) {
      const id = findingIdentity(f);
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  else for (const [id, count] of Object.entries(approved)) counts.set(id, count);
  return current.map((f) => {
    const id = findingIdentity(f),
      remaining = counts.get(id) ?? 0;
    counts.set(id, remaining - 1);
    return remaining > 0;
  });
}
export async function checkProject(
  directory: string,
  baseline: ReviewBaseline,
  evidence: AgentEvidence[] = [],
) {
  if (baseline.schemaVersion !== 1 || !baseline.files || typeof baseline.files !== 'object')
    throw new Error('Invalid design review baseline.');
  const current = await createSnapshot(resolve(directory), { referenceHelpers: false });
  const results: (ReviewResult & {
    allowed: boolean;
    subjectFingerprint: string;
    legacyDebt: Finding[];
    activeFindings: Finding[];
  })[] = [];
  const reviewTasks: ReviewTask[] = [];
  const used = new Set<string>();
  for (const [filename, entry] of Object.entries(current.sources)) {
    const sharedCss = filename.endsWith('.css');
    if (!sharedCss && !filename.endsWith('.svelte')) continue;
    const result = sharedCss
      ? reviewCss(entry.source, filename, current)
      : reviewSvelte(entry.source, filename, current);
    let subjectFingerprint: string;
    try {
      subjectFingerprint = reviewSubject(entry.source, filename);
    } catch {
      subjectFingerprint = entry.sha256;
    }
    const approvedSubjects = Object.hasOwn(trustedSubjects.files, filename)
      ? trustedSubjects.files[filename]
      : [];
    const sameSubject = (
      typeof approvedSubjects === 'string' ? [approvedSubjects] : approvedSubjects
    ).includes(subjectFingerprint);
    const allowance = Object.hasOwn(baseline.files, filename)
      ? baseline.files[filename]
      : undefined;
    const authenticated = Boolean(
      allowance &&
      Object.hasOwn(trustedBaseline.files, filename) &&
      trustedBaseline.files[filename] ===
        createHash('sha256')
          .update(JSON.stringify({ sha256: allowance.sha256, findings: allowance.findings }))
          .digest('hex') &&
      allowance.reason?.trim() &&
      allowance.evidence?.trim(),
    );
    const covered = sharedCss
      ? consumeFindings(
          Object.hasOwn(cssDebt.files, filename) ? cssDebt.files[filename] : {},
          result.findings,
        )
      : consumeFindings(authenticated && sameSubject ? allowance!.findings : [], result.findings);
    const legacyDebt = result.findings.filter((f, i) => covered[i] && f.rule !== 'section-divider');
    const activeFindings = result.findings.filter(
      (f, i) => !covered[i] || f.rule === 'section-divider',
    );
    const allowed = !activeFindings.length && sameSubject && (sharedCss || authenticated);
    if (allowed && !sharedCss) used.add(filename);
    const inheritedReview = allowed;
    reviewTasks.push(
      ...createReviewTasks(result, subjectFingerprint, inheritedReview, sharedCss && !sameSubject),
    );
    results.push({ ...result, allowed, subjectFingerprint, legacyDebt, activeFindings });
  }
  if (!results.length) throw new Error('No Svelte or CSS files selected.');
  const evidenceErrors = await attachEvidence(
    directory,
    reviewTasks,
    evidenceListSchema.parse(evidence),
  );
  const mechanicalPassed = results.every(
    (r) => !r.activeFindings.some((f) => f.severity === 'error'),
  );
  const pendingTasks = reviewTasks.filter((t) => t.status !== 'inherited');
  const reviewComplete = !pendingTasks.length;
  return {
    inventory: {
      svelteFiles: results.filter((r) => r.filename.endsWith('.svelte')).length,
      cssFiles: results.filter((r) => r.filename.endsWith('.css')).length,
      byRule: Object.fromEntries(
        [...new Set(results.flatMap((r) => r.findings.map((f) => f.rule)))].sort().map((rule) => [
          rule,
          {
            total: results.reduce(
              (n, r) => n + r.findings.filter((f) => f.rule === rule).length,
              0,
            ),
            active: results.reduce(
              (n, r) => n + r.activeFindings.filter((f) => f.rule === rule).length,
              0,
            ),
            legacy: results.reduce(
              (n, r) => n + r.legacyDebt.filter((f) => f.rule === rule).length,
              0,
            ),
          },
        ]),
      ),
    },
    validationBasis: 'current-source-rules' as const,
    fingerprint: current.fingerprint,
    results,
    reviewTasks,
    evidenceErrors,
    unusedAllowances: Object.keys(baseline.files).filter((filename) => !used.has(filename)),
    mechanicalPassed,
    reviewComplete,
    pendingReviewCount: pendingTasks.length,
    legacyDebtCount: results.reduce((n, r) => n + r.legacyDebt.length, 0),
    approvalStatus: reviewComplete
      ? ('inherited-reviews-only' as const)
      : ('independent-review-required' as const),
    passed: mechanicalPassed && reviewComplete && !evidenceErrors.length,
    scope:
      'Static gate plus inherited review subjects. Evidence attachment verifies files, not runner provenance, visual quality or commit authorization. New agent assessments require independent approval.',
  };
}
export async function readBaseline(path: string): Promise<ReviewBaseline> {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { schemaVersion: 1, files: {} };
    throw error;
  }
}
