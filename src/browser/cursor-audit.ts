// Execute in the browser after hydration and after opening each transient UI state.
export function auditButtonCursors() {
  const selector =
    'button,input[type="button"],input[type="submit"],input[type="reset"],input[type="image"],summary,[role="button"],[role="switch"]';
  const modal = document.querySelector('dialog:modal');
  const controls: {
    selector: string;
    text: string;
    cursor: string;
    disabled: boolean;
    violations: string[];
  }[] = [];
  for (const element of document.querySelectorAll<HTMLElement>(selector)) {
    if (modal && !modal.contains(element)) continue;
    if (
      !element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ||
      element.closest('[inert]')
    )
      continue;
    const style = getComputedStyle(element);
    if (style.pointerEvents === 'none') continue;
    const disabled =
      element.matches(':disabled,[aria-disabled="true"]') ||
      Boolean(element.closest('[aria-disabled="true"]'));
    const violations: string[] = [];
    if (!disabled) {
      if (style.cursor !== 'pointer') violations.push(`control: ${style.cursor}`);
      for (const child of element.querySelectorAll<HTMLElement>('*')) {
        if (!child.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
        const computed = getComputedStyle(child);
        if (computed.pointerEvents !== 'none' && computed.cursor !== 'pointer')
          violations.push(`${child.tagName.toLowerCase()}: ${computed.cursor}`);
      }
    }
    controls.push({
      selector: element.dataset.testid
        ? `[data-testid="${element.dataset.testid}"]`
        : element.tagName.toLowerCase() +
          (element.id ? `#${element.id}` : `.${[...element.classList].join('.')}`),
      text: (element.getAttribute('aria-label') ?? element.textContent ?? '').trim().slice(0, 100),
      cursor: style.cursor,
      disabled,
      violations,
    });
  }
  return {
    url: location.href,
    theme: document.documentElement.dataset.theme ?? 'unknown',
    controls,
    activeCount: controls.filter((c) => !c.disabled).length,
    violations: controls.filter((c) => c.violations.length),
    passed: controls.length > 0 && controls.every((c) => !c.violations.length),
    scope:
      'Visible rendered button affordance only; audit open menus/dialogs and async states separately. Disabled/inert/non-hit-testable controls are not clickable. This does not certify click handlers or keyboard behavior.',
  };
}
