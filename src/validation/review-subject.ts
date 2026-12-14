import { createHash } from 'node:crypto';
import { parse } from 'svelte/compiler';
import postcss from 'postcss';

function cssTree(source: string): unknown {
  function normalize(node: postcss.AnyNode): unknown {
    if (node.type === 'comment') return undefined;
    if (node.type === 'decl') return ['decl', node.prop, node.value, Boolean(node.important)];
    return [
      node.type,
      'selector' in node ? node.selector : '',
      'name' in node ? node.name : '',
      'params' in node ? node.params : '',
      'nodes' in node ? node.nodes?.map(normalize).filter((v) => v !== undefined) : [],
    ];
  }
  return normalize(postcss.parse(source));
}

/** Fingerprint review-relevant syntax, not line positions, comments or formatting trivia. */
export function reviewSubject(source: string, filename: string): string {
  function normalize(value: unknown, textIsContent = false): unknown {
    if (Array.isArray(value))
      return value.map((item) => normalize(item, textIsContent)).filter((v) => v !== undefined);
    if (!value || typeof value !== 'object') return value;
    const node = value as Record<string, unknown>;
    if (node.type === 'Comment' || node.type === 'Line' || node.type === 'Block') return undefined;
    if (node.type === 'Text' && typeof node.data === 'string')
      return node.data.trim() || textIsContent ? { type: 'Text', data: node.data } : undefined;
    const result: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(node)) {
      if (
        ['start', 'end', 'loc', 'raw', 'comments', 'leadingComments', 'trailingComments'].includes(
          key,
        )
      )
        continue;
      if (key === 'css' && child && typeof child === 'object') {
        const css = child as { content: { start: number; end: number } };
        result.css = cssTree(source.slice(css.content.start, css.content.end));
      } else
        result[key] = normalize(
          child,
          textIsContent ||
            node.type === 'RegularElement' ||
            node.type === 'Component' ||
            node.type === 'SvelteElement',
        );
    }
    return result;
  }
  const syntax = filename.endsWith('.css')
    ? cssTree(source)
    : normalize(parse(source, { modern: true }));
  return createHash('sha256').update(JSON.stringify(syntax)).digest('hex');
}
