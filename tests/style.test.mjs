import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyze, combine, confidence, emptyFeatures, example, infer, readPreferences } from '../dist/style.js';
import { prepareImport } from '../dist/import-style.js';
import { defaults, distinguish, validateCandidates } from '../dist/domain.js';
import { mock, requestBody } from '../dist/provider.js';
import { fixtureProfiles, syntheticRows } from './style-fixtures.mjs';

test('controlled 100 Korean and 100 Japanese samples span 10 distinct profile fixtures per language', () => {
  for (const [locale, profiles] of Object.entries(fixtureProfiles)) {
    assert.equal(profiles.length, 10);
    assert.equal(profiles.flatMap(profile => profile.samples).length, 100);
    const names = new Set();
    for (const profile of profiles) {
      const total = emptyFeatures();
      for (const text of profile.samples) {
        const row = example(text);
        assert.equal(row.locale, locale);
        combine(total, row.features);
      }
      names.add(profile.name);
      assert.equal(total.sentences, 10);
      assert.equal(total.counts[`register:${profile.register}`], 10, profile.name);
      assert.equal(infer(total).register, profile.register, profile.name);
    }
    assert.equal(names.size, 10);
  }
});

test('counts endings in final position, punctuation runs, mixed scripts, vocabulary and safe repeated expressions', () => {
  const ko = analyze('그리고 공감해요! 좋아요?! ㅎㅎ\n좋네요... 😊😊', 'ko');
  assert.equal(ko.sentences, 3);
  assert.equal(ko.counts['end:요'], 2);
  assert.equal(ko.counts['end:네요'], 1);
  assert.equal(ko.counts.exclaim, 2);
  assert.equal(ko.counts.question, 1);
  assert.equal(ko.counts['punct:exclaim'], 2);
  assert.equal(ko.counts.ellipsis, 1);
  assert.equal(ko.counts.emoji, 2);
  assert.equal(ko.counts.emoticon, 1);
  assert.equal(ko.counts.linebreaks, 1);
  assert.equal(ko.counts['start:그리고'], 1);
  assert.equal(ko.counts['safe:공감해요'], 1);
  assert(ko.counts.uniqueTokens <= ko.counts.tokens);
  const ja = analyze('でも、いいですね！笑\n이 부분도 좋네요. 雨が降るかも…', 'ja');
  assert.equal(ja.counts.mixed, 1);
  assert.equal(ja.counts['end:かも'], 1);
  assert.equal(ja.counts['end:ですね'], 1);
  assert.equal(ja.counts['end:네요'], 1);
  assert.equal(ja.counts['start:でも'], 1);
  assert.equal(ja.counts.emoticon, 1);
  const informal = analyze('そして公園へ行ったよ笑。面白いww！', 'ja');
  assert.equal(informal.counts.emoticon, 2);
  assert.equal(informal.counts['end:よ'], 1);
  assert.equal(informal.counts['start:そして'], 1);
});

test('confidence and aggregate correctness across all requested scales', () => {
  const texts = syntheticRows(10000);
  const cumulative = emptyFeatures();
  let previous = 0;
  for (const size of [0, 1, 5, 10, 20, 50, 100, 500, 1000, 5000, 10000]) {
    for (let i = previous; i < size; i++) combine(cumulative, example(texts[i]).features);
    assert.equal(cumulative.comments, size);
    assert.equal(cumulative.sentences, size);
    assert.equal(confidence(size), size === 0 ? 'none' : size < 5 ? 'low' : size < 20 ? 'medium' : 'high');
    if (size < 5) assert.deepEqual(infer(cumulative), {});
    previous = size;
  }
  const detached = texts.slice(138, 148).map(text => example(text).features);
  detached.forEach(sample => combine(cumulative, sample, -1));
  assert.equal(cumulative.comments, 9990);
  detached.forEach(sample => combine(cumulative, sample));
  const independent = emptyFeatures();
  for (const text of texts) combine(independent, example(text).features);
  assert.deepEqual(cumulative, independent);
});

