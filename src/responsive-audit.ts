import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { auditRenderedLayout } from './layout-audit.js';

// Structural typing keeps the runner usable with the caller's installed Playwright version.
export interface ResponsivePage {
  setViewportSize(size: { width: number; height: number }): Promise<void>;
  viewportSize(): { width: number; height: number } | null;
  emulateMedia(options: {
    colorScheme: 'light' | 'dark';
    reducedMotion: 'reduce' | 'no-preference';
  }): Promise<void>;
  evaluate<R, A>(fn: (arg: A) => R | Promise<R>, arg: A): Promise<R>;
  reload(): Promise<unknown>;
  url(): string;
  screenshot(options: {
    path: string;
    fullPage: true;
    animations: 'disabled';
  }): Promise<Uint8Array>;
}

// Do not accept caller-selected widths, themes or exclusions as complete responsive coverage.
export const responsiveCases = Object.freeze(
  (['light', 'dark'] as const)
    .flatMap((theme) => [
      ...[
        320, 390, 639, 640, 641, 767, 768, 769, 1023, 1024, 1025, 1279, 1280, 1281, 1440, 1920,
      ].map((width) => ({ theme, width, height: 900, textScale: 1 })),
      { theme, width: 844, height: 390, textScale: 1 },
      ...[320, 768, 1440].map((width) => ({ theme, width, height: 900, textScale: 2 })),
    ])
    .map((item) =>
      Object.freeze({
        ...item,
        id: `${item.theme}-${item.width}x${item.height}-text${item.textScale}`,
      }),
    ),
);

export type ResponsiveRun = {
  id: string;
  url: string;
  passed: boolean;
  screenshot: string;
  screenshotSha256: string;
  audit: ReturnType<typeof auditRenderedLayout>;
};

export function summarizeResponsiveRuns(runs: ResponsiveRun[]) {
  const required: string[] = responsiveCases.map((item) => item.id);
  const missing = required.filter((id) => runs.filter((run) => run.id === id).length !== 1);
  const unexpected = runs.filter((run) => !required.includes(run.id)).map((run) => run.id);
  const invalid = runs
    .filter(
      (run) =>
        !responsiveCases.some(
          (item) =>
            item.id === run.id &&
            item.width === run.audit.viewport.width &&
            item.height === run.audit.viewport.height &&
            item.theme === run.audit.theme,
        ) ||
        !run.passed ||
        !run.audit.passed ||
        !run.screenshot ||
        !/^[a-f\d]{64}$/.test(run.screenshotSha256),
    )
    .map((run) => run.id);
  const samePage = runs.length > 0 && runs.every((run) => run.url === runs[0].url);
  return {
    passed:
      runs.length === required.length &&
      !missing.length &&
      !unexpected.length &&
      !invalid.length &&
      samePage,
    missing,
    unexpected,
    invalid,
    samePage,
    scope:
      'Automated responsive geometry for this initial URL state after reload only. Full-page screenshot review, keyboard/touch, contrast, other routes/states and browser engines remain required; this is not commit authorization.',
  };
}

