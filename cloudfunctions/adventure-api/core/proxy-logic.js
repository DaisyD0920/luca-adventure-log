'use strict';

/**
 * 小勇者的冒险手账 · 共享上游代理纯逻辑
 * 供根目录 server.js 和微信云函数 cloudfunctions/adventure-api 共同复用。
 */

const http = require('http');
const https = require('https');

const UA_DESKTOP =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const UA_MOBILE =
  'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function nodeHttpFetch(url, { timeout = 7500, headers = {}, redirect = 'follow', maxRedirects = 5 } = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const client = parsed.protocol === 'http:' ? http : https;
    const req = client.request(
      parsed,
      {
        method: 'GET',
        headers,
        timeout,
      },
      (res) => {
        const status = res.statusCode || 0;
        if (
          redirect === 'follow' &&
          [301, 302, 303, 307, 308].includes(status) &&
          res.headers.location &&
          maxRedirects > 0
        ) {
          res.resume();
          const nextUrl = new URL(res.headers.location, parsed).toString();
          nodeHttpFetch(nextUrl, { timeout, headers, redirect, maxRedirects: maxRedirects - 1 }).then(resolve, reject);
          return;
        }
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const buf = Buffer.concat(chunks);
          const lowerHeaders = {};
          for (const [k, v] of Object.entries(res.headers || {})) {
            lowerHeaders[k.toLowerCase()] = Array.isArray(v) ? v.join(', ') : String(v || '');
          }
          resolve({
            ok: status >= 200 && status < 300,
            status,
            headers: {
              get(name) {
                return lowerHeaders[String(name).toLowerCase()] || null;
              },
            },
            async text() {
              return buf.toString('utf8');
            },
            async json() {
              return JSON.parse(buf.toString('utf8'));
            },
            async arrayBuffer() {
              return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
            },
          });
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('Request timeout'));
    });
    req.on('error', reject);
    req.end();
  });
}

