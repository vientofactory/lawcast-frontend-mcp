import { createHash } from 'node:crypto';
import type { AST, CompileError } from 'svelte/compiler';
import type { Finding, RuleId, ReviewResult, Snapshot } from '../design/types.js';
import { parse, compile } from 'svelte/compiler';
import postcss from 'postcss';
import { baseUtility, inspectUtilities, isEnabledButtonCursorUtility } from './utilities.js';
import { inspectCssDeclarations } from './css.js';
import { inspectSectionDividers } from './section-dividers.js';
import { snapshot, policy } from '../design/catalog.js';

export const MAX_SOURCE_LENGTH = 120_000;
function walk(root: unknown, visit: (node: AST.SvelteNode) => void) {
  const stack: unknown[] = [root];
  while (stack.length) {
    const node = stack.pop();
    if (!node || typeof node !== 'object') continue;
    if (Array.isArray(node)) {
      stack.push(...node);
      continue;
    }
    if ('type' in node && typeof node.type === 'string') visit(node as AST.SvelteNode);
    for (const [key, value] of Object.entries(node)) {
      if (key !== 'loc' && value && typeof value === 'object') stack.push(value);
    }
  }
}
function strings(value: unknown) {
  const result: string[] = [];
  walk(value, (node) => {
    if (node.type === 'Text') result.push(node.data);
    if (node.type === 'Literal' && typeof node.value === 'string') result.push(node.value);
    if (node.type === 'TemplateElement') result.push(node.value.cooked ?? node.value.raw);
  });
  return result.join(' ');
}
function isDynamic(value: unknown) {
  let dynamic = false;
  walk(value, (node) => {
    if (node.type === 'ExpressionTag') dynamic = true;
  });
  return dynamic;
}
export function reviewSvelte(
  source: string,
  filename = 'Component.svelte',
  context: Snapshot = snapshot,
): ReviewResult {
  if (typeof source !== 'string' || source.length > MAX_SOURCE_LENGTH)
    throw new Error(`Source must be a string of at most ${MAX_SOURCE_LENGTH} characters.`);
  const findings: Finding[] = [];
  const seen = new Set();
  const add = (rule: RuleId, message: string, offset = 0) => {
    const definition = policy.rules.find((item) => item.id === rule);
    if (!definition) throw new Error(`Unknown rule: ${rule}`);
    const line = source.slice(0, offset).split('\n').length;
    const key = `${rule}:${line}:${message}`;
    if (seen.has(key)) return;
    seen.add(key);
    findings.push({ rule, severity: definition.severity, line, message, fix: definition.fix });
  };
  let ast: AST.Root | undefined;
  try {
    ast = parse(source, { modern: true });
  } catch (caught) {
    const error = caught as CompileError & { reason?: string };
    add('svelte', `${error.code ?? 'parse'}: ${error.message}`, error.position?.[0] ?? 0);
  }
  if (ast) {
    if (
      !ast.instance &&
      !ast.module &&
      !ast.css &&
      !ast.fragment.nodes.some(
        (node) => node.type !== 'Comment' && (node.type !== 'Text' || node.data.trim().length > 0),
      )
    )
      add(
        'review-integrity',
        'No component source was supplied; empty/comment-only input is not UI validation.',
      );
    inspectSectionDividers(ast, source, add, context);
    const localClasses = new Set();
    const localTokens = new Set<string>();
    const collectTokens = (text: string, inline = false) => {
      try {
        const css = postcss.parse(inline ? `x{${text}}` : text);
        css.walkDecls((decl) => {
          if (decl.prop.startsWith('--lc-')) localTokens.add(decl.prop);
        });
      } catch {
        // The normal CSS inspection reports malformed declarations as findings.
      }
    };
    if (ast.css) collectTokens(source.slice(ast.css.content.start, ast.css.content.end));
    walk(ast.fragment, (node) => {
      if (!('attributes' in node)) return;
      for (const attr of node.attributes) {
        if (attr.type === 'StyleDirective' && attr.name.startsWith('--lc-'))
          localTokens.add(attr.name);
        if (attr.type === 'Attribute' && attr.name === 'style' && !isDynamic(attr.value))
          collectTokens(strings(attr.value), true);
      }
    });
    const checkCss = (text: string, offset: number, inline = false) => {
      try {
        const css = postcss.parse(inline ? `x{${text}}` : text);
        css.walkRules((rule) => {
          for (const match of rule.selector.matchAll(/\.(lc-[\w-]+)/g)) localClasses.add(match[1]);
        });
        inspectCssDeclarations(css, context, localTokens, (rule, message, cssOffset) =>
          add(rule, message, offset + Math.max(0, cssOffset - (inline ? 2 : 0))),
        );
      } catch (caught) {
        const error = caught as CompileError & { reason?: string };
        add('svelte', `CSS: ${error.reason ?? error.message}`, offset);
      }
    };
    if (ast.css) {
      checkCss(source.slice(ast.css.content.start, ast.css.content.end), ast.css.content.start);
      add(
        'custom-style',
        'Component-local CSS requires cascade, layout and theme review.',
        ast.css.start,
      );
    }
    const checkClasses = (text: string, offset: number) =>
      inspectUtilities(text, offset, context, localClasses, localTokens, add);
    const classesOf = (node: AST.SvelteNode) => {
      if (!('attributes' in node)) return '';
      return node.attributes
        .map((attr) => {
          if (attr.type === 'Attribute' && attr.name === 'class') return strings(attr.value);
          if (attr.type === 'ClassDirective') return `${attr.name} ${strings(attr.value)}`;
          return '';
        })
        .join(' ');
    };
    const checkListClasses = (node: AST.SvelteNode, title = true) => {
      const text = classesOf(node);
      for (const value of text.split(/\s+/).filter(Boolean)) {
        const utility = baseUtility(value);
        if (
          (title &&
            /^(?:lc-link|lc-card-list-link|lc-text-(?:accent|info|on-accent)|underline|decoration-.+)$/.test(
              utility,
            )) ||
          (/hover:|group-hover/.test(value) &&
            /^(?:text-|bg-|.*(?:translate|scale|rotate)-|underline)/.test(utility)) ||
          (title && /^text-[[(].*--lc-text-accent/.test(utility))
        )
          add(
            'list-interaction',
            `List destination/title overrides shared treatment: ${value}.`,
            'start' in node ? Number(node.start) : 0,
          );
      }
    };
    walk(ast.fragment, (node) => {
      if (node.type === 'HtmlTag')
        add(
          'dynamic-style',
          'Raw HTML requires content and design review.',
          'start' in node ? Number(node.start) : 0,
        );
      if (!('attributes' in node)) return;
      const classNames = classesOf(node).split(/\s+/);
      if (classNames.includes('lc-card-list-link'))
        add(
          'list-interaction',
          'Retired list link class lc-card-list-link.',
          'start' in node ? Number(node.start) : 0,
        );
      if (classNames.includes('lc-flat-list-row')) checkListClasses(node, false);
      if (classNames.includes('lc-list-link')) {
        checkListClasses(node);
        if ('fragment' in node) walk(node.fragment, (child) => checkListClasses(child, false));
        if (
          node.type !== 'RegularElement' ||
          node.name !== 'a' ||
          !node.attributes.some((attr) => 'name' in attr && attr.name === 'href')
        )
          add(
            'list-interaction',
            'List destinations must retain native anchor href semantics.',
            'start' in node ? Number(node.start) : 0,
          );
      }
      if (classNames.includes('lc-result-action-secondary')) checkListClasses(node);
      if (classNames.includes('lc-list-title')) {
        checkListClasses(node);
        if ('fragment' in node) walk(node.fragment, checkListClasses);
      }
      if (node.type === 'RegularElement' && ['div', 'span'].includes(node.name)) {
        const children = node.fragment.nodes.filter(
          (child) => child.type !== 'Comment' && !(child.type === 'Text' && !child.data.trim()),
        );
        if (
          children.length === 1 &&
          children[0].type === 'Component' &&
          children[0].name === 'FontAwesomeIcon' &&
          /\bbg-|\blc-chip-|\blc-icon-accent-|\brounded|\bp(?:x|y)?-\d/.test(classesOf(node))
        )
          add(
            'icon-backplate',
            'Decorative FontAwesome wrapper adds a background or padded tile.',
            'start' in node ? Number(node.start) : 0,
          );
      }
      if (node.type === 'SvelteElement')
        add('dynamic-style', 'Dynamic element requires runtime review.', node.start);
      for (const attr of node.attributes) {
        if (attr.type === 'SpreadAttribute')
          add(
            'dynamic-style',
            'Spread attributes may override classes, style or semantics.',
            attr.start,
          );
        if (!('name' in attr)) continue;
        if (attr.type === 'ClassDirective') checkClasses(attr.name, attr.start);
        if (
          (attr.type === 'Attribute' && attr.name === 'class') ||
          attr.type === 'ClassDirective'
        ) {
          checkClasses(strings(attr.value), attr.start);
          if (isDynamic(attr.value))
            add('dynamic-style', 'Dynamic class expression requires runtime review.', attr.start);
        }
        if (
          (attr.type === 'Attribute' && attr.name === 'style') ||
          attr.type === 'StyleDirective'
        ) {
          const text = strings(attr.value);
          if (!isDynamic(attr.value)) {
            checkCss(
              attr.type === 'StyleDirective' ? `${attr.name}:${text}` : text,
              attr.start,
              true,
            );
          }
          if (isDynamic(attr.value))
            add('dynamic-style', 'Dynamic style requires runtime review.', attr.start);
        }
      }
      if (node.type !== 'RegularElement') return;
      const attrs = new Map(
        node.attributes
          .filter((attr): attr is AST.Attribute => attr.type === 'Attribute')
          .map((attr) => [attr.name, attr]),
      );
      const buttonLike =
        node.name === 'button' ||
        node.name === 'summary' ||
        (node.name === 'input' &&
          /^(button|submit|reset|image)$/.test(strings(attrs.get('type')?.value))) ||
        /^(button|switch)$/.test(strings(attrs.get('role')?.value));
      const staticallyDisabled =
        (['button', 'input', 'select', 'textarea', 'fieldset', 'option', 'optgroup'].includes(
          node.name,
        ) &&
          attrs.has('disabled') &&
          !isDynamic(attrs.get('disabled')!.value)) ||
        strings(attrs.get('aria-disabled')?.value) === 'true';
      if (buttonLike && !staticallyDisabled) {
        for (const attr of node.attributes) {
          if (
            attr.type === 'Attribute' &&
            attr.name === 'style' &&
            /(?:^|;)\s*cursor\s*:\s*(?:auto|default|text)\b/i.test(strings(attr.value))
          )
            add('button-cursor', 'Inline button style suppresses the pointer cursor.', attr.start);
          if (
            attr.type === 'StyleDirective' &&
            attr.name === 'cursor' &&
            /^(?:auto|default|text)$/.test(strings(attr.value))
          )
            add(
              'button-cursor',
              'Button cursor directive suppresses the pointer cursor.',
              attr.start,
            );
        }
        for (const value of classesOf(node).split(/\s+/)) {
          if (isEnabledButtonCursorUtility(value))
            add('button-cursor', `Enabled button cursor override ${value}.`, node.start);
        }
      }
      if (attrs.has('data-loading-region') && !attrs.has('aria-busy'))
        add('async-loading', 'Marked loading regions require aria-busy.', node.start);
      if (attrs.has('data-loading-skeleton')) {
        if (strings(attrs.get('aria-hidden')?.value) !== 'true')
          add('async-loading', 'Skeleton placeholders must be aria-hidden="true".', node.start);
        const inspectSkeleton = (child: AST.SvelteNode) => {
          if (child.type !== 'RegularElement') return;
          const attributes = child.attributes.filter(
            (attr): attr is AST.Attribute => attr.type === 'Attribute',
          );
          if (
            ['button', 'a', 'input', 'select', 'textarea', 'summary'].includes(child.name) ||
            attributes.some(
              (attr) =>
                attr.name === 'tabindex' ||
                (attr.name === 'contenteditable' && strings(attr.value) !== 'false') ||
                (attr.name === 'role' &&
                  [
                    'status',
                    'alert',
                    'button',
                    'link',
                    'checkbox',
                    'radio',
                    'switch',
                    'textbox',
                    'combobox',
                    'listbox',
                    'menuitem',
                    'slider',
                    'spinbutton',
                    'tab',
                    'treeitem',
                  ].includes(strings(attr.value))),
            )
          )
            add(
              'async-loading',
              'Skeleton placeholders cannot contain controls or live regions.',
              child.start,
            );
          for (const value of classesOf(child).split(/\s+/)) {
            if (
              baseUtility(value).startsWith('animate-') &&
              baseUtility(value) !== 'animate-none' &&
              !value.split(':').includes('motion-safe')
            )
              add(
                'async-loading',
                'Skeleton animation utilities require motion-safe:.',
                child.start,
              );
          }
        };
        inspectSkeleton(node);
        walk(node.fragment, inspectSkeleton);
      }
      if (node.name === 'dialog' || strings(attrs.get('role')?.value) === 'dialog') {
        // Shared primitives own focus, cancellation and motion; callers must reuse them.
        const sharedPrimitive =
          (filename === 'src/lib/components/ModalShell.svelte' &&
            node.attributes.some(
              (attr) => attr.type === 'UseDirective' && attr.name === 'modalFocus',
            )) ||
          (filename === 'src/lib/components/FilterDialog.svelte' &&
            node.name === 'dialog' &&
            attrs.has('oncancel') &&
            attrs.has('onkeydown'));
        add(
          sharedPrimitive ? 'dynamic-style' : 'custom-modal',
          sharedPrimitive
            ? 'Shared modal primitive requires focus, cancellation and motion verification.'
            : 'Custom dialog detected.',
          node.start,
        );
      }
      if (
        ['button', 'a', 'input', 'select', 'textarea', 'summary', 'main', 'nav', 'form'].includes(
          node.name,
        ) &&
        !attrs.has('data-testid')
      )
        add('missing-testid', `<${node.name}> has no data-testid.`, node.start);
    });
    for (const script of [ast.instance, ast.module]) {
      if (!script) continue;
      walk(script.content, (node) => {
        if (
          (node.type === 'LabeledStatement' && node.label.name === '$') ||
          (node.type === 'ExportNamedDeclaration' &&
            node.declaration?.type === 'VariableDeclaration' &&
            node.declaration.kind === 'let')
        )
          add(
            'legacy-svelte',
            'Legacy reactive/props syntax detected.',
            'start' in node ? Number(node.start) : 0,
          );
      });
    }
    if (source.includes('svelte-ignore'))
      add(
        'custom-style',
        'Compiler suppression requires independent accessibility review.',
        source.indexOf('svelte-ignore'),
      );
    try {
      const result = compile(source, { filename, generate: 'server', modernAst: true });
      for (const warning of result.warnings)
        if (warning.code.startsWith('a11y_'))
          add('svelte', `${warning.code}: ${warning.message}`, warning.start?.character ?? 0);
    } catch (caught) {
      const error = caught as CompileError & { reason?: string };
      add('svelte', `${error.code ?? 'compile'}: ${error.message}`, error.position?.[0] ?? 0);
    }
  }
  findings.sort((a, b) => a.line - b.line || a.rule.localeCompare(b.rule));
  const errors = findings.filter((item) => item.severity === 'error').length;
  const reviews = findings.filter((item) => item.severity === 'review').length;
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
      'Static Svelte source checks only; pass does not certify rendered UX or all Tailwind/custom component behavior.',
  };
}
