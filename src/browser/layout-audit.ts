export interface DividerRule {
  selector: string;
  edge: string;
  x: number;
  right: number;
  y: number;
  width: number;
  text: string;
  color: string;
  style: string;
}

// Run inside the page: closed controls, outlined panels and intervening text are not duplicate rules.
export function auditRenderedLayout() {
  const viewport = { width: innerWidth, height: innerHeight };
  const theme = document.documentElement.dataset.theme ?? 'unknown';
  const main = document.querySelector('main');
  if (!main)
    return {
      viewport,
      theme,
      issues: ['missing-main'],
      rules: [],
      pairs: [],
      overflow: false,
      hasContent: false,
      passed: false,
      scope: 'Missing main region; no rendered layout was audited.',
    };
  const rules: DividerRule[] = [];
  const selector = (e: Element) =>
    e.getAttribute('data-testid')
      ? `[data-testid="${e.getAttribute('data-testid')}"]`
      : e.tagName.toLowerCase() + '.' + [...e.classList].join('.');
  const range = document.createRange();
  const textRects: { x: number; right: number; y: number; bottom: number }[] = [];
  const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      n.textContent?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
  });
  while (walker.nextNode()) {
    const node = walker.currentNode,
      el = node.parentElement;
    if (
      !el ||
      !el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ||
      el.closest('script,style,[aria-hidden="true"],.sr-only')
    )
      continue;
    range.selectNodeContents(node);
    for (const r of range.getClientRects())
      if (r.width > 2 && r.height > 2)
        textRects.push({ x: r.x, right: r.right, y: r.y + scrollY, bottom: r.bottom + scrollY });
  }
  // Text is not the only meaningful separator content: media and controls also occupy space.
  for (const element of main.querySelectorAll(
    'img,video,canvas,svg,iframe,button,input,select,textarea',
  )) {
    const r = element.getBoundingClientRect();
    if (
      r.width >= 24 &&
      r.height >= 24 &&
      element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
      !element.closest('[aria-hidden="true"],.sr-only')
    )
      textRects.push({ x: r.x, right: r.right, y: r.top + scrollY, bottom: r.bottom + scrollY });
  }
  for (const e of main.querySelectorAll('*')) {
    const c = getComputedStyle(e),
      r = e.getBoundingClientRect();
    if (
      !e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ||
      r.width < Math.min(240, main.clientWidth * 0.65) ||
      r.height === 0 ||
      c.visibility === 'hidden' ||
      c.display === 'none' ||
      e.closest('dialog,input,button,select,textarea,table')
    )
      continue;
    // Closed panel outlines are not open-section separators.
    if (parseFloat(c.borderLeftWidth) > 0 && parseFloat(c.borderRightWidth) > 0) continue;
    for (const edge of ['Top', 'Bottom'] as const) {
      const width = parseFloat(c[`border${edge}Width`]),
        color = c[`border${edge}Color`];
      if (
        width > 0 &&
        c[`border${edge}Style`] !== 'none' &&
        color !== 'transparent' &&
        !/rgba\([^)]*,\s*0\)/.test(color)
      )
        rules.push({
          selector: selector(e),
          edge: edge.toLowerCase(),
          x: r.x,
          right: r.right,
          y: (edge === 'Top' ? r.top : r.bottom - width) + scrollY,
          width,
          text: (e.textContent ?? '').trim().slice(0, 70),
          color,
          style: c[`border${edge}Style`],
        });
    }
    if (
      e.tagName === 'HR' &&
      parseFloat(c.borderTopWidth) === 0 &&
      r.height < 5 &&
      c.backgroundColor !== 'transparent' &&
      !/rgba\([^)]*,\s*0\)/.test(c.backgroundColor)
    )
      rules.push({
        selector: selector(e),
        edge: 'hr',
        x: r.x,
        right: r.right,
        y: r.y + scrollY,
        width: r.height,
        text: '',
        color: c.backgroundColor,
        style: 'hr',
      });
  }
  rules.sort((a, b) => a.y - b.y);
  const pairs = [];
  for (let i = 0; i < rules.length; i++)
    for (let j = i + 1; j < rules.length; j++) {
      const a = rules[i],
        b = rules[j],
        gap = b.y - a.y - a.width;
      // Empty-space duplication has no 64px exemption; desktop section gaps often exceed it.
      const x = Math.max(a.x, b.x),
        right = Math.min(a.right, b.right),
        overlap = right - x;
      if (
        (Math.abs(b.y - a.y) > 0.5 && gap < -0.5) ||
        overlap / Math.max(a.right - a.x, b.right - b.x) < 0.85
      )
        continue;
      const content = textRects.some(
        (r) => r.bottom > a.y + a.width + 1 && r.y < b.y - 1 && r.right > x + 4 && r.x < right - 4,
      );
      if (!content) pairs.push({ a, b, gap });
    }
  const issues: string[] = [];
  if (document.querySelectorAll('main').length !== 1) issues.push('multiple-main');
  if (document.fonts.status !== 'loaded') issues.push('fonts-pending');
  if (
    [...document.querySelectorAll('[aria-busy="true"],[data-loading-skeleton]')].some((el) =>
      el.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
    )
  )
    issues.push('content-pending');
  // A clipped root can hide document overflow; visible content must remain reachable.
  for (const el of document.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')) {
    if (
      !el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ||
      el.closest('.sr-only')
    )
      continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1 || (rect.left >= -1 && rect.right <= innerWidth + 1))
      continue;
    let reachable = false;
    for (
      let parent = el.parentElement;
      parent && parent !== document.body;
      parent = parent.parentElement
    ) {
      const style = getComputedStyle(parent);
      if (
        ['auto', 'scroll'].includes(style.overflowX) &&
        parent.scrollWidth > parent.clientWidth &&
        (parent.hasAttribute('aria-label') || parent.hasAttribute('aria-labelledby')) &&
        parent.tabIndex >= 0
      )
        reachable = true;
    }
    if (!reachable) issues.push(`unreachable-control:${selector(el)}`);
  }
  const overflow =
    Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) > innerWidth + 1;
  const hasContent = textRects.length > 0;
  return {
    viewport,
    theme,
    issues,
    rules,
    pairs,
    overflow,
    hasContent,
    passed: hasContent && !pairs.length && !overflow && !issues.length,
    scope:
      'Rendered horizontal borders/HRs, intervening visible text/media/controls and document overflow only. This is not screenshot, pseudo-element, contrast or visual-equivalence approval.',
  };
}
