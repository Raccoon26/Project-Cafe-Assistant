import { DraftError } from './domain.js';
import type { Locale } from './domain.js';
import { combine, duplicateKey, emptyFeatures, example, maxProfiles, maxSamples, readPreferences } from './style.js';
import type { Example, Features, Preferences } from './style.js';
import { profileName } from './import-style.js';

export interface LearnedProfile {
  id: string;
  name: string;
  totals: Record<Locale, Features>;
  preferences: Preferences;
  last: number;
}

export interface Sample extends Example {
  id: string;
  profile: string;
  key: string;
}

interface LearningState { enabled: boolean; defaultId?: string }
const emptyState: LearningState = { enabled: false };
const allStores = ['profiles', 'samples', 'meta'];

function makeProfile(name: string, preferences: Preferences = { hint: {}, include: '', exclude: '' }): LearnedProfile {
  return {
    id: crypto.randomUUID(), name: profileName(name), totals: { ko: emptyFeatures(), ja: emptyFeatures() },
    preferences: readPreferences(preferences), last: 0
  };
}

function request<T>(query: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    query.onsuccess = () => resolve(query.result);
    query.onerror = () => reject(query.error);
  });
}

let opening: Promise<IDBDatabase> | undefined;
function open(): Promise<IDBDatabase> {
  if (!opening) {
    const query = indexedDB.open('project-cafe-learning', 1);
    query.onupgradeneeded = () => {
      const db = query.result;
      db.createObjectStore('profiles', { keyPath: 'id' });
      db.createObjectStore('meta');
      const samples = db.createObjectStore('samples', { keyPath: 'id' });
      samples.createIndex('identity', ['profile', 'key'], { unique: true });
      samples.createIndex('chronology', ['profile', 'created']);
    };
    opening = request(query).then(db => {
      db.onversionchange = () => { db.close(); opening = undefined; };
      return db;
    }).catch(error => { opening = undefined; throw error; });
  }
  return opening;
}

async function transaction<T>(
  write: boolean, work: (tx: IDBTransaction) => Promise<T>, signal?: AbortSignal
): Promise<T> {
  signal?.throwIfAborted();
  const db = await open();
  signal?.throwIfAborted();
  const tx = db.transaction(allStores, write ? 'readwrite' : 'readonly');
  const abort = () => { try { tx.abort(); } catch { /* already committed */ } };
  const complete = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(signal?.aborted ? signal.reason : tx.error ?? new DraftError('invalid'));
  });
  // A request may fail before work unwinds. Attach a handler immediately.
  void complete.catch(() => undefined);
  signal?.addEventListener('abort', abort, { once: true });
  try {
    const result = await work(tx);
    await complete;
    return result;
  } catch (error) {
    abort();
    await complete.catch(() => undefined);
    if (signal?.aborted) throw signal.reason;
    if (error instanceof DOMException && error.name === 'QuotaExceededError') throw new DraftError('quota');
    throw error;
  } finally {
    signal?.removeEventListener('abort', abort);
  }
}

async function state(tx: IDBTransaction): Promise<LearningState> {
  return await request(tx.objectStore('meta').get('state')) as LearningState | undefined ?? emptyState;
}

async function profile(tx: IDBTransaction, id: string): Promise<LearnedProfile> {
  const found = await request(tx.objectStore('profiles').get(id)) as LearnedProfile | undefined;
  if (!found) throw new DraftError('invalid');
  return found;
}

export function profileSize(value: LearnedProfile): number {
  return value.totals.ko.comments + value.totals.ja.comments;
}

const range = (id: string) => IDBKeyRange.bound([id, 0], [id, 8640000000000000]);
function chron(tx: IDBTransaction) { return tx.objectStore('samples').index('chronology'); }

async function latest(tx: IDBTransaction, id: string): Promise<number> {
  const cursor = await request(chron(tx).openCursor(range(id), 'prev'));
  return (cursor?.value as Sample | undefined)?.created ?? 0;
}

export function getLearning() {
  return transaction(false, async tx => ({
    ...(await state(tx)),
    profiles: await request(tx.objectStore('profiles').getAll()) as LearnedProfile[]
  }));
}

