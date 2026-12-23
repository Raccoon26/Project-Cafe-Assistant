import { defaults, DraftError } from './domain.js';
import type { Locale, Settings } from './domain.js';
import { display, element, labels, notice, t } from './ui.js';
import {
  addExamples, cloneProfile, countDuplicates, createProfile, deleteProfile, deleteSamples,
  exportProfile, getLearning, profileSize, reviseSample, searchSamples,
  setDefault, setLearning, transferSamples, updateProfile
} from './learning-store.js';
import type { LearnedProfile, Sample } from './learning-store.js';
import { prepareImport } from './import-style.js';
import type { ImportResult } from './import-style.js';
import { confidence, emptyFeatures, finishes, infer, maxFile, readPreferences, registers } from './style.js';
import type { Features, Preferences } from './style.js';

Object.assign(labels, {
  consent: ['직접 작성했거나 이용 권한이 있는 댓글의 로컬 저장·분석에 동의합니다.', '自分で書いた、または利用権限のあるコメントのローカル保存と分析に同意します。'],
  profiles: ['프로필', 'プロファイル'], 'profile-name': ['이름', '名前'], 'create-profile': ['만들기', '作成'],
  'save-profile': ['이름·설정 저장', '名前と設定を保存'], 'clone-profile': ['복제', '複製'], 'delete-profile': ['삭제', '削除'],
  'default-profile': ['기본 프로필', '既定のプロファイル'], analysis: ['문체 분석', '文体分析'],
  'analysis-language': ['분석 언어', '分析言語'], 'compare-profile': ['비교 프로필', '比較プロファイル'],
  metric: ['항목', '項目'], overrides: ['생성에 적용할 문체 수정', '生成に反映する文体を調整'],
  'overrides-note': ['위의 이름·설정 저장을 눌러 적용합니다.', '上の「名前と設定を保存」で適用します。'],
  'configured-style': ['직접 지정 문체', '手動指定の文体'],
  register: ['말투', '口調'], finish: ['문장 끝 문장부호', '文末の記号'],
  'learning-import': ['학습 데이터 추가·복원', '学習データの追加・復元'], 'paste-examples': ['댓글 입력', 'コメント入力'],
  'paste-note': ['여러 댓글은 한 줄에 하나씩 입력하세요. 줄바꿈이 있는 한 댓글은 단일 입력을 선택하세요.', '複数のコメントは1行に1件。改行を含む1件には単一入力を選んでください。'],
  'single-example': ['한 댓글로 추가', '1件として追加'], 'inspect-import': ['추가 검토', '追加内容を確認'],
  'inspect-file': ['파일 검토', 'ファイルを確認'], 'import-target': ['가져올 프로필', '取り込み先プロファイル'],
  'new-profile-restore': ['JSON에서 새 프로필 복원', 'JSONから新規プロファイルを復元'],
  progress: ['처리 진행률', '処理の進捗'], 'commit-import': ['확인하고 추가', '確認して追加'],
  'sample-list': ['학습 데이터 관리', '学習データ管理'], 'search-samples': ['검색', '検索'],
  all: ['전체', 'すべて'], 'from-date': ['시작 날짜', '開始日'], 'to-date': ['마지막 날짜', '終了日'],
  'previous-page': ['이전', '前へ'], 'next-page': ['다음', '次へ'], 'select-page': ['이 페이지 선택', 'このページを選択'],
  unselect: ['선택 해제', '選択解除'], 'delete-selected': ['선택 삭제', '選択分を削除'],
  'reset-profile': ['학습 데이터 초기화', '学習データを初期化'], 'transfer-profile': ['이동·복사할 프로필', '移動・コピー先'],
  'move-samples': ['선택 이동', '選択分を移動'], 'copy-samples': ['선택 복사', '選択分をコピー'],
  'export-samples': ['내보낼 때 댓글 원문 포함', 'エクスポートにコメント原文を含める'],
  'download-profile': ['프로필 내보내기', 'プロファイルをエクスポート'], 'edit-example': ['학습 댓글 편집', '学習コメントを編集'],
  'learn-date': ['최근 학습', '最終学習'], 'sample-count': ['댓글', 'コメント'], selected: ['선택', '選択'],
  none: ['없음', 'なし'], low: ['부족', '少ない'], medium: ['보통', '中程度'], high: ['충분', '十分'],
  'mean-comment': ['평균 댓글 길이', '平均コメント長'], 'mean-sentence': ['평균 문장 길이', '平均文長'],
  'style-confidence': ['데이터 충분성', 'データの充足度'], sentences: ['문장 수', '文数'], distribution: ['문장 길이 분포', '文長分布'],
  endings: ['주요 종결', '主な文末表現'], 'polite-rate': ['존댓말 비율 (분류 문장)', '敬体率（分類済みの文）'],
  'casual-rate': ['반말 비율 (분류 문장)', '常体率（分類済みの文）'], 'question-rate': ['질문형', '質問文'],
  'exclaim-rate': ['감탄형', '感嘆文'], 'empathy-rate': ['공감 표현', '共感表現'],
  starts: ['접속 표현·감탄사', '接続・感嘆詞'], 'safe-phrases': ['자주 쓰는 비민감 표현', 'よく使う非機微表現'],
  punctuation: ['쉼표 / 마침표 / 물음표 / 느낌표', '読点 / 句点 / 疑問符 / 感嘆符'],
  'format-stats': ['줄바꿈 / 이모티콘 / 이모지', '改行 / 顔文字 / 絵文字'],
  'repeat-stats': ['반복 문자 / 말줄임표', '文字の繰り返し / 省略記号'],
  'word-variety': ['어휘 다양성 (댓글 내)', '語彙の多様性（コメント内）'], mixed: ['한·일 혼용', '韓日混在'],
  'usable-count': ['추가 가능', '追加可能'], 'duplicate-count': ['중복', '重複'], 'invalid-count': ['제외 (형식·민감정보)', '除外（形式・機微情報）'],
  'added-count': ['추가 완료', '追加済み'], 'confirm-delete': ['선택한 항목을 삭제할까요?', '選択した項目を削除しますか？'],
  'confirm-reset': ['이 프로필의 학습 댓글을 모두 삭제할까요?', 'このプロファイルの学習コメントをすべて削除しますか？'],
  'confirm-delete-profile': ['이 프로필과 학습 댓글을 삭제할까요?', 'このプロファイルと学習コメントを削除しますか？'],
  'confirm-download': ['댓글 원문이 들어 있는 로컬 파일을 만들까요?', 'コメント原文を含むローカルファイルを作成しますか？'],
  'confirm-move': ['선택한 댓글을 옮길까요? 대상에 같은 댓글이 있으면 대상의 기존 항목을 유지합니다.', '選択したコメントを移動しますか？移動先に重複があれば既存データを保持します。'],
  'new-name': ['복제', 'コピー'], 'exported': ['내보내기를 시작했습니다.', 'エクスポートを開始しました。'],
  'edit-row': ['편집', '編集'], 'delete-row': ['삭제', '削除'],
  'learning-off': ['학습을 중단했습니다. 기존 데이터는 관리 화면에서 삭제할 수 있습니다.', '学習を停止しました。既存データは管理画面から削除できます。'],
  period: ['마침표', '句点'], exclaim: ['느낌표', '感嘆符'], ellipsis: ['말줄임표', '省略記号']
});

