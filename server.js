'use strict';

/**
 * 小勇者的冒险手账 · 本地服务
 * 零依赖 Node.js 服务：静态页面 + 词典/发音/豆瓣图书代理。
 * 数据全部保存在浏览器 localStorage，本服务不保存任何孩子的个人信息。
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 8899;
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');
const STARTED_AT = Date.now();

const UA_DESKTOP =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const UA_MOBILE =
  'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.mp3': 'audio/mpeg',
  '.txt': 'text/plain; charset=utf-8',
};

/* ----------------------------- 小型缓存 ----------------------------- */

const cache = new Map(); // key -> { expires, value }

function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (hit.expires < Date.now()) {
    cache.delete(key);
    return null;
  }
  return hit.value;
}

function cacheSet(key, value, ttlMs) {
  if (cache.size > 400) {
    // 简单清理最旧的条目，避免内存无限增长
    const firstKey = cache.keys().next().value;
    cache.delete(firstKey);
  }
  cache.set(key, { expires: Date.now() + ttlMs, value });
}

/* ----------------------------- 通用工具 ----------------------------- */

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function fetchUpstream(url, { timeout = 7500, headers = {}, redirect = 'follow' } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, {
      headers: {
        'User-Agent': UA_DESKTOP,
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        ...headers,
      },
      redirect,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

function decodeEntities(input = '') {
  return String(input)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)))
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&');
}

function stripTags(html = '') {
  return decodeEntities(String(html).replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanText(text = '', maxLen = 320) {
  const value = String(text).replace(/\s+/g, ' ').trim();
  if (value.length <= maxLen) return value;
  const cut = value.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > maxLen * 0.6 ? lastSpace : maxLen).trim()}…`;
}

function normalizeWord(input) {
  return String(input || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);
}

function sendJson(res, status, payload, cacheControl = 'no-store') {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': cacheControl,
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

function sendBuffer(res, status, buffer, headers = {}) {
  res.writeHead(status, {
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  });
  res.end(buffer);
}

/* ------------------------------ 词典接口 ----------------------------- */

function parseYoudao(data) {
  const entry = data?.ec?.word?.[0] || {};
  const zh = [];
  const forms = [];

  for (const trs of entry.trs || []) {
    for (const tr of trs.tr || []) {
      const raw = tr?.l?.i;
      const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
      for (const rawLine of list) {
        const cleanLine = String(rawLine).replace(/^【.*?】\s*/, '').replace(/<[^>]{1,8}>/g, '');
        const head = cleanLine.includes('；') || cleanLine.includes(';') ? cleanLine.split(/[；;]/).slice(0, 2).join('；') : cleanLine;
        const text = cleanText(head, 150);
        if (text && !zh.includes(text)) zh.push(text);
      }
    }
  }

  for (const wf of entry.wfs || []) {
    if (wf?.wf?.name && wf?.wf?.value) {
      forms.push(`${wf.wf.name} ${wf.wf.value}`);
    }
  }

  const returnPhrase = entry['return-phrase'];
  const phraseWord =
    typeof returnPhrase === 'string'
      ? returnPhrase
      : Array.isArray(returnPhrase?.l?.i)
        ? returnPhrase.l.i[0] || ''
        : returnPhrase?.l?.i || '';

  return {
    word: phraseWord || data?.simple?.query || '',
    phoneticUK: String(entry.ukphone || data?.simple?.word?.[0]?.ukphone || '').replace(/^\/+|\/+$/g, '').trim(),
    phoneticUS: String(entry.usphone || data?.simple?.word?.[0]?.usphone || '').replace(/^\/+|\/+$/g, '').trim(),
    zh,
    forms,
  };
}

function parseFreeDictionary(data) {
  if (!Array.isArray(data) || !data.length) return { phonetic: '', meanings: [] };
  const first = data[0] || {};
  const phoneticFromList = (first.phonetics || []).map((p) => p?.text).find(Boolean) || '';
  const meanings = [];

  for (const meaning of (first.meanings || []).slice(0, 4)) {
    if (!meaning || !Array.isArray(meaning.definitions)) continue;
    const defs = [];
    for (const def of meaning.definitions.slice(0, 2)) {
      const text = cleanText(def?.definition, 260);
      if (text && !defs.includes(text)) defs.push(text);
    }
    if (defs.length) meanings.push({ pos: meaning.partOfSpeech || '', defs });
  }

  return {
    phonetic: String(first.phonetic || phoneticFromList).replace(/^\/+|\/+$/g, '').trim(),
    meanings,
  };
}

async function translateToChinese(word) {
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(word)}&langpair=en|zh-CN`;
    const res = await fetchUpstream(url, { timeout: 5000 });
    if (!res.ok) return '';
    const data = await res.json();
    const text = data?.responseData?.translatedText || '';
    if (!text || /MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(text)) return '';
    return cleanText(decodeEntities(text), 80);
  } catch {
    return '';
  }
}

