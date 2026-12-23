import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { syntheticRows } from '../tests/style-fixtures.mjs';

await mkdir('.local', { recursive: true });
const profile = await mkdtemp(resolve('.local/benchmark-'));
const dist = resolve('dist');
let context;
try {
  context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium', executablePath: process.env.CHROMIUM_PATH || undefined,
    headless: true, ignoreDefaultArgs: ['--disable-extensions'],
    args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`, '--no-sandbox']
  });
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker', { timeout: 12000 });
  const base = worker.url().replace(/worker\.js$/u, '');
  const page = context.pages()[0];
  await page.goto(`${base}learning.html`);
  const source = [100, 1000, 10000].map(size => syntheticRows(size).join('\n'));
  const output = await page.evaluate(async data => {
    const store = await import(chrome.runtime.getURL('learning-store.js'));
    const { prepareImport } = await import(chrome.runtime.getURL('import-style.js'));
    const { example, infer } = await import(chrome.runtime.getURL('style.js'));
    const now = () => performance.now();
    const estimate = async () => {
      const { usage, usageDetails } = await navigator.storage.estimate();
      return usageDetails?.indexedDB ?? usage;
    };
    const baseline = await estimate();
    await store.setLearning(true);
    const measurements = [];
    for (const input of data) {
      const profile = await store.createProfile('합성 벤치마크');
      const start = now();
      const { rows } = await prepareImport(input, 'txt');
      const parsed = now();
      const result = await store.addExamples(profile.id, rows);
      const written = now();
      if (result.added !== rows.length) throw new Error('Missing benchmark samples');
      const found = (await store.getLearning()).profiles.find(item => item.id === profile.id);
      const inferStart = now();
      for (let i = 0; i < 100; i++) infer(found.totals.ko);
      const inferMs = (now() - inferStart) / 100;
      const switchStart = now();
      for (let i = 0; i < 20; i++) await store.getSelected(profile.id);
      const averageSwitchMs = (now() - switchStart) / 20;
      const searchStart = now();
      const searched = await store.searchSamples(profile.id, { text: '예시' });
      const searchMs = now() - searchStart;
      if (searched.total !== rows.length) throw new Error('Wrong search counts');
      measurements.push({
        samples: rows.length, analysisAndImportPreviewMs: parsed - start,
        storeMs: written - parsed, totalMs: written - start,
        averageSwitchMs, searchMs, inferMs, originStorageBytes: await estimate()
      });
    }
    const id = (await store.getLearning()).profiles.find(item => store.profileSize(item) === 1000).id;
    const start = now();
    await store.addExamples(id, [example('새로운 합성 문장입니다.')]);
    return { baselineOriginStorageBytes: baseline, measurements, incrementalMs: now() - start };
  }, source);
  const cdp = await context.newCDPSession(page);
  const popupStart = performance.now();
  await page.goto(`${base}popup.html`);
  await page.locator('#summary').filter({ hasText: 'Mock' }).waitFor();
  const popupStartupMs = performance.now() - popupStart;
  const { usedSize, totalSize } = await cdp.send('Runtime.getHeapUsage');
  console.log(JSON.stringify({
    browser: context.browser()?.version() ?? 'Chrome for Testing',
    os: process.platform, node: process.version, ...output, popupStartupMs, popupHeapUsedBytes: usedSize, popupHeapTotalBytes: totalSize
  }, null, 2));
} finally {
  await context?.close();
  await rm(profile, { recursive: true, force: true });
}
