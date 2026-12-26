'use strict';

const Core = require('../core/index');
const config = require('./config');

const DEFAULT_META = {
  rev: 0,
  updatedAt: 0,
  dirty: false,
  syncKey: '',
  lastSyncedAt: 0,
};

let cloudReady = false;
let cloudInitError = '';
let pushTimer = null;
let syncing = false;

function initCloud() {
  if (typeof wx === 'undefined' || !wx.cloud) {
    cloudReady = false;
    cloudInitError = '当前基础库不支持云开发';
    return false;
  }
  try {
    const opts = { traceUser: true };
    if (config.cloudEnvId) opts.env = config.cloudEnvId;
    wx.cloud.init(opts);
    cloudReady = true;
    cloudInitError = '';
    return true;
  } catch (err) {
    cloudReady = false;
    cloudInitError = (err && (err.errMsg || err.message)) || '云开发初始化失败';
    return false;
  }
}

function isCloudAvailable() {
  return cloudReady && typeof wx !== 'undefined' && !!wx.cloud;
}

function getCloudError() {
  return cloudInitError;
}

function loadMeta() {
  try {
    const raw = wx.getStorageSync(config.metaStorageKey);
    if (raw && typeof raw === 'object') {
      return { ...DEFAULT_META, ...raw };
    }
    if (typeof raw === 'string' && raw) {
      return { ...DEFAULT_META, ...JSON.parse(raw) };
    }
  } catch (err) {
    // ignore
  }
  return { ...DEFAULT_META };
}

function saveMeta(meta) {
  try {
    wx.setStorageSync(config.metaStorageKey, meta);
  } catch (err) {
    console.warn('[storage] saveMeta failed', err);
  }
}

function loadLocalState() {
  try {
    const raw = wx.getStorageSync(config.storageKey);
    if (!raw) return Core.defaultState();
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return Core.normalizeState(parsed, false);
  } catch (err) {
    console.warn('[storage] loadLocalState fallback to default', err);
    return Core.defaultState();
  }
}

function saveLocalState(state, { markDirty = true, metaPatch = null } = {}) {
  try {
    wx.setStorageSync(config.storageKey, JSON.stringify(state));
  } catch (err) {
    console.error('[storage] saveLocalState failed', err);
    return false;
  }
  const meta = loadMeta();
  const now = Date.now();
  const nextMeta = {
    ...meta,
    updatedAt: markDirty ? now : meta.updatedAt || now,
    dirty: markDirty ? true : meta.dirty,
    ...(metaPatch || {}),
  };
  saveMeta(nextMeta);
  return true;
}

function getSyncKey() {
  return loadMeta().syncKey || '';
}

function setSyncKey(syncKey) {
  const cleaned = String(syncKey || '').trim().slice(0, 24);
  const meta = loadMeta();
  saveMeta({ ...meta, syncKey: cleaned, rev: 0 });
  return cleaned;
}

async function callSyncFunction(data) {
  if (!isCloudAvailable()) {
    return { ok: false, offline: true, error: cloudInitError || '未开通云开发，当前仅本机保存' };
  }
  try {
    const res = await wx.cloud.callFunction({
      name: 'adventure-sync',
      data,
    });
    const result = res && res.result ? res.result : null;
    if (!result || !result.ok) {
      return {
        ok: false,
        error: (result && result.error) || '云同步返回异常',
      };
    }
    return result;
  } catch (err) {
    const msg = String((err && (err.errMsg || err.message)) || '');
    const notConfigured =
      msg.includes('env') ||
      msg.includes('FunctionName') ||
      msg.includes('-501000') ||
      msg.includes('-504002') ||
      msg.includes('not found');
    return {
      ok: false,
      notConfigured,
      error: notConfigured ? '云函数尚未部署，当前仅本机保存' : '网络开小差，稍后自动重试云同步',
    };
  }
}

