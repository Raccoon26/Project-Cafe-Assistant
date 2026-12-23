import { DraftError, inspect, record } from './domain.js';
import type { Locale } from './domain.js';

export const maxSamples = 10000;
export const maxProfiles = 24;
export const maxComment = 500;
export const maxFile = 20 * 1024 * 1024;
export const registers = ['casual', 'friendly', 'polite'] as const;
export const finishes = ['period', 'exclaim', 'ellipsis'] as const;
const lengths = ['short', 'medium', 'long'] as const;

export interface StyleHint {
  length?: typeof lengths[number];
  register?: typeof registers[number];
  emoji?: 0 | 1 | 2;
  finish?: typeof finishes[number];
}

export interface Preferences {
  hint: StyleHint;
  include: string;
  exclude: string;
}

export interface Features {
  comments: number;
  characters: number;
  sentences: number;
  sentenceCharacters: number;
  counts: Record<string, number>;
}

export interface Example {
  text: string;
  locale: Locale;
  created: number;
  features: Features;
}

const sentenceRules = {
  ko: {
    end: /(?:같아요|더라고요|습니다|니다|네요|죠|요|구나|더라|겠다|한다|이야|네|다|어|해)$/u,
    polite: /(?:습니다|니다)$/u, friendly: /(?:같아요|더라고요|네요|죠|요)$/u,
    casual: /(?:구나|더라|겠다|한다|이야|네|다|어|해)$/u,
    question: /(?:까요|나요|니|인가요)$/u,
    entry: /^(?:그리고|그래서|그런데|다만|아|와|헉|음)(?=\s|[,!])/u,
    safe: /(?:그렇군요|그렇네요|이해돼요|공감해요|고마워요|감사합니다|좋겠어요|반갑네요|다행이에요)/gu
  },
  ja: {
    end: /(?:ですよね|ですね|ました|ません|です|ます|でしょう|かも|かな|だね|だよ|だ|ね|よ)$/u,
    polite: /(?:ました|ません|です|ます|でしょう)$/u, friendly: /(?:ですよね|ですね)$/u,
    casual: /(?:かも|かな|だね|だよ|だ|ね|よ)$/u,
    question: /(?:ですか|ますか|かな|でしょうか)$/u,
    entry: /^(?:そして|それで|でも|ただ|あっ|わあ|えっ|うーん)(?=\s|[、，！!\p{Script=Han}\p{Script=Katakana}])/u,
    safe: /(?:なるほど|わかります|分かります|そうですね|ありがとう|よかったですね|お疲れさま)/gu
  }
};

export const emptyFeatures = (): Features => ({
  comments: 0, characters: 0, sentences: 0, sentenceCharacters: 0, counts: {}
});

export function combine(target: Features, delta: Features, direction: 1 | -1 = 1): void {
  for (const key of ['comments', 'characters', 'sentences', 'sentenceCharacters'] as const) {
    target[key] += direction * delta[key];
  }
  for (const [key, value] of Object.entries(delta.counts)) {
    const next = (target.counts[key] ?? 0) + direction * value;
    if (next) target.counts[key] = next;
    else delete target.counts[key];
  }
}

export function scripts(text: string): { ko: number; ja: number; kana: number } {
  const kana = (text.match(/[\p{Script=Hiragana}\p{Script=Katakana}]/gu) ?? []).length;
  return {
    ko: (text.match(/\p{Script=Hangul}/gu) ?? []).length,
    ja: kana + (text.match(/\p{Script=Han}/gu) ?? []).length, kana
  };
}

const words = new Map<Locale, Intl.Segmenter>();
const glyph = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
function countGraphemes(text: string) { return [...glyph.segment(text)].length; }

export function analyze(text: string, locale: Locale): Features {
  const features = emptyFeatures();
  features.comments = 1;
  features.characters = countGraphemes(text);
  const count = (key: string, amount = 1) => {
    if (amount) features.counts[key] = (features.counts[key] ?? 0) + amount;
  };
  const composition = scripts(text);
  if (composition.ko && composition.kana) count('mixed');
  count('linebreaks', (text.match(/\n/gu) ?? []).length);
  count('emoji', [...glyph.segment(text)].filter(part => /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(part.segment)).length);
  const emoticons = /[ㅋㅎㅠㅜ]{2,}|\^{2,}|[（(][^\s()（）]{1,12}[_ω▽ェ][^\s()（）]{0,12}[)）]|(?:^|(?<=[\s\p{Script=Hiragana}\p{Script=Katakana}。！!]))笑(?=$|[\s。！？!?、])|(?:^|(?<=[\s\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}。！!]))[wｗ]+(?=$|[\s。！？!?、])/gu;
  count('emoticon', (text.match(emoticons) ?? []).length);
  count('repeat', (text.match(/([\p{L}])\1{2,}/gu) ?? []).length);
  count('ellipsis', (text.match(/\.{2,}|…+|⋯+/gu) ?? []).length);
  count('punct:comma', (text.match(/[,、，]/gu) ?? []).length);
  count('punct:period', (text.match(/[.。．]/gu) ?? []).length);
  count('punct:question', (text.match(/[?？]/gu) ?? []).length);
  count('punct:exclaim', (text.match(/[!！]/gu) ?? []).length);
  const segments = text.match(/[^.!?。！？…\n]+(?:[.!?。！？…]+|$)|[^.!?。！？…\n]+(?=\n)/gu) ?? [];
  for (const segment of segments) {
    const sentence = segment.replace(emoticons, '').trim();
    const stem = sentence.replace(/[\p{P}\p{S}\s\uFE0F\u200D]+$/gu, '');
    if (!/[\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u.test(stem)) continue;
    const script = scripts(stem);
    const rules = sentenceRules[script.ko > script.kana ? 'ko' : script.ja ? 'ja' : locale];
    const length = countGraphemes(stem);
    features.sentences++;
    features.sentenceCharacters += length;
    count(length <= 10 ? 'length:1-10' : length <= 25 ? 'length:11-25' : length <= 50 ? 'length:26-50' : 'length:51+');
    const ending = rules.end.exec(stem)?.[0];
    if (ending) count(`end:${ending}`);
    const register = rules.friendly.test(stem) ? 'friendly' : rules.polite.test(stem) ? 'polite' : rules.casual.test(stem) ? 'casual' : 'unknown';
    count(`register:${register}`);
    if (/[?？]/u.test(sentence) || rules.question.test(stem)) count('question');
    if (/[!！]/u.test(sentence)) count('exclaim');
    const start = rules.entry.exec(stem)?.[0];
    if (start) count(`start:${start}`);
    const expressions = new Set(stem.match(rules.safe) ?? []);
    if (expressions.size) count('empathy');
    for (const phrase of expressions) count(`safe:${phrase}`);
  }
  let segmenter = words.get(locale);
  if (!segmenter) {
    segmenter = new Intl.Segmenter(locale, { granularity: 'word' });
    words.set(locale, segmenter);
  }
  const tokens = [...segmenter.segment(text)].filter(token => token.isWordLike).map(token => token.segment);
  count('tokens', tokens.length);
  count('uniqueTokens', new Set(tokens).size);
  return features;
}

