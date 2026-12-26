/* ==========================================================================
   小勇者的冒险手账 · Shared State Model, Rollover, Calculations & Cloud Merge
   ========================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('./constants'),
      require('./date'),
      require('./format')
    );
  } else {
    root.AdventureCore = root.AdventureCore || {};
    Object.assign(
      root.AdventureCore,
      factory(root.AdventureCore, root.AdventureCore, root.AdventureCore)
    );
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C, D, F) {
  'use strict';

  function makePresetTasks(nowIso = new Date().toISOString()) {
    return C.PRESET_TASKS.map((p) => ({
      id: F.uid(),
      presetKey: p.key,
      title: p.title,
      done: false,
      bonusKind: p.bonusKind,
      bonusAwarded: false,
      cardGiven: false,
      isCustom: false,
      createdAt: nowIso,
      completedAt: null,
      entryIds: [],
    }));
  }

  function presetTasksForKey(key, nowIso = new Date().toISOString()) {
    return C.PRESET_TASKS.map((p) => ({
      id: `plan-${key}-${p.key}`,
      presetKey: p.key,
      title: p.title,
      done: false,
      bonusKind: p.bonusKind,
      bonusAwarded: false,
      cardGiven: false,
      isCustom: false,
      createdAt: nowIso,
      completedAt: null,
      entryIds: [],
    }));
  }

  function normalizeTaskItem(t) {
    if (!t || typeof t !== 'object' || !t.title) return null;
    const title = String(t.title).trim().slice(0, 40);
    if (!title) return null;
    return {
      id: t.id || F.uid(),
      presetKey: t.presetKey || null,
      title,
      done: !!t.done,
      bonusKind: t.bonusKind === 'oral' || t.bonusKind === 'dictation' ? t.bonusKind : '',
      bonusAwarded: !!t.bonusAwarded,
      cardGiven: !!t.cardGiven,
      isCustom: !!t.isCustom || !t.presetKey,
      createdAt: t.createdAt || new Date().toISOString(),
      completedAt: t.completedAt || null,
      entryIds: Array.isArray(t.entryIds) ? t.entryIds.filter((x) => typeof x === 'string') : [],
    };
  }

  function makePresetMemos(nowIso = new Date().toISOString()) {
    return C.PRESET_MEMOS.map((p) => ({
      id: p.id,
      title: p.title,
      day: p.day,
      start: p.start,
      end: p.end,
      note: '',
      tone: p.tone,
      preset: true,
      createdAt: nowIso,
    }));
  }

  function defaultState(now = new Date()) {
    const nowIso = now.toISOString();
    return {
      version: 1,
      name: 'Luca',
      homework: { date: D.todayKey(now), tasks: makePresetTasks(nowIso) },
      homeworkLog: {},
      homeworkPlan: {},
      words: [],
      books: [],
      ledger: [],
      memos: makePresetMemos(nowIso),
      cards: { pending: 0, items: {} },
    };
  }

  function normalizeCards(raw) {
    const items = {};
    let pending = 0;
    if (raw && typeof raw === 'object') {
      const p = Math.floor(Number(raw.pending));
      if (Number.isFinite(p) && p > 0) pending = Math.min(99, p);
      const src = raw.items && typeof raw.items === 'object' && !Array.isArray(raw.items) ? raw.items : {};
      const nowIso = new Date().toISOString();
      for (const card of C.CARD_POOL) {
        const it = src[card.id];
        if (!it || typeof it !== 'object') continue;
        const count = Math.floor(Number(it.count));
        if (!Number.isFinite(count) || count <= 0) continue;
        const firstAt = it.firstAt && !isNaN(new Date(it.firstAt).getTime()) ? it.firstAt : nowIso;
        const lastAt = it.lastAt && !isNaN(new Date(it.lastAt).getTime()) ? it.lastAt : firstAt;
        items[card.id] = { count: Math.min(999, count), firstAt, lastAt };
      }
    }
    return { pending, items };
  }

  function normalizeMemo(raw) {
    if (!raw || typeof raw !== 'object' || !raw.title) return null;
    const day = Number(raw.day);
    if (!Number.isInteger(day) || day < 1 || day > 7) return null;
    const start = typeof raw.start === 'string' && C.TIME_RE.test(raw.start) ? raw.start : '';
    let end = typeof raw.end === 'string' && C.TIME_RE.test(raw.end) ? raw.end : '';
    if (!start) end = '';
    else if (end && end <= start) end = '';
    return {
      id: raw.id || F.uid(),
      title: String(raw.title).trim().replace(/\s+/g, ' ').slice(0, 20),
      day,
      start,
      end,
      note: String(raw.note || '').trim().replace(/\s+/g, ' ').slice(0, 40),
      tone: C.MEMO_TONES.includes(raw.tone) ? raw.tone : 'sun',
      preset: !!raw.preset,
      createdAt: raw.createdAt || new Date().toISOString(),
    };
  }

  function normalizeWordItem(raw) {
    if (!raw || typeof raw !== 'object' || !raw.word) return null;
    const addedAt = raw.addedAt || new Date().toISOString();
    let enLines = [];
    if (Array.isArray(raw.enLines)) {
      enLines = raw.enLines.map(String).filter(Boolean);
    } else if (Array.isArray(raw.en)) {
      enLines = raw.en.flatMap((m) => {
        if (!m || !Array.isArray(m.defs)) return [];
        return m.defs.map((d) => `[${m.pos || 'def'}] ${d}`);
      });
    }
    const word = String(raw.word).trim().slice(0, 60);
    let weekKey = typeof raw.weekKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.weekKey) ? raw.weekKey : '';
    if (!weekKey) {
      const d = new Date(addedAt);
      weekKey = D.weekKeyOf(isNaN(d.getTime()) ? new Date() : d);
    }
    return {
      id: raw.id || F.uid(),
      word,
      weekKey,
      addedAt,
      phoneticUK: F.stripSlashes(raw.phoneticUK),
      phoneticUS: F.stripSlashes(raw.phoneticUS),
      zh: Array.isArray(raw.zh) ? raw.zh.map(String).filter(Boolean) : [],
      enLines,
      forms: Array.isArray(raw.forms) ? raw.forms.map(String).filter(Boolean).slice(0, 4) : [],
      audioUK: `/api/audio?word=${encodeURIComponent(word)}&type=1`,
      source: raw.source && typeof raw.source === 'object' ? raw.source : {},
      edited: !!raw.edited,
    };
  }

  function normalizeBook(raw, origin) {
    if (!raw || typeof raw !== 'object' || !raw.title) return null;
    const lang = raw.lang === 'en' ? 'en' : 'zh';
    const status = raw.status === 'finished' ? 'finished' : 'reading';
    const addedAt = raw.addedAt || new Date().toISOString();
    const wordCount = Number(raw.wordCount);
    const pages = Number(raw.pages);
    return {
      id: raw.id || F.uid(),
      lang,
      title: String(raw.title).trim().slice(0, 80),
      author: String(raw.author || '').trim().slice(0, 80),
      pages: Number.isFinite(pages) && pages > 0 ? Math.round(pages) : null,
      wordCount: Number.isFinite(wordCount) && wordCount > 0 ? Math.round(wordCount) : 0,
      estimated: !!raw.estimated,
      density: String(raw.density || ''),
      perPage: Number.isFinite(Number(raw.perPage)) && Number(raw.perPage) > 0 ? Number(raw.perPage) : null,
      cover: F.safeCover(raw.cover, origin),
      source: String(raw.source || '手动添加'),
      sourceUrl: typeof raw.sourceUrl === 'string' ? raw.sourceUrl : '',
      doubanId: raw.doubanId ? String(raw.doubanId) : '',
      status,
      addedAt,
      finishedAt: status === 'finished' ? raw.finishedAt || addedAt : null,
    };
  }

  function normalizeEntry(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const delta = Math.round(Number(raw.delta));
    if (!Number.isFinite(delta) || delta === 0) return null;
    const allowed = ['task', 'allcorrect', 'exam', 'spend', 'manual'];
    const category = allowed.includes(raw.category) ? raw.category : 'manual';
    const at = raw.at && !isNaN(new Date(raw.at).getTime()) ? raw.at : new Date().toISOString();
    return {
      id: raw.id || F.uid(),
      delta,
      category,
      reason: String(raw.reason || '时间变动'),
      at,
      taskId: raw.taskId || null,
      kind: raw.kind || null,
      meta: raw.meta && typeof raw.meta === 'object' ? raw.meta : null,
    };
  }

  function normalizeState(raw, strict = false, options = {}) {
    const now = options.now || new Date();
    const origin = options.origin || '';
    if (!raw || typeof raw !== 'object') {
      if (strict) throw new Error('存档内容不是有效的手账数据');
      return defaultState(now);
    }
    if (strict) {
      const valid =
        raw.homework &&
        Array.isArray(raw.homework.tasks) &&
        Array.isArray(raw.words) &&
        Array.isArray(raw.books) &&
        Array.isArray(raw.ledger);
      if (!valid) throw new Error('存档缺少必要的内容');
    }

    const base = defaultState(now);
    let name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 12) : '';
    if (!name) name = 'Luca';

    let homework = base.homework;
    if (raw.homework && typeof raw.homework === 'object' && Array.isArray(raw.homework.tasks)) {
      const tasks = raw.homework.tasks.map(normalizeTaskItem).filter(Boolean);
      const date =
        typeof raw.homework.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.homework.date)
          ? raw.homework.date
          : D.todayKey(now);
      homework = { date, tasks };
    }

    const today = D.todayKey(now);
    const isDateKey = (key) => typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key);
    const homeworkLog = {};
    if (raw.homeworkLog && typeof raw.homeworkLog === 'object' && !Array.isArray(raw.homeworkLog)) {
      const logKeys = Object.keys(raw.homeworkLog)
        .filter((key) => isDateKey(key) && key < today && raw.homeworkLog[key] && Array.isArray(raw.homeworkLog[key].tasks))
        .sort()
        .reverse()
        .slice(0, 120);
      for (const key of logKeys) {
        const val = raw.homeworkLog[key];
        const tasks = val.tasks.map(normalizeTaskItem).filter(Boolean).slice(0, 100);
        homeworkLog[key] = {
          tasks,
          archivedAt: typeof val.archivedAt === 'string' ? val.archivedAt : now.toISOString(),
        };
      }
    }

    const homeworkPlan = {};
    if (raw.homeworkPlan && typeof raw.homeworkPlan === 'object' && !Array.isArray(raw.homeworkPlan)) {
      const planKeys = Object.keys(raw.homeworkPlan)
        .filter((key) => isDateKey(key) && key > today && raw.homeworkPlan[key] && Array.isArray(raw.homeworkPlan[key].tasks))
        .sort()
        .slice(0, 60);
      for (const key of planKeys) {
        const val = raw.homeworkPlan[key];
        const tasks = val.tasks
          .map(normalizeTaskItem)
          .filter(Boolean)
          .map((t) => ({ ...t, done: false, completedAt: null, bonusAwarded: false, cardGiven: false, entryIds: [] }))
          .slice(0, 100);
        homeworkPlan[key] = {
          tasks,
          createdAt: typeof val.createdAt === 'string' ? val.createdAt : now.toISOString(),
        };
      }
    }

    const words = [];
    const seenWordIds = new Set();
    for (const item of Array.isArray(raw.words) ? raw.words : []) {
      const w = normalizeWordItem(item);
      if (w && !seenWordIds.has(w.id)) {
        seenWordIds.add(w.id);
        words.push(w);
      }
    }

    const books = [];
    const seenBookIds = new Set();
    for (const item of Array.isArray(raw.books) ? raw.books : []) {
      const b = normalizeBook(item, origin);
      if (b && !seenBookIds.has(b.id)) {
        seenBookIds.add(b.id);
        books.push(b);
      }
    }

    const ledger = [];
    const seenEntryIds = new Set();
    for (const item of Array.isArray(raw.ledger) ? raw.ledger : []) {
      const e = normalizeEntry(item);
      if (e && !seenEntryIds.has(e.id)) {
        seenEntryIds.add(e.id);
        ledger.push(e);
      }
    }

    let memos;
    if (Array.isArray(raw.memos)) {
      memos = [];
      const seenMemoIds = new Set();
      for (const item of raw.memos) {
        const m = normalizeMemo(item);
        if (m && !seenMemoIds.has(m.id)) {
          seenMemoIds.add(m.id);
          memos.push(m);
        }
      }
    } else {
      memos = makePresetMemos(now.toISOString());
    }

    return {
      version: 1,
      name,
      homework,
      homeworkLog,
      homeworkPlan,
      words,
      books,
      ledger,
      memos,
      cards: normalizeCards(raw.cards),
    };
  }

  function ensureTodayState(state, now = new Date()) {
    const today = D.todayKey(now);
    if (state.homework.date === today) return false;
    const oldDate = state.homework.date;
    if (!state.homeworkLog) state.homeworkLog = {};
    if (!state.homeworkPlan) state.homeworkPlan = {};
    if (
      /^\d{4}-\d{2}-\d{2}$/.test(oldDate) &&
      oldDate < today &&
      state.homework.tasks.length &&
      !state.homeworkLog[oldDate]
    ) {
      state.homeworkLog[oldDate] = {
        tasks: F.clone(state.homework.tasks),
        archivedAt: now.toISOString(),
      };
    }
    const plan = state.homeworkPlan[today];
    if (plan && Array.isArray(plan.tasks)) {
      state.homework = {
        date: today,
        tasks: plan.tasks.map((t) => ({
          ...F.clone(t),
          done: false,
          completedAt: null,
          bonusAwarded: false,
          cardGiven: false,
          entryIds: [],
        })),
      };
    } else {
      state.homework = { date: today, tasks: makePresetTasks(now.toISOString()) };
    }
    for (const key of Object.keys(state.homeworkPlan)) {
      if (key <= today) delete state.homeworkPlan[key];
    }
    const logKeys = Object.keys(state.homeworkLog)
      .filter((k) => k < today)
      .sort()
      .reverse();
    for (const key of logKeys.slice(120)) delete state.homeworkLog[key];
    return true;
  }

  function addLedgerEntry(state, data, now = new Date()) {
    const entry = {
      id: F.uid(),
      delta: data.delta,
      category: data.category,
      reason: data.reason,
      at: now.toISOString(),
      taskId: data.taskId || null,
      kind: data.kind || null,
      meta: data.meta || null,
    };
    state.ledger.push(entry);
    return entry;
  }

  function removeLedgerEntryById(state, id) {
    const idx = state.ledger.findIndex((e) => e.id === id);
    if (idx < 0) return null;
    return state.ledger.splice(idx, 1)[0];
  }

  function rewardSummary(state, now = new Date()) {
    const ws = D.weekStart(now).getTime();
    const we = new Date(ws);
    we.setDate(we.getDate() + 7);
    const weekEnd = we.getTime();
    let carry = 0;
    let earned = 0;
    let spent = 0;
    for (const entry of state.ledger || []) {
      const t = new Date(entry.at).getTime();
      if (t < ws) {
        carry += entry.delta;
      } else if (t < weekEnd) {
        if (entry.delta > 0) earned += entry.delta;
        else spent += entry.delta;
      }
    }
    const weekNet = earned + spent;
    return { carry, earned, spent, weekNet, balance: carry + weekNet };
  }

  function earnedOnDate(state, key) {
    return (state.ledger || [])
      .filter((e) => e.delta > 0 && D.todayKey(new Date(e.at)) === key)
      .reduce((sum, e) => sum + e.delta, 0);
  }

  function todayEarned(state, now = new Date()) {
    return earnedOnDate(state, D.todayKey(now));
  }

  function readingStats(state, now = new Date()) {
    const year = now.getFullYear();
    const books = state.books || [];
    const finished = books.filter(
      (b) => b.status === 'finished' && b.finishedAt && new Date(b.finishedAt).getFullYear() === year
    );
    const reading = books.filter((b) => b.status === 'reading');
    return {
      year,
      finishedCount: finished.length,
      finishedWords: finished.reduce((s, b) => s + (b.wordCount || 0), 0),
      readingCount: reading.length,
      readingWords: reading.reduce((s, b) => s + (b.wordCount || 0), 0),
    };
  }

  function langStats(state, lang, now = new Date()) {
    const year = now.getFullYear();
    const books = (state.books || []).filter((b) => b.lang === lang);
    const finished = books.filter(
      (b) => b.status === 'finished' && b.finishedAt && new Date(b.finishedAt).getFullYear() === year
    );
    const reading = books.filter((b) => b.status === 'reading');
    return {
      finishedCount: finished.length,
      finishedWords: finished.reduce((s, b) => s + (b.wordCount || 0), 0),
      readingCount: reading.length,
      totalCount: books.length,
    };
  }

  function sortMemos(list) {
    return (list || []).slice().sort((a, b) => {
      if (a.day !== b.day) return a.day - b.day;
      const sa = a.start || '99:99';
      const sb = b.start || '99:99';
      if (sa !== sb) return sa < sb ? -1 : 1;
      return String(a.createdAt).localeCompare(String(b.createdAt));
    });
  }

  function memosForDay(state, day) {
    return sortMemos((state.memos || []).filter((m) => m.day === day));
  }

  function cardProgress(state) {
    const owned = (state.cards && state.cards.items) || {};
    const unique = C.CARD_POOL.filter((c) => owned[c.id]).length;
    const copies = C.CARD_POOL.reduce((sum, c) => sum + (owned[c.id] ? owned[c.id].count : 0), 0);
    return { unique, copies, total: C.CARD_POOL.length };
  }

  function rollCard(state, rng = Math.random) {
    const owned = (state.cards && state.cards.items) || {};
    let total = 0;
    const weighted = C.CARD_POOL.map((card) => {
      const w = card.weight * (owned[card.id] ? 1 : 3);
      total += w;
      return { card, w };
    });
    let roll = rng() * total;
    for (const item of weighted) {
      roll -= item.w;
      if (roll < 0) return item.card;
    }
    return weighted[weighted.length - 1].card;
  }

  function getDayViewModel(state, viewDate, now = new Date()) {
    const today = D.todayKey(now);
    const key = viewDate && /^\d{4}-\d{2}-\d{2}$/.test(viewDate) ? viewDate : today;
    const diff = D.dayDiffFromToday(key, now);
    const date = D.parseDateKey(key);
    let tasks;
    let record = null;
    if (diff === 0) {
      tasks = state.homework.tasks;
    } else if (diff < 0) {
      const log = state.homeworkLog && state.homeworkLog[key];
      record = log || null;
      tasks = log && Array.isArray(log.tasks) ? log.tasks : [];
    } else {
      const plan = state.homeworkPlan && state.homeworkPlan[key];
      tasks = plan && Array.isArray(plan.tasks) ? plan.tasks : presetTasksForKey(key, now.toISOString());
    }
    const mode = diff === 0 ? 'today' : diff < 0 ? 'past' : 'future';
    return { key, diff, date, mode, tasks, record, isToday: diff === 0 };
  }

  function getEditableTaskList(state, key, now = new Date()) {
    const diff = D.dayDiffFromToday(key, now);
    if (diff < 0) return null;
    if (diff === 0) return state.homework.tasks;
    if (!state.homeworkPlan) state.homeworkPlan = {};
    if (!state.homeworkPlan[key]) {
      state.homeworkPlan[key] = {
        tasks: presetTasksForKey(key, now.toISOString()),
        createdAt: now.toISOString(),
      };
    }
    return state.homeworkPlan[key].tasks;
  }

  function buildExportPayload(state, now = new Date()) {
    return {
      ...state,
      app: 'adventure-log',
      exportedAt: now.toISOString(),
    };
  }

  /**
   * 手机与 iPad 双端云同步冲突合并：
   * 以 updatedAt 较新的为基础，保留双端各自新增的单词/书籍/账本/历史回看/卡册进度。
   */
  function mergeStates(localRaw, remoteRaw, options = {}) {
    const now = options.now || new Date();
    const localTs = Number(options.localUpdatedAt) || 0;
    const remoteTs = Number(options.remoteUpdatedAt) || 0;
    const local = normalizeState(localRaw, false, { now });
    const remote = normalizeState(remoteRaw, false, { now });

    const primary = localTs >= remoteTs ? local : remote;
    const secondary = localTs >= remoteTs ? remote : local;

    const merged = F.clone(primary);

    // 合并历史回看（任一端有记录则保留）
    for (const [k, v] of Object.entries(secondary.homeworkLog || {})) {
      if (!merged.homeworkLog[k]) merged.homeworkLog[k] = F.clone(v);
    }

    // 合并未来安排（若主端未安排该天则保留副端安排）
    for (const [k, v] of Object.entries(secondary.homeworkPlan || {})) {
      if (!merged.homeworkPlan[k]) merged.homeworkPlan[k] = F.clone(v);
    }

    // 当日作业：若双端是同一天，合并已勾选状态与各自新增任务
    if (primary.homework.date === secondary.homework.date) {
      const byKey = new Map();
      for (const t of merged.homework.tasks) {
        byKey.set(t.presetKey || t.id, t);
      }
      for (const st of secondary.homework.tasks) {
        const k = st.presetKey || st.id;
        const existing = byKey.get(k);
        if (existing) {
          if (!existing.done && st.done) {
            existing.done = true;
            existing.completedAt = st.completedAt || existing.completedAt;
            existing.entryIds = Array.from(new Set([...(existing.entryIds || []), ...(st.entryIds || [])]));
          }
          if (st.bonusAwarded) existing.bonusAwarded = true;
          if (st.cardGiven) existing.cardGiven = true;
        } else if (st.isCustom) {
          merged.homework.tasks.push(F.clone(st));
        }
      }
    } else if (secondary.homework.date > primary.homework.date) {
      merged.homework = F.clone(secondary.homework);
    }

    // 单词：按 id 去重并集，避免丢失另一端新收的词
    const wordIds = new Set(merged.words.map((w) => w.id));
    const wordKeys = new Set(merged.words.map((w) => `${w.weekKey}:${w.word.toLowerCase()}`));
    for (const w of secondary.words) {
      const wk = `${w.weekKey}:${w.word.toLowerCase()}`;
      if (!wordIds.has(w.id) && !wordKeys.has(wk)) {
        wordIds.add(w.id);
        wordKeys.add(wk);
        merged.words.push(F.clone(w));
      }
    }

    // 书籍：按 id 并集，任一端已读完则同步完成状态
    const bookById = new Map(merged.books.map((b) => [b.id, b]));
    for (const b of secondary.books) {
      const existing = bookById.get(b.id);
      if (existing) {
        if (existing.status !== 'finished' && b.status === 'finished') {
          existing.status = 'finished';
          existing.finishedAt = b.finishedAt;
        }
      } else {
        const copy = F.clone(b);
        bookById.set(copy.id, copy);
        merged.books.push(copy);
      }
    }

    // 账本：按 id 并集
    const ledgerIds = new Set(merged.ledger.map((e) => e.id));
    for (const e of secondary.ledger) {
      if (!ledgerIds.has(e.id)) {
        ledgerIds.add(e.id);
        merged.ledger.push(F.clone(e));
      }
    }

    // 卡册：取每张卡 count 较大值，pending 取较大值
    merged.cards.pending = Math.max(merged.cards.pending || 0, secondary.cards.pending || 0);
    for (const card of C.CARD_POOL) {
      const a = merged.cards.items[card.id];
      const b = secondary.cards.items[card.id];
      if (!b) continue;
      if (!a) {
        merged.cards.items[card.id] = F.clone(b);
      } else {
        a.count = Math.max(a.count, b.count);
        a.firstAt = a.firstAt < b.firstAt ? a.firstAt : b.firstAt;
        a.lastAt = a.lastAt > b.lastAt ? a.lastAt : b.lastAt;
      }
    }

    return normalizeState(merged, false, { now });
  }

  return {
    makePresetTasks,
    presetTasksForKey,
    normalizeTaskItem,
    makePresetMemos,
    defaultState,
    normalizeCards,
    normalizeMemo,
    normalizeWordItem,
    normalizeBook,
    normalizeEntry,
    normalizeState,
    ensureTodayState,
    addLedgerEntry,
    removeLedgerEntryById,
    rewardSummary,
    earnedOnDate,
    todayEarned,
    readingStats,
    langStats,
    sortMemos,
    memosForDay,
    cardProgress,
    rollCard,
    getDayViewModel,
    getEditableTaskList,
    buildExportPayload,
    mergeStates,
  };
});