const field = (id: string) => element<HTMLInputElement>(id);
const select = (id: string) => element<HTMLSelectElement>(id);
const button = (id: string) => element<HTMLButtonElement>(id);
const toggle = field('enable-learning');
const current = select('current-profile');
const compare = select('compare-profile');
const target = select('transfer-profile');
const selected = new Set<string>();
let profiles: LearnedProfile[] = [];
let pageSamples: Sample[] = [];
let total = 0;
let offset = 0;
let searchVersion = 0;
let consentRevision = 0;
let changing = false;
let task: AbortController | undefined;
let pending: { result: ImportResult; destination: string | { name: string; preferences: Preferences } } | undefined;
let editing: Sample | undefined;
const settings = ((await chrome.storage.local.get('settings')).settings as Settings | undefined) ?? defaults;
const language = settings.locale;
const number = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
const date = new Intl.DateTimeFormat(language, { dateStyle: 'medium' });

for (const [id, choices] of [
  ['length', ['short', 'medium', 'long']], ['register', registers], ['emoji', ['0', '1', '2']], ['finish', finishes]
] as const) {
  const label = document.createElement('label');
  const title = document.createElement('span');
  title.dataset.label = id;
  const control = document.createElement('select');
  control.id = `override-${id}`;
  for (const key of ['auto', ...choices]) {
    const option = new Option(key, key === 'auto' ? '' : key);
    option.dataset.label = key;
    control.append(option);
  }
  label.append(title, control);
  element('overrides').append(label);
}
for (const id of ['include', 'exclude']) {
  const label = document.createElement('label');
  const caption = document.createElement('span');
  caption.dataset.label = id;
  const input = document.createElement('input');
  input.id = `override-${id}`;
  input.maxLength = 32;
  label.append(caption, input);
  element('overrides').append(label);
}
display(settings);
select('analysis-locale').value = language;

