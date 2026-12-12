import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';
import { inspectUtilities, isEnabledButtonCursorUtility } from './utilities.js';
import { createHash } from 'node:crypto';
import type { Snapshot, RuleId, ReviewResult, Finding } from '../design/types.js';
import { snapshot, policy } from '../design/catalog.js';

function targetsEnabledButton(nodes: selectorParser.Node[]): boolean {
  // Expand selector alternatives before testing state on each compound, not its ancestors.
  const alternative = nodes.findIndex(
    (node) => node.type === 'pseudo' && [':is', ':where'].includes(node.value.toLowerCase()),
  );
  if (alternative !== -1) {
    const pseudo = nodes[alternative] as selectorParser.Pseudo;
    return pseudo.nodes.some((selector) =>
      targetsEnabledButton([
        ...nodes.slice(0, alternative),
        ...selector.nodes,
        ...nodes.slice(alternative + 1),
      ]),
    );
  }
  const compounds: selectorParser.Node[][] = [[]];
  const combinators: string[] = [];
  for (const node of nodes) {
    if (node.type === 'combinator') {
      combinators.push(node.value.trim());
      compounds.push([]);
    } else compounds.at(-1)!.push(node);
  }
  return compounds.some((compound, index) => {
    // A sibling is not inside this compound, but earlier button ancestors still apply.
    if (index < combinators.length && !['', '>'].includes(combinators[index])) return false;
    const tag = (name: string) =>
      compound.some((node) => node.type === 'tag' && node.value.toLowerCase() === name);
    const attribute = (name: string, values: string[]) =>
      compound.some(
        (node) =>
          node.type === 'attribute' &&
          node.attribute.toLowerCase() === name &&
          node.operator === '=' &&
          values.includes(node.value?.toLowerCase() ?? ''),
      );
    const buttonLike =
      tag('button') ||
      tag('summary') ||
      (tag('input') && attribute('type', ['button', 'submit', 'reset', 'image'])) ||
      attribute('role', ['button', 'switch']);
    const disabled =
      attribute('aria-disabled', ['true']) ||
      compound.some(
        (node) =>
          (node.type === 'attribute' &&
            node.attribute.toLowerCase() === 'disabled' &&
            (tag('button') || tag('input'))) ||
          (node.type === 'pseudo' &&
            (node.value.toLowerCase() === ':disabled' ||
              (node.value.toLowerCase() === ':not' &&
                (tag('button') || tag('input')) &&
                node.nodes.some(
                  (selector) =>
                    selector.nodes.length === 1 &&
                    selector.nodes[0].type === 'pseudo' &&
                    selector.nodes[0].value.toLowerCase() === ':enabled',
                )))),
      );
    return buttonLike && !disabled;
  });
}

function targetsEnabledButtonRule(parent: postcss.Container | undefined): boolean {
  return (
    parent?.type === 'rule' &&
    selectorParser()
      .astSync((parent as postcss.Rule).selector)
      .nodes.some((selector) => targetsEnabledButton(selector.nodes))
  );
}

function isSemanticColorMix(value: string): boolean {
  if (!value.startsWith('color-mix(') || !value.endsWith(')')) return false;
  const parts = postcss.list.comma(value.slice(10, -1));
  return (
    parts.length === 3 &&
    /^in (?:srgb|srgb-linear|oklab|oklch|lab|lch|hsl|hwb)$/.test(parts[0]) &&
    parts
      .slice(1)
      .every((part) =>
        /^(?:var\(--lc-[\w-]+\)|transparent|currentColor)(?:\s+\d+(?:\.\d+)?%)?$/.test(part),
      )
  );
}

