/* ==========================================================================
   小勇者的冒险手账 · Shared Date Utilities
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./constants'));
  } else {
    root.AdventureCore = root.AdventureCore || {};
    Object.assign(root.AdventureCore, factory(root.AdventureCore));
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C) {
  'use strict';

  const pad2 = (n) => String(n).padStart(2, '0');

  function todayKey(date = new Date()) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function parseDateKey(key) {
    const parts = String(key).split('-').map(Number);
    return new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
  }

  function weekStart(date = new Date()) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const offset = (d.getDay() + 6) % 7; // 周一为一周的开始
    d.setDate(d.getDate() - offset);
    return d;
  }

  function weekKeyOf(date = new Date()) {
    return todayKey(weekStart(date));
  }

  function weekKeyFromDateKey(key) {
    return weekKeyOf(parseDateKey(key));
  }

  function dateKeyPlusDays(key, days) {
    const d = parseDateKey(key);
    d.setDate(d.getDate() + days);
    return todayKey(d);
  }

  function weekRangeText(key) {
    const start = parseDateKey(key);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    return `${start.getMonth() + 1}月${start.getDate()}日 – ${end.getMonth() + 1}月${end.getDate()}日`;
  }

  function weekdayName(date) {
    return C.DAY_NAMES[date.getDay()];
  }

  function formatCnDate(date) {
    return `${date.getMonth() + 1}月${date.getDate()}日 · ${weekdayName(date)}`;
  }

  // 备忘录用的星期编号：周一 = 1 … 周日 = 7
  function isoDayOf(date = new Date()) {
    const d = date.getDay();
    return d === 0 ? 7 : d;
  }

  function greetingForHour(hour) {
    if (hour < 5) return '夜深了';
    if (hour < 11) return '早上好';
    if (hour < 13) return '中午好';
    if (hour < 18) return '下午好';
    return '晚上好';
  }

  function dayDiffFromToday(key, now = new Date()) {
    const target = parseDateKey(key);
    const base = parseDateKey(todayKey(now));
    const a = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
    const b = Date.UTC(base.getFullYear(), base.getMonth(), base.getDate());
    return Math.round((a - b) / 86400000);
  }

  function monthDayText(key) {
    const d = parseDateKey(key);
    return `${d.getMonth() + 1}月${d.getDate()}日`;
  }

  function relDayLabel(diff, date) {
    if (diff === 0) return '今天';
    if (diff === -1) return '昨天';
    if (diff === -2) return '前天';
    if (diff === 1) return '明天';
    if (diff === 2) return '后天';
    return `${date.getMonth() + 1}月${date.getDate()}日`;
  }

  function formatEntryTime(iso, now = new Date()) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const hhmm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    if (todayKey(d) === todayKey(now)) return `今天 ${hhmm}`;
    return `${d.getMonth() + 1}月${d.getDate()}日 ${hhmm}`;
  }

  return {
    pad2,
    todayKey,
    parseDateKey,
    weekStart,
    weekKeyOf,
    weekKeyFromDateKey,
    dateKeyPlusDays,
    weekRangeText,
    weekdayName,
    formatCnDate,
    isoDayOf,
    greetingForHour,
    dayDiffFromToday,
    monthDayText,
    relDayLabel,
    formatEntryTime,
  };
});
