import type { Snapshot, Policy, DesignTopic } from './types.js';
import { readFile } from 'node:fs/promises';
export const snapshot: Snapshot = JSON.parse(
  await readFile(new URL('../../../design/snapshot.json', import.meta.url), 'utf8'),
);
export const policy: Policy = JSON.parse(
  await readFile(new URL('../../../design/policy.json', import.meta.url), 'utf8'),
);
export function getDesignSystem<T extends DesignTopic = 'all'>(
  topic: T = 'all' as T,
  context: Snapshot = snapshot,
) {
  const metadata = {
    frontendVersion: context.frontendVersion,
    commit: context.commit,
    fingerprint: context.fingerprint,
    validationStatus: 'reference-only',
    basis:
      context === snapshot
        ? 'Bundled reference only; not a validation baseline.'
        : 'Current frontend source inventory; rules do not require snapshot equality.',
    limitations:
      'Static checks are not visual/accessibility certification or commit authorization. Run the frontend npm run test:e2e:all gate on unchanged staged source; the tracked frontend pre-commit hook enforces it. MCP itself remains read-only.',
  };
  const sections = {
    tokens: context.tokens,
    classes: {
      defined: context.classes,
      observed: context.observedClasses,
      hooks: policy.classHooks,
      note: 'Observed names are diagnostic only and never authorize classes. Reuse defined CSS classes, component-local CSS or explicitly approved policy hooks.',
    },
    components: context.components,
    patterns: policy.principles,
    rules: { rules: policy.rules, manualChecks: policy.manualChecks },
  };
  return {
    metadata,
    ...(topic === 'all' ? sections : { [topic]: sections[topic as Exclude<DesignTopic, 'all'>] }),
  } as { metadata: typeof metadata } & (T extends 'all'
    ? typeof sections
    : Pick<typeof sections, Exclude<T, 'all'>>);
}
export function getComponent(name: string, context: Snapshot = snapshot) {
  const path = context.components.find(
    (path) => path === name || path.slice('src/lib/components/'.length) === name,
  );
  if (!path)
    throw new Error(
      'Unknown component. Use the exact relative name from get_design_system(components).',
    );
  return {
    path,
    ...context.sources[path],
    note: 'Reference source, not standalone code. Resolve its #lib/component dependencies in the frontend. Existing legacy exceptions are not permission to introduce new violations.',
  };
}

export function getStyleRules(query: string, context: Snapshot = snapshot) {
  const matches = context.cssRules.filter((rule) => rule.selector.includes(query));
  return {
    query,
    status: matches.length ? 'reference-only' : 'not-found',
    truncated: matches.length > 30,
    total: matches.length,
    rules: matches.slice(0, 30),
    fingerprint: context.fingerprint,
    note: 'Source order retained per file. layout.css is imported after app.css. This is not a computed cascade; inspect context, specificity and important.',
  };
}