test('rejects identifiable information and unsupported learning data', () => {
  for (const value of ['이름: 예시', '０１０－００００－００００', 'example＠example.invalid', '東京都架空町一丁目', '박예시님 반갑습니다', '우리 딸 이야기', '제 가족', '診断を受けました']) {
    assert.throws(() => example(value), { message: 'sensitive' });
  }
  assert.throws(() => example('⌛'), { message: 'language' });
  assert.throws(() => readPreferences({ hint: { emoji: 7 }, include: '', exclude: '' }), { message: 'invalid' });
});

test('reads TXT, escaped CSV and versioned JSON, drops duplicates or rejected rows, and cancels staged analysis', async () => {
  const txt = await prepareImport('비가 그쳤네요.\r\n 비가 그쳤네요.\n 전화번호 010-0000-0000\n', 'txt');
  assert.equal(txt.rows.length, 1);
  assert.equal(txt.duplicates, 1);
  assert.equal(txt.invalid, 1);
  const csv = await prepareImport('text,locale,created\n"첫 줄이에요.\n""다음 줄""이에요.",ko,12\n', 'csv');
  assert.equal(csv.rows[0].text, '첫 줄이에요.\n"다음 줄"이에요.');
  assert.equal(csv.rows[0].created, 12);
  const data = { version: 1, profile: { name: '테스트', preferences: { hint: { emoji: 0 }, include: '', exclude: '' } },
    samples: [{ text: '面白いですね。', locale: 'ja', created: 13 }] };
  const json = await prepareImport(JSON.stringify(data), 'json');
  assert.equal(json.rows[0].locale, 'ja');
  assert.deepEqual(json.profile, data.profile);
  await assert.rejects(prepareImport('other\n내용', 'csv'), { message: 'invalid' });
  await assert.rejects(prepareImport('text\n"열린 따옴표', 'csv'), { message: 'invalid' });
  await assert.rejects(prepareImport('{"version":2}', 'json'), { message: 'invalid' });
  const controller = new AbortController();
  await assert.rejects(prepareImport(syntheticRows(600).join('\n'), 'txt', controller.signal, done => {
    if (done >= 128) controller.abort(new Error('cancelled'));
  }), { message: 'cancelled' });
});

test('style request only serializes safe preference fields and varied mock outputs change with user profile', async () => {
  const article = { title: '산책', body: '주말에 가볍게 공원을 걸었어요.', source: 'synthetic', options: defaults.profile.settings };
  const none = await mock(article, 'ko', new AbortController().signal);
  const hint = { register: 'casual', emoji: 2, finish: 'ellipsis', length: 'short', raw: 'LEARNING_TEXT', profile: 'PROFILE_ID' };
  const personal = await mock(article, 'ko', new AbortController().signal, hint);
  assert.notDeepEqual(none.output, personal.output);
  assert(personal.output.candidates.every(candidate => candidate.includes('…')));
  assert(personal.output.candidates.every(candidate => /[😊🙂✨]/u.test(candidate)));
  const payload = JSON.parse(requestBody(article, 'ko', hint).contents[0].parts[0].text);
  assert.deepEqual(payload.learnedStyle, { length: 'short', register: 'casual', emoji: 2, finish: 'ellipsis' });
  assert(!JSON.stringify(payload).includes('LEARNING_TEXT'));
  assert(!JSON.stringify(payload).includes('PROFILE_ID'));
  assert.equal(payload.article.title, '산책');
  assert.equal(distinguish('산책할 때 참고하기 좋겠어요.', '산책할 때 참고하기 좋겠네요.', ''), false);
  assert.throws(() => validateCandidates({ candidates: ['제가 직접 써 봤어요.', '어떤 길인가요?', '이야기 반가워요.'] }, article, 'ko'), { message: 'response' });
});

test('fits purpose to context without forcing praise or sympathy', async () => {
  const options = { ...defaults.profile.settings, purpose: 'congrats' };
  const signal = new AbortController().signal;
  const good = { title: '합격 소식', body: '어제 합격했습니다.', options, source: 'synthetic' };
  const neutral = { ...good, title: '기록', body: '조용히 산책했어요.' };
  assert.match((await mock(good, 'ko', signal)).output.candidates[0], /축하/u);
  assert.doesNotMatch((await mock(neutral, 'ko', signal)).output.candidates.join(' '), /축하/u);
});
