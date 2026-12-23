import { DraftError, modelIds, styles, lengths, languages, purposes } from './domain.js';
import type { DraftOptions, ErrorCode, Locale, Settings } from './domain.js';
import type { Usage } from './usage.js';

export interface Status {
  settings: Settings;
  keySaved: boolean;
  liveAvailable: boolean;
  mock: Usage;
  live: Usage;
}

export const labels: Record<string, readonly [string, string]> = {
  duplicate: ['같은 댓글이 이미 있습니다.', '同じコメントがすでにあります。'],
  learning: ['문체 학습', '文体学習'],
  'active-profile': ['현재 프로필', '現在のプロファイル'],
  'profile-emoji': ['기본값이면 프로필 이모지 선호 반영', '既定値の場合は学習した絵文字設定を適用'],
  period: ['마침표', '句点'], exclaim: ['느낌표', '感嘆符'], ellipsis: ['말줄임표', '省略記号'],
  'learning-none': ['문체 학습 사용 안 함', '学習スタイルを使わない'],
  'learn-edit': ['편집본 학습 추가', '編集した文を学習に追加'],
  'confirm-edit': ['직접 수정했고 이용 권한이 있는 댓글을 이 프로필의 로컬 학습에 추가할까요?', '自分で編集し利用権限のあるコメントを、このプロファイルのローカル学習に追加しますか？'],
  'confirm-learn': ['확인하고 추가', '確認して追加'],
  'learned-added': ['편집본을 추가했습니다.', '編集した文を追加しました。'],
  purpose: ['댓글 목적', 'コメントの目的'],
  reaction: ['짧은 반응', '短い反応'], congrats: ['축하', 'お祝い'], comfort: ['위로', '励まし'],
  thanks: ['감사', '感謝'], chat: ['일반 대화', '会話'],
  title: ['댓글 초안', 'コメント下書き'], settings: ['설정', '設定'],
  article: ['게시글 확인', '投稿の確認'], sample: ['예시 불러오기', '例文を読み込む'],
  source: ['공개 범위', '公開範囲'], public: ['권한을 가진 공개 텍스트', '利用権限のある公開テキスト'],
  synthetic: ['합성 테스트 텍스트', 'テスト用の架空テキスト'], private: ['비공개·회원 전용·불명', '非公開・会員限定・不明'],
  'article-title': ['제목', 'タイトル'], body: ['본문', '本文'],
  manual: ['게시글은 직접 입력합니다. 네이버 읽기와 입력창 삽입은 잠겨 있습니다.', '投稿は手入力します。NAVER の読み取りとコメント欄への挿入は無効です。'],
  review: ['생성 내용 검토', '生成内容の確認'], back: ['뒤로', '戻る'],
  generate: ['확인하고 생성', '確認して生成'], cancel: ['취소', 'キャンセル'],
  results: ['댓글 후보', 'コメント候補'], edit: ['댓글 편집', 'コメントを編集'],
  copy: ['복사', 'コピー'], regenerate: ['다시 생성', '再生成'], restore: ['이전 후보 복원', '前の候補を復元'],
  api: ['API', 'API'], 'style-settings': ['문체', '文体'], usage: ['사용량', '使用量'],
  privacy: ['개인정보', 'プライバシー'],
  'api-policy': ['개인용 배포에서는 실제 Gemini 연결이 잠겨 있습니다. Mock에서는 API 키가 필요 없습니다.', '個人向け配布版では Gemini への実接続が無効です。モックに API キーは不要です。'],
  'api-key': ['API 키', 'API キー'], 'remove-key': ['키 삭제', 'キーを削除'], probe: ['연결 확인', '接続を確認'],
  'key-saved': ['로컬 키가 설정되어 있습니다.', 'ローカルキーが設定されています。'],
  'key-empty': ['저장된 키가 없습니다.', '保存されたキーはありません。'],
  model: ['무료 검토 후보', '無料枠の検討候補'], confirmed: ['전용 프로젝트의 무료 자격과 청구 비활성화 상태를 확인했습니다.', '専用プロジェクトの無料枠と課金の無効化を確認しました。'],
  locale: ['화면 언어', '画面言語'], theme: ['화면 테마', '表示テーマ'],
  system: ['시스템', 'システム'], light: ['라이트', 'ライト'], dark: ['다크', 'ダーク'],
  'daily-calls': ['일일 호출 상한', '1 日の呼び出し上限'], 'daily-tokens': ['일일 토큰 상한', '1 日のトークン上限'],
  rpm: ['분당 호출 상한', '1 分の呼び出し上限'], tpm: ['분당 입력 토큰 상한', '1 分の入力トークン上限'],
  'private-info': ['학습에 추가한 댓글만 기기에 저장됩니다. 게시글과 추가하지 않은 초안은 저장하지 않습니다.', '学習に追加したコメントだけを端末に保存します。投稿本文と未追加の下書きは保存しません。'],
  clear: ['로컬 데이터 초기화', 'ローカルデータを初期化'], save: ['설정 저장', '設定を保存'],
  'confirm-clear': ['이 확장의 키, 설정, 사용량, 문체 프로필과 학습 댓글을 초기화할까요?', 'この拡張機能のキー、設定、使用量、学習データを初期化しますか？'],
  'confirm-sample': ['현재 입력을 예시로 바꿀까요?', '入力内容を例文で置き換えますか？'],
  saved: ['저장했습니다.', '保存しました。'], copied: ['복사했습니다.', 'コピーしました。'],
  'copy-error': ['복사할 수 없습니다. 내용을 선택해 직접 복사하세요.', 'コピーできませんでした。テキストを選択してコピーしてください。'],
  pending: ['후보 생성 중…', '候補を生成しています…'], local: ['로컬 Mock · 외부 전송 없음', 'ローカルモック · 外部送信なし'],
  'local-usage': ['오늘 Mock 호출', '本日のモック呼び出し'], 'live-usage': ['실 API 호출', '実 API 呼び出し'],
  'estimate': ['추정 토큰', '推定トークン'], candidate: ['후보', '候補'],
  'text-language': ['댓글 언어', 'コメント言語'], style: ['문체', '文体'], length: ['길이', '長さ'],
  count: ['후보 수', '候補数'], emoji: ['이모티콘', '絵文字'], include: ['지정 표현', '入れる表現'],
  exclude: ['금지 표현', '避ける表現'], custom: ['사용자 지정', 'カスタム'],
  auto: ['자동', '自動'], ko: ['한국어', '韓国語'], ja: ['일본어', '日本語'],
  casual: ['일상체', 'くだけた口調'], friendly: ['친근한 존댓말', '親しみのある敬体'],
  polite: ['정중한 존댓말', '丁寧な敬体'], empathy: ['짧은 공감', '短い共感'],
  question: ['질문', '質問'], info: ['정보 공유', '情報共有'],
  short: ['짧게', '短め'], medium: ['보통', '標準'], long: ['길게', '長め'],
  '0': ['사용 안 함', 'なし'], '1': ['가끔', 'ときどき'], '2': ['자주', 'よく使う'],
  invalid: ['제목·본문과 설정을 다시 확인하세요.', '本文と設定を確認してください。'],
  sensitive: ['개인정보·민감정보 가능성이 있어 중단했습니다. 비민감 텍스트로 바꿔 주세요.', '個人情報・機微情報の可能性があるため停止しました。機微情報のない文に変更してください。'],
  language: ['댓글 언어를 직접 선택하세요.', 'コメント言語を選択してください。'],
  policy: ['정책 검토가 필요한 기능입니다. 로컬 Mock은 사용할 수 있습니다.', 'ポリシーの確認が必要です。ローカルモックは使用できます。'],
  busy: ['요청이 진행 중입니다.', '別のリクエストを処理中です。'],
  expired: ['확인 내용이 만료됐습니다. 다시 검토해 주세요.', '確認内容の有効期限が切れました。もう一度確認してください。'],
  cancelled: ['요청을 취소했습니다.', 'キャンセルしました。'],
  timeout: ['응답 시간이 초과되었습니다. 다시 검토한 뒤 요청하세요.', '制限時間を超えました。確認してからもう一度お試しください。'],
  quota: ['로컬 한도에 도달했습니다. 사용량을 확인하세요.', 'ローカル上限に達しました。使用量を確認してください。'],
  credentials: ['키와 프로젝트 상태를 확인하세요.', 'キーとプロジェクトの状態を確認してください。'],
  network: ['연결하지 못했습니다.', '接続できませんでした。'],
  response: ['후보 검증에 실패했습니다. 표현이나 길이를 바꿔 다시 시도하세요.', '候補を検証できませんでした。表現や長さを変えてお試しください。']
};

