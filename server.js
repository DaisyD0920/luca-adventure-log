'use strict';

/**
 * 小勇者的冒险手账 · 本地服务
 * 零依赖 Node.js 服务：静态页面 + 共享核心模块 + 词典/发音/豆瓣图书代理。
 * 数据全部保存在浏览器 localStorage，本服务不保存任何孩子的个人信息。
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const proxy = require('./packages/core/proxy-logic');

const { HttpError } = proxy;

const PORT = Number(process.env.PORT) || 8899;
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');
const CORE_DIR = path.join(__dirname, 'packages', 'core');
const CLIENT_CORE_FILES = new Set(['constants.js', 'date.js', 'format.js', 'state.js', 'validation.js']);
const STARTED_AT = Date.now();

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
    const firstKey = cache.keys().next().value;
    cache.delete(firstKey);
  }
  cache.set(key, { expires: Date.now() + ttlMs, value });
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

function proxyCoverUrl(rawUrl) {
  if (!proxy.isAllowedDoubanCoverUrl(rawUrl)) return '';
  return `/api/cover?url=${encodeURIComponent(rawUrl)}`;
}

/* ------------------------------ 词典接口 ----------------------------- */

async function handleWord(req, res, url) {
  const word = proxy.normalizeWord(url.searchParams.get('q'));
  if (!word) throw new HttpError(400, '请输入要查询的单词');
  if (word.length > 40 || !/[a-zA-Z]/.test(word)) throw new HttpError(400, '请输入英文单词或短语');

  const cacheKey = `word:${word.toLowerCase()}`;
  const cached = cacheGet(cacheKey);
  if (cached) return sendJson(res, 200, cached, 'public, max-age=3600');

  const payload = await proxy.lookupWord(word, {
    audioUrlBuilder: (w) => `/api/audio?word=${encodeURIComponent(w)}&type=1`,
  });

  cacheSet(cacheKey, payload, 24 * 60 * 60 * 1000);
  sendJson(res, 200, payload, 'public, max-age=3600');
}

async function handleAudio(req, res, url) {
  const word = proxy.normalizeWord(url.searchParams.get('q') || url.searchParams.get('word'));
  const type = url.searchParams.get('type') === '2' ? '2' : '1';
  if (!word || word.length > 40 || !/[a-zA-Z]/.test(word)) throw new HttpError(400, '发音参数不正确');

  const cacheKey = `audio:${type}:${word.toLowerCase()}`;
  const cached = cacheGet(cacheKey);
  if (cached) {
    return sendBuffer(res, 200, cached.buffer, {
      'Content-Type': cached.contentType,
      'Cache-Control': 'public, max-age=2592000, immutable',
    });
  }

  const audio = await proxy.fetchWordAudio(word, type);
  cacheSet(cacheKey, audio, 7 * 24 * 60 * 60 * 1000);
  sendBuffer(res, 200, audio.buffer, {
    'Content-Type': audio.contentType,
    'Cache-Control': 'public, max-age=2592000, immutable',
  });
}

/* ------------------------------ 图书接口 ----------------------------- */

const bookSearchCache = new Map();

async function handleBookSearch(req, res, url) {
  const q = String(url.searchParams.get('q') || '').trim().slice(0, 60);
  if (!q) throw new HttpError(400, '请输入书名');

  const key = q.toLowerCase();
  if (bookSearchCache.has(key)) {
    const hit = bookSearchCache.get(key);
    if (hit.expires > Date.now()) return sendJson(res, 200, hit.value, 'public, max-age=600');
    bookSearchCache.delete(key);
  }

  const payload = await proxy.searchDoubanBooks(q, { coverUrlBuilder: proxyCoverUrl });
  bookSearchCache.set(key, { expires: Date.now() + 30 * 60 * 1000, value: payload });
  sendJson(res, 200, payload, 'public, max-age=600');
}

async function handleBookDetail(req, res, url) {
  const id = String(url.searchParams.get('id') || '').trim();
  if (!/^\d{4,12}$/.test(id)) throw new HttpError(400, '图书编号不正确');

  const cacheKey = `book:${id}`;
  const cached = cacheGet(cacheKey);
  if (cached) return sendJson(res, 200, cached, 'public, max-age=1800');

  const detail = await proxy.fetchDoubanBookDetail(id, { coverUrlBuilder: proxyCoverUrl });
  cacheSet(cacheKey, detail, 6 * 60 * 60 * 1000);
  sendJson(res, 200, detail, 'public, max-age=1800');
}

async function handleCover(req, res, url) {
  const raw = url.searchParams.get('url') || '';
  if (!proxy.isAllowedDoubanCoverUrl(raw)) {
    throw new HttpError(400, '不支持的封面地址');
  }

  const cacheKey = `cover:${raw}`;
  const cached = cacheGet(cacheKey);
  if (cached) {
    return sendBuffer(res, 200, cached.buffer, {
      'Content-Type': cached.contentType,
      'Cache-Control': 'public, max-age=604800, immutable',
    });
  }

  const cover = await proxy.fetchDoubanCover(raw);
  cacheSet(cacheKey, cover, 7 * 24 * 60 * 60 * 1000);
  sendBuffer(res, 200, cover.buffer, {
    'Content-Type': cover.contentType,
    'Cache-Control': 'public, max-age=604800, immutable',
  });
}

/* ------------------------------ 静态文件 ----------------------------- */

function serveFile(req, res, filePath, cacheControl) {
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': cacheControl,
    'X-Content-Type-Options': 'nosniff',
  });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(filePath).pipe(res);
}

function serveCore(req, res, pathname) {
  const filename = pathname.slice('/core/'.length);
  if (!CLIENT_CORE_FILES.has(filename)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Not found');
  }
  const filePath = path.join(CORE_DIR, filename);
  return serveFile(req, res, filePath, 'no-cache');
}

function serveStatic(req, res, pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Bad request');
  }

  const relative = decoded === '/' ? '/index.html' : decoded;
  const filePath = path.normalize(path.join(PUBLIC_DIR, relative));
  if (!filePath.startsWith(PUBLIC_DIR + path.sep) && filePath !== PUBLIC_DIR) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Forbidden');
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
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

    const isAsset = /\.(woff2?|png|jpg|jpeg|svg|ico|webmanifest)$/i.test(filePath);
    return serveFile(req, res, filePath, isAsset ? 'public, max-age=604800' : 'no-cache');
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
  if (pathname.startsWith('/core/')) return serveCore(req, res, pathname);
  return serveStatic(req, res, pathname);
}

function createServer() {
  return http.createServer((req, res) => {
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
}

if (require.main === module) {
  const server = createServer();
  server.listen(PORT, HOST, () => {
    console.log(`小勇者的冒险手账已启动：http://localhost:${PORT}`);
    console.log(`静态目录：${PUBLIC_DIR}`);
  });

  process.on('SIGTERM', () => server.close(() => process.exit(0)));
  process.on('SIGINT', () => server.close(() => process.exit(0)));
}

module.exports = { createServer, handleRequest };
