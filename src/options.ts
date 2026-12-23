import { defaults } from './domain.js';
import type { Settings } from './domain.js';
import { connect, display, element, loadModels, mountOptions, notice, readDraftOptions, t, usageText, writeDraftOptions } from './ui.js';
import type { Status } from './ui.js';

const send = connect();
const field = (id: string) => element<HTMLInputElement>(id);
const key = field('key');
const form = element<HTMLFormElement>('settings');
let initialized = false;
mountOptions(false);
loadModels();

function render(state: Status) {
  const { settings } = state;
  field('locale').value = settings.locale;
  field('theme').value = settings.theme;
  field('model').value = settings.model;
  field('daily-calls').value = String(settings.dailyCalls);
  field('daily-tokens').value = String(settings.dailyTokens);
  field('rpm').value = String(settings.rpm);
  field('tpm').value = String(settings.tpm);
  field('free-confirmed').checked = settings.freeConfirmed;
  key.value = '';
  display(settings);
  writeDraftOptions(settings.profile.settings);
  element('key-status').textContent = t(state.keySaved ? 'key-saved' : 'key-empty');
  element('usage-info').textContent = usageText(state);
  element<HTMLButtonElement>('probe').disabled = !state.liveAvailable;
}
display(defaults);
void send<Status>('status').then(state => { render(state); initialized = true; }).catch(notice);

field('locale').addEventListener('change', () => display({
  ...defaults, locale: field('locale').value as Settings['locale'], theme: field('theme').value as Settings['theme']
}));
field('theme').addEventListener('change', () => display({
  ...defaults, locale: field('locale').value as Settings['locale'], theme: field('theme').value as Settings['theme']
}));

form.addEventListener('submit', event => {
  event.preventDefault();
  if (!initialized) return;
  const settings: Settings = {
    locale: field('locale').value as Settings['locale'], theme: field('theme').value as Settings['theme'],
    model: field('model').value as Settings['model'], dailyCalls: field('daily-calls').valueAsNumber,
    dailyTokens: field('daily-tokens').valueAsNumber, rpm: field('rpm').valueAsNumber,
    tpm: field('tpm').valueAsNumber, freeConfirmed: field('free-confirmed').checked,
    profile: { version: 1, settings: readDraftOptions() }
  };
  void send<Status>('save', { settings, key: key.value.trim() || undefined }).then(state => {
    render(state);
    notice(undefined, 'saved');
  }).catch(notice);
});

function update(id: string, type: string, confirm = false) {
  element(id).addEventListener('click', () => {
    if (confirm && !window.confirm(t('confirm-clear'))) return;
    void send<Status>(type).then(state => {
      render(state);
      notice(undefined, 'saved');
    }).catch(notice);
  });
}
update('remove-key', 'removeKey');
update('clear', 'clear', true);
update('probe', 'probe');