async function handleWord(req, res, url) {
  const word = normalizeWord(url.searchParams.get('q'));
  if (!word) throw new HttpError(400, '请输入要查询的单词');
  if (word.length > 40 || !/[a-zA-Z]/.test(word)) throw new HttpError(400, '请输入英文单词或短语');

  const cacheKey = `word:${word.toLowerCase()}`;
  const cached = cacheGet(cacheKey);
  if (cached) return sendJson(res, 200, cached, 'public, max-age=3600');

  const encoded = encodeURIComponent(word);
  const [youdaoResult, freeResult] = await Promise.allSettled([
    fetchUpstream(`https://dict.youdao.com/jsonapi?q=${encoded}`, { timeout: 7000 }).then(async (r) => {
      if (!r.ok) throw new Error(`youdao ${r.status}`);
      return r.json();
    }),
    fetchUpstream(`https://api.dictionaryapi.dev/api/v2/entries/en/${encoded}`, { timeout: 7000 }).then(async (r) => {
      if (!r.ok) throw new Error(`free-dict ${r.status}`);
      return r.json();
    }),
  ]);

  let zh = [];
  let forms = [];
  let phoneticUK = '';
  let phoneticUS = '';
  let displayWord = word;
  let zhSource = '';
  if (youdaoResult.status === 'fulfilled') {
    const parsed = parseYoudao(youdaoResult.value);
    zh = parsed.zh;
    forms = parsed.forms;
    phoneticUK = parsed.phoneticUK;
    phoneticUS = parsed.phoneticUS;
    if (parsed.word) displayWord = parsed.word;
    if (zh.length) zhSource = '有道词典';
  }

  let en = [];
  let enPhonetic = '';
  if (freeResult.status === 'fulfilled') {
    const parsed = parseFreeDictionary(freeResult.value);
    en = parsed.meanings;
    enPhonetic = parsed.phonetic;
  }

  if (!zh.length) {
    const translated = await translateToChinese(word);
    if (translated) {
      zh = [translated];
      zhSource = '在线翻译';
    }
  }

  if (!zh.length && !en.length) {
    throw new HttpError(502, '词典暂时没有回应，检查一下网络再试试');
  }

  if (!phoneticUK) phoneticUK = enPhonetic;

  const payload = {
    word: displayWord,
    query: word,
    phoneticUK,
    phoneticUS,
    audioUK: `/api/audio?word=${encodeURIComponent(word)}&type=1`,
    zh,
    en,
    forms,
    partial: !zh.length || !en.length,
    source: {
      zh: zhSource,
      en: en.length ? 'Free Dictionary' : '',
      phonetic: phoneticUK ? '有道词典' : '',
    },
    fetchedAt: new Date().toISOString(),
  };

  cacheSet(cacheKey, payload, 24 * 60 * 60 * 1000);
  sendJson(res, 200, payload, 'public, max-age=3600');
}