export function inspectCssDeclarations(
  css: postcss.Root,
  context: Snapshot,
  localTokens: Set<string>,
  add: (rule: RuleId, message: string, offset: number, subject?: string) => void,
) {
  css.walkAtRules('apply', (rule) => {
    inspectUtilities(
      rule.params,
      rule.source?.start?.offset ?? 0,
      context,
      new Set(),
      localTokens,
      add,
    );
    if (targetsEnabledButtonRule(rule.parent))
      for (const utility of rule.params.split(/\s+/))
        if (isEnabledButtonCursorUtility(utility))
          add(
            'button-cursor',
            `Button selector suppresses pointer cursor with @apply ${utility}.`,
            rule.source?.start?.offset ?? 0,
          );
  });
  css.walkDecls((decl) => {
    const offset = decl.source?.start?.offset ?? 0;
    const ancestry: string[] = [];
    for (let node = decl.parent; node && node.type !== 'root'; node = node.parent) {
      if (node.type === 'rule') ancestry.unshift(`rule:${node.selector}`);
      if (node.type === 'atrule') ancestry.unshift(`at:${node.name}:${node.params}`);
    }
    const subject = createHash('sha256')
      .update(JSON.stringify([ancestry, decl.prop, decl.value, Boolean(decl.important)]))
      .digest('hex');
    const report = (rule: RuleId, message: string, position: number) =>
      add(rule, message, position, subject);
    if (decl.prop.toLowerCase() === 'cursor' && /^(auto|default|text)$/i.test(decl.value)) {
      if (targetsEnabledButtonRule(decl.parent))
        report(
          'button-cursor',
          `Button selector suppresses pointer cursor: ${decl.value}.`,
          offset,
        );
    }
    if (!decl.prop.startsWith('--lc-')) {
      if (/#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\(/i.test(decl.value))
        report('raw-color', `Hard-coded color in ${decl.prop}: ${decl.value}`, offset);
      else if (
        /^(?:color|background(?:-color)?|(?:border|outline)(?:-(?:top|right|bottom|left))?-color|fill|stroke)$/.test(
          decl.prop,
        ) &&
        !/^(?:var\(--lc-[\w-]+\)|transparent|currentColor|inherit|initial|unset|none|revert)$/i.test(
          decl.value,
        ) &&
        !isSemanticColorMix(decl.value)
      )
        report('raw-color', `Non-semantic ${decl.prop}: ${decl.value}`, offset);
      if (
        /(?:gradient|blur)\(/i.test(decl.value) ||
        (/^(?:box-shadow|text-shadow)$/.test(decl.prop) && decl.value !== 'none')
      )
        report('decoration', `Decorative ${decl.prop}: ${decl.value}`, offset);
      if (
        (decl.prop === 'outline' ||
          decl.prop === 'outline-style' ||
          decl.prop === 'outline-width') &&
        /^(none|0(?:px)?)$/.test(decl.value)
      )
        report('focus-hidden', 'Focus outline suppressed.', offset);
    }
    for (const match of decl.value.matchAll(/var\(\s*(--lc-[\w-]+)/g))
      if (!Object.hasOwn(context.tokens, match[1]) && !localTokens.has(match[1]))
        report('unknown-token', `Unknown token ${match[1]}.`, offset);
    if (decl.prop.startsWith('--lc-'))
      report('custom-style', `Token declaration ${decl.prop} needs design-owner review.`, offset);
  });
}

export function reviewCss(
  source: string,
  filename = 'styles.css',
  context: Snapshot = snapshot,
): ReviewResult {
  const findings: Finding[] = [];
  const add = (rule: RuleId, message: string, offset = 0, subject?: string) => {
    const definition = policy.rules.find((item) => item.id === rule)!;
    findings.push({
      rule,
      severity: definition.severity,
      line: source.slice(0, offset).split('\n').length,
      message,
      fix: definition.fix,
      ...(subject ? { subject } : {}),
    });
  };
  try {
    const css = postcss.parse(source, { from: filename });
    const localTokens = new Set<string>();
    css.walkDecls((decl) => {
      if (decl.prop.startsWith('--lc-')) localTokens.add(decl.prop);
    });
    inspectCssDeclarations(css, context, localTokens, add);
  } catch (error) {
    add('svelte', `CSS: ${(error as Error).message}`);
  }
  const errors = findings.filter((f) => f.severity === 'error').length;
  const reviews = findings.length - errors;
  return {
    filename,
    sourceSha256: createHash('sha256').update(source).digest('hex'),
    validationStatus: 'static-only',
    completeSourceVerified: false,
    verdict: errors ? 'fail' : reviews ? 'review' : 'pass',
    errors,
    reviews,
    findings,
    fingerprint: context.fingerprint,
    manualChecks: policy.manualChecks,
    scope:
      'Static shared CSS declaration checks; computed cascade and interaction require browser review.',
  };
}