// Run once per affected route/state. Exceptions and incomplete matrices never become a pass.
export async function auditResponsiveLayout(page: ResponsivePage, outputDirectory: string) {
  const directory = resolve(outputDirectory);
  await mkdir(directory, { recursive: true });
  const originalViewport = page.viewportSize();
  const originalTheme = await page.evaluate(() => localStorage.getItem('lawcast-theme'), undefined);
  const originalUrl = page.url();
  const originalMedia = await page.evaluate(
    () => ({
      colorScheme: matchMedia('(prefers-color-scheme: dark)').matches
        ? ('dark' as const)
        : ('light' as const),
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches
        ? ('reduce' as const)
        : ('no-preference' as const),
    }),
    undefined,
  );
  const runs: ResponsiveRun[] = [];
  try {
    for (const item of responsiveCases) {
      await page.setViewportSize({ width: item.width, height: item.height });
      await page.emulateMedia({ colorScheme: item.theme, reducedMotion: 'reduce' });
      await page.evaluate((theme) => localStorage.setItem('lawcast-theme', theme), item.theme);
      await page.reload();
      await page.evaluate(
        async ({ theme, textScale }) => {
          const deadline = Date.now() + 10000;
          await document.fonts.ready;
          while (
            document.documentElement.dataset.theme !== theme ||
            [...document.querySelectorAll('[aria-busy="true"],[data-loading-skeleton]')].some(
              (el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
            )
          ) {
            if (Date.now() > deadline)
              throw new Error('Theme/content did not settle; responsive audit incomplete.');
            await new Promise((resolve) => setTimeout(resolve, 50));
          }
          // Simulate a 200% root text preference without changing viewport width.
          if (textScale === 2)
            document.documentElement.style.fontSize = `${parseFloat(getComputedStyle(document.documentElement).fontSize) * 2}px`;
          // Exercise deferred sections through real scrolling, not visibility overrides.
          for (
            let y = 0;
            y < document.documentElement.scrollHeight;
            y += Math.max(100, innerHeight * 0.8)
          ) {
            if (Date.now() > deadline)
              throw new Error('Deferred content did not settle; responsive audit incomplete.');
            scrollTo(0, y);
            await new Promise<void>((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            );
          }
          // Materialize deferred rendering for the complete-page audit; never reveal hidden states.
          for (const el of document.querySelectorAll<HTMLElement>('*'))
            if (getComputedStyle(el).contentVisibility === 'auto')
              el.style.contentVisibility = 'visible';
          scrollTo(0, 0);
          while (
            [...document.querySelectorAll('[aria-busy="true"],[data-loading-skeleton]')].some(
              (el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
            )
          ) {
            if (Date.now() > deadline)
              throw new Error('Deferred loading did not settle; responsive audit incomplete.');
            await new Promise((resolve) => setTimeout(resolve, 50));
          }
          // Revealed content can request another font after the first ready promise resolves.
          do {
            if (Date.now() > deadline)
              throw new Error('Fonts did not settle; responsive audit incomplete.');
            document.body.getBoundingClientRect();
            await document.fonts.ready;
            await new Promise<void>((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            );
          } while (document.fonts.status !== 'loaded');
        },
        { theme: item.theme, textScale: item.textScale },
      );
      let audit = await page.evaluate(auditRenderedLayout, undefined);
      const readyDeadline = Date.now() + 10000;
      // The audit itself flushes deferred text layout and may start a font request.
      while (audit.issues.some((issue) => ['fonts-pending', 'content-pending'].includes(issue))) {
        if (Date.now() > readyDeadline)
          throw new Error('Rendered content/fonts did not settle; responsive audit incomplete.');
        await page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise((resolve) => setTimeout(resolve, 50));
        }, undefined);
        audit = await page.evaluate(auditRenderedLayout, undefined);
      }
      const screenshot = join(directory, `${item.id}.png`);
      const bytes = await page.screenshot({
        path: screenshot,
        fullPage: true,
        animations: 'disabled',
      });
      if (
        bytes.length < 8 ||
        Buffer.from(bytes.subarray(0, 8)).toString('hex') !== '89504e470d0a1a0a'
      )
        throw new Error('Missing PNG screenshot; responsive audit incomplete.');
      const url = page.url();
      runs.push({
        id: item.id,
        url,
        audit,
        passed:
          audit.passed &&
          url === originalUrl &&
          audit.viewport.width === item.width &&
          audit.viewport.height === item.height &&
          audit.theme === item.theme,
        screenshot,
        screenshotSha256: createHash('sha256').update(bytes).digest('hex'),
      });
    }
    const result = { ...summarizeResponsiveRuns(runs), runs };
    await writeFile(join(directory, 'report.json'), JSON.stringify(result, null, 2) + '\n');
    return result;
  } finally {
    await page.evaluate((theme) => {
      if (theme === null) localStorage.removeItem('lawcast-theme');
      else localStorage.setItem('lawcast-theme', theme);
    }, originalTheme);
    if (originalViewport) await page.setViewportSize(originalViewport);
    await page.emulateMedia(originalMedia);
    await page.reload();
  }
}
