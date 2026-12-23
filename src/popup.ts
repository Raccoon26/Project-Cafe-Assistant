import { defaults, DraftError } from './domain.js';
import type { DraftInput, Locale } from './domain.js';
import { connect, display, element, mountOptions, notice, readDraftOptions, t, usageText, writeDraftOptions } from './ui.js';
import type { Status } from './ui.js';

interface Review {
  id: string;
  input: DraftInput;
  tokens: number;
  locale: Locale;
}

const form = element<HTMLFormElement>('article');
const panel = element('review-panel');
const draft = element<HTMLTextAreaElement>('draft');
const body = element<HTMLTextAreaElement>('body');
const title = element<HTMLInputElement>('post-title');
const source = element<HTMLSelectElement>('source');
const generate = element<HTMLButtonElement>('generate');
const back = element<HTMLButtonElement>('back');
const cancel = element<HTMLButtonElement>('cancel');
const holder = element('candidates');
const restore = element('restore');
let review: Review | undefined;
let candidates: string[] = [];
let previous: string[] = [];
let index = 0;
let revision = 0;

mountOptions(true);
display(defaults);
writeDraftOptions(defaults.profile.settings);

function showForm() {
  review = undefined;
  panel.hidden = true;
  form.hidden = false;
  generate.disabled = false;
  back.disabled = false;
  cancel.hidden = true;
}

const send = connect(() => {
  revision++;
  if (!panel.hidden) {
    showForm();
    notice(new DraftError('cancelled'));
  }
});

async function refresh(initial = false) {
  const state = await send<Status>('status');
  if (initial) {
    display(state.settings);
    writeDraftOptions(state.settings.profile.settings);
  }
  element('summary').textContent = `${t('local')} · ${usageText(state)}`;
}
void refresh(true).catch(notice);

element('open-settings').addEventListener('click', () => { void chrome.runtime.openOptionsPage(); });
element('sample').addEventListener('click', () => {
  if ((title.value || body.value) && !window.confirm(t('confirm-sample'))) return;
  source.value = 'synthetic';
  if (document.documentElement.lang === 'ja') {
    title.value = '週末の散歩';
    body.value = '雨が上がったので、公園をゆっくり散歩しました。池のそばの道が静かで気持ちよかったです。';
  } else {
    title.value = '주말 산책';
    body.value = '비가 그쳐서 공원 한 바퀴를 천천히 걸었어요. 연못 옆 길이 조용해서 걷기 좋았습니다.';
  }
});

async function prepare() {
  if (!form.reportValidity()) return;
  const expected = ++revision;
  notice();
  const input: DraftInput = {
    title: title.value, body: body.value, source: source.value as DraftInput['source'], options: readDraftOptions()
  };
  try {
    const result = await send<Review>('prepare', { input, mode: 'mock' });
    if (expected !== revision) return;
    review = result;
    const options = result.input.options;
    element('destination').textContent = `${t('local')} · ${t('estimate')} ${result.tokens}`;
    element('preview').textContent = [
      result.input.title, result.input.body, '',
      `${t('text-language')} ${t(result.locale)} · ${t('style')} ${t(options.style)} · ${t('length')} ${t(options.length)} · ${t('count')} ${options.count} · ${t('emoji')} ${t(String(options.emoji))}`,
      options.custom && `${t('custom')} ${options.custom}`,
      options.include && `${t('include')} ${options.include}`,
      options.exclude && `${t('exclude')} ${options.exclude}`
    ].filter(Boolean).join('\n');
    form.hidden = true;
    panel.hidden = false;
    element('review-title').focus();
  } catch (error) {
    if (expected === revision) notice(error);
  }
}

form.addEventListener('submit', event => { event.preventDefault(); void prepare(); });
form.addEventListener('input', () => { revision++; });

function renderCandidates(focus?: number) {
  element('results').hidden = candidates.length === 0;
  restore.hidden = previous.length === 0;
  holder.replaceChildren(...candidates.map((_value, position) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(position === index));
    button.textContent = `${t('candidate')} ${position + 1}`;
    button.addEventListener('click', () => { index = position; renderCandidates(position); });
    return button;
  }));
  draft.value = candidates[index] ?? '';
  if (focus !== undefined) (holder.children[focus] as HTMLElement | undefined)?.focus();
}

generate.addEventListener('click', () => {
  if (!review || generate.disabled) return;
  generate.disabled = true;
  back.disabled = true;
  cancel.hidden = false;
  notice(undefined, 'pending');
  const expected = revision;
  void send<string[]>('generate', { review: review.id }).then(values => {
    if (expected !== revision) return;
    previous = candidates;
    candidates = values;
    index = 0;
    form.hidden = true;
    panel.hidden = true;
    review = undefined;
    generate.disabled = false;
    back.disabled = false;
    cancel.hidden = true;
    renderCandidates();
    element('results-title').focus();
    notice();
  }).catch(error => {
    if (expected === revision) {
      showForm();
      notice(error);
    }
  }).finally(() => { void refresh().catch(() => undefined); });
});

function returnToForm() {
  revision++;
  showForm();
  body.focus();
  void send('cancel').catch(() => undefined);
}
back.addEventListener('click', () => { returnToForm(); notice(); });
cancel.addEventListener('click', () => { returnToForm(); notice(new DraftError('cancelled')); });
draft.addEventListener('input', () => { candidates[index] = draft.value; });
restore.addEventListener('click', () => {
  [candidates, previous] = [previous, candidates];
  index = 0;
  renderCandidates();
  draft.focus();
});
element('regenerate').addEventListener('click', () => {
  form.hidden = false;
  void prepare();
});
element('copy').addEventListener('click', () => {
  if (!draft.value.trim()) return notice(new DraftError('invalid'));
  void navigator.clipboard.writeText(draft.value).then(
    () => notice(undefined, 'copied'), () => notice(undefined, 'copy-error')
  );
});