export const duplicateKey = (text: string) => text.normalize('NFKC').replace(/\s+/gu, ' ').trim().toLowerCase();

function inspectLearning(clean: string): void {
  inspect(clean);
  if (/(?:AIza[A-Za-z0-9_-]{35}|gh[pousr]_[A-Za-z0-9_]{30,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[A-Z0-9]{16})/u.test(clean)) {
    throw new DraftError('sensitive');
  }
  if (/(?:[가-힣]{2,4}\s*(?:님|씨)(?=[\s,.!?]|$)|[\p{Script=Han}]{2,5}(?:さん|様|ちゃん)(?=[\s、。がはにをと]|$)|[가-힣]+(?:로|길)\s*\d|[都道府県].{0,12}(?:丁目|番地)|(?:제|우리)\s*(?:가족|남편|아내|딸|아들)|(?:私|うち)の(?:家族|夫|妻|娘|息子))/u.test(clean)) {
    throw new DraftError('sensitive');
  }
}

export function example(text: unknown, locale?: unknown, created = Date.now()): Example {
  if (typeof text !== 'string' || !Number.isSafeInteger(created) || created < 0 || created > 8640000000000000) throw new DraftError('invalid');
  const clean = text.normalize('NFC').replace(/\r\n?/gu, '\n').trim();
  if (!clean || clean.length > maxComment) throw new DraftError('invalid');
  inspectLearning(clean);
  const evidence = scripts(clean);
  if (!evidence.ko && !evidence.ja) throw new DraftError('language');
  if (locale !== undefined && locale !== 'ko' && locale !== 'ja') throw new DraftError('language');
  const resolved = locale ?? (evidence.ko > evidence.kana ? 'ko' : 'ja');
  return { text: clean, locale: resolved, created, features: analyze(clean, resolved) };
}

export function readPreferences(value: unknown): Preferences {
  const source = record(value);
  const input = record(source.hint);
  const hint: StyleHint = {};
  if (lengths.some(length => input.length === length)) hint.length = input.length as StyleHint['length'];
  if (registers.some(register => input.register === register)) hint.register = input.register as StyleHint['register'];
  if (finishes.some(finish => input.finish === finish)) hint.finish = input.finish as StyleHint['finish'];
  if (input.emoji === 0 || input.emoji === 1 || input.emoji === 2) hint.emoji = input.emoji;
  for (const key of ['length', 'register', 'finish', 'emoji'] as const) {
    if (input[key] !== undefined && hint[key] === undefined) throw new DraftError('invalid');
  }
  const readPhrase = (phrase: unknown) => {
    if (typeof phrase !== 'string' || phrase.length > 32 || /\n/u.test(phrase)) throw new DraftError('invalid');
    const clean = phrase.normalize('NFC').trim();
    inspectLearning(clean);
    return clean;
  };
  const include = readPhrase(source.include);
  const exclude = readPhrase(source.exclude);
  if (include && exclude && duplicateKey(include).includes(duplicateKey(exclude))) throw new DraftError('invalid');
  return { hint, include, exclude };
}

export function confidence(n: number): 'none' | 'low' | 'medium' | 'high' {
  return n === 0 ? 'none' : n < 5 ? 'low' : n < 20 ? 'medium' : 'high';
}

export function infer(features: Features): StyleHint {
  const { comments, characters, sentences, counts } = features;
  if (comments < 5 || sentences < 5) return {};
  const hint: StyleHint = {};
  const mean = characters / comments;
  hint.length = mean < 26 ? 'short' : mean > 70 ? 'long' : 'medium';
  const ranked = registers.map(value => ({ value, count: counts[`register:${value}`] ?? 0 })).sort((a, b) => b.count - a.count);
  const first = ranked[0];
  if (first && first.count >= sentences * 0.65) hint.register = first.value;
  const emoji = (counts.emoji ?? 0) / comments;
  hint.emoji = emoji < 0.2 ? 0 : emoji > 0.85 ? 2 : 1;
  if ((counts.ellipsis ?? 0) / sentences >= 0.55) hint.finish = 'ellipsis';
  else if ((counts.exclaim ?? 0) / sentences >= 0.65) hint.finish = 'exclaim';
  else if ((counts['punct:period'] ?? 0) / sentences >= 0.7) hint.finish = 'period';
  return hint;
}
