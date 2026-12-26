#!/usr/bin/env node
/**
 * 将共享 SVG 资产（20 张勇气卡面、品牌插画、功能图标）预渲染为小程序轻量 PNG。
 * 使用 macOS 内置 qlmanage（WebKit 矢量引擎）确保手绘描边与弧线 100% 还原。
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'miniprogram', 'assets');
const CARDS_DIR = path.join(OUT_DIR, 'cards');
const ICONS_DIR = path.join(OUT_DIR, 'icons');

const { CARD_POOL, ICON_PATHS } = require(path.join(ROOT, 'packages', 'core', 'constants.js'));

fs.mkdirSync(CARDS_DIR, { recursive: true });
fs.mkdirSync(ICONS_DIR, { recursive: true });

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'luca-mp-assets-'));

function stripRootDimensions(svgText) {
  return svgText.replace(/<svg\b([^>]*)>/i, (_, attrs) => {
    const cleaned = attrs
      .replace(/\s+width="[^"]*"/gi, '')
      .replace(/\s+height="[^"]*"/gi, '');
    return `<svg${cleaned}>`;
  });
}

function renderBatch(items, size) {
  if (!items.length) return;
  const subDir = path.join(tmpDir, `batch-${size}-${Math.random().toString(36).slice(2, 7)}`);
  fs.mkdirSync(subDir, { recursive: true });
  const svgPaths = [];
  for (const item of items) {
    const svgPath = path.join(subDir, `${item.name}.svg`);
    fs.writeFileSync(svgPath, stripRootDimensions(item.svg), 'utf8');
    svgPaths.push({ svgPath, dest: item.dest });
  }
  execFileSync('qlmanage', ['-t', '-s', String(size), '-o', subDir, ...svgPaths.map((x) => x.svgPath)], {
    stdio: 'ignore',
  });
  for (const entry of svgPaths) {
    const rendered = `${entry.svgPath}.png`;
    if (!fs.existsSync(rendered)) {
      throw new Error(`Failed to render ${entry.svgPath}`);
    }
    fs.copyFileSync(rendered, entry.dest);
  }
}

function makeIconSvg(inner, { stroke = '#2F3B2A', fill = 'none', fillOpacity = 0, strokeWidth = 2.3, rotate = 0 } = {}) {
  const transform = rotate ? ` transform="rotate(${rotate} 12 12)"` : '';
  const fillAttr = fill === 'none' ? 'fill="none"' : `fill="${fill}" fill-opacity="${fillOpacity}"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g ${fillAttr} stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"${transform}>${inner}</g></svg>`;
}

// 1. 20 张勇气卡面插画（200x200）
const cardItems = CARD_POOL.map((card) => ({
  name: `card-${card.id}`,
  dest: path.join(CARDS_DIR, `${card.id}.png`),
  svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g fill="none" stroke="#2F3B2A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${card.art}</g></svg>`,
}));
renderBatch(cardItems, 200);

// 2. 品牌与主要插画
const brandItems160 = [
  {
    name: 'logo',
    dest: path.join(OUT_DIR, 'logo.png'),
    svg: fs.readFileSync(path.join(ROOT, 'public', 'assets', 'logo.svg'), 'utf8'),
  },
  {
    name: 'buddy-face',
    dest: path.join(OUT_DIR, 'buddy-face.png'),
    svg: fs.readFileSync(path.join(ROOT, 'public', 'assets', 'buddy-face.svg'), 'utf8'),
  },
  {
    name: 'gem',
    dest: path.join(OUT_DIR, 'gem.png'),
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
      <g transform="translate(4,0)">
        <path d="M7 2.5h10l4.5 8.2L12 29.5 2.5 10.7z" fill="#FFD34E" stroke="#2F3B2A" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M2.8 10.8h18.4M7.2 3l4.8 7.8L16.8 3M12 10.8v18.2" fill="none" stroke="#2F3B2A" stroke-width="1.8" stroke-linejoin="round" opacity=".75"/>
      </g>
    </svg>`,
  },
];
renderBatch(brandItems160, 140);

const emptyItems = [
  {
    name: 'empty-words',
    dest: path.join(OUT_DIR, 'empty-words.png'),
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 140">
      <g stroke="#2F3B2A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
        <ellipse cx="100" cy="125" rx="66" ry="8" fill="#DCEBC9" stroke="none"/>
        <path d="M28 102c24-12 48-12 72-2 24-10 48-10 72 2V46c-24-10-48-10-72 2-24-12-48-12-72-2z" fill="#FFFDF4"/>
        <path d="M100 50v50"/>
        <path d="M40 63h31M40 75h25M160 63h-31M160 75h-25" stroke-width="3" opacity=".4"/>
        <path d="M100 45c0-17 11-28 29-30-2 18-11 28-29 30z" fill="#8DC26A" stroke-width="3.5"/>
        <path d="M100 45c-2-13-11-21-24-21 2 13 10 20 24 21z" fill="#5E9B45" stroke-width="3.5"/>
        <path d="M162 24l3 7 7 1-5.5 4.8 1.7 7.2-6.2-3.8-6.2 3.8 1.7-7.2-5.5-4.8 7-1z" fill="#FFD34E" stroke-width="3"/>
        <path d="M36 32l2.3 5.4 5.7.8-4.2 3.8 1.1 5.6-4.9-2.8-4.9 2.8 1.1-5.6-4.2-3.8 5.7-.8z" fill="#FFE07A" stroke-width="3"/>
      </g>
    </svg>`,
  },
  {
    name: 'empty-zh',
    dest: path.join(OUT_DIR, 'empty-zh.png'),
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 86">
      <g stroke="#2F3B2A" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
        <ellipse cx="60" cy="76" rx="40" ry="5" fill="#DCEBC9" stroke="none"/>
        <rect x="24" y="20" width="24" height="52" rx="4" fill="#CFE3B4" transform="rotate(-6 36 46)"/>
        <rect x="50" y="16" width="25" height="56" rx="4" fill="#FFD34E"/>
        <rect x="78" y="24" width="22" height="48" rx="4" fill="#8DC26A" transform="rotate(7 89 48)"/>
        <path d="M56 27h13M56 34h9" stroke-width="2.8" opacity=".6"/>
        <path d="M86 34h8M86 41h6" stroke-width="2.8" opacity=".6"/>
        <path d="M16 14l2.2 5 5.3.6-4 3.5 1.2 5.2-4.7-2.8-4.7 2.8 1.2-5.2-4-3.5 5.3-.6z" fill="#FFD34E" stroke-width="2.6"/>
      </g>
    </svg>`,
  },
  {
    name: 'empty-en',
    dest: path.join(OUT_DIR, 'empty-en.png'),
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 86">
      <g stroke="#2F3B2A" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
        <ellipse cx="60" cy="76" rx="40" ry="5" fill="#DCEBC9" stroke="none"/>
        <rect x="24" y="20" width="24" height="52" rx="4" fill="#FFE7A0" transform="rotate(-6 36 46)"/>
        <rect x="50" y="16" width="25" height="56" rx="4" fill="#FFD34E"/>
        <rect x="78" y="24" width="22" height="48" rx="4" fill="#8DC26A" transform="rotate(7 89 48)"/>
        <path d="M56 27h13M56 34h9" stroke-width="2.8" opacity=".6"/>
        <path d="M86 34h8M86 41h6" stroke-width="2.8" opacity=".6"/>
        <path d="M104 10l1.8 4.2 4.5.5-3.4 3 1 4.4-3.9-2.4-3.9 2.4 1-4.4-3.4-3 4.5-.5z" fill="#FFFDF4" stroke-width="2.4"/>
      </g>
    </svg>`,
  },
];
renderBatch(emptyItems, 240);

// 3. 6 个导航 Tab 图标（常态 & 激活态）
const TAB_SVGS = {
  home: `<rect x="5.5" y="4.5" width="16" height="20" rx="3.5"/><path d="M8.5 4.5V3.8a1.8 1.8 0 013.6 0v.7M17 4.5v-.7a1.8 1.8 0 013.6 0v.7" opacity=".55"/><path d="M9.5 10l2.2 2.2 4.4-4.6M9.5 16h8.5M9.5 20h6"/>`,
  words: `<rect x="5" y="4.5" width="15.5" height="19" rx="3.5"/><path d="M20.5 8.5l3.2 3.2-8.4 9.2-4.2 1 1-4.2z"/><path d="M9 10.5h6M9 14.5h4"/>`,
  reading: `<path d="M14 7.5C11 5.4 7.5 5.2 4 6.3v15c3.5-1 7-.8 10 1.2 3-2 6.5-2.2 10-1.2v-15c-3.5-1.1-7-.9-10 1.2z"/><path d="M14 7.5v15M7 10.5h3.5M7 14h3.5M17.5 10.5H21M17.5 14H21"/>`,
  reward: `<path d="M9 4h10l5 6.5L14 25 4 10.5z"/><path d="M4 10.5h20M9.2 4.2L14 10.5l4.8-6.3M14 10.5V25" opacity=".8"/><path d="M21.5 3.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" fill="currentColor" stroke="none"/>`,
  memo: `<path d="M14 5.5a6.5 6.5 0 00-6.5 6.5v5l-2 3h17l-2-3v-5A6.5 6.5 0 0014 5.5z"/><path d="M11.5 23.5a2.7 2.7 0 005 0"/><path d="M22.5 5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" fill="currentColor" stroke="none"/>`,
  cards: `<rect x="5.5" y="4.5" width="15" height="20" rx="3.5"/><path d="M13 9.5l1.6 3.4 3.7.4-2.8 2.5.8 3.7-3.3-1.9-3.3 1.9.8-3.7-2.8-2.5 3.7-.4z"/><path d="M23.5 4.5l.6 1.7 1.7.6-1.7.6-.6 1.7-.6-1.7-1.7-.6 1.7-.6z" fill="currentColor" stroke="none"/>`,
};

const iconItems = [];
for (const [key, inner] of Object.entries(TAB_SVGS)) {
  iconItems.push({
    name: `tab-${key}`,
    dest: path.join(ICONS_DIR, `tab-${key}.png`),
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28"><g fill="none" stroke="#57644F" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" color="#57644F">${inner}</g></svg>`,
  });
  iconItems.push({
    name: `tab-${key}-active`,
    dest: path.join(ICONS_DIR, `tab-${key}-active.png`),
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28"><g fill="none" stroke="#2F3B2A" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" color="#2E5526">${inner}</g></svg>`,
  });
}

// 4. 通用功能图标
for (const [name, inner] of Object.entries(ICON_PATHS)) {
  iconItems.push({
    name: `icon-${name}`,
    dest: path.join(ICONS_DIR, `${name}.png`),
    svg: makeIconSvg(inner),
  });
}

// 常用彩色/特殊变体
iconItems.push(
  {
    name: 'check-white',
    dest: path.join(ICONS_DIR, 'check-white.png'),
    svg: makeIconSvg(ICON_PATHS.check, { stroke: '#FFFFFF', strokeWidth: 2.8 }),
  },
  {
    name: 'trash-coral',
    dest: path.join(ICONS_DIR, 'trash-coral.png'),
    svg: makeIconSvg(ICON_PATHS.trash, { stroke: '#DE6049' }),
  },
  {
    name: 'star-fill',
    dest: path.join(ICONS_DIR, 'star-fill.png'),
    svg: makeIconSvg(ICON_PATHS.star, { stroke: '#2F3B2A', fill: '#FFD34E', fillOpacity: 0.95 }),
  },
  {
    name: 'play-fill',
    dest: path.join(ICONS_DIR, 'play-fill.png'),
    svg: makeIconSvg(ICON_PATHS.play, { stroke: '#2F3B2A', fill: '#2F3B2A', fillOpacity: 0.9 }),
  },
  {
    name: 'pause-fill',
    dest: path.join(ICONS_DIR, 'pause-fill.png'),
    svg: makeIconSvg(ICON_PATHS.pause, { stroke: '#2F3B2A', fill: '#2F3B2A', fillOpacity: 0.9 }),
  },
  {
    name: 'arrow-left',
    dest: path.join(ICONS_DIR, 'arrow-left.png'),
    svg: makeIconSvg(ICON_PATHS.arrow, { rotate: 180 }),
  },
  {
    name: 'speaker',
    dest: path.join(ICONS_DIR, 'speaker.png'),
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g fill="none" stroke="#2F3B2A" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="#2F3B2A" fill-opacity=".16"/><path d="M15.2 9a4.2 4.2 0 010 6"/><path d="M18.2 6.5a8 8 0 010 11"/></g></svg>`,
  },
  {
    name: 'speaker-active',
    dest: path.join(ICONS_DIR, 'speaker-active.png'),
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g fill="none" stroke="#2E5526" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="#5E9B45" fill-opacity=".3"/><path d="M15.2 9a4.2 4.2 0 010 6"/><path d="M18.2 6.5a8 8 0 010 11"/></g></svg>`,
  }
);

renderBatch(iconItems, 56);

fs.rmSync(tmpDir, { recursive: true, force: true });

// 统计生成资产总大小
function dirSize(dir) {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    total += entry.isDirectory() ? dirSize(p) : fs.statSync(p).size;
  }
  return total;
}

const kb = (dirSize(OUT_DIR) / 1024).toFixed(1);
console.log(`[generate-mp-assets] generated ${cardItems.length} cards, ${iconItems.length} icons, and brand art (${kb} KB total)`);
