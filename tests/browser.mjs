import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { chromium } from 'playwright';

const dist = resolve('dist');
const storageRoot = resolve('.local');

async function browser(t) {
  await mkdir(storageRoot, { recursive: true });
  const profile = await mkdtemp(`${storageRoot}/test-profile-`);
  let cleanup;
  t.after(async () => {
    await cleanup?.close();
    await rm(profile, { recursive: true, force: true });
  });
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium', executablePath: process.env.CHROMIUM_PATH || undefined,
    headless: true, ignoreDefaultArgs: ['--disable-extensions'],
    timeout: 12000,
    args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`, '--no-sandbox']
  });
  cleanup = context;
  context.setDefaultTimeout(7500);
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker', { timeout: 10000 });
  const base = new URL(worker.url()).origin === 'null' ? worker.url().replace(/worker\.js$/, '') : `${new URL(worker.url()).origin}/`;
  return { context, worker, base };
}

async function fillSample(page, base) {
  await page.goto(`${base}popup.html`);
  await page.locator('#summary').filter({ hasText: /Mock|モック/u }).waitFor();
  await page.locator('#sample').click();
}
const review = page => page.locator('#article button[type=submit]').click();

test('MV3 mock flow runs in Chromium, edits independently, copies and preserves previous drafts', { timeout: 25000 }, async t => {
  const { context, base } = await browser(t);
  const page = context.pages()[0];
  const requests = [];
  context.on('request', request => {
    if (request.url().startsWith('https://generativelanguage.googleapis.com')) requests.push(request.url());
  });
  await fillSample(page, base);
  const cdp = await context.newCDPSession(page);
  const baseline = await cdp.send('Runtime.getHeapUsage');
  await review(page);
  assert.match(await page.locator('#preview').textContent(), /주말 산책/u);
  assert.equal(await page.locator('#results').isVisible(), false);
  await page.locator('#generate').click();
  await page.locator('#candidates button').first().waitFor();
  assert.equal(await page.locator('#candidates button').count(), 3);
  await page.locator('#draft').fill('수정한 테스트 댓글');
  await page.locator('#candidates button').nth(1).click();
  assert.notEqual(await page.locator('#draft').inputValue(), '수정한 테스트 댓글');
  await page.locator('#candidates button').first().click();
  assert.equal(await page.locator('#draft').inputValue(), '수정한 테스트 댓글');
  await page.locator('#copy').click();
  await page.getByRole('status').getByText('복사했습니다.').waitFor();
  const pasteTarget = page.locator('#draft');
  await pasteTarget.fill('');
  await pasteTarget.press('ControlOrMeta+V');
  assert.equal(await pasteTarget.inputValue(), '수정한 테스트 댓글');
  await page.locator('#regenerate').click();
  await page.locator('#generate').click();
  await page.locator('#restore').click();
  assert.equal(await page.locator('#draft').inputValue(), '수정한 테스트 댓글');
  assert.deepEqual(requests, []);
  const after = await cdp.send('Runtime.getHeapUsage');
  t.diagnostic(`Popup JS heap bytes before/after: ${baseline.usedSize}/${after.usedSize}`);
});

test('settings persist theme and Japanese; key never returned and live/anonymous senders are blocked', { timeout: 25000 }, async t => {
  const { context, base, worker } = await browser(t);
  const page = context.pages()[0];
  await page.goto(`${base}options.html`);
  await page.locator('#daily-calls').waitFor();
  await page.waitForFunction(() => document.querySelector('#daily-calls').value === '10');
  await page.locator('#locale').selectOption('ja');
  await page.locator('#theme').selectOption('dark');
  await page.locator('#key').fill('synthetic_fictional_input_12345');
  await page.locator('button[type=submit]').click();
  await page.getByRole('status').getByText('保存しました。').waitFor();
  assert.equal(await page.locator('#key').inputValue(), '');
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  assert.equal(await page.locator('#probe').isDisabled(), true);
  assert.equal(await worker.evaluate(async () => Boolean((await chrome.storage.local.get('key')).key)), true);
  await fillSample(page, base);
  assert.equal(await page.locator('html').getAttribute('lang'), 'ja');
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  const result = await page.evaluate(async () => {
    const port = chrome.runtime.connect({ name: 'cafe-ui' });
    const status = await new Promise(resolve => {
      port.onMessage.addListener(resolve);
      port.postMessage({ id: 1, type: 'status' });
    });
    const live = await new Promise(resolve => {
      port.onMessage.addListener(result => { if (result.id === 2) resolve(result); });
      port.postMessage({
        id: 2, type: 'prepare', mode: 'live', input: {
          title: '散歩', body: '公園を散歩しました。', source: 'synthetic', options: status.value.settings.profile.settings
        }
      });
    });
    port.disconnect();
    return { hasKey: status.value.keySaved, rawKey: status.value.key, live };
  });
  assert.deepEqual(result, { hasKey: true, rawKey: undefined, live: { id: 2, error: 'policy' } });
  await review(page);
  await page.locator('#generate').click();
  await page.locator('#candidates button').first().waitFor();
  assert.match(await page.locator('#draft').inputValue(), /[ぁ-んァ-ン]/u);
  await page.goto(`${base}options.html`);
  await page.locator('#remove-key').click();
  await page.getByRole('status').getByText('保存しました。').waitFor();
  assert.equal(await worker.evaluate(async () => Boolean((await chrome.storage.local.get('key')).key)), false);
  // Another extension page cannot gain a worker API port.
  await page.goto(`${base}manifest.json`);
  assert.equal(await page.evaluate(() => new Promise(resolve => {
    const port = chrome.runtime.connect({ name: 'cafe-ui' });
    port.onDisconnect.addListener(() => resolve(true));
    port.onMessage.addListener(() => resolve(false));
    port.postMessage({ id: 1, type: 'status' });
  })), true);
});

test('sensitive and private inputs are blocked, cancel and navigation revoke review', { timeout: 25000 }, async t => {
  const { context, base } = await browser(t);
  const page = context.pages()[0];
  await fillSample(page, base);
  await page.locator('#source').selectOption('private');
  await review(page);
  await page.getByRole('status').getByText(/회원 전용/u).waitFor();
  await page.locator('#source').selectOption('synthetic');
  const sample = await page.locator('#body').inputValue();
  await page.locator('#body').fill('전화번호 010-0000-0000');
  await review(page);
  await page.getByRole('status').getByText(/민감정보/u).waitFor();
  await page.locator('#body').fill(sample);
  await review(page);
  await page.locator('#generate').click();
  await page.locator('#cancel').click();
  await page.getByRole('status').getByText('요청을 취소했습니다.').waitFor();
  assert.equal(await page.locator('#results').isVisible(), false);
  await review(page);
  await page.locator('#review-title').waitFor();
  // A real tab activation invalidates the outstanding review.
  const tab = await context.newPage();
  await tab.bringToFront();
  await page.locator('#review-panel').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#results').isVisible(), false);
});

test('worker rejects duplicate/replayed approvals and stops at user budget', { timeout: 25000 }, async t => {
  const { context, base } = await browser(t);
  const page = context.pages()[0];
  await page.goto(`${base}options.html`);
  await page.waitForFunction(() => document.querySelector('#daily-calls').value === '10');
  await page.locator('#daily-calls').fill('1');
  await page.locator('button[type=submit]').click();
  await page.getByRole('status').getByText('저장했습니다.').waitFor();
  await fillSample(page, base);
  const outcome = await page.evaluate(async () => {
    const port = chrome.runtime.connect({ name: 'cafe-ui' });
    let id = 0;
    const ask = (type, extra = {}) => new Promise(resolve => {
      const request = ++id;
      const listener = response => {
        if (response.id !== request) return;
        port.onMessage.removeListener(listener);
        resolve(response);
      };
      port.onMessage.addListener(listener);
      port.postMessage({ id: request, type, ...extra });
    });
    const { value } = await ask('status');
    const input = { title: '산책', body: '공원에서 산책했어요.', source: 'synthetic', options: value.settings.profile.settings };
    const prepared = await ask('prepare', { input });
    const review = prepared.value.id;
    const [first, duplicate] = await Promise.all([ask('generate', { review }), ask('generate', { review })]);
    const replay = await ask('generate', { review });
    const next = await ask('prepare', { input });
    const limited = await ask('generate', { review: next.value.id });
    const { value: ending } = await ask('status');
    return [first.value.length, duplicate.error, replay.error, limited.error, ending.mock.calls, ending.live.calls];
  });
  assert.deepEqual(outcome, [3, 'busy', 'expired', 'quota', 1, 0]);
});

test('synthetic content script preserves existing text and rejects stale editor, page or edited undo', { timeout: 25000 }, async t => {
  const { context, base } = await browser(t);
  const page = context.pages()[0];
  await page.goto(`${base}popup.html`);
  const results = await page.evaluate(async () => {
    const adapter = await import(chrome.runtime.getURL('content.js'));
    const fixture = document.createElement('article');
    fixture.dataset.fixtureArticle = '';
    const title = document.createElement('h1');
    title.dataset.fixtureTitle = '';
    title.textContent = '예시 제목';
    const body = document.createElement('p');
    body.dataset.fixtureBody = '';
    body.textContent = '예시 본문';
    const editor = document.createElement('textarea');
    editor.dataset.fixtureEditor = '';
    editor.value = '기존 입력';
    const outsider = document.createElement('p');
    outsider.textContent = '범위 외';
    fixture.append(title, body, editor);
    document.body.append(fixture, outsider);
    const article = adapter.fixtureArticle();
    const pre = { editor, before: editor.value, path: location.href };
    const undo = adapter.fixtureAppend(pre, '새 초안');
    const appended = editor.value;
    const restored = undo();
    const stalePage = adapter.fixtureAppend({ ...pre, path: `${location.href}#different` }, '새 초안');
    const staleEditor = adapter.fixtureAppend({ ...pre, editor: editor.cloneNode() }, '새 초안');
    const second = adapter.fixtureAppend(pre, '다른 초안');
    editor.value += ' 수정';
    return { article, appended, restored, stalePage, staleEditor, skipped: second(), final: editor.value };
  });
  assert.equal(results.article.body, '예시 본문');
  assert.equal(results.appended, '기존 입력\n새 초안');
  assert.equal(results.restored, true);
  assert.equal(results.stalePage, null);
  assert.equal(results.staleEditor, null);
  assert.equal(results.skipped, false);
  assert.equal(results.final, '기존 입력\n다른 초안 수정');
});