function options(control: HTMLSelectElement, entries: LearnedProfile[], value: string, blank = true) {
  const nodes = entries.map(item => new Option(item.name, item.id));
  control.replaceChildren(...(blank ? [new Option(t('none'), ''), ...nodes] : nodes));
  if (entries.some(item => item.id === value)) control.value = value;
}

const active = () => profiles.find(item => item.id === current.value);
const n = (value: number) => number.format(value);
const ratio = (value: number, denominator: number) => denominator ? `${n(100 * value / denominator)}%` : '—';
const mean = (value: number, denominator: number) => denominator ? n(value / denominator) : '—';

function renderAnalysis() {
  const found = active();
  element('details').hidden = !found;
  element('sample-section').hidden = !found;
  if (!found) return;
  const locale = select('analysis-locale').value as Locale;
  const alternate = profiles.find(item => item.id === compare.value);
  element('learning-summary').textContent = `${t('sample-count')} ${n(profileSize(found))} · ${t('learn-date')} ${found.last ? date.format(found.last) : '—'} · ${t('style-confidence')} ${t(confidence(found.totals[locale].comments))}`;
  const metrics: Record<string, (features: Features) => string> = {
    'mean-comment': f => mean(f.characters, f.comments),
    'mean-sentence': f => mean(f.sentenceCharacters, f.sentences),
    sentences: f => n(f.sentences),
    distribution: f => top(f, 'length', 4),
    endings: f => top(f, 'end', 6),
    'polite-rate': f => ratio((f.counts['register:polite'] ?? 0) + (f.counts['register:friendly'] ?? 0), f.sentences - (f.counts['register:unknown'] ?? 0)),
    'casual-rate': f => ratio(f.counts['register:casual'] ?? 0, f.sentences - (f.counts['register:unknown'] ?? 0)),
    'question-rate': f => ratio(f.counts.question ?? 0, f.sentences),
    'exclaim-rate': f => ratio(f.counts.exclaim ?? 0, f.sentences),
    'empathy-rate': f => ratio(f.counts.empathy ?? 0, f.sentences),
    starts: f => top(f, 'start', 6),
    'safe-phrases': f => top(f, 'safe', 6),
    punctuation: f => counts(f, ['punct:comma', 'punct:period', 'punct:question', 'punct:exclaim']),
    'format-stats': f => counts(f, ['linebreaks', 'emoticon', 'emoji']),
    'repeat-stats': f => counts(f, ['repeat', 'ellipsis']),
    'word-variety': f => ratio(f.counts.uniqueTokens ?? 0, f.counts.tokens ?? 0),
    mixed: f => ratio(f.counts.mixed ?? 0, f.comments),
    learning: f => Object.values(infer(f)).map(value => t(String(value))).join(' · ') || '—'
  };
  const rows = Object.entries(metrics).map(([key, metric]) => {
    const tr = document.createElement('tr');
    const label = document.createElement('th');
    label.scope = 'row';
    label.textContent = t(key);
    const first = document.createElement('td');
    first.textContent = metric(found.totals[locale] ?? emptyFeatures());
    const second = document.createElement('td');
    second.textContent = alternate ? metric(alternate.totals[locale]) : '—';
    tr.append(label, first, second);
    return tr;
  });
  const customized = document.createElement('tr');
  const title = document.createElement('th');
  title.scope = 'row';
  title.textContent = t('configured-style');
  customized.append(title);
  for (const item of [found, alternate]) {
    const cell = document.createElement('td');
    const preferences = item?.preferences;
    cell.textContent = preferences ? [
      ...Object.values(preferences.hint).map(value => t(String(value))),
      preferences.include && `${t('include')} ${preferences.include}`,
      preferences.exclude && `${t('exclude')} ${preferences.exclude}`
    ].filter(Boolean).join(' · ') || '—' : '—';
    customized.append(cell);
  }
  element('stats').replaceChildren(...rows, customized);
}
function top(features: Features, prefix: string, limit: number) {
  return Object.entries(features.counts).filter(([key]) => key.startsWith(`${prefix}:`))
    .sort((a, b) => b[1] - a[1]).slice(0, limit).map(([key, value]) => `${key.slice(prefix.length + 1)} (${n(value)})`).join(' · ') || '—';
}
function counts(features: Features, keys: string[]) { return keys.map(key => n(features.counts[key] ?? 0)).join(' / '); }

