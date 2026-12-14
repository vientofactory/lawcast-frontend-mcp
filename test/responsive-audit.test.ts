import test from 'node:test';
import assert from 'node:assert/strict';
import {
  responsiveCases,
  summarizeResponsiveRuns,
  type ResponsiveRun,
} from '../src/browser/responsive-audit.js';

function complete(): ResponsiveRun[] {
  return responsiveCases.map((item) => ({
    id: item.id,
    url: 'https://example.test/fixture',
    passed: true,
    screenshot: `/test-output/${item.id}.png`,
    screenshotSha256: 'a'.repeat(64),
    audit: {
      viewport: { width: item.width, height: item.height },
      theme: item.theme,
      issues: [],
      rules: [],
      pairs: [],
      overflow: false,
      hasContent: true,
      passed: true,
      scope: 'Fixture',
    },
  }));
}

test('requires all themes, device sizes, breakpoint neighbors, landscape and enlarged text', () => {
  assert.equal(responsiveCases.length, 40);
  assert.equal(new Set(responsiveCases.map((item) => item.id)).size, 40);
  for (const width of [
    320, 390, 639, 640, 641, 767, 768, 769, 1023, 1024, 1025, 1279, 1280, 1281, 1440, 1920,
  ])
    for (const theme of ['light', 'dark'])
      assert.ok(responsiveCases.some((item) => item.width === width && item.theme === theme));
  assert.ok(responsiveCases.some((item) => item.height === 390));
  assert.equal(responsiveCases.filter((item) => item.textScale === 2).length, 6);
  assert.ok(Object.isFrozen(responsiveCases));
  assert.ok(responsiveCases.every(Object.isFrozen));
});

test('rejects empty, partial, duplicate, extra, cross-route and failed evidence', () => {
  assert.equal(summarizeResponsiveRuns(complete()).passed, true);
  for (const runs of [
    [],
    complete().slice(1),
    [...complete(), complete()[0]],
    [...complete().slice(1), complete()[1]],
    [...complete(), { ...complete()[0], id: 'unrequested' }],
  ])
    assert.equal(summarizeResponsiveRuns(runs).passed, false);
  for (const change of [
    { passed: false },
    { screenshot: '' },
    { screenshotSha256: 'fake' },
    { url: 'https://example.test/other' },
    { audit: { ...complete()[0].audit, passed: false } },
    { audit: { ...complete()[0].audit, viewport: { width: 999, height: 900 } } },
    { audit: { ...complete()[0].audit, theme: 'dark' } },
  ]) {
    const runs = complete();
    runs[0] = { ...runs[0], ...change };
    assert.equal(summarizeResponsiveRuns(runs).passed, false);
  }
});