export function getSelected(id?: string) {
  return transaction(false, async tx => {
    const config = await state(tx);
    const selected = id ?? config.defaultId;
    if (!config.enabled || !selected) return undefined;
    return await request(tx.objectStore('profiles').get(selected)) as LearnedProfile | undefined;
  });
}

export function setLearning(enabled: boolean) {
  return transaction(true, async tx => {
    await request(tx.objectStore('meta').put({ ...(await state(tx)), enabled }, 'state'));
  });
}

export function setDefault(id?: string) {
  return transaction(true, async tx => {
    if (id) await profile(tx, id);
    await request(tx.objectStore('meta').put({ ...(await state(tx)), defaultId: id }, 'state'));
  });
}

async function create(tx: IDBTransaction, name: string, preferences?: Preferences): Promise<LearnedProfile> {
  const profiles = tx.objectStore('profiles');
  if (await request(profiles.count()) >= maxProfiles) throw new DraftError('quota');
  const found = makeProfile(name, preferences);
  await request(profiles.add(found));
  return found;
}

export function createProfile(name: string) {
  return transaction(true, tx => create(tx, name));
}

export function updateProfile(id: string, name: string, preferences: Preferences) {
  return transaction(true, async tx => {
    const found = await profile(tx, id);
    await request(tx.objectStore('profiles').put({ ...found, name: profileName(name), preferences: readPreferences(preferences) }));
  });
}

async function insert(
  tx: IDBTransaction, found: LearnedProfile, rows: Example[], progress?: (done: number, total: number) => void
): Promise<{ added: number; duplicates: number }> {
  const store = tx.objectStore('samples');
  const identity = store.index('identity');
  let size = profileSize(found);
  let added = 0;
  let duplicates = 0;
  for (const [index, row] of rows.entries()) {
    const key = duplicateKey(row.text);
    if (await request(identity.getKey([found.id, key])) !== undefined) duplicates++;
    else {
      if (size >= maxSamples) throw new DraftError('quota');
      size++;
      await request(store.add({ ...row, id: crypto.randomUUID(), profile: found.id, key } satisfies Sample));
      combine(found.totals[row.locale], row.features);
      found.last = Math.max(found.last, row.created);
      added++;
    }
    if ((index + 1) % 64 === 0 || index + 1 === rows.length) progress?.(index + 1, rows.length);
  }
  await request(tx.objectStore('profiles').put(found));
  return { added, duplicates };
}

async function requireConsent(tx: IDBTransaction) {
  if (!(await state(tx)).enabled) throw new DraftError('policy');
}

export function addExamples(
  destination: string | { name: string; preferences: Preferences }, rows: Example[],
  signal?: AbortSignal, progress?: (done: number, total: number) => void
) {
  return transaction(true, async tx => {
    await requireConsent(tx);
    const found = typeof destination === 'string' ? await profile(tx, destination) :
      await create(tx, destination.name, destination.preferences);
    return { id: found.id, ...await insert(tx, found, rows, progress) };
  }, signal);
}

export function reviseSample(id: string, sampleId: string, value: string, locale?: Locale) {
  return transaction(true, async tx => {
    await requireConsent(tx);
    const found = await profile(tx, id);
    const store = tx.objectStore('samples');
    const before = await request(store.get(sampleId)) as Sample | undefined;
    if (before?.profile !== id) throw new DraftError('invalid');
    const after = example(value, locale, before.created);
    const key = duplicateKey(after.text);
    const existing = await request(store.index('identity').getKey([id, key]));
    if (existing !== undefined && existing !== sampleId) throw new DraftError('duplicate');
    combine(found.totals[before.locale], before.features, -1);
    combine(found.totals[after.locale], after.features);
    await request(store.put({ ...after, id: sampleId, profile: id, key } satisfies Sample));
    await request(tx.objectStore('profiles').put(found));
  });
}