function draftPreferences() {
  const hint: Record<string, unknown> = {};
  for (const key of ['length', 'register', 'emoji', 'finish']) {
    const value = select(`override-${key}`).value;
    if (value !== '') hint[key] = key === 'emoji' ? Number(value) : value;
  }
  return readPreferences({ hint, include: field('override-include').value, exclude: field('override-exclude').value });
}

async function redraw(id = current.value) {
  const learning = await getLearning();
  profiles = learning.profiles;
  toggle.checked = learning.enabled;
  options(current, profiles, id, false);
  options(select('default-profile'), profiles, learning.defaultId ?? '');
  options(compare, profiles.filter(item => item.id !== current.value), compare.value);
  options(target, profiles.filter(item => item.id !== current.value), target.value, false);
  const found = active();
  field('profile-name').value = found?.name ?? '';
  for (const key of ['length', 'register', 'emoji', 'finish'] as const) {
    select(`override-${key}`).value = String(found?.preferences.hint[key] ?? '');
  }
  field('override-include').value = found?.preferences.include ?? '';
  field('override-exclude').value = found?.preferences.exclude ?? '';
  for (const key of ['save-profile', 'delete-profile', 'clone-profile']) button(key).disabled = !found;
  renderAnalysis();
  await reloadSamples();
}

function selectedLabel() {
  element('sample-count').textContent = `${n(total)} ${t('sample-count')} · ${t('selected')} ${n(selected.size)}`;
}

async function reloadSamples() {
  const timestamp = ++searchVersion;
  const id = current.value;
  if (!id) return;
  const locale = select('filter-locale').value as Locale | '';
  const from = field('from-date').value;
  const to = field('to-date').value;
  const result = await searchSamples(id, {
    text: field('search-samples').value, locale: locale || undefined,
    from: from ? new Date(`${from}T00:00:00`).getTime() : undefined,
    to: to ? new Date(`${to}T23:59:59.999`).getTime() : undefined, offset
  });
  if (timestamp !== searchVersion) return;
  if (!result.rows.length && result.total && offset) {
    offset = Math.floor((result.total - 1) / 40) * 40;
    return reloadSamples();
  }
  pageSamples = result.rows;
  total = result.total;
  element('learned-samples').replaceChildren(...pageSamples.map(row => {
    const li = document.createElement('li');
    const label = document.createElement('label');
    label.className = 'checkbox';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = selected.has(row.id);
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) selected.add(row.id);
      else selected.delete(row.id);
      selectedLabel();
    });
    label.append(checkbox, `${date.format(row.created)} · ${t(row.locale)}`);
    const text = document.createElement('p');
    text.textContent = row.text;
    const controls = document.createElement('div');
    controls.className = 'actions';
    for (const [key, action] of [
      ['edit-row', () => openEditor(row)],
      ['delete-row', () => { if (window.confirm(t('confirm-delete'))) run(async () => {
        await deleteSamples(row.profile, [row.id]);
        selected.delete(row.id);
        await redraw();
      }); }]
    ] as const) {
      const control = document.createElement('button');
      control.type = 'button';
      control.textContent = t(key);
      control.addEventListener('click', action);
      controls.append(control);
    }
    li.append(label, text, controls);
    return li;
  }));
  button('previous-page').disabled = offset === 0;
  button('next-page').disabled = offset + 40 >= total;
  selectedLabel();
}

