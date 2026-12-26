'use strict';

const cloud = require('wx-server-sdk');
const proxy = require('./core/proxy-logic');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const cache = new Map();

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
  if (cache.size > 200) {
    const firstKey = cache.keys().next().value;
    cache.delete(firstKey);
  }
  cache.set(key, { expires: Date.now() + ttlMs, value });
}

async function fetchCoverDataUri(rawCover) {
  if (!proxy.isAllowedDoubanCoverUrl(rawCover)) return '';
  const key = `cover:${rawCover}`;
  const cached = cacheGet(key);
  if (cached) return cached;
  try {
    const { buffer, contentType } = await proxy.fetchDoubanCover(rawCover);
    if (buffer.length > 260 * 1024) return '';
    const dataUri = `data:${contentType};base64,${buffer.toString('base64')}`;
    cacheSet(key, dataUri, 6 * 60 * 60 * 1000);
    return dataUri;
  } catch {
    return '';
  }
}

exports.main = async (event = {}) => {
  const action = String(event.action || '').trim();
  try {
    if (action === 'health') {
      return { ok: true, service: 'adventure-api', timestamp: Date.now() };
    }

    if (action === 'word') {
      const word = proxy.normalizeWord(event.word || event.q);
      const key = `word:${word.toLowerCase()}`;
      let data = cacheGet(key);
      if (!data) {
        data = await proxy.lookupWord(word, {
          audioUrlBuilder: (w) => `cloud://audio?word=${encodeURIComponent(w)}&type=1`,
        });
        cacheSet(key, data, 12 * 60 * 60 * 1000);
      }
      return { ok: true, data };
    }

    if (action === 'audio') {
      const word = proxy.normalizeWord(event.word || event.q);
      const type = String(event.type || '1') === '2' ? '2' : '1';
      const key = `audio:${type}:${word.toLowerCase()}`;
      let audio = cacheGet(key);
      if (!audio) {
        const fetched = await proxy.fetchWordAudio(word, type);
        audio = {
          base64: fetched.buffer.toString('base64'),
          contentType: fetched.contentType,
        };
        cacheSet(key, audio, 12 * 60 * 60 * 1000);
      }
      return { ok: true, data: audio };
    }

    if (action === 'bookSearch') {
      const q = String(event.q || '').trim();
      const key = `books:${q.toLowerCase()}`;
      let data = cacheGet(key);
      if (!data) {
        data = await proxy.searchDoubanBooks(q, {
          coverUrlBuilder: (u) => (proxy.isAllowedDoubanCoverUrl(u) ? u : ''),
        });
        // 为搜索结果并行抓取轻量封面 Data URI（容错，不阻断主结果）
        if (event.inlineCovers !== false && data.results.length) {
          await Promise.all(
            data.results.map(async (item) => {
              item.coverDataUri = await fetchCoverDataUri(item.rawCover || item.cover);
            })
          );
        }
        cacheSet(key, data, 30 * 60 * 1000);
      }
      return { ok: true, data };
    }

    if (action === 'bookDetail') {
      const id = String(event.id || '').trim();
      const key = `book:${id}`;
      let data = cacheGet(key);
      if (!data) {
        data = await proxy.fetchDoubanBookDetail(id, {
          coverUrlBuilder: (u) => (proxy.isAllowedDoubanCoverUrl(u) ? u : ''),
        });
        data.coverDataUri = await fetchCoverDataUri(data.rawCover || data.cover);
        cacheSet(key, data, 6 * 60 * 60 * 1000);
      }
      return { ok: true, data };
    }

    if (action === 'cover') {
      const rawUrl = String(event.url || '').trim();
      const dataUri = await fetchCoverDataUri(rawUrl);
      if (!dataUri) {
        return { ok: false, status: 502, error: '封面加载失败' };
      }
      return { ok: true, data: { dataUri } };
    }

    return { ok: false, status: 400, error: `未知操作：${action || '(空)'}` };
  } catch (err) {
    const status = err instanceof proxy.HttpError ? err.status : 500;
    const message = err instanceof proxy.HttpError ? err.message : '云端接口暂时不可用，请稍后再试';
    return { ok: false, status, error: message };
  }
};