async function remove(tx: IDBTransaction, found: LearnedProfile, rows: Sample[]) {
  const store = tx.objectStore('samples');
  for (const row of rows) {
    await request(store.delete(row.id));
    combine(found.totals[row.locale], row.features, -1);
  }
  found.last = await latest(tx, found.id);
  await request(tx.objectStore('profiles').put(found));
}

async function getRows(tx: IDBTransaction, id: string, keys?: string[]): Promise<Sample[]> {
  if (!keys) return await request(chron(tx).getAll(range(id))) as Sample[];
  if (keys.length > maxSamples) throw new DraftError('invalid');
  const rows: Sample[] = [];
  for (const key of new Set(keys)) {
    const row = await request(tx.objectStore('samples').get(key)) as Sample | undefined;
    if (row?.profile === id) rows.push(row);
  }
  return rows;
}

export function deleteSamples(id: string, keys?: string[]) {
  return transaction(true, async tx => {
    const found = await profile(tx, id);
    await remove(tx, found, await getRows(tx, id, keys));
  });
}

export function deleteProfile(id: string) {
  return transaction(true, async tx => {
    const found = await profile(tx, id);
    await remove(tx, found, await getRows(tx, id));
    await request(tx.objectStore('profiles').delete(id));
    const config = await state(tx);
    if (config.defaultId === id) await request(tx.objectStore('meta').put({ enabled: config.enabled }, 'state'));
  });
}

export function cloneProfile(id: string, name: string) {
  return transaction(true, async tx => {
    await requireConsent(tx);
    const found = await profile(tx, id);
    const copy = await create(tx, name, found.preferences);
    await insert(tx, copy, await getRows(tx, id));
    return copy;
  });
}

export function transferSamples(source: string, destination: string, keys: string[], move: boolean) {
  return transaction(true, async tx => {
    await requireConsent(tx);
    if (source === destination) throw new DraftError('invalid');
    const from = await profile(tx, source);
    const into = await profile(tx, destination);
    const rows = await getRows(tx, source, keys);
    const { added, duplicates } = await insert(tx, into, rows);
    if (move) await remove(tx, from, rows);
    return { added, duplicates };
  });
}

export function countDuplicates(id: string, rows: Example[], signal?: AbortSignal) {
  return transaction(false, async tx => {
    await profile(tx, id);
    const index = tx.objectStore('samples').index('identity');
    let duplicates = 0;
    for (const row of rows) if (await request(index.getKey([id, duplicateKey(row.text)])) !== undefined) duplicates++;
    return duplicates;
  }, signal);
}

export function exportProfile(id: string, includeSamples: boolean) {
  return transaction(false, async tx => {
    const found = await profile(tx, id);
    const rows = includeSamples ? await getRows(tx, id) : [];
    return {
      version: 1,
      profile: { name: found.name, preferences: found.preferences },
      samples: rows.map(({ text, locale, created }) => ({ text, locale, created }))
    };
  });
}

export interface SampleFilter { text?: string; locale?: Locale; from?: number; to?: number; offset?: number }

export function searchSamples(id: string, filter: SampleFilter = {}) {
  return transaction(false, tx => new Promise<{ rows: Sample[]; total: number }>((resolve, reject) => {
    const rows: Sample[] = [];
    const search = duplicateKey(filter.text ?? '');
    const from = filter.from ?? 0;
    const to = filter.to ?? 8640000000000000;
    if (from > to) return resolve({ rows, total: 0 });
    const offset = filter.offset ?? 0;
    let total = 0;
    const query = chron(tx).openCursor(IDBKeyRange.bound([id, from], [id, to]), 'prev');
    query.onerror = () => reject(query.error);
    query.onsuccess = () => {
      const cursor = query.result;
      if (!cursor) { resolve({ rows, total }); return; }
      const sample = cursor.value as Sample;
      if ((!filter.locale || filter.locale === sample.locale) && (!search || sample.key.includes(search))) {
        if (total >= offset && rows.length < 40) rows.push(sample);
        total++;
      }
      cursor.continue();
    };
  }));
}

export function clearLearning() {
  return transaction(true, async tx => {
    await Promise.all(allStores.map(store => request(tx.objectStore(store).clear())));
  });
}
