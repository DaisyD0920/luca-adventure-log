import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const MP_DIR = path.join(ROOT, 'miniprogram');
const Core = require('../packages/core/index.js');

function walk(dir, ext) {
  let out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out = out.concat(walk(p, ext));
    else if (p.endsWith(ext)) out.push(p);
  }
  return out;
}

test('Mini Program static assets exist and stay well below the 2MB main package limit', () => {
  for (const card of Core.CARD_POOL) {
    const p = path.join(MP_DIR, 'assets', 'cards', `${card.id}.png`);
    assert.ok(fs.existsSync(p), `Missing card asset: ${p}`);
  }
  for (const tab of Core.TAB_META) {
    for (const suffix of ['', '-active']) {
      const p = path.join(MP_DIR, 'assets', 'icons', `tab-${tab.icon}${suffix}.png`);
      assert.ok(fs.existsSync(p), `Missing tab icon: ${p}`);
    }
  }

  let totalBytes = 0;
  for (const file of walk(MP_DIR, '')) {
    totalBytes += fs.statSync(file).size;
  }
  assert.ok(totalBytes < 1.5 * 1024 * 1024, `miniprogram/ exceeds 1.5MB safety cap (${totalBytes} bytes)`);
});

test('Mini Program WXML templates have balanced tags and valid referenced assets', () => {
  for (const file of walk(MP_DIR, '.wxml')) {
    const raw = fs.readFileSync(file, 'utf8');
    const stripped = raw.replace(/<!--[\s\S]*?-->/g, '');
    const stack = [];
    const tagRe = /<\/?([a-zA-Z0-9-]+)(?:\s+(?:"[^"]*"|'[^']*'|[^>"'/]|\/(?!>))*)?\s*(\/?)>/g;
    let m;
    while ((m = tagRe.exec(stripped))) {
      const full = m[0];
      const name = m[1];
      const selfClose = m[2] === '/' || name === 'input' || name === 'image';
      if (full.startsWith('</')) {
        const top = stack.pop();
        assert.equal(top, name, `Tag mismatch in ${file}: expected </${top}>, got </${name}>`);
      } else if (!selfClose) {
        stack.push(name);
      }
    }
    assert.equal(stack.length, 0, `Unclosed tags in ${file}: ${stack.join(', ')}`);
    assert.ok(!/\{\{[^}]*\\'[^}]*\}\}/.test(raw), `Avoid backslash-escaped single quotes inside WXML {{}} in ${file}`);

    for (const assetMatch of raw.matchAll(/\/assets\/[a-zA-Z0-9_./-]+\.png/g)) {
      if (assetMatch[0].includes('{{')) continue;
      const diskPath = path.join(MP_DIR, assetMatch[0]);
      assert.ok(fs.existsSync(diskPath), `Missing asset ${assetMatch[0]} referenced in ${file}`);
    }
  }
});

test('Mini Program app.json enables iPad resizable layout', () => {
  const appJson = JSON.parse(fs.readFileSync(path.join(MP_DIR, 'app.json'), 'utf8'));
  assert.equal(appJson.resizable, true);
  assert.equal(appJson.window.navigationStyle, 'custom');
});

test('Mini Program index page builds all 6 view models and handles task completion + auto card draw', () => {
  const state = Core.defaultState();
  let pageCfg = null;
  global.App = () => {};
  global.Component = () => {};
  global.Page = (cfg) => { pageCfg = cfg; };
  global.getApp = () => ({
    globalData: {
      layout: {
        isWide: true,
        isLandscape: true,
        capsuleTop: 24,
        capsuleHeight: 32,
        capsuleRightInset: 96,
        safeBottom: 0,
      },
      syncStatus: { status: 'local', message: '仅本机保存' },
      state,
    },
    subscribe() {},
    unsubscribe() {},
    updateLayoutMetrics() {},
    commitState() {},
    syncFromCloud: async () => ({ ok: false }),
  });
  global.wx = {
    getStorageSync() { return ''; },
    setStorageSync() {},
    env: { USER_DATA_PATH: '/tmp' },
    getFileSystemManager() {
      return {
        accessSync() { throw new Error('miss'); },
        writeFileSync() {},
        readFileSync() { return '{}'; },
      };
    },
    pageScrollTo() {},
  };

  delete require.cache[require.resolve('../miniprogram/pages/index/index.js')];
  require('../miniprogram/pages/index/index.js');
  assert.ok(pageCfg, 'Page config should be registered');

  const pageObj = {
    ...pageCfg,
    data: { ...pageCfg.data },
    setData(patch) { Object.assign(this.data, patch); },
  };
  pageObj._coverMap = {};
  pageObj.refreshAll();

  assert.equal(pageObj.data.homeVm.tasks.length, 5);
  assert.equal(pageObj.data.memoVm.rows.length, 7);
  assert.equal(pageObj.data.cardsVm.groups.length, 3);
  assert.equal(pageObj.data.balanceText, '0');

  pageObj.onToggleTask({ detail: { id: pageObj.data.homeVm.tasks[0].id } });
  pageObj.refreshAll();
  assert.equal(pageObj.data.homeVm.done, 1);
  assert.equal(pageObj.data.balanceText, '1');
  assert.equal(pageObj.data.modal?.type, 'card');
  assert.equal(pageObj.data.modal?.mode, 'draw');
});
