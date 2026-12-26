/* ==========================================================================
   小勇者的冒险手账 · Shared Formatting & Cover Helpers
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AdventureCore = root.AdventureCore || {};
    Object.assign(root.AdventureCore, factory());
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function formatWan(num) {
    const n = Number(num) || 0;
    if (n <= 0) return '0';
    const wan = n / 10000;
    if (wan >= 100) return wan.toFixed(0);
    return wan.toFixed(1).replace(/\.0$/, '');
  }

  function fmtSigned(num) {
    const n = Number(num) || 0;
    if (n === 0) return '0';
    return n > 0 ? `+${n}` : `−${Math.abs(n)}`;
  }

  function fmtDelta(num) {
    const n = Number(num) || 0;
    return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)} 分钟`;
  }

  function stripSlashes(text) {
    return String(text || '').replace(/^\/+|\/+$/g, '').trim();
  }

  function memoTimeText(m) {
    if (!m) return '';
    if (m.start && m.end) return `${m.start} – ${m.end}`;
    if (m.start) return `${m.start} 开始`;
    return '';
  }

  function timerFormat(totalSeconds) {
    const sec = Math.max(0, Math.floor(totalSeconds));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function extractDoubanCoverUrl(url) {
    if (typeof url !== 'string' || !url) return '';
    const trimmed = url.trim();
    if (trimmed.startsWith('/api/cover?')) {
      const m = trimmed.match(/[?&]url=([^&]+)/);
      if (m) {
        try {
          const decoded = decodeURIComponent(m[1]);
          if (/^https:\/\/([^/]+\.)?doubanio\.com\//i.test(decoded)) return decoded;
        } catch (err) {
          return '';
        }
      }
      return '';
    }
    if (/^https:\/\/([^/]+\.)?doubanio\.com\//i.test(trimmed)) return trimmed;
    return '';
  }

  function safeCover(url, origin) {
    if (typeof url !== 'string' || !url) return '';
    const trimmed = url.trim();
    if (trimmed.startsWith('/api/cover?')) return trimmed;
    if (trimmed.startsWith('/assets/')) return trimmed;
    if (/^https:\/\/([^/]+\.)?doubanio\.com\//i.test(trimmed)) return trimmed;
    if (origin) {
      try {
        const parsed = new URL(trimmed, origin);
        if (parsed.origin === origin && parsed.pathname === '/api/cover') {
          return parsed.pathname + parsed.search;
        }
        if (parsed.protocol === 'https:' && /(^|\.)doubanio\.com$/i.test(parsed.hostname)) {
          return parsed.href;
        }
      } catch (err) {
        return '';
      }
    }
    return '';
  }

  return {
    uid,
    esc,
    clone,
    formatWan,
    fmtSigned,
    fmtDelta,
    stripSlashes,
    memoTimeText,
    timerFormat,
    extractDoubanCoverUrl,
    safeCover,
  };
});
