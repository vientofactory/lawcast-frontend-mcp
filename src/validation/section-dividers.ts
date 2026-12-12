import type { Snapshot } from '../design/types.js';
import type { AST } from 'svelte/compiler';
import postcss from 'postcss';
import { snapshot } from '../design/catalog.js';

type Value = boolean | null;
type Edge = 'top' | 'right' | 'bottom' | 'left';
type Declaration = { prop: string; value: string; important?: boolean };

/** Resolve only literal section borders; uncertain selectors/states require rendered review. */
export function inspectSectionDividers(
  ast: AST.Root,
  source: string,
  report: (rule: 'section-divider' | 'divider-review', message: string, offset: number) => void,
  context: Snapshot = snapshot,
) {
  const css = ast.css ? source.slice(ast.css.content.start, ast.css.content.end) : '';
  let parsed: postcss.Root;
  try {
    parsed = postcss.parse(css);
  } catch {
    return;
  }
  function visit(value: unknown) {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    const node = value as AST.RegularElement;
    if (node.type === 'RegularElement') inspect(node);
    for (const [key, child] of Object.entries(value)) if (key !== 'loc') visit(child);
  }
  function literal(node: AST.RegularElement, name: string): string | null {
    const attr = node.attributes.find(
      (item): item is AST.Attribute => item.type === 'Attribute' && item.name === name,
    );
    if (!attr) return '';
    if (!Array.isArray(attr.value) || attr.value.some((part) => part.type !== 'Text')) return null;
    return attr.value.map((part) => (part.type === 'Text' ? part.data : '')).join('');
  }
  function inspect(node: AST.RegularElement) {
    const classes = literal(node, 'class');
    if (node.name !== 'section' && !classes?.split(/\s+/).includes('lc-section')) return;
    const tokens = classes?.split(/\s+/) ?? [];
    const declarations: Declaration[] = [];
    let uncertain =
      classes === null ||
      node.attributes.some(
        (attr) => attr.type === 'SpreadAttribute' || attr.type === 'ClassDirective',
      );
    let hasBorderCandidate = node.attributes.some(
      (attr) => attr.type === 'ClassDirective' && /^border(?:-|$)/.test(attr.name),
    );
    const matches = (selector: string) =>
      selector === node.name ||
      (/^\.[\w-]+(?:\.[\w-]+)*$/.test(selector) &&
        selector
          .slice(1)
          .split('.')
          .every((name) => tokens.includes(name)));
    const specificities = new Set<number>();
    parsed.walkRules((rule) => {
      if (
        !rule.nodes.some(
          (decl) =>
            decl.type === 'decl' &&
            (decl.prop.startsWith('border') || decl.prop === 'writing-mode'),
        )
      )
        return;
      const selectors = rule.selector.split(',').map((selector) => selector.trim());
      if (!selectors.some(matches)) {
        if (
          selectors.some((selector) =>
            tokens.some((name) => name && selector.includes(`.${name}`)),
          ) &&
          rule.nodes.some(
            (decl) =>
              decl.type === 'decl' && /^(border|border-block|border-bottom)$/.test(decl.prop),
          )
        ) {
          uncertain = true;
          hasBorderCandidate = true;
        }
        return;
      }
      for (const selector of selectors.filter(matches))
        specificities.add((selector.match(/\./g) ?? []).length);
      if (specificities.size > 1) uncertain = true;
      let parent = rule.parent;
      while (parent && parent.type !== 'root') {
        if (parent.type === 'atrule') uncertain = true;
        parent = parent.parent;
      }
      rule.walkDecls((decl) => {
        if (decl.prop.startsWith('border') || decl.prop === 'writing-mode') {
          declarations.push(decl);
          if (decl.prop.startsWith('border')) hasBorderCandidate = true;
        }
      });
    });
    const borders = tokens.filter((token) => /^(?:[\w-]+:)*!?border(?:-|$)/.test(token));
    if (borders.length && declarations.length) uncertain = true;
    hasBorderCandidate ||= borders.length > 0;
    if (
      borders.filter((token) => /^border(?:-(?:t|r|b|l|x|y))?(?:-(?:\d+))?$/.test(token)).length > 1
    )
      uncertain = true;
    for (const token of borders) {
      // Tailwind's plain custom-property border shorthand sets color, not width.
      if (/^border-\(--[\w-]+\)$/.test(token)) continue;
      if (token.includes(':') || token.includes('!') || /[\[(]/.test(token)) {
        uncertain = true;
        continue;
      }
      const match = /^border(?:-(t|r|b|l|x|y))?(?:-(\d+))?$/.exec(token);
      if (!match) continue;
      const sides: Record<string, string> = {
        t: 'top',
        r: 'right',
        b: 'bottom',
        l: 'left',
        x: 'inline',
        y: 'block',
      };
      declarations.push({
        prop: `border${match[1] ? `-${sides[match[1]]}` : ''}`,
        value: `${match[2] ?? 1}px solid`,
      });
    }
    const inline = literal(node, 'style');
    if (inline === null) uncertain = true;
    else if (inline) {
      try {
        postcss.parse(`x{${inline}}`).walkDecls((decl) => {
          declarations.push(decl);
          if (decl.prop.startsWith('border')) hasBorderCandidate = true;
        });
      } catch {
        uncertain = true;
      }
    }
    for (const attr of node.attributes) {
      if (attr.type !== 'StyleDirective' || !attr.name.startsWith('border')) continue;
      hasBorderCandidate = true;
      if (Array.isArray(attr.value) && attr.value.every((part) => part.type === 'Text'))
        declarations.push({
          prop: attr.name,
          value: attr.value.map((part) => (part.type === 'Text' ? part.data : '')).join(''),
          important: attr.modifiers.includes('important'),
        });
      else uncertain = true;
    }
    if (!hasBorderCandidate) return;
    const edges = Object.fromEntries(
      ['top', 'right', 'bottom', 'left'].map((edge) => [
        edge,
        { width: true, style: false, color: true },
      ]),
    ) as Record<Edge, Record<'width' | 'style' | 'color', Value>>;
    const priorities = new Map<string, boolean>();
    const set = (
      edge: Edge,
      field: 'width' | 'style' | 'color',
      value: Value,
      important = false,
    ) => {
      const key = `${edge}.${field}`;
      if (priorities.get(key) && !important) return;
      edges[edge][field] = value;
      priorities.set(key, important);
    };
    for (const decl of declarations) {
      if (decl.prop === 'writing-mode') {
        if (!/^horizontal-tb$/.test(decl.value)) uncertain = true;
        continue;
      }
      const match =
        /^border(?:-(top|right|bottom|left|block|inline|block-start|block-end|inline-start|inline-end))?(?:-(width|style|color))?$/.exec(
          decl.prop,
        );
      if (!match) {
        if (decl.prop.startsWith('border') && !/radius/.test(decl.prop)) uncertain = true;
        continue;
      }
      const sides: Record<string, Edge[]> = {
        top: ['top'],
        right: ['right'],
        bottom: ['bottom'],
        left: ['left'],
        block: ['top', 'bottom'],
        inline: ['left', 'right'],
        'block-start': ['top'],
        'block-end': ['bottom'],
        'inline-start': ['left'],
        'inline-end': ['right'],
      };
      const selected = sides[match[1]] ?? ['top', 'right', 'bottom', 'left'];
      const field = match[2];
      if (field && !match[1] && decl.value.trim().split(/\s+/).length > 1) {
        uncertain = true;
        continue;
      }
      const width: Value = /^(?:0(?:[a-z%]+)?)(?:\s|$)|^(?:none|hidden)$/.test(decl.value)
        ? false
        : /(?:^|\s)(?:\d*\.?[1-9]\d*(?:\.\d+)?(?:px|rem|em)|thin|medium|thick)(?:\s|$)/.test(
              decl.value,
            )
          ? true
          : field === 'width' || /\b(?:inherit|unset|revert)\b|(?:var|env|calc)\(/.test(decl.value)
            ? null
            : /\b(?:solid|dashed|dotted|double)\b/.test(decl.value)
              ? true
              : null;
      const style: Value = /^(?:none|hidden|0(?:px)?)$/.test(decl.value)
        ? false
        : /\b(?:solid|dashed|dotted|double|groove|ridge|inset|outset)\b/.test(decl.value)
          ? true
          : field === 'style' || /\b(?:inherit|unset|revert)\b|(?:var|env|calc)\(/.test(decl.value)
            ? null
            : false;
      for (const edge of selected) {
        if (!field || field === 'width') set(edge, 'width', width, decl.important);
        if (!field || field === 'style') set(edge, 'style', style, decl.important);
        if (!field || field === 'color')
          set(edge, 'color', !/\btransparent\b/.test(decl.value), decl.important);
      }
    }
    const visible = (edge: Edge): Value =>
      Object.values(edges[edge]).includes(false)
        ? false
        : Object.values(edges[edge]).includes(null)
          ? null
          : true;
    // A source-backed shared frame may supply the sides omitted by local declarations.
    if (
      !uncertain &&
      visible('bottom') &&
      !(visible('top') && visible('left') && visible('right'))
    ) {
      uncertain = context.cssRules.some(
        (rule) =>
          rule.path.endsWith('.css') &&
          [...rule.selector.matchAll(/\.([\w-]+)/g)].some((match) => tokens.includes(match[1])) &&
          rule.declarations.some(
            (decl) =>
              /^(?:border(?:-width)?|border-(?:inline(?:-start|-end)?|left|right)(?:-width)?)$/.test(
                decl.property,
              ) && !/^(?:0(?:[a-z%]+)?|none)(?:\s|$)/.test(decl.value),
          ),
      );
    }
    if (
      uncertain ||
      visible('bottom') === null ||
      (visible('bottom') &&
        (visible('top') === null || visible('left') === null || visible('right') === null))
    ) {
      report(
        'divider-review',
        'Section divider depends on conditional CSS, dynamic values or an unresolved cascade; run get_layout_audit and inspect whole-page screenshots.',
        node.start,
      );
    } else if (visible('bottom') && !(visible('top') && visible('left') && visible('right'))) {
      report(
        'section-divider',
        'Open section owns a trailing divider; adjacent sections must share one top-owned boundary, not separate bottom/top rules.',
        node.start,
      );
    }
  }
  visit(ast.fragment);
}