function openEditor(row: Sample) {
  editing = row;
  element<HTMLTextAreaElement>('edit-example').value = row.text;
  select('edit-locale').value = row.locale;
  element('edit-status').textContent = '';
  element<HTMLDialogElement>('sample-editor').showModal();
}
button('close-editor').onclick = () => element<HTMLDialogElement>('sample-editor').close();
element<HTMLFormElement>('edit-sample-form').onsubmit = event => {
  event.preventDefault();
  const row = editing;
  if (!row || changing) return;
  changing = true;
  void reviseSample(row.profile, row.id, element<HTMLTextAreaElement>('edit-example').value, select('edit-locale').value as Locale).then(async () => {
    element<HTMLDialogElement>('sample-editor').close();
    await redraw();
  }).catch(error => { element('edit-status').textContent = t(error instanceof DraftError ? error.code : 'invalid'); })
    .finally(() => { changing = false; });
};

function run(action: () => Promise<void>) {
  if (changing || task) return;
  changing = true;
  void action().catch(notice).finally(() => { changing = false; });
}

current.onchange = () => { offset = 0; selected.clear(); invalidateImport(); void redraw().catch(notice); };
compare.onchange = renderAnalysis;
select('analysis-locale').onchange = renderAnalysis;
select('default-profile').onchange = () => run(async () => { await setDefault(select('default-profile').value || undefined); notice(undefined, 'saved'); });
toggle.onchange = () => {
  const enabled = toggle.checked;
  const revision = ++consentRevision;
  invalidateImport();
  void setLearning(enabled).then(() => {
    if (revision === consentRevision) notice(undefined, enabled ? 'saved' : 'learning-off');
  }).catch(error => {
    if (revision !== consentRevision) return;
    toggle.checked = !enabled;
    notice(error);
  });
};
button('create-profile').onclick = () => run(async () => {
  const created = await createProfile(field('profile-name').value);
  selected.clear();
  offset = 0;
  invalidateImport();
  await redraw(created.id);
});
button('save-profile').onclick = () => run(async () => {
  await updateProfile(current.value, field('profile-name').value, draftPreferences());
  await redraw();
  notice(undefined, 'saved');
});
button('clone-profile').onclick = () => run(async () => {
  const created = await cloneProfile(current.value, `${field('profile-name').value.slice(0, 39)} · ${t('new-name')}`);
  selected.clear();
  offset = 0;
  invalidateImport();
  await redraw(created.id);
});
button('delete-profile').onclick = () => {
  if (!window.confirm(t('confirm-delete-profile'))) return;
  run(async () => { await deleteProfile(current.value); selected.clear(); offset = 0; invalidateImport(); await redraw(); });
};
button('reset-profile').onclick = () => {
  if (!window.confirm(t('confirm-reset'))) return;
  run(async () => { await deleteSamples(current.value); selected.clear(); offset = 0; await redraw(); });
};
button('delete-selected').onclick = () => {
  if (!selected.size || !window.confirm(t('confirm-delete'))) return;
  run(async () => { await deleteSamples(current.value, [...selected]); selected.clear(); await redraw(); });
};
button('select-page').onclick = () => { pageSamples.forEach(sample => selected.add(sample.id)); void reloadSamples().catch(notice); };
button('unselect').onclick = () => { selected.clear(); void reloadSamples().catch(notice); };
button('previous-page').onclick = () => { offset = Math.max(0, offset - 40); void reloadSamples().catch(notice); };
button('next-page').onclick = () => { offset += 40; void reloadSamples().catch(notice); };
let searchTimer = 0;
for (const id of ['search-samples', 'filter-locale', 'from-date', 'to-date']) {
  element(id).addEventListener('input', () => {
    clearTimeout(searchTimer);
    offset = 0;
    searchTimer = window.setTimeout(() => void reloadSamples().catch(notice), 160);
  });
}
for (const [id, move] of [['move-samples', true], ['copy-samples', false]] as const) {
  button(id).onclick = () => {
    if (!selected.size || !target.value || (move && !window.confirm(t('confirm-move')))) return;
    run(async () => {
      const result = await transferSamples(current.value, target.value, [...selected], move);
      selected.clear();
      element('import-summary').textContent = `${t('added-count')} ${n(result.added)} · ${t('duplicate-count')} ${n(result.duplicates)}`;
      await redraw();
    });
  };
}
button('download-profile').onclick = () => {
  const raw = field('export-samples').checked;
  if (raw && !window.confirm(t('confirm-download'))) return;
  run(async () => {
    const result = await exportProfile(current.value, raw);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(result)], { type: 'application/json' }));
    link.download = 'cafe-style-profile.json';
    link.click();
    const url = link.href;
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notice(undefined, 'exported');
  });
};

