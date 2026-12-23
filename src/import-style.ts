import { DraftError, record } from './domain.js';
import { duplicateKey, example, maxFile, maxSamples, readPreferences } from './style.js';
import type { Example, Preferences } from './style.js';

export interface ImportResult {
  rows: Example[];
  duplicates: number;
  invalid: number;
  profile?: { name: string; preferences: Preferences };
}

function csv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let closed = false;
  for (let index = 0; index < text.length; index++) {
    const letter = text[index];
    if (letter === '"' && quoted && text[index + 1] === '"') { field += '"'; index++; }
    else if (letter === '"' && quoted) { quoted = false; closed = true; }
    else if (letter === '"' && !field && !closed) quoted = true;
    else if (!quoted && (letter === ',' || letter === '\n')) {
      row.push(field);
      field = '';
      closed = false;
      if (row.length > 3) throw new DraftError('invalid');
      if (letter === '\n') {
        if (row.some(Boolean)) rows.push(row);
        if (rows.length > maxSamples + 1) throw new DraftError('quota');
        row = [];
      }
    } else if (!quoted && (closed || letter === '"')) throw new DraftError('invalid');
    else field += letter;
  }
  if (quoted) throw new DraftError('invalid');
  if ((field || row.length) && row.length < 3) rows.push([...row, field]);
  else if (row.length) throw new DraftError('invalid');
  return rows;
}

export function profileName(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 48 || /[\p{Cc}\p{Cf}]/u.test(value)) {
    throw new DraftError('invalid');
  }
  return value.normalize('NFC').trim();
}

function parse(text: string, format: string): { items: unknown[]; profile?: ImportResult['profile'] } {
  if (format === 'txt') return { items: text.split('\n').filter(line => line.trim()).map(text => ({ text })) };
  if (format === 'csv') {
    const [first, ...rest] = csv(text);
    const headers = first?.map(value => value.trim().toLowerCase()) ?? [];
    if (headers[0] !== 'text' || headers.some(header => !['text', 'locale', 'created'].includes(header)) ||
      new Set(headers).size !== headers.length || rest.some(row => row.length !== headers.length)) throw new DraftError('invalid');
    return { items: rest.map(row => Object.fromEntries(headers.map((key, i) => [key, key === 'created' && row[i] ? Number(row[i]) : row[i] || undefined]))) };
  }
  if (format !== 'json') throw new DraftError('invalid');
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { throw new DraftError('invalid'); }
  if (Array.isArray(parsed)) return { items: parsed.map(value => typeof value === 'string' ? { text: value } : value) };
  const value = record(parsed);
  if (value.version !== 1 || !Array.isArray(value.samples)) throw new DraftError('invalid');
  const profile = record(value.profile);
  return { items: value.samples, profile: { name: profileName(profile.name), preferences: readPreferences(profile.preferences) } };
}

export async function prepareImport(
  file: string, format: string, signal?: AbortSignal, progress?: (done: number, total: number) => void
): Promise<ImportResult> {
  if (file.length > maxFile || new TextEncoder().encode(file).byteLength > maxFile) throw new DraftError('quota');
  signal?.throwIfAborted();
  const { items, profile } = parse(file.replace(/^\uFEFF/u, '').replace(/\r\n?/gu, '\n'), format);
  if (items.length > maxSamples) throw new DraftError('quota');
  const rows: Example[] = [];
  const seen = new Set<string>();
  let duplicates = 0;
  let invalid = 0;
  for (const [index, value] of items.entries()) {
    if (index % 128 === 0) {
      progress?.(index, items.length);
      await new Promise(resolve => setTimeout(resolve, 0));
      signal?.throwIfAborted();
    }
    try {
      const input = record(value);
      const row = example(input.text, input.locale, input.created as number | undefined);
      const key = duplicateKey(row.text);
      if (seen.has(key)) duplicates++;
      else { seen.add(key); rows.push(row); }
    } catch (error) {
      if (!(error instanceof DraftError)) throw error;
      invalid++;
    }
  }
  progress?.(items.length, items.length);
  return { rows, duplicates, invalid, profile };
}
