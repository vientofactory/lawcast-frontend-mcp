import { createHash } from 'node:crypto';
import { readFile, realpath, stat } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import { z } from 'zod';
import type { Finding, ReviewResult } from '../design/types.js';

export const agentEvidenceSchema = z
  .object({
    taskId: z.string().regex(/^[a-f0-9]{64}$/),
    subjectFingerprint: z.string().regex(/^[a-f0-9]{64}$/),
    conclusion: z.enum(['accepted', 'needs-fix']),
    rationale: z.string().trim().min(1).max(4000),
    artifacts: z
      .array(
        z.object({
          path: z.string().min(1).max(1024),
          sha256: z.string().regex(/^[a-f0-9]{64}$/),
          kind: z.enum(['screenshot', 'browser-report', 'test-report']),
        }),
      )
      .min(1)
      .max(40),
  })
  .strict();
export const evidenceListSchema = z.array(agentEvidenceSchema).max(100);
export type AgentEvidence = z.infer<typeof agentEvidenceSchema>;
export interface ReviewTask {
  id: string;
  filename: string;
  rule: string;
  subjectFingerprint: string;
  lines: number[];
  requiredChecks: string[];
  status: 'inherited' | 'pending' | 'submitted';
  evidenceStatus: 'none' | 'valid-artifacts' | 'invalid';
  evidenceErrors: string[];
  assessment?: { conclusion: AgentEvidence['conclusion']; rationale: string };
}
export function findingIdentity(finding: Finding): string {
  const { rule, severity, message, fix, subject } = finding;
  return createHash('sha256')
    .update(JSON.stringify({ rule, severity, message, fix, subject }))
    .digest('hex');
}
export function createReviewTasks(
  result: ReviewResult,
  subjectFingerprint: string,
  inherited: boolean,
  changedSharedCss: boolean,
): ReviewTask[] {
  const groups = new Map<string, number[]>();
  for (const finding of result.findings.filter((f) => f.severity === 'review')) {
    groups.set(finding.rule, [...(groups.get(finding.rule) ?? []), finding.line]);
  }
  if (changedSharedCss) groups.set('shared-css-cascade', []);
  return [...groups].map(([rule, lines]) => ({
    id: createHash('sha256')
      .update(`${result.filename}:${rule}:${subjectFingerprint}`)
      .digest('hex'),
    filename: result.filename,
    rule,
    subjectFingerprint,
    lines,
    requiredChecks: [
      'light-dark',
      'phone-tablet-desktop',
      ...(/style|divider|css/.test(rule) ? ['responsive-matrix', 'cascade-and-overflow'] : []),
      ...(rule === 'dynamic-style'
        ? ['keyboard-focus', 'loading-empty-error', 'cancellation-and-motion']
        : []),
    ],
    status: inherited ? 'inherited' : 'pending',
    evidenceStatus: 'none',
    evidenceErrors: [],
  }));
}

/** Artifact integrity is observable; a submitted agent opinion is not independent approval. */
export async function attachEvidence(root: string, tasks: ReviewTask[], evidence: AgentEvidence[]) {
  const base = await realpath(root);
  const evidenceErrors: string[] = [];
  for (const submission of evidence) {
    const task = tasks.find((item) => item.id === submission.taskId);
    if (!task) {
      evidenceErrors.push(`Unknown or stale task: ${submission.taskId}`);
      continue;
    }
    if (task.assessment || task.evidenceStatus !== 'none') {
      evidenceErrors.push(`Duplicate task evidence: ${task.id}`);
      continue;
    }
    const errors: string[] = [];
    if (submission.subjectFingerprint !== task.subjectFingerprint)
      errors.push('Stale subject fingerprint.');
    if (!['accepted', 'needs-fix'].includes(submission.conclusion) || !submission.rationale?.trim())
      errors.push('A conclusion and rationale are required.');
    if (
      !Array.isArray(submission.artifacts) ||
      !submission.artifacts.length ||
      submission.artifacts.length > 40
    )
      errors.push('Supply 1–40 actual artifacts.');
    else
      for (const artifact of submission.artifacts) {
        try {
          if (isAbsolute(artifact.path) || artifact.path.split(/[\\/]/).includes('..'))
            throw new Error('Artifact path must be relative within the configured frontend root.');
          const path = await realpath(resolve(base, artifact.path));
          const inside = relative(base, path);
          if (inside.startsWith('..') || isAbsolute(inside))
            throw new Error('Artifact escaped the configured frontend root.');
          const bytes = await readFile(path);
          if (bytes.length > 20_000_000) throw new Error('Artifact exceeds 20MB.');
          if (createHash('sha256').update(bytes).digest('hex') !== artifact.sha256)
            throw new Error('Artifact hash mismatch.');
          if (artifact.kind === 'screenshot') {
            if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a')
              throw new Error('Screenshot must be a PNG.');
          } else if (artifact.kind === 'browser-report' || artifact.kind === 'test-report') {
            JSON.parse(bytes.toString('utf8'));
          } else throw new Error('Unknown artifact kind.');
        } catch (error) {
          errors.push(`${artifact.path}: ${(error as Error).message}`);
        }
      }
    task.evidenceErrors = errors;
    evidenceErrors.push(...errors.map((message) => `${task.id}: ${message}`));
    task.evidenceStatus = errors.length ? 'invalid' : 'valid-artifacts';
    if (!errors.length) {
      task.assessment = { conclusion: submission.conclusion, rationale: submission.rationale };
      // Evidence never changes an inherited approval or grants a new one.
      if (task.status !== 'inherited') task.status = 'submitted';
    }
  }
  return evidenceErrors;
}