async function handleAudio(req, res, url) {
  const word = normalizeWord(url.searchParams.get('q') || url.searchParams.get('word'));
  const type = url.searchParams.get('type') === '2' ? '2' : '1'; // 1 = 英音，2 = 美音
  if (!word || word.length > 40 || !/[a-zA-Z]/.test(word)) throw new HttpError(400, '发音参数不正确');

  const cacheKey = `audio:${type}:${word.toLowerCase()}`;
  const cached = cacheGet(cacheKey);
  if (cached) {
    return sendBuffer(res, 200, cached.buffer, {
      'Content-Type': cached.contentType,
      'Cache-Control': 'public, max-age=2592000, immutable',
    });
  }

  try {
    const upstream = await fetchUpstream(
      `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(word)}&type=${type}`,
      { timeout: 8000, headers: { Accept: 'audio/mpeg,*/*' } }
    );
    if (!upstream.ok) throw new Error(`audio ${upstream.status}`);
    const contentType = upstream.headers.get('content-type') || 'audio/mpeg';
    if (!/audio|octet-stream/i.test(contentType)) throw new Error('unexpected audio type');
    const buffer = Buffer.from(await upstream.arrayBuffer());
    if (buffer.length < 500) throw new Error('audio too small');
    cacheSet(cacheKey, { buffer, contentType }, 7 * 24 * 60 * 60 * 1000);
    sendBuffer(res, 200, buffer, {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=2592000, immutable',
    });
  } catch {
    throw new HttpError(502, '发音加载失败，检查一下网络再试试');
  }
}

/* ------------------------------ 图书接口 ----------------------------- */

const bookSearchCache = new Map();

function proxyCoverUrl(rawUrl) {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' || !/(^|\.)doubanio\.com$/i.test(parsed.hostname)) return '';
    return `/api/cover?url=${encodeURIComponent(parsed.toString())}`;
  } catch {
    return '';
  }
}

async function handleBookSearch(req, res, url) {
  const q = String(url.searchParams.get('q') || '').trim().slice(0, 60);
  if (!q) throw new HttpError(400, '请输入书名');

  const key = q.toLowerCase();
  if (bookSearchCache.has(key)) {
    const hit = bookSearchCache.get(key);
    if (hit.expires > Date.now()) return sendJson(res, 200, hit.value, 'public, max-age=600');
    bookSearchCache.delete(key);
  }

  let upstream;
  try {
    upstream = await fetchUpstream(`https://book.douban.com/j/subject_suggest?q=${encodeURIComponent(q)}`, {
      timeout: 7500,
      headers: { Referer: 'https://book.douban.com/', Accept: 'application/json, text/javascript, */*; q=0.01' },
    });
  } catch {
    throw new HttpError(502, '豆瓣读书暂时连不上，可以稍后再试或手动添加');
  }
  if (!upstream.ok) {
    throw new HttpError(502, upstream.status === 403 || upstream.status === 429 ? '豆瓣读书暂时限制了查询，稍后再试或手动添加吧' : '豆瓣读书没有正常回应，可以手动添加');
  }

  let list;
  try {
    list = JSON.parse(await upstream.text());
  } catch {
    throw new HttpError(502, '豆瓣读书返回了意外的内容，可以手动添加');
  }
  if (!Array.isArray(list)) list = [];

  const seen = new Set();
  const results = [];
  for (const item of list) {
    const id = String(item?.id || '');
    if (!id || seen.has(id)) continue;
    if (item?.type && item.type !== 'b' && !item?.author_name) continue;
    if (!item?.title) continue;
    seen.add(id);
    results.push({
      id,
      title: decodeEntities(String(item.title)),
      author: decodeEntities(String(item.author_name || '')),
      year: String(item.year || ''),
      cover: proxyCoverUrl(item.pic),
      source: '豆瓣读书',
    });
    if (results.length >= 7) break;
  }

  const payload = { query: q, results };
  bookSearchCache.set(key, { expires: Date.now() + 30 * 60 * 1000, value: payload });
  sendJson(res, 200, payload, 'public, max-age=600');
}

function parseSourceWords(raw = '') {
  const text = String(raw).replace(/,/g, '').trim();
  if (!text) return null;
  let match = text.match(/(\d+(?:\.\d+)?)\s*千字/);
  if (match) return Math.round(Number(match[1]) * 1000);
  match = text.match(/(\d+(?:\.\d+)?)\s*万字/);
  if (match) return Math.round(Number(match[1]) * 10000);
  match = text.match(/(\d+(?:\.\d+)?)/);
  if (match) {
    const value = Number(match[1]);
    return value > 100 ? Math.round(value) : null;
  }
  return null;
}