let locale: Locale = 'ko';
export function t(key: string) {
  return labels[key]?.[locale === 'ja' ? 1 : 0] ?? key;
}

export function display(settings: Settings) {
  locale = settings.locale;
  document.documentElement.lang = locale;
  document.documentElement.dataset.theme = settings.theme;
  document.querySelectorAll<HTMLElement>('[data-label]').forEach(node => { node.textContent = t(node.dataset.label ?? ''); });
}

export function element<T extends HTMLElement>(id: string): T {
  const target = document.getElementById(id);
  if (!target) throw new Error(id);
  return target as T;
}
const field = (id: string) => element<HTMLInputElement>(id);
const select = (id: string) => element<HTMLSelectElement>(id);

export function notice(error?: unknown, message?: string) {
  const banner = element('notice');
  const key = error instanceof DraftError ? error.code : error ? 'network' : message;
  banner.hidden = !key;
  banner.textContent = key === 'private' ?
    (locale === 'ja' ? '非公開・会員限定・公開範囲が不明なテキストは処理できません。' : '비공개·회원 전용·공개 범위 불명 텍스트는 처리할 수 없습니다.') :
    key ? t(key) : '';
}

function selectField(id: string, label: string, values: readonly string[]): HTMLLabelElement {
  const wrapper = document.createElement('label');
  const title = document.createElement('span');
  title.dataset.label = label;
  const select = document.createElement('select');
  select.id = id;
  select.append(...values.map(value => {
    const option = new Option(value, value);
    option.dataset.label = value;
    return option;
  }));
  wrapper.append(title, select);
  return wrapper;
}

