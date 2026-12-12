import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewSvelte } from '../src/validation/svelte.js';
import { reviewCss } from '../src/validation/css.js';
import { auditButtonCursors } from '../src/browser/cursor-audit.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

for (const utility of ['cursor-default', 'hover:cursor-auto', 'sm:cursor-text!']) {
  test(`rejects active button override ${utility} without requiring redundant local pointer classes`, () => {
    assert.ok(
      reviewSvelte(`<button data-testid="b" class="${utility}">Save</button>`).findings.some(
        (f) => f.rule === 'button-cursor',
      ),
    );
    assert.ok(
      !reviewSvelte('<button data-testid="b">Save</button>').findings.some(
        (f) => f.rule === 'button-cursor',
      ),
    );
  });
}
test('keeps disabled cursor variants and non-button content separate', () => {
  for (const source of [
    '<button data-testid="b" disabled class="disabled:cursor-default">Save</button>',
    '<p class="cursor-text">Text</p>',
    '<button disabled data-testid="b" class="cursor-default">Unavailable</button>',
    '<button aria-disabled="true" data-testid="b" class="cursor-default">Unavailable</button>',
    '<button data-testid="b" class="cursor-pointer disabled:cursor-wait">Save</button>',
  ])
    assert.ok(!reviewSvelte(source).findings.some((f) => f.rule === 'button-cursor'));
  assert.ok(
    reviewSvelte('<div role="button" tabindex="0" class="cursor-default">Save</div>').findings.some(
      (f) => f.rule === 'button-cursor',
    ),
  );
});
test('checks explicit CSS button resets without rejecting disabled state ownership', () => {
  assert.ok(reviewCss('button{cursor:default}').findings.some((f) => f.rule === 'button-cursor'));
  assert.ok(
    reviewCss('button:disabled,button{cursor:auto}').findings.some(
      (f) => f.rule === 'button-cursor',
    ),
  );
  assert.ok(
    !reviewCss('button:disabled{cursor:default}').findings.some((f) => f.rule === 'button-cursor'),
  );
  assert.ok(!reviewCss('p{cursor:text}').findings.some((f) => f.rule === 'button-cursor'));
});
for (const selector of [
  'button:not(:disabled)',
  'button:not([aria-disabled="true"])',
  'summary:not(:enabled)',
  '[role="button"]:not(:enabled)',
  'button[title=":disabled"]',
  'input[type="submit"]',
  'input[type=reset]',
  'input[type="image"]',
  'input[type="BUTTON" i]',
  ':is(button:disabled, input[type=submit])',
  'button:where(:disabled, .ready)',
  'button:disabled > button',
  '[role="switch"]:not([aria-disabled="true"])',
]) {
  test(`rejects enabled CSS cursor resets for ${selector}`, () => {
    const css = `${selector}{cursor:default}`;
    for (const result of [
      reviewCss(css),
      reviewSvelte(`<button data-testid="b">Save</button><style>${css}</style>`),
    ])
      assert.ok(
        result.findings.some((f) => f.rule === 'button-cursor'),
        selector,
      );
  });
}
for (const selector of [
  'button:disabled',
  'button[disabled]',
  'button:not(:enabled)',
  'input[type=submit]:disabled',
  '[role="switch"][aria-disabled="true"]',
  'button:is(:disabled, [aria-disabled="true"])',
  ':where(button:disabled, input[type=submit]:disabled)',
  'button:disabled > span',
  '.button-label',
  'input[type=text]',
  '[role="buttonish"]',
]) {
  test(`preserves disabled or non-button CSS cursors for ${selector}`, () => {
    assert.ok(
      !reviewCss(`${selector}{cursor:default}`).findings.some((f) => f.rule === 'button-cursor'),
      selector,
    );
  });
}
test('serves the exact shared browser auditor over real MCP stdio', async () => {
  const client = new Client({ name: 'cursor-test', version: '1.0.0' });
  try {
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: ['src/server.js'],
        stderr: 'pipe',
      }),
    );
    const result = await client.callTool({ name: 'get_cursor_audit', arguments: {} });
    assert.ok(!result.isError);
    assert.equal(
      (result.structuredContent as { source: string }).source,
      auditButtonCursors.toString(),
    );
    const review = await client.callTool({
      name: 'review_svelte',
      arguments: { source: '<button data-testid="b" class="cursor-default">Save</button>' },
    });
    assert.equal((review.structuredContent as { verdict: string }).verdict, 'fail');
    for (const selector of ['button:not(:disabled)', 'input[type="submit"]']) {
      const css = await client.callTool({
        name: 'review_css',
        arguments: { source: `${selector}{cursor:default}` },
      });
      assert.equal((css.structuredContent as { verdict: string }).verdict, 'fail', selector);
    }
    for (const [source, verdict] of [
      ['button + input[type=text]{cursor:text}', 'pass'],
      ['button ~ textarea{cursor:text}', 'pass'],
      ['button{@apply cursor-default;}', 'fail'],
      ['button:disabled{@apply cursor-default;}', 'pass'],
    ]) {
      const css = await client.callTool({ name: 'review_css', arguments: { source } });
      assert.equal((css.structuredContent as { verdict: string }).verdict, verdict, source);
    }
    const role = await client.callTool({
      name: 'review_svelte',
      arguments: {
        source:
          '<div role="button" tabindex="0" disabled class="cursor-default" data-testid="b" onclick={() => {}} onkeydown={() => {}}>Action</div>',
      },
    });
    assert.equal((role.structuredContent as { verdict: string }).verdict, 'fail');
  } finally {
    await client.close();
  }
});