async function pullAndMerge(localState, onStatusChange) {
  if (syncing) return { ok: false, skipped: true };
  if (!isCloudAvailable()) {
    onStatusChange && onStatusChange({ status: 'local', message: '仅本机保存' });
    return { ok: false, offline: true };
  }

  syncing = true;
  onStatusChange && onStatusChange({ status: 'syncing', message: '正在同步云端…' });
  try {
    const meta = loadMeta();
    const res = await callSyncFunction({
      action: 'pull',
      syncKey: meta.syncKey || '',
    });

    if (!res.ok) {
      onStatusChange &&
        onStatusChange({
          status: res.notConfigured ? 'local' : 'error',
          message: res.error,
        });
      return res;
    }

    if (!res.found || !res.state) {
      // 云端还没有记录：如果本地有数据或改动，顺手推上去初始化
      const pushRes = await callSyncFunction({
        action: 'push',
        syncKey: meta.syncKey || '',
        state: localState,
        baseRev: 0,
        updatedAt: meta.updatedAt || Date.now(),
      });
      if (pushRes.ok) {
        saveMeta({
          ...meta,
          rev: pushRes.rev,
          updatedAt: pushRes.updatedAt,
          dirty: false,
          lastSyncedAt: Date.now(),
        });
        onStatusChange &&
          onStatusChange({
            status: 'synced',
            message: pushRes.mode === 'family' ? '已接入家庭云同步' : '已开启微信云同步',
            mode: pushRes.mode,
            lastSyncedAt: Date.now(),
          });
        return { ok: true, state: pushRes.state || localState, changed: false };
      }
      onStatusChange && onStatusChange({ status: 'error', message: pushRes.error });
      return pushRes;
    }

    const remoteRev = Number(res.rev) || 1;
    const remoteUpdatedAt = Number(res.updatedAt) || 0;

    if (!meta.dirty && remoteRev >= meta.rev) {
      const nextState = Core.normalizeState(res.state, false);
      saveLocalState(nextState, {
        markDirty: false,
        metaPatch: {
          rev: remoteRev,
          updatedAt: remoteUpdatedAt,
          dirty: false,
          lastSyncedAt: Date.now(),
        },
      });
      onStatusChange &&
        onStatusChange({
          status: 'synced',
          message: res.mode === 'family' ? '家庭云端已同步' : '云端已同步',
          mode: res.mode,
          lastSyncedAt: Date.now(),
        });
      return { ok: true, state: nextState, changed: true };
    }

    // 本地有未推送改动：走 push 让云端合并并更新 rev
    const pushRes = await callSyncFunction({
      action: 'push',
      syncKey: meta.syncKey || '',
      state: localState,
      baseRev: meta.rev || 0,
      updatedAt: meta.updatedAt || Date.now(),
    });
    if (pushRes.ok) {
      const mergedState = Core.normalizeState(pushRes.state || localState, false);
      saveLocalState(mergedState, {
        markDirty: false,
        metaPatch: {
          rev: pushRes.rev,
          updatedAt: pushRes.updatedAt,
          dirty: false,
          lastSyncedAt: Date.now(),
        },
      });
      onStatusChange &&
        onStatusChange({
          status: 'synced',
          message: pushRes.merged ? '已合并手机与 iPad 云端数据' : '云端已同步',
          mode: pushRes.mode,
          lastSyncedAt: Date.now(),
        });
      return { ok: true, state: mergedState, changed: !!pushRes.merged };
    }

    onStatusChange && onStatusChange({ status: 'error', message: pushRes.error });
    return pushRes;
  } finally {
    syncing = false;
  }
}

async function pushNow(state, { forceReplace = false, onStatusChange, onMergedState } = {}) {
  if (!isCloudAvailable()) return { ok: false, offline: true };
  if (syncing) return { ok: false, skipped: true };

  syncing = true;
  onStatusChange && onStatusChange({ status: 'syncing', message: '正在保存到云端…' });
  try {
    const meta = loadMeta();
    const res = await callSyncFunction({
      action: forceReplace ? 'clear' : 'push',
      syncKey: meta.syncKey || '',
      state,
      baseRev: meta.rev || 0,
      updatedAt: meta.updatedAt || Date.now(),
      forceReplace,
    });
    if (res.ok) {
      const nextState = Core.normalizeState(res.state || state, false);
      saveLocalState(nextState, {
        markDirty: false,
        metaPatch: {
          rev: res.rev,
          updatedAt: res.updatedAt,
          dirty: false,
          lastSyncedAt: Date.now(),
        },
      });
      if (res.merged && typeof onMergedState === 'function') {
        onMergedState(nextState);
      }
      onStatusChange &&
        onStatusChange({
          status: 'synced',
          message: res.mode === 'family' ? '家庭云端已同步' : '云端已同步',
          mode: res.mode,
          lastSyncedAt: Date.now(),
        });
      return { ok: true, state: nextState, merged: !!res.merged };
    }
    onStatusChange &&
      onStatusChange({
        status: res.notConfigured ? 'local' : 'error',
        message: res.error,
      });
    return res;
  } finally {
    syncing = false;
  }
}

function schedulePush(getState, callbacks = {}, delay = 1100) {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    const st = typeof getState === 'function' ? getState() : getState;
    if (st) pushNow(st, callbacks);
  }, delay);
}

module.exports = {
  initCloud,
  isCloudAvailable,
  getCloudError,
  loadMeta,
  saveMeta,
  loadLocalState,
  saveLocalState,
  getSyncKey,
  setSyncKey,
  pullAndMerge,
  pushNow,
  schedulePush,
};
