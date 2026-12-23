// This adapter is built for synthetic browser fixtures. No site is registered in the release.
type Editor = HTMLTextAreaElement | HTMLElement;

function get(editor: Editor): string {
  return editor instanceof HTMLTextAreaElement ? editor.value : editor.textContent ?? '';
}

function put(editor: Editor, value: string) {
  if (editor instanceof HTMLTextAreaElement) editor.value = value;
  else editor.textContent = value;
  editor.dispatchEvent(new Event('input', { bubbles: true }));
}

function fixtureEditor(): Editor | null {
  return document.querySelector<Editor>('[data-fixture-article] textarea[data-fixture-editor], [data-fixture-article] [contenteditable="true"][data-fixture-editor]');
}

export function fixtureArticle() {
  const root = document.querySelector('[data-fixture-article]');
  if (!root) return null;
  const title = root.querySelector('[data-fixture-title]')?.textContent?.trim();
  const body = root.querySelector('[data-fixture-body]')?.textContent?.trim();
  return title && body ? { title, body, path: location.href } : null;
}

export function fixtureAppend(approved: { path: string; before: string; editor: Editor }, draft: string) {
  const editor = fixtureEditor();
  if (!editor || editor !== approved.editor || location.href !== approved.path || get(editor) !== approved.before || !draft.trim()) {
    return null;
  }
  const composed = approved.before ? `${approved.before}\n${draft}` : draft;
  put(editor, composed);
  return () => {
    if (location.href !== approved.path || fixtureEditor() !== editor || get(editor) !== composed) return false;
    put(editor, approved.before);
    return true;
  };
}
