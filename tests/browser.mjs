import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { defaults } from '../dist/domain.js';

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
  const launch = async () => chromium.launchPersistentContext(profile, {
    channel: 'chromium', executablePath: process.env.CHROMIUM_PATH || undefined,
    headless: true, ignoreDefaultArgs: ['--disable-extensions'],
    timeout: 12000,
    args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`, '--no-sandbox']
  });
  const context = await launch();
  cleanup = context;
  context.setDefaultTimeout(7500);
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker', { timeout: 10000 });
  const base = new URL(worker.url()).origin === 'null' ? worker.url().replace(/worker\.js$/, '') : `${new URL(worker.url()).origin}/`;
  return { context, worker, base, restart: async () => { await cleanup.close(); cleanup = await launch(); return cleanup; } };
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

test('learning UI requires consent, imports safely, applies selected profile and saves only edited drafts', { timeout: 30000 }, async t => {
  const { context, base } = await browser(t);
  const page = context.pages()[0];
  const external = [];
  context.on('request', request => {
    if (/^https?:\/\//u.test(request.url())) external.push(request.url());
  });
  await page.goto(`${base}learning.html`);
  await page.locator('#profile-name').fill('산책 문체');
  await page.locator('#create-profile').click();
  await page.locator('#current-profile').getByText('산책 문체').waitFor({ state: 'attached' });
  await page.locator('#examples').fill('짧게 끝난다.');
  await page.locator('#preview-text').click();
  await page.locator('#notice').filter({ hasText: /정책 검토/u }).waitFor();
  await page.locator('#enable-learning').check();
  await page.locator('#notice').filter({ hasText: /저장했습니다/u }).waitFor();
  await page.locator('#examples').fill([
    '기분이 좋다.', '공원이 조용하다.', '햇살이 참 따뜻하다.', '산책하기 편하다.', '강바람이 잦아든다.',
    '기분이 좋다.', '주소: 합성 정보'
  ].join('\n'));
  await page.locator('#preview-text').click();
  await page.locator('#import-summary').filter({ hasText: /추가 가능 5.*중복 1.*제외.*1/u }).waitFor();
  await page.locator('#commit-import').click();
  await page.locator('#learning-summary').filter({ hasText: /댓글 5/u }).waitFor();
  assert.match(await page.locator('#stats').textContent(), /반말 비율.*100%/u);
  const id = await page.locator('#current-profile').inputValue();
  await page.locator('#default-profile').selectOption(id);
  await page.locator('#notice').filter({ hasText: /저장했습니다/u }).waitFor();
  await page.locator('#search-samples').fill('강바람');
  await page.locator('#sample-count').filter({ hasText: /1 댓글/u }).waitFor();
  await page.locator('#learned-samples').getByRole('button', { name: '편집' }).click();
  await page.locator('#edit-example').fill('강바람이 잦아들어요.');
  await page.locator('#sample-editor button[type=submit]').click();
  await page.locator('#sample-editor').waitFor({ state: 'hidden' });
  await page.locator('#learned-samples').getByText('강바람이 잦아들어요.').waitFor();
  const exported = page.waitForEvent('download');
  await page.locator('#download-profile').click();
  assert.equal((await exported).suggestedFilename(), 'cafe-style-profile.json');
  await fillSample(page, base);
  await review(page);
  await page.locator('#preview').filter({ hasText: /문체 학습.*일상체/u }).waitFor();
  await page.locator('#generate').click();
  await page.locator('#candidates button').first().waitFor();
  assert.equal(await page.locator('#learn-edit').isVisible(), false);
  await page.locator('#draft').fill('손수 바꾼 댓글이에요.');
  await page.locator('#learn-edit').click();
  await page.locator('#confirm-learn-edit').click();
  await page.locator('#notice').filter({ hasText: /편집본을 추가/u }).waitFor();
  await page.goto(`${base}learning.html`);
  await page.locator('#learning-summary').filter({ hasText: /댓글 6/u }).waitFor();
  await page.locator('#enable-learning').uncheck();
  await page.locator('#notice').filter({ hasText: /중단/u }).waitFor();
  await fillSample(page, base);
  assert.equal(await page.locator('#learning-choice').isVisible(), false);
  assert.deepEqual(external, []);
});

test('IndexedDB preserves independent profiles through atomic updates, copy, move, export and restart without migrating secrets', { timeout: 35000 }, async t => {
  const { context, worker, base, restart } = await browser(t);
  await worker.evaluate(async settings => {
    await chrome.storage.local.set({ settings, key: 'synthetic_fictional_key_value' });
  }, { ...defaults, locale: 'ja', theme: 'dark' });
  const page = context.pages()[0];
  await page.goto(`${base}learning.html`);
  const seed = await page.evaluate(async () => {
    const store = await import(chrome.runtime.getURL('learning-store.js'));
    const { example } = await import(chrome.runtime.getURL('style.js'));
    const a = await store.createProfile('日本語');
    const b = await store.createProfile('한국어');
    await store.setLearning(true);
    await store.setDefault(a.id);
    const imported = await store.addExamples(a.id, [example('静かな場所ですね。'), example('こちらもよさそうです。'), example('静かな場所ですね。')]);
    const rows = await store.searchSamples(a.id, { text: '静か', locale: 'ja', from: 0 });
    const row = rows.rows[0];
    await store.reviseSample(a.id, row.id, '静かな場所だね。', 'ja');
    const clone = await store.cloneProfile(a.id, '복사본');
    const copied = await store.transferSamples(a.id, b.id, [row.id], false);
    await store.transferSamples(a.id, b.id, [row.id], true);
    const profileA = await store.exportProfile(a.id, false);
    const profileB = await store.exportProfile(b.id, true);
    const result = await store.getLearning();
    const features = result.profiles.find(profile => profile.id === b.id).totals.ja;
    return { imported, copied, totals: result.profiles.map(store.profileSize).sort(), profiles: [a.id, b.id, clone.id], profileA, profileB, features };
  });
  assert.equal(seed.imported.added, 2);
  assert.equal(seed.imported.duplicates, 1);
  assert.equal(seed.copied.added, 1);
  assert.deepEqual(seed.totals, [1, 1, 2]);
  assert.deepEqual(seed.profileA.samples, []);
  assert.equal(seed.profileB.samples[0].text, '静かな場所だね。');
  assert.equal(seed.features.counts['register:casual'], 1);
  assert.doesNotMatch(JSON.stringify(seed.profileB), /synthetic_fictional_key/u);
  const resumed = await restart();
  const reopened = resumed.pages()[0];
  await reopened.goto(`${base}learning.html`);
  const restored = await reopened.evaluate(async () => {
    const store = await import(chrome.runtime.getURL('learning-store.js'));
    const data = await store.getLearning();
    const { settings } = await chrome.storage.local.get('settings');
    return { defaultId: data.defaultId, count: data.profiles.map(store.profileSize).sort(), settings };
  });
  assert.equal(restored.defaultId, seed.profiles[0]);
  assert.deepEqual(restored.count, [1, 1, 2]);
  assert.equal(restored.settings.locale, 'ja');
  assert.equal(await reopened.locator('html').getAttribute('data-theme'), 'dark');
  assert.equal(await reopened.locator('h1').textContent(), '文体学習');
  await reopened.goto(`${base}options.html`);
  reopened.once('dialog', dialog => dialog.accept());
  await reopened.locator('#clear').click();
  await reopened.locator('#notice').filter({ hasText: /저장했습니다/u }).waitFor();
  const cleared = await reopened.evaluate(async () => {
    const store = await import(chrome.runtime.getURL('learning-store.js'));
    return { profiles: (await store.getLearning()).profiles.length, hasKey: Boolean((await chrome.storage.local.get('key')).key) };
  });
  assert.deepEqual(cleared, { profiles: 0, hasKey: false });
});

test('cancelling a staged bulk IndexedDB write rolls back profile samples and aggregate, then retry succeeds', { timeout: 35000 }, async t => {
  const { context, base } = await browser(t);
  const page = context.pages()[0];
  await page.goto(`${base}learning.html`);
  const result = await page.evaluate(async () => {
    const store = await import(chrome.runtime.getURL('learning-store.js'));
    const { prepareImport } = await import(chrome.runtime.getURL('import-style.js'));
    await store.setLearning(true);
    const profile = await store.createProfile('합성 검증');
    const rows = (await prepareImport(Array.from({ length: 1000 }, (_, i) => `예시 ${i} 산책이 즐거웠어요.`).join('\n'), 'txt')).rows;
    const controller = new AbortController();
    let cancelled = false;
    try {
      await store.addExamples(profile.id, rows, controller.signal, done => {
        if (done >= 64) controller.abort(new Error('cancelled'));
      });
    } catch (error) { cancelled = error.message === 'cancelled'; }
    const afterCancel = (await store.searchSamples(profile.id)).total;
    const totalsAfterCancel = store.profileSize((await store.getLearning()).profiles[0]);
    const retry = await store.addExamples(profile.id, rows);
    const firstPage = await store.searchSamples(profile.id, { text: '산책' });
    return { cancelled, afterCancel, totalsAfterCancel, number: retry.added, total: firstPage.total, visible: firstPage.rows.length };
  });
  assert.deepEqual(result, { cancelled: true, afterCancel: 0, totalsAfterCancel: 0, number: 1000, total: 1000, visible: 40 });
});

test('file UI previews malformed CSV and restores exported JSON into a distinct profile', { timeout: 25000 }, async t => {
  const { context, base } = await browser(t);
  const page = context.pages()[0];
  await page.goto(`${base}learning.html`);
  await page.locator('#enable-learning').check();
  await page.locator('#notice').filter({ hasText: /저장했습니다/u }).waitFor();
  await page.locator('#profile-name').fill('기존 프로필');
  await page.locator('#create-profile').click();
  await page.locator('#current-profile option').filter({ hasText: '기존 프로필' }).waitFor({ state: 'attached' });
  await page.locator('#import-file').setInputFiles({
    name: 'broken.csv', mimeType: 'text/csv', buffer: Buffer.from('text\n"unterminated')
  });
  await page.locator('#preview-file').click();
  await page.locator('#notice').filter({ hasText: /확인하세요/u }).waitFor();
  assert.equal(await page.locator('#commit-import').isDisabled(), true);
  const imported = {
    version: 1, profile: { name: '복원 프로필', preferences: { hint: { register: 'friendly' }, include: '', exclude: '' } },
    samples: [{ text: '雨が止んでよかったですね。', locale: 'ja', created: 1000 }]
  };
  await page.locator('#import-target').selectOption('new');
  await page.locator('#import-file').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(imported)) });
  await page.locator('#preview-file').click();
  await page.locator('#import-summary').filter({ hasText: /추가 가능 1/u }).waitFor();
  await page.locator('#commit-import').click();
  await page.locator('#learning-summary').filter({ hasText: /댓글 1/u }).waitFor();
  assert.equal(await page.locator('#current-profile option:checked').textContent(), '복원 프로필');
  assert.equal(await page.locator('#override-register').inputValue(), 'friendly');
  assert.equal(await page.locator('#learned-samples').getByText(imported.samples[0].text).count(), 1);
  const result = await page.evaluate(async () => {
    const store = await import(chrome.runtime.getURL('learning-store.js'));
    return Object.fromEntries((await store.getLearning()).profiles.map(profile => [profile.name, store.profileSize(profile)]));
  });
  assert.deepEqual(result, { '기존 프로필': 0, '복원 프로필': 1 });
});
