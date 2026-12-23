export const limits = { title: 120, body: 3000, style: 60, phrase: 32, candidates: 5, output: 220 };

export const modelIds = ['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.8-flash'] as const;
export const styles = ['casual', 'friendly', 'polite', 'empathy', 'question', 'info', 'custom'] as const;
export const lengths = ['auto', 'short', 'medium', 'long'] as const;
export const languages = ['auto', 'ko', 'ja'] as const;
export const sources = ['synthetic', 'public', 'private'] as const;
export type Model = typeof modelIds[number];
export type Style = typeof styles[number];
export type Locale = 'ko' | 'ja';
type Language = typeof languages[number];

export interface DraftOptions {
  language: Language;
  style: Style;
  length: typeof lengths[number];
  count: number;
  emoji: number;
  custom: string;
  include: string;
  exclude: string;
}

export interface DraftInput {
  title: string;
  body: string;
  source: typeof sources[number];
  options: DraftOptions;
}

export interface StyleProfile {
  version: 1;
  settings: DraftOptions;
}

export interface Settings {
  locale: Locale;
  theme: 'system' | 'light' | 'dark';
  model: Model;
  dailyCalls: number;
  dailyTokens: number;
  rpm: number;
  tpm: number;
  freeConfirmed: boolean;
  profile: StyleProfile;
}

export const defaults: Settings = {
  locale: 'ko', theme: 'system', model: 'gemini-helium',
  dailyCalls: 10, dailyTokens: 25000, rpm: 2, tpm: 10000, freeConfirmed: false,
  profile: {
    version: 1, settings: {
      language: 'auto', style: 'friendly', length: 'auto', count: 3,
      emoji: 0, custom: '', include: '', exclude: ''
    }
  }
};

export type ErrorCode = 'invalid' | 'private' | 'sensitive' | 'language' | 'policy' | 'busy' |
  'expired' | 'cancelled' | 'timeout' | 'quota' | 'credentials' | 'model' | 'network' | 'response';

export class DraftError extends Error {
  constructor(readonly code: ErrorCode) { super(code); }
}

export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new DraftError('invalid');
  return value as Record<string, unknown>;
}

function choice<T>(value: unknown, values: readonly T[]): T {
  const result = values.find(candidate => candidate === value);
  if (result === undefined) throw new DraftError('invalid');
  return result;
}

export function bounded(value: unknown, maximum: number, minimum = 1): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < minimum || value > maximum) {
    throw new DraftError('invalid');
  }
  return value;
}

function text(value: unknown, maximum: number): string {
  if (typeof value !== 'string' || value.length > maximum) throw new DraftError('invalid');
  return value.normalize('NFC').trim();
}

export function readOptions(value: unknown): DraftOptions {
  const x = record(value);
  const options = {
    language: choice(x.language, languages), style: choice(x.style, styles),
    length: choice(x.length, lengths), count: bounded(x.count, limits.candidates),
    emoji: bounded(x.emoji, 2, 0), custom: text(x.custom, limits.style),
    include: text(x.include, limits.phrase), exclude: text(x.exclude, limits.phrase)
  };
  if (options.style === 'custom' && !options.custom) throw new DraftError('invalid');
  if (options.include && options.exclude && canonical(options.include).includes(canonical(options.exclude))) {
    throw new DraftError('invalid');
  }
  return options;
}

export function readInput(value: unknown): DraftInput {
  const x = record(value);
  const input = {
    title: text(x.title, limits.title), body: text(x.body, limits.body),
    source: choice(x.source, sources), options: readOptions(x.options)
  };
  if (!input.body) throw new DraftError('invalid');
  return input;
}

export function readSettings(value: unknown): Settings {
  const x = record(value);
  const profile = record(x.profile);
  if (profile.version !== 1 || typeof x.freeConfirmed !== 'boolean') throw new DraftError('invalid');
  return {
    locale: choice(x.locale, ['ko', 'ja'] as const), theme: choice(x.theme, ['system', 'light', 'dark'] as const),
    model: choice(x.model, modelIds), dailyCalls: bounded(x.dailyCalls, 100),
    dailyTokens: bounded(x.dailyTokens, 1000000, 1000), rpm: bounded(x.rpm, 30),
    tpm: bounded(x.tpm, 1000000, 1000), freeConfirmed: x.freeConfirmed,
    profile: { version: 1, settings: readOptions(profile.settings) }
  };
}

export const canonical = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[\p{Z}\p{P}\p{C}]/gu, '');

export function detectLanguage(text: string): Locale {
  const hangul = (text.match(/[\p{Script=Hangul}]/gu) ?? []).length;
  const kana = (text.match(/[\p{Script=Hiragana}\p{Script=Katakana}]/gu) ?? []).length;
  const han = (text.match(/\p{Script=Han}/gu) ?? []).length;
  if (hangul && kana && Math.min(hangul, kana) / Math.max(hangul, kana) >= 0.3) throw new DraftError('language');
  if (hangul > kana) return 'ko';
  if (kana || han) return 'ja';
  throw new DraftError('language');
}

const personal = [
  /[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/u,
  /(?:\+?\d[().\s-]*){8,}/u,
  /https?:\/\/|www\.|(?:password|api[_ -]?key|비밀번호|パスワード)\s*[:=]/iu,
  /(?:주민등록|전화번호|연락처|실명|이름\s*[:：]|주소\s*[:：]|계좌번호|住民票|電話番号|本名|氏名|住所\s*[:：]|口座番号)/u,
  /(?:진단|치료|질환|병원|처방|약물|약을|의료|아동|아이의|아기|신생아|자녀|임신|육아|子ども|子供|赤ちゃん|乳児|妊娠|育児|診断|治療|病院|処方|医療)/u
];

export function inspect(value: string): void {
  const clean = value.normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/gu, '');
  if (personal.some(pattern => pattern.test(clean))) throw new DraftError('sensitive');
}

export function inspectInput(input: DraftInput): void {
  if (input.source === 'private') throw new DraftError('private');
  inspect([input.title, input.body, input.options.custom, input.options.include, input.options.exclude].join('\n'));
}

function lengthLimit(length: DraftOptions['length']): number {
  return { auto: 155, short: 70, medium: 130, long: limits.output }[length];
}

export function validateCandidates(raw: unknown, input: DraftInput, locale: Locale): string[] {
  const { candidates } = record(raw);
  const { options } = input;
  if (!Array.isArray(candidates) || candidates.length !== options.count) throw new DraftError('response');
  const seen = new Set<string>();
  return candidates.map((item: unknown) => {
    if (typeof item !== 'string') throw new DraftError('response');
    const candidate = item.normalize('NFC').trim();
    const key = canonical(candidate);
    if (!key || candidate.length > lengthLimit(options.length) || seen.has(key) ||
      (options.exclude && key.includes(canonical(options.exclude))) ||
      (options.include && !key.includes(canonical(options.include))) ||
      /(?:제가|저도|私も|私は).{0,18}(?:구매했|써봤|복용|구입했|育て|買った|使った|服用)/u.test(candidate) ||
      /<(?:\/?[A-Za-z]|!)/u.test(candidate)) throw new DraftError('response');
    try {
      inspect(candidate);
      if (detectLanguage(candidate) !== locale) throw new DraftError('response');
    } catch {
      throw new DraftError('response');
    }
    seen.add(key);
    return candidate;
  });
}
