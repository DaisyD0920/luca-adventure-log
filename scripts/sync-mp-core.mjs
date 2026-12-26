#!/usr/bin/env node
/**
 * 将 packages/core/ 同步到微信小程序与云函数目录，保持单一代码源（SSOT）。
 * 微信开发者工具不支持从 miniprogramRoot / cloudfunctionRoot 之外相对 require。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CORE_SRC = path.join(ROOT, 'packages', 'core');

const CLIENT_FILES = ['constants.js', 'date.js', 'format.js', 'state.js', 'validation.js', 'index.js'];

function copyFiles(files, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const file of files) {
    const src = path.join(CORE_SRC, file);
    const dst = path.join(destDir, file);
    const content = fs.readFileSync(src, 'utf8');
    fs.writeFileSync(dst, content, 'utf8');
  }
}

copyFiles(CLIENT_FILES, path.join(ROOT, 'miniprogram', 'core'));
copyFiles(['proxy-logic.js'], path.join(ROOT, 'cloudfunctions', 'adventure-api', 'core'));
copyFiles(CLIENT_FILES, path.join(ROOT, 'cloudfunctions', 'adventure-sync', 'core'));

console.log('[sync-mp-core] synced core files to miniprogram/core and cloudfunctions/*/core');