async function fetchUpstream(url, { timeout = 7500, headers = {}, redirect = 'follow' } = {}) {
  const mergedHeaders = {
    'User-Agent': UA_DESKTOP,
    'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
    ...headers,
  };
  if (typeof fetch !== 'function') {
    return nodeHttpFetch(url, { timeout, headers: mergedHeaders, redirect });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, {
      headers: mergedHeaders,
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

function isAllowedDoubanCoverUrl(rawUrl) {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && /(^|\.)doubanio\.com$/i.test(parsed.hostname);
  } catch {
    return false;
  }
}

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
        const head =
          cleanLine.includes('；') || cleanLine.includes(';')
            ? cleanLine.split(/[；;]/).slice(0, 2).join('；')
            : cleanLine;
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

async function lookupWord(rawWord, options = {}) {
  const word = normalizeWord(rawWord);
  if (!word) throw new HttpError(400, '请输入要查询的单词');
  if (word.length > 40 || !/[a-zA-Z]/.test(word)) throw new HttpError(400, '请输入英文单词或短语');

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

  const audioUrlBuilder =
    typeof options.audioUrlBuilder === 'function'
      ? options.audioUrlBuilder
      : (w) => `/api/audio?word=${encodeURIComponent(w)}&type=1`;

  return {
    word: displayWord,
    query: word,
    phoneticUK,
    phoneticUS,
    audioUK: audioUrlBuilder(word),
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
}

async function fetchWordAudio(rawWord, rawType = '1') {
  const word = normalizeWord(rawWord);
  const type = String(rawType) === '2' ? '2' : '1';
  if (!word || word.length > 40 || !/[a-zA-Z]/.test(word)) throw new HttpError(400, '发音参数不正确');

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
    return { buffer, contentType };
  } catch {
    throw new HttpError(502, '发音加载失败，检查一下网络再试试');
  }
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

function parseDoubanDetail(html, id, options = {}) {
  const titleMatch =
    html.match(/<span property="v:itemreviewed">([\s\S]*?)<\/span>/) ||
    html.match(/<title>\s*([\s\S]*?)\s*<\/title>/);
  const title = stripTags(titleMatch ? titleMatch[1] : '').replace(/\s*\(豆瓣\)\s*$/, '');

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
  const coverUrlBuilder =
    typeof options.coverUrlBuilder === 'function'
      ? options.coverUrlBuilder
      : (u) => (isAllowedDoubanCoverUrl(u) ? u : '');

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
    cover: coverUrlBuilder(rawCover),
    rawCover: isAllowedDoubanCoverUrl(rawCover) ? rawCover : '',
    source: '豆瓣读书',
    sourceUrl: `https://book.douban.com/subject/${id}/`,
  };
}

async function searchDoubanBooks(rawQuery, options = {}) {
  const q = String(rawQuery || '').trim().slice(0, 60);
  if (!q) throw new HttpError(400, '请输入书名');

  let upstream;
  try {
    upstream = await fetchUpstream(`https://book.douban.com/j/subject_suggest?q=${encodeURIComponent(q)}`, {
      timeout: 7500,
      headers: {
        Referer: 'https://book.douban.com/',
        Accept: 'application/json, text/javascript, */*; q=0.01',
      },
    });
  } catch {
    throw new HttpError(502, '豆瓣读书暂时连不上，可以稍后再试或手动添加');
  }
  if (!upstream.ok) {
    throw new HttpError(
      502,
      upstream.status === 403 || upstream.status === 429
        ? '豆瓣读书暂时限制了查询，稍后再试或手动添加吧'
        : '豆瓣读书没有正常回应，可以手动添加'
    );
  }

  let list;
  try {
    list = JSON.parse(await upstream.text());
  } catch {
    throw new HttpError(502, '豆瓣读书返回了意外的内容，可以手动添加');
  }
  if (!Array.isArray(list)) list = [];

  const coverUrlBuilder =
    typeof options.coverUrlBuilder === 'function'
      ? options.coverUrlBuilder
      : (u) => (isAllowedDoubanCoverUrl(u) ? u : '');

  const seen = new Set();
  const results = [];
  for (const item of list) {
    const id = String(item?.id || '');
    if (!id || seen.has(id)) continue;
    if (item?.type && item.type !== 'b' && !item?.author_name) continue;
    if (!item?.title) continue;
    seen.add(id);
    const rawCover = isAllowedDoubanCoverUrl(item.pic) ? item.pic : '';
    results.push({
      id,
      title: decodeEntities(String(item.title)),
      author: decodeEntities(String(item.author_name || '')),
      year: String(item.year || ''),
      cover: coverUrlBuilder(item.pic),
      rawCover,
      source: '豆瓣读书',
    });
    if (results.length >= 7) break;
  }

  return { query: q, results };
}

async function fetchDoubanBookDetail(rawId, options = {}) {
  const id = String(rawId || '').trim();
  if (!/^\d{4,12}$/.test(id)) throw new HttpError(400, '图书编号不正确');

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
  const detail = parseDoubanDetail(html, id, options);
  if (!detail.title) throw new HttpError(502, '没能读懂豆瓣的页面，可以手动填写字数');
  return detail;
}

async function fetchDoubanCover(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || ''));
  } catch {
    throw new HttpError(400, '封面地址不正确');
  }
  if (parsed.protocol !== 'https:' || !/(^|\.)doubanio\.com$/i.test(parsed.hostname)) {
    throw new HttpError(400, '不支持的封面地址');
  }

  try {
    const upstream = await fetchUpstream(parsed.toString(), {
      timeout: 8000,
      headers: {
        Referer: 'https://book.douban.com/',
        Accept: 'image/avif,image/webp,image/*,*/*;q=0.8',
        'User-Agent': UA_MOBILE,
      },
    });
    if (!upstream.ok) throw new Error(`cover ${upstream.status}`);
    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    if (!/^image\//i.test(contentType)) throw new Error('not image');
    const buffer = Buffer.from(await upstream.arrayBuffer());
    if (!buffer.length) throw new Error('empty cover');
    return { buffer, contentType };
  } catch {
    throw new HttpError(502, '封面加载失败');
  }
}

module.exports = {
  HttpError,
  fetchUpstream,
  decodeEntities,
  stripTags,
  cleanText,
  normalizeWord,
  isAllowedDoubanCoverUrl,
  parseYoudao,
  parseFreeDictionary,
  translateToChinese,
  lookupWord,
  fetchWordAudio,
  parseSourceWords,
  parseDoubanDetail,
  searchDoubanBooks,
  fetchDoubanBookDetail,
  fetchDoubanCover,
};
