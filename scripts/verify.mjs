import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const files = [...new Set(execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
  encoding: 'utf8'
}).split('\0').filter(Boolean))];
const patterns = [
  /AIza[A-Za-z0-9_-]{35}|gh[pousr]_[A-Za-z0-9_]{30,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[A-Z0-9]{16}/u,
  /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/u
];
let links = 0;
for (const file of files) {
  assert(!/(^|\/)(?:\.env(?:\.|$)|credentials[^/]*\.json$|secrets[^/]*\.json$|browser-profile\/|exports\/)/u.test(file),
    `Sensitive tracked path: ${file}`);
  if (!existsSync(file) || !/\.(?:md|ts|mjs|json|html|css|ya?ml)$/u.test(file)) continue;
  const content = readFileSync(file, 'utf8');
  for (const pattern of patterns) assert(!pattern.test(content), `Sensitive pattern: ${file}`);
  if (!file.endsWith('.md')) continue;
  for (const [, link] of content.matchAll(/\]\(([^\s)]+)\)/gu)) {
    if (/^[a-z]+:|^#/iu.test(link)) continue;
    assert(existsSync(resolve(dirname(file), decodeURIComponent(link.split('#')[0]))), `Broken link in ${file}: ${link}`);
    links++;
  }
}

const manifest = JSON.parse(readFileSync('dist/manifest.json', 'utf8'));
assert.equal(manifest.manifest_version, 3);
assert.deepEqual(manifest.permissions, ['storage']);
for (const permission of ['host_permissions', 'optional_host_permissions', 'content_scripts', 'externally_connectable']) {
  assert(!(permission in manifest), permission);
}
assert.match(manifest.content_security_policy.extension_pages, /connect-src 'none'/u);
for (const target of [manifest.background.service_worker, manifest.options_ui.page, manifest.action.default_popup, "learning.html"]) {
  assert(existsSync(resolve('dist', target)), target);
}
const readme = readFileSync('README.md', 'utf8');
for (const filename of ['project-cafe-assistant-chrome.zip', 'project-cafe-assistant-edge.zip']) {
  assert(readme.includes(filename), filename);
}
for (const feature of ['Mock', 'READY_WITH_LIMITATIONS']) assert(readme.includes(feature), feature);
console.log(`Verified MV3 permissions, referenced assets, ${links} local links and sensitive patterns across ${files.length} paths.`);
