import { DraftError } from './domain.js';
import type { Settings } from './domain.js';

interface Call { at: number; tokens: number; input: number }
export interface Usage {
  day: string;
  calls: number;
  tokens: number;
  recent: Call[];
  paused: boolean;
}

export function dailyUsage(value: Usage | undefined, now: number): Usage {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', dateStyle: 'short' }).format(now);
  const recent = value?.recent.filter(call => call.at > now - 60000) ?? [];
  return value?.day === day ? { ...value, recent } : { day, calls: 0, tokens: 0, recent, paused: false };
}

export function reserve(usage: Usage, options: Settings, now: number, input: number, tokens: number): Usage {
  const minuteInput = usage.recent.reduce((sum, call) => sum + call.input, 0);
  if (usage.paused || usage.calls >= options.dailyCalls || usage.tokens + tokens > options.dailyTokens ||
    usage.recent.length >= options.rpm || minuteInput + input > options.tpm) throw new DraftError('quota');
  return { ...usage, calls: usage.calls + 1, tokens: usage.tokens + tokens, recent: [...usage.recent, { at: now, tokens, input }] };
}