function parseDoubanDetail(html, id) {
  const titleMatch =
    html.match(/<span property="v:itemreviewed">([\s\S]*?)<\/span>/) ||
    html.match(/<title>\s*([\s\S]*?)\s*<\/title>/);
  let title = stripTags(titleMatch ? titleMatch[1] : '').replace(/\s*\(豆瓣\)\s*$/, '');

  const infoMatch = html.match(/<div id="info"[^>]*>([\s\S]*?)<\/div>/);
  const fields = {};
  if (infoMatch) {
    const fragments = infoMatch[1].split(/<br\s*\/?>/i);
    for (const fragment of fragments) {
      const text = stripTags(fragment).replace(/\u00a0/g, ' ').trim();
      const match = text.match(/^([^:：]{1,14})[:：]\s*(.*)$/);
      if (match) {
        const field = match[1].replace(/\s+/g, '');
        if (!(field in fields)) fields[field] = match[2].trim();
      }
    }
  }

  const authorRaw = fields['作者'] || '';
  const translator = fields['译者'] || '';
  let author = authorRaw;
  if (translator && authorRaw) author = `${authorRaw} / ${translator} 译`;
  else if (translator) author = `${translator} 译`;

  const pageField = fields['页数'] || '';
  const pageNums = (pageField.match(/\d+/g) || []).map(Number).filter((n) => n > 0);
  const pages = pageNums.length ? Math.max(...pageNums) : null;
  const sourceWords = parseSourceWords(fields['字数'] || '');

  const ogImage = html.match(/<meta property="og:image" content="([^"]+)"/);
  const coverBlock = html.match(/<a class="nbg"[^>]*>[\s\S]*?<img src="([^"]+)"/);
  const rawCover = decodeEntities(ogImage?.[1] || coverBlock?.[1] || '');

  return {
    id: String(id),
    title,
    author,
    authorRaw,
    translator,
    publisher: fields['出版社'] || fields['出品方'] || '',
    published: fields['出版年'] || fields['出版时间'] || '',
    pages,
    pageField,
    binding: fields['装帧'] || '',
    price: fields['定价'] || '',
    isbn: fields['ISBN'] || '',
    sourceWords: sourceWords || null,
    wordField: fields['字数'] || '',
    cover: proxyCoverUrl(rawCover),
    source: '豆瓣读书',
    sourceUrl: `https://book.douban.com/subject/${id}/`,
  };
}

async function handleBookDetail(req, res, url) {
  const id = String(url.searchParams.get('id') || '').trim();
  if (!/^\d{4,12}$/.test(id)) throw new HttpError(400, '图书编号不正确');

  const cacheKey = `book:${id}`;
  const cached = cacheGet(cacheKey);
  if (cached) return sendJson(res, 200, cached, 'public, max-age=1800');

  let upstream;
  try {
    upstream = await fetchUpstream(`https://book.douban.com/subject/${id}/`, {
      timeout: 8500,
      headers: { Referer: 'https://book.douban.com/', Accept: 'text/html,application/xhtml+xml' },
    });
  } catch {
    throw new HttpError(502, '没能从豆瓣读到页数，可以手动填写字数');
  }

  if (upstream.status === 404) throw new HttpError(404, '豆瓣上没有找到这本书');
  if (!upstream.ok) throw new HttpError(502, '没能从豆瓣读到页数，可以手动填写字数');

  const html = await upstream.text();
  const detail = parseDoubanDetail(html, id);
  if (!detail.title) throw new HttpError(502, '没能读懂豆瓣的页面，可以手动填写字数');

  cacheSet(cacheKey, detail, 6 * 60 * 60 * 1000);
  sendJson(res, 200, detail, 'public, max-age=1800');
}

