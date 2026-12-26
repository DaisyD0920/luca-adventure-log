'use strict';

const crypto = require('crypto');
const cloud = require('wx-server-sdk');
const Core = require('./core/index');

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });

const COLLECTION = 'adventure_logs';

function resolveDocId(openid, syncKey) {
  const cleaned = String(syncKey || '').trim();
  if (cleaned.length >= 6) {
    const hash = crypto.createHash('sha256').update(`adventure-log:${cleaned}`).digest('hex').slice(0, 28);
    return `space_${hash}`;
  }
  return `user_${openid}`;
}

async function ensureCollection(db) {
  try {
    await db.createCollection(COLLECTION);
  } catch (err) {
    // 集合已存在或无创建权限时由后续查询直接报错/返回
  }
}

async function readDoc(db, docId) {
  try {
    const res = await db.collection(COLLECTION).doc(docId).get();
    return res && res.data ? res.data : null;
  } catch (err) {
    const msg = String(err && (err.errMsg || err.message || ''));
    if (msg.includes('does not exist') || msg.includes('-502005')) {
      await ensureCollection(db);
      return null;
    }
    if (msg.includes('not exist') || msg.includes('cannot find document')) {
      return null;
    }
    throw err;
  }
}

async function writeDoc(db, docId, payload) {
  try {
    await db.collection(COLLECTION).doc(docId).set({ data: payload });
  } catch (err) {
    const msg = String(err && (err.errMsg || err.message || ''));
    if (msg.includes('-502005') || msg.includes('collection not exists')) {
      await ensureCollection(db);
      await db.collection(COLLECTION).doc(docId).set({ data: payload });
      return;
    }
    throw err;
  }
}

exports.main = async (event = {}) => {
  const action = String(event.action || 'pull').trim();
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID || '';
  if (!openid) {
    return { ok: false, error: '无法识别微信身份，请重新进入小程序' };
  }

  const db = cloud.database();
  const docId = resolveDocId(openid, event.syncKey);
  const mode = String(event.syncKey || '').trim().length >= 6 ? 'family' : 'account';

  try {
    if (action === 'pull') {
      const doc = await readDoc(db, docId);
      if (!doc || !doc.state) {
        return { ok: true, found: false, mode, rev: 0, updatedAt: 0, state: null };
      }
      return {
        ok: true,
        found: true,
        mode,
        rev: Number(doc.rev) || 1,
        updatedAt: Number(doc.updatedAt) || 0,
        state: Core.normalizeState(doc.state, false),
      };
    }

    if (action === 'push') {
      if (!event.state || typeof event.state !== 'object') {
        return { ok: false, error: '缺少要同步的存档数据' };
      }
      const incoming = Core.normalizeState(event.state, false);
      const baseRev = Number(event.baseRev) || 0;
      const incomingUpdatedAt = Number(event.updatedAt) || Date.now();
      const existing = await readDoc(db, docId);

      let finalState = incoming;
      let merged = false;
      let nextRev = 1;

      if (existing && existing.state) {
        const remoteRev = Number(existing.rev) || 1;
        nextRev = remoteRev + 1;
        if (remoteRev > baseRev && !event.forceReplace) {
          finalState = Core.mergeStates(incoming, existing.state, {
            localUpdatedAt: incomingUpdatedAt,
            remoteUpdatedAt: Number(existing.updatedAt) || 0,
          });
          merged = true;
        }
      }

      const nowTs = Date.now();
      await writeDoc(db, docId, {
        state: finalState,
        rev: nextRev,
        updatedAt: nowTs,
        updatedBy: openid,
        schemaVersion: 1,
      });

      return {
        ok: true,
        mode,
        merged,
        rev: nextRev,
        updatedAt: nowTs,
        state: finalState,
      };
    }

    if (action === 'clear') {
      const fresh = Core.normalizeState(event.state || Core.defaultState(), false);
      const existing = await readDoc(db, docId);
      const nextRev = existing ? (Number(existing.rev) || 1) + 1 : 1;
      const nowTs = Date.now();
      await writeDoc(db, docId, {
        state: fresh,
        rev: nextRev,
        updatedAt: nowTs,
        updatedBy: openid,
        schemaVersion: 1,
      });
      return { ok: true, mode, rev: nextRev, updatedAt: nowTs, state: fresh };
    }

    return { ok: false, error: `未知同步操作：${action}` };
  } catch (err) {
    console.error('[adventure-sync]', action, err);
    return { ok: false, error: (err && (err.errMsg || err.message)) || '云同步失败，请稍后重试' };
  }
};
