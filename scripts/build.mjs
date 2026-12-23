import { execFileSync } from 'node:child_process';
import { cpSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

rmSync('dist', { recursive: true, force: true });
execFileSync(process.execPath, [resolve('node_modules/typescript/bin/tsc')], { stdio: 'inherit' });
cpSync('extension', 'dist', { recursive: true });
