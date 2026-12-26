'use strict';

const Core = require('../core/index');
const config = require('./config');
const storage = require('./storage');

const coverCache = new Map();

function httpFallbackJson(pathWithQuery) {
  return new Promise((resolve, reject) => {
    if (!config.fallbackApiBase) {
      reject(new Error('云函数尚未部署，请先部署 adventure-api 云函数'));
      return;
    }
    wx.request({
      url: `${config.fallbackApiBase.replace(/\/+$/, '')}${pathWithQuery}`,
      method: 'GET',
      timeout: 9000,
      success(res) {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data);
        } else {
          reject(new Error((res.data && res.data.error) || '接口暂时不可用，请稍后再试'));
        }
      },
      fail() {
        reject(new Error('网络连接失败，请检查网络后再试'));
      },
    });
  });
}

async function callApiCloud(action, payload = {}) {
  if (!storage.isCloudAvailable()) {
    throw new Error('未检测到云开发环境，请先开通云开发并部署 adventure-api 云函数');
  }
  const res = await wx.cloud.callFunction({
    name: 'adventure-api',
    data: { action, ...payload },
  });
  const result = res && res.result ? res.result : null;
  if (!result || !result.ok) {
    throw new Error((result && result.error) || '云端接口没有正常回应，请稍后再试');
  }
  return result.data;
}

async function lookupWord(word) {
  try {
    return await callApiCloud('word', { word });
  } catch (cloudErr) {
    if (config.fallbackApiBase) {
      return httpFallbackJson(`/api/word?q=${encodeURIComponent(word)}`);
    }
    throw cloudErr;
  }
}

async function fetchWordAudioBase64(word, type = '1') {
  return callApiCloud('audio', { word, type });
}

async function searchBooks(q) {
  try {
    return await callApiCloud('bookSearch', { q, inlineCovers: true });
  } catch (cloudErr) {
    if (config.fallbackApiBase) {
      return httpFallbackJson(`/api/books/search?q=${encodeURIComponent(q)}`);
    }
    throw cloudErr;
  }
}

async function fetchBookDetail(id) {
  try {
    return await callApiCloud('bookDetail', { id });
  } catch (cloudErr) {
    if (config.fallbackApiBase) {
      return httpFallbackJson(`/api/books/detail?id=${encodeURIComponent(id)}`);
    }
    throw cloudErr;
  }
}

function hashKey(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/**
 * 解析图书封面为小程序可直接展示的本地文件或 data URI，绕开豆瓣 Referer 防盗链。
 */
async function resolveCoverSrc(rawCover) {
  if (!rawCover) return '';
  if (rawCover.startsWith('data:image/') || rawCover.startsWith('wxfile://') || rawCover.startsWith('/assets/')) {
    return rawCover;
  }
  const doubanUrl = Core.extractDoubanCoverUrl(rawCover);
  if (!doubanUrl) return '';
  if (coverCache.has(doubanUrl)) return coverCache.get(doubanUrl);

  const fs = wx.getFileSystemManager();
  const filePath = `${wx.env.USER_DATA_PATH}/cover_${hashKey(doubanUrl)}.jpg`;
  try {
    fs.accessSync(filePath);
    coverCache.set(doubanUrl, filePath);
    return filePath;
  } catch (err) {
    // cache miss
  }

  try {
    const res = await callApiCloud('cover', { url: doubanUrl });
    if (res && res.dataUri) {
      const base64 = res.dataUri.replace(/^data:image\/[^;]+;base64,/, '');
      try {
        fs.writeFileSync(filePath, base64, 'base64');
        coverCache.set(doubanUrl, filePath);
        return filePath;
      } catch (writeErr) {
        coverCache.set(doubanUrl, res.dataUri);
        return res.dataUri;
      }
    }
  } catch (err) {
    // 封面失败时自动显示书名手绘兜底卡片
  }
  return '';
}

function getCachedCoverSync(rawCover) {
  if (!rawCover) return '';
  if (rawCover.startsWith('data:image/') || rawCover.startsWith('wxfile://') || rawCover.startsWith('/assets/')) {
    return rawCover;
  }
  const doubanUrl = Core.extractDoubanCoverUrl(rawCover);
  if (!doubanUrl) return '';
  if (coverCache.has(doubanUrl)) return coverCache.get(doubanUrl);
  try {
    const fs = wx.getFileSystemManager();
    const filePath = `${wx.env.USER_DATA_PATH}/cover_${hashKey(doubanUrl)}.jpg`;
    fs.accessSync(filePath);
    coverCache.set(doubanUrl, filePath);
    return filePath;
  } catch (err) {
    return '';
  }
}

module.exports = {
  lookupWord,
  fetchWordAudioBase64,
  searchBooks,
  fetchBookDetail,
  resolveCoverSrc,
  getCachedCoverSync,
};