async function handleCover(req, res, url) {
  const raw = url.searchParams.get('url') || '';
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new HttpError(400, '封面地址不正确');
  }
  if (parsed.protocol !== 'https:' || !/(^|\.)doubanio\.com$/i.test(parsed.hostname)) {
    throw new HttpError(400, '不支持的封面地址');
  }

  const cacheKey = `cover:${parsed.toString()}`;
  const cached = cacheGet(cacheKey);
  if (cached) {
    return sendBuffer(res, 200, cached.buffer, {
      'Content-Type': cached.contentType,
      'Cache-Control': 'public, max-age=604800, immutable',
    });
  }

  try {
    const upstream = await fetchUpstream(parsed.toString(), {
      timeout: 8000,
      headers: { Referer: 'https://book.douban.com/', Accept: 'image/avif,image/webp,image/*,*/*;q=0.8', 'User-Agent': UA_MOBILE },
    });
    if (!upstream.ok) throw new Error(`cover ${upstream.status}`);
    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    if (!/^image\//i.test(contentType)) throw new Error('not image');
    const buffer = Buffer.from(await upstream.arrayBuffer());
    if (!buffer.length) throw new Error('empty cover');
    cacheSet(cacheKey, { buffer, contentType }, 7 * 24 * 60 * 60 * 1000);
    sendBuffer(res, 200, buffer, {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=604800, immutable',
    });
  } catch {
    throw new HttpError(502, '封面加载失败');
  }
}

/* ------------------------------ 静态文件 ----------------------------- */

function serveStatic(req, res, pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Bad request');
  }

  let relative = decoded === '/' ? '/index.html' : decoded;
  const filePath = path.normalize(path.join(PUBLIC_DIR, relative));
  if (!filePath.startsWith(PUBLIC_DIR + path.sep) && filePath !== PUBLIC_DIR) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Forbidden');
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      // 单页应用兜底：非资源路径回退到 index.html
      if (!path.extname(relative)) {
        return fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (readErr, data) => {
          if (readErr) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            return res.end('Not found');
          }
          res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' });
          res.end(data);
        });
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }

    const ext = path.extname(filePath).toLowerCase();
    const isAsset = /\.(woff2?|png|jpg|jpeg|svg|ico|webmanifest)$/i.test(filePath);
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': isAsset ? 'public, max-age=604800' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    };
    res.writeHead(200, headers);
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(filePath).pipe(res);
  });
}

/* ------------------------------ 路由分发 ----------------------------- */

async function handleRequest(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const { pathname } = url;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return res.end();
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    throw new HttpError(405, '不支持的请求方式');
  }

  if (pathname === '/api/health') {
    return sendJson(res, 200, { ok: true, uptimeSeconds: Math.round((Date.now() - STARTED_AT) / 1000) });
  }
  if (pathname === '/api/word') return handleWord(req, res, url);
  if (pathname === '/api/audio') return handleAudio(req, res, url);
  if (pathname === '/api/books/search') return handleBookSearch(req, res, url);
  if (pathname === '/api/books/detail') return handleBookDetail(req, res, url);
  if (pathname === '/api/cover') return handleCover(req, res, url);

  if (pathname.startsWith('/api/')) throw new HttpError(404, '接口不存在');

  res.setHeader('Access-Control-Allow-Origin', '*');
  return serveStatic(req, res, pathname);
}

const server = http.createServer((req, res) => {
  handleRequest(req, res).catch((err) => {
    if (res.headersSent) {
      try {
        res.end();
      } catch {
        /* ignore */
      }
      return;
    }
    const status = err instanceof HttpError ? err.status : 500;
    const message = err instanceof HttpError ? err.message : '服务器开小差了，请稍后再试';
    if (!(err instanceof HttpError)) console.error('[error]', req.method, req.url, err);
    sendJson(res, status, { error: message });
  });
});

server.listen(PORT, HOST, () => {
  console.log(`小勇者的冒险手账已启动：http://localhost:${PORT}`);
  console.log(`静态目录：${PUBLIC_DIR}`);
});

process.on('SIGTERM', () => server.close(() => process.exit(0)));
process.on('SIGINT', () => server.close(() => process.exit(0)));
