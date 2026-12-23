import {
  defaults, detectLanguage, DraftError, inspect, inspectInput, readInput, readSettings, record, validateCandidates
} from './domain.js';
import type { DraftInput, Locale, Settings } from './domain.js';
import { apiOrigin, gemini, liveAvailable, mock, outputTokens, requestBody } from './provider.js';
import { dailyUsage, reserve } from './usage.js';
import type { Usage } from './usage.js';

interface Saved {
  settings?: Settings;
  key?: string;
  mockUsage?: Usage;
  liveUsage?: Usage;
}

interface Review {
  id: string;
  expires: number;
  input: DraftInput;
  locale: Locale;
  mode: 'mock' | 'live';
  settings: Settings;
  body: object;
  inputTokens: number;
  tokens: number;
}

const ready = chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
let active: AbortController | undefined;

async function saved(): Promise<Saved> {
  await ready;
  return chrome.storage.local.get(['settings', 'key', 'mockUsage', 'liveUsage']);
}

async function status() {
  const state = await saved();
  return {
    settings: state.settings ?? defaults, keySaved: Boolean(state.key), liveAvailable,
    mock: dailyUsage(state.mockUsage, Date.now()), live: dailyUsage(state.liveUsage, Date.now())
  };
}

async function prepare(data: Record<string, unknown>): Promise<Review> {
  const { settings = defaults, key } = await saved();
  const input = readInput(data.input);
  inspectInput(input);
  const locale = input.options.language === 'auto' ? detectLanguage(input.title + input.body) : input.options.language;
  const mode = data.mode === 'live' ? 'live' : 'mock';
  if (mode === 'live' && (!liveAvailable || input.source !== 'synthetic')) throw new DraftError('policy');
  if (mode === 'live' && (!settings.freeConfirmed || !key)) throw new DraftError('credentials');
  const body = requestBody(input, locale);
  const inputTokens = new TextEncoder().encode(JSON.stringify(body)).length;
  return {
    id: crypto.randomUUID(), expires: Date.now() + 120000,
    input, locale, mode, settings, body, inputTokens, tokens: inputTokens + outputTokens
  };
}

async function run(review: Review, controller: AbortController): Promise<string[]> {
  const state = await saved();
  controller.signal.throwIfAborted();
  if (JSON.stringify(state.settings ?? defaults) !== JSON.stringify(review.settings)) throw new DraftError('expired');
  if (review.mode === 'live' && (!liveAvailable || !review.settings.freeConfirmed || !state.key)) {
    throw new DraftError('policy');
  }
  const field = review.mode === 'live' ? 'liveUsage' : 'mockUsage';
  const now = Date.now();
  const baseline = dailyUsage(state[field], now);
  const reserved = reserve(baseline, review.settings, now, review.inputTokens, review.tokens);
  await chrome.storage.local.set({ [field]: reserved });
  const timeout = setTimeout(() => controller.abort(new DraftError('timeout')), 20000);
  try {
    controller.signal.throwIfAborted();
    const result = review.mode === 'live' ?
      await gemini(review.settings.model, state.key ?? '', review.body, controller.signal) :
      await mock(review.input, review.locale, controller.signal);
    controller.signal.throwIfAborted();
    const candidates = validateCandidates(result.output, review.input, review.locale);
    const measured = 'tokens' in result ? result.tokens as number | undefined : undefined;
    if (measured !== undefined) {
      await chrome.storage.local.set({ [field]: { ...reserved, tokens: baseline.tokens + measured } });
    }
    return candidates;
  } catch (error) {
    if (review.mode === 'live' && error instanceof DraftError && error.code === 'quota') {
      await chrome.storage.local.set({ [field]: { ...reserved, paused: true } });
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

chrome.runtime.onConnect.addListener(port => {
  const sender = port.sender;
  const popup = sender?.url === chrome.runtime.getURL('popup.html');
  const options = sender?.url === chrome.runtime.getURL('options.html');
  if (sender?.id !== chrome.runtime.id || port.name !== 'cafe-ui' || (!popup && !options)) {
    port.disconnect();
    return;
  }

  let current: Review | undefined;
  let request: AbortController | undefined;
  let revision = 0;
  let connected = true;
  const post = (message: object) => {
    if (connected) port.postMessage(message);
  };
  const invalidate = () => {
    revision++;
    current = undefined;
    request?.abort(new DraftError('cancelled'));
  };
  const onPageChange = () => {
    invalidate();
    post({ event: 'invalidated' });
  };
  const onUpdate = (_tab: number, change: chrome.tabs.OnUpdatedInfo, tab: chrome.tabs.Tab) => {
    if (tab.active && change.status === 'loading') onPageChange();
  };
  if (popup) {
    chrome.tabs.onActivated.addListener(onPageChange);
    chrome.tabs.onUpdated.addListener(onUpdate);
  }
  port.onDisconnect.addListener(() => {
    connected = false;
    invalidate();
    if (popup) {
      chrome.tabs.onActivated.removeListener(onPageChange);
      chrome.tabs.onUpdated.removeListener(onUpdate);
    }
  });

  async function handle(data: Record<string, unknown>): Promise<unknown> {
    if (data.type === 'status') return status();
    if (options && data.type === 'save') {
      const settings = readSettings(data.settings);
      inspect([settings.profile.settings.custom, settings.profile.settings.include, settings.profile.settings.exclude].join('\n'));
      const prior = await saved();
      if (data.key !== undefined && (typeof data.key !== 'string' || !/^[A-Za-z0-9_-]{20,160}$/u.test(data.key))) {
        throw new DraftError('invalid');
      }
      const keyChanged = typeof data.key === 'string' && prior.key !== data.key;
      if (keyChanged) settings.freeConfirmed = false;
      await chrome.storage.local.set({ settings, ...(typeof data.key === 'string' && { key: data.key }) });
      return status();
    }
    if (options && (data.type === 'removeKey' || data.type === 'clear')) {
      await ready;
      if (active) throw new DraftError('busy');
      if (data.type === 'clear') await chrome.storage.local.clear();
      else {
        const { settings = defaults } = await saved();
        await chrome.storage.local.remove('key');
        await chrome.storage.local.set({ settings: { ...settings, freeConfirmed: false } });
      }
      return status();
    }
    if (options && data.type === 'probe') throw new DraftError('policy');
    if (!popup) throw new DraftError('invalid');
    if (data.type === 'cancel') {
      invalidate();
      return null;
    }
    if (data.type === 'prepare') {
      if (active) throw new DraftError('busy');
      const expected = ++revision;
      current = undefined;
      const review = await prepare(data);
      if (!connected || expected !== revision) throw new DraftError('cancelled');
      current = review;
      return {
        id: review.id, input: review.input, locale: review.locale, mode: review.mode,
        target: review.mode === 'mock' ? 'local' : apiOrigin, model: review.settings.model,
        tokens: review.tokens
      };
    }
    if (data.type === 'generate') {
      if (active) throw new DraftError('busy');
      const review = current;
      if (!review || data.review !== review.id || review.expires < Date.now()) throw new DraftError('expired');
      current = undefined;
      const controller = new AbortController();
      active = request = controller;
      try {
        return await run(review, controller);
      } finally {
        if (active === controller) active = undefined;
        request = undefined;
      }
    }
    throw new DraftError('invalid');
  }

  port.onMessage.addListener(message => {
    let data: Record<string, unknown>;
    try { data = record(message); } catch { return; }
    if (typeof data.id !== 'number') return;
    void handle(data).then(
      value => post({ id: data.id, value }),
      error => post({ id: data.id, error: error instanceof DraftError ? error.code : 'invalid' })
    );
  });
});
