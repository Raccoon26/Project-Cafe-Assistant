import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { basename, resolve } from 'node:path';

const root = resolve('build');
const unpacked = resolve(root, 'unpacked');
mkdirSync(root, { recursive: true });
rmSync(unpacked, { recursive: true, force: true });
mkdirSync(unpacked);
for (const entry of readdirSync('dist')) {
  if (entry !== 'content.js') cpSync(resolve('dist', entry), resolve(unpacked, entry));
}
cpSync('LICENSE', resolve(unpacked, 'LICENSE'));

const python = process.platform === 'win32' ? 'python' : 'python3';
for (const browser of ['chrome', 'edge']) {
  const output = resolve(root, `project-cafe-assistant-${browser}.zip`);
  execFileSync(python, ['-m', 'zipfile', '-c', output, ...readdirSync(unpacked)], {
    cwd: unpacked, stdio: 'inherit'
  });
  execFileSync(python, ['-m', 'zipfile', '-t', output], { stdio: 'inherit' });
  console.log(basename(output));
}