test('rejects inline and directive cursor resets on button controls', () => {
  for (const source of [
    '<button data-testid="b" style="cursor:default">Save</button>',
    '<button data-testid="b" style:cursor="auto">Save</button>',
    '<summary data-testid="b" class="cursor-default">More</summary>',
  ])
    assert.ok(reviewSvelte(source).findings.some((f) => f.rule === 'button-cursor'));
});

test('distinguishes button siblings from descendants when checking CSS cursors', () => {
  for (const selector of [
    'button + input[type="text"]',
    'button ~ textarea',
    'button + .help',
    ':is(button + input[type="text"], textarea)',
    'button + .help > span',
  ]) {
    const css = `${selector}{cursor:text}`;
    for (const result of [reviewCss(css), reviewSvelte(`<style>${css}</style>`)])
      assert.ok(!result.findings.some((f) => f.rule === 'button-cursor'), selector);
  }
  for (const selector of [
    'button > span',
    'button > span + em',
    'button .label ~ .help',
    'button + .help button',
    'button + :is(button, input[type=submit])',
  ])
    assert.ok(
      reviewCss(`${selector}{cursor:default}`).findings.some((f) => f.rule === 'button-cursor'),
      selector,
    );
});

test('checks CSS apply cursor utilities with the same selector and state semantics', () => {
  for (const [selector, utility, expected] of [
    ['button', 'cursor-default', true],
    ['input[type=submit]', 'hover:cursor-text!', true],
    ['button > span', 'sm:cursor-auto', true],
    ['button:not(:disabled)', 'cursor-default', true],
    ['button:disabled', 'cursor-default', false],
    ['button', 'disabled:cursor-default', false],
    ['button', 'aria-disabled:cursor-auto', false],
    ['button + input[type=text]', 'cursor-text', false],
  ] as const) {
    const css = `${selector}{@apply ${utility};}`;
    for (const result of [reviewCss(css), reviewSvelte(`<style>${css}</style>`)])
      assert.equal(
        result.findings.some((f) => f.rule === 'button-cursor'),
        expected,
        `${selector}: ${utility}`,
      );
  }
});

test('only treats supported native disabled attributes as disabling a control', () => {
  for (const markup of [
    '<div role="button" tabindex="0" disabled onclick={() => {}} onkeydown={() => {}}>Action</div>',
    '<div role="switch" tabindex="0" disabled aria-checked="false" onclick={() => {}} onkeydown={() => {}}>Action</div>',
    '<summary disabled>Action</summary>',
  ]) {
    const source = markup.replace(/^<(\w+)/, '<$1 class="cursor-default" data-testid="action"');
    assert.ok(
      reviewSvelte(source).findings.some((f) => f.rule === 'button-cursor'),
      markup,
    );
  }
  for (const attribute of ['disabled', 'disabled=""', 'disabled="false"', 'aria-disabled="true"'])
    assert.ok(
      !reviewSvelte(
        `<button ${attribute} class="cursor-default" data-testid="action">Action</button>`,
      ).findings.some((f) => f.rule === 'button-cursor'),
      attribute,
    );
});