function invalidateImport() {
  pending = undefined;
  button('commit-import').disabled = true;
  element('import-summary').textContent = '';
  if (task) task.abort(new DraftError('cancelled'));
}
for (const id of ['examples', 'single-example', 'import-file', 'import-target']) {
  element(id).addEventListener('input', invalidateImport);
}

function progress(done: number, total: number) {
  const bar = element<HTMLProgressElement>('progress');
  bar.max = Math.max(1, total);
  bar.value = done;
}
function workImport(action: (signal: AbortSignal) => Promise<void>) {
  if (task || changing) return;
  const controller = new AbortController();
  task = controller;
  progress(0, 1);
  element('import-progress').hidden = false;
  button('cancel-import').disabled = false;
  button('commit-import').disabled = true;
  notice();
  void action(controller.signal).catch(notice).finally(() => {
    task = undefined;
    element('import-progress').hidden = true;
    button('cancel-import').disabled = true;
    button('commit-import').disabled = !pending;
  });
}

function preview(fromFile: boolean) {
  if (!toggle.checked) { notice(new DraftError('policy')); return; }
  if (task || changing) return;
  invalidateImport();
  const profileId = current.value;
  const newProfile = fromFile && select('import-target').value === 'new';
  workImport(async signal => {
    let text = element<HTMLTextAreaElement>('examples').value;
    let format = 'txt';
    if (fromFile) {
      const file = field('import-file').files?.[0];
      if (!file) throw new DraftError('invalid');
      if (file.size > maxFile) throw new DraftError('quota');
      format = file.name.split('.').pop()?.toLowerCase() ?? '';
      try { text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()); }
      catch { throw new DraftError('invalid'); }
    } else if (field('single-example').checked) {
      text = JSON.stringify([text]);
      format = 'json';
    }
    const result = await prepareImport(text, format, signal, progress);
    if ((newProfile && !result.profile) || (!newProfile && !profileId)) throw new DraftError('invalid');
    const existing = newProfile ? 0 : await countDuplicates(profileId, result.rows, signal);
    signal.throwIfAborted();
    const available = result.rows.length - existing;
    element('import-summary').textContent = `${t('usable-count')} ${n(available)} · ${t('duplicate-count')} ${n(result.duplicates + existing)} · ${t('invalid-count')} ${n(result.invalid)}`;
    if (available || newProfile) pending = { result, destination: newProfile ? result.profile! : profileId };
  });
}
button('preview-text').onclick = () => preview(false);
button('preview-file').onclick = () => preview(true);
button('cancel-import').onclick = invalidateImport;
button('commit-import').onclick = () => {
  const confirmed = pending;
  if (!confirmed) return;
  workImport(async signal => {
    try {
      const result = await addExamples(confirmed.destination, confirmed.result.rows, signal, progress);
      pending = undefined;
      selected.clear();
      offset = 0;
      element('import-summary').textContent = `${t('added-count')} ${n(result.added)} · ${t('duplicate-count')} ${n(result.duplicates + confirmed.result.duplicates)}`;
      await redraw(result.id);
    } catch (error) {
      if (!signal.aborted) pending = confirmed;
      throw error;
    }
  });
};
try {
  await redraw();
  toggle.disabled = false;
  field('profile-name').disabled = false;
  button('create-profile').disabled = false;
} catch (error) { notice(error); }