export function mountOptions(collapsible: boolean) {
  const root = element('draft-options');
  const container = document.createElement(collapsible ? 'details' : 'div');
  if (collapsible) {
    const summary = document.createElement('summary');
    summary.dataset.label = 'style-settings';
    container.append(summary);
  }
  const grid = document.createElement('div');
  grid.className = 'columns';
  grid.append(
    selectField('language', 'text-language', languages), selectField('style', 'style', styles),
    selectField('purpose', 'purpose', purposes),
    selectField('length', 'length', lengths), selectField('count', 'count', ['1', '2', '3', '4', '5']),
    selectField('emoji', 'emoji', ['0', '1', '2'])
  );
  // Numeric candidate counts are distinct from numeric emoji values.
  grid.querySelectorAll('#count option').forEach(option => (option as HTMLOptionElement).removeAttribute('data-label'));
  for (const [id, max] of [['custom', 60], ['include', 32], ['exclude', 32]] as const) {
    const label = document.createElement('label');
    const caption = document.createElement('span');
    caption.dataset.label = id;
    const input = document.createElement('input');
    input.id = id;
    input.maxLength = max;
    label.append(caption, input);
    grid.append(label);
  }
  container.append(grid);
  root.append(container);
}

export function readDraftOptions(): DraftOptions {
  return {
    language: select('language').value as DraftOptions['language'],
    style: select('style').value as DraftOptions['style'],
    purpose: select('purpose').value as DraftOptions['purpose'],
    length: select('length').value as DraftOptions['length'],
    count: Number(select('count').value), emoji: Number(select('emoji').value),
    custom: field('custom').value, include: field('include').value, exclude: field('exclude').value
  };
}

export function writeDraftOptions(options: DraftOptions) {
  field('purpose').value = options.purpose ?? 'auto';
  for (const [id, value] of Object.entries(options)) field(id).value = String(value);
}

export function loadModels() {
  select('model').append(...modelIds.map(id => new Option(id, id)));
}

export function usageText(state: Status): string {
  return `${t('local-usage')} ${state.mock.calls}/${state.settings.dailyCalls} · ${t('estimate')} ${state.mock.tokens}/${state.settings.dailyTokens} · ${t('live-usage')} ${state.live.calls}`;
}

export function connect(onInvalidate?: () => void) {
  const port = chrome.runtime.connect({ name: 'cafe-ui' });
  let id = 0;
  let closed = false;
  const pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: DraftError) => void }>();
  port.onMessage.addListener(response => {
    if (response.event === 'invalidated') onInvalidate?.();
    const request = pending.get(response.id);
    if (!request) return;
    pending.delete(response.id);
    if (response.error) request.reject(new DraftError(response.error as ErrorCode));
    else request.resolve(response.value);
  });
  port.onDisconnect.addListener(() => {
    closed = true;
    for (const entry of pending.values()) entry.reject(new DraftError('network'));
    pending.clear();
  });
  return function send<T>(type: string, data: object = {}): Promise<T> {
    if (closed) return Promise.reject(new DraftError('network'));
    return new Promise<unknown>((resolve, reject) => {
      const request = ++id;
      pending.set(request, { resolve, reject });
      port.postMessage({ ...data, id: request, type });
    }) as Promise<T>;
  };
}
