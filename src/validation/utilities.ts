import type { RuleId, Snapshot } from '../design/types.js';
import { policy } from '../design/catalog.js';

export function baseUtility(value: string) {
  let depth = 0;
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    if (value[i] === '[' || value[i] === '(') depth++;
    if (value[i] === ']' || value[i] === ')') depth--;
    if (value[i] === ':' && depth === 0) start = i + 1;
  }
  return value.slice(start).replace(/^!|!$/g, '');
}

export function isEnabledButtonCursorUtility(value: string): boolean {
  return (
    /^cursor-(auto|default|text)$/.test(baseUtility(value)) &&
    !/(?:^|:)disabled:|aria-disabled:/.test(value)
  );
}
export function inspectUtilities(
  text: string,
  offset: number,
  context: Snapshot,
  localClasses: Set<unknown>,
  localTokens: Set<string>,
  add: (rule: RuleId, message: string, offset: number) => void,
) {
  for (const value of text.split(/\s+/).filter(Boolean)) {
    const utility = baseUtility(value);
    const hook = Object.hasOwn(policy.classHooks, utility) ? policy.classHooks[utility] : undefined;
    const approvedHook =
      typeof hook?.reason === 'string' &&
      hook.reason.trim().length > 0 &&
      Array.isArray(hook.evidence) &&
      hook.evidence.length > 0 &&
      hook.evidence.every(
        (reference) => typeof reference === 'string' && reference.trim().length > 0,
      );
    if (
      utility.startsWith('lc-') &&
      !context.classes.includes(utility) &&
      !approvedHook &&
      !localClasses.has(utility)
    )
      add('unknown-class', `Unknown class ${utility}.`, offset);
    if (
      /^(?:(?:text|bg|border|ring|outline|fill|stroke|decoration|from|via|to)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(?:-|\/|$)|(?:text|bg|border|ring|outline|fill|stroke)-(?:white|black)(?:\/|$))/.test(
        utility,
      ) ||
      /#[\da-f]{3,8}\b|(?:rgb|hsl|oklch)\(/i.test(utility)
    )
      add('raw-color', `Hard-coded palette utility ${value}.`, offset);
    if (
      /^(?:(?:shadow|drop-shadow|backdrop-blur|blur)(?:-|$)|(?:bg-)?(?:gradient|linear|radial|conic)-)/.test(
        utility,
      ) &&
      !/^(shadow|drop-shadow|backdrop-blur|blur)-none$/.test(utility)
    )
      add('decoration', `Decorative utility ${value}.`, offset);
    if (/^outline-(?:none|hidden|0)$/.test(utility))
      add('focus-hidden', `Focus-suppressing utility ${value}.`, offset);
    if (/^text-(?:xs|\[(?:[0-9]|1[0-3])px\])$/.test(utility))
      add('custom-style', `Small text utility ${value} needs readability review.`, offset);
    if (utility.includes('[') && !utility.includes('var(--lc-'))
      add('custom-style', `Arbitrary utility ${value} needs review.`, offset);
    for (const match of utility.matchAll(/(?:var\(\s*|\((?:[\w-]+:)?)(--lc-[\w-]+)/g))
      if (!Object.hasOwn(context.tokens, match[1]) && !localTokens.has(match[1]))
        add('unknown-token', `Unknown token ${match[1]}.`, offset);
  }
}
