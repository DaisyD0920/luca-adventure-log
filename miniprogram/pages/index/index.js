'use strict';

const Core = require('../../core/index');
const api = require('../../services/api');
const audio = require('../../services/audio');
const storage = require('../../services/storage');

const app = getApp();

const EMPTY_SEARCH = () => ({
  query: '',
  loading: false,
  hasResults: false,
  results: [],
  error: '',
});

Page({
  data: {
    layout: app.globalData.layout,
    syncStatus: app.globalData.syncStatus,
    syncShortText: '本机',
    syncKey: '',
    tabs: Core.TAB_META,
    tab: 'home',

    heroName: 'Luca',
    balanceText: '0',
    balanceNegative: false,
    pendingCards: 0,

    // Home state
    viewDate: null,
    homeVm: {},
    newTaskTitle: '',
    newTaskKind: '',
    taskHint: '',
    taskHintError: false,

    // Mini Stopwatch
    timerDisplay: '00:00',
    timerRunning: false,
    timerPaused: false,

    // Words state
    wordsVm: {},
    wordDraft: '',
    wordLoading: false,
    wordError: '',
    playingWordId: '',

    // Reading state
    readingVm: {},
    searchZh: EMPTY_SEARCH(),
    searchEn: EMPTY_SEARCH(),

    // Reward state
    rewardVm: {},
    spendInput: '',
    spendNote: '',
    spendMsg: '',
    spendMsgError: false,

    // Memo & Cards
    memoVm: {},
    cardsVm: {},

    // Modal / Toast / Confetti
    modal: null,
    toast: null,
    confetti: [],
  },

  // 运行期非渲染引用
  _timer: { elapsedMs: 0, startedAt: 0, running: false, tickId: null },
  _toastTimer: null,
  _toastCallback: null,
  _confirmCallback: null,
  _confettiTimer: null,
  _autoDrawTimer: null,
  _rolloverInterval: null,
  _pendingDrawSource: null,
  _bookDetailToken: 0,
  _coverMap: {},
  _appListener: null,

  onLoad() {
    this._appListener = (type) => {
      if (type === 'layout') {
        this.setData({ layout: app.globalData.layout });
      } else if (type === 'sync') {
        this.refreshSyncBadge();
      } else if (type === 'rollover') {
        this.setData({ viewDate: null });
        this.refreshAll();
        this.showToast('新的一天开始啦，今日任务已刷新！');
      } else if (type === 'state') {
        this.refreshAll();
      }
    };
    app.subscribe(this._appListener);

    audio.setListener((playingId) => {
      this.setData({ playingWordId: playingId || '' });
    });

    this.setData({
      layout: app.globalData.layout,
      syncKey: storage.getSyncKey(),
    });
    this.refreshSyncBadge();
    this.refreshAll();

    this._rolloverInterval = setInterval(() => this.checkRollover(), 60000);
  },

  onShow() {
    app.updateLayoutMetrics();
    this.setData({ layout: app.globalData.layout });
    this.checkRollover();
    this.tickStopwatch();
  },

  onUnload() {
    if (this._appListener) app.unsubscribe(this._appListener);
    audio.stop();
    this.stopStopwatchTick();
    if (this._rolloverInterval) clearInterval(this._rolloverInterval);
    if (this._toastTimer) clearTimeout(this._toastTimer);
    if (this._confettiTimer) clearTimeout(this._confettiTimer);
    if (this._autoDrawTimer) clearTimeout(this._autoDrawTimer);
  },

  onShareAppMessage() {
    const state = this.getState();
    return {
      title: `${state.name} 的冒险手账`,
      path: '/pages/index/index',
    };
  },

  getState() {
    if (!app.globalData.state) {
      app.globalData.state = storage.loadLocalState();
    }
    return app.globalData.state;
  },

  checkRollover() {
    const state = this.getState();
    if (state.homework.date !== Core.todayKey()) {
      Core.ensureTodayState(state);
      this.setData({ viewDate: null });
      app.commitState();
      this.showToast('新的一天开始啦，今日任务已刷新！');
    }
  },

  refreshSyncBadge() {
    const s = app.globalData.syncStatus || { status: 'local', message: '仅本机保存' };
    let short = '本机';
    if (s.status === 'synced') short = s.mode === 'family' ? '家庭同步' : '已同步';
    else if (s.status === 'syncing') short = '同步中';
    else if (s.status === 'error') short = '待重试';
    this.setData({ syncStatus: s, syncShortText: short });
  },

  /* ------------------------------- 全视图构建 ------------------------------- */

  refreshAll() {
    const state = this.getState();
    Core.ensureTodayState(state);
    const summary = Core.rewardSummary(state);
    const negative = summary.balance < 0;
    const balanceText = negative ? `−${Math.abs(summary.balance)}` : String(summary.balance);
    const viewDate = this.data.viewDate;

    const patch = {
      heroName: state.name,
      balanceText,
      balanceNegative: negative,
      pendingCards: (state.cards && state.cards.pending) || 0,
      homeVm: this.buildHomeVm(state, viewDate),
      wordsVm: this.buildWordsVm(state),
      readingVm: this.buildReadingVm(state),
      rewardVm: this.buildRewardVm(state, summary),
      memoVm: this.buildMemoVm(state),
      cardsVm: this.buildCardsVm(state),
    };
    if (!this.data.taskHintError) {
      patch.taskHint = this.defaultTaskHint(viewDate);
    }
    this.setData(patch);
    this.hydrateBookCovers(state.books || []);
  },

  defaultTaskHint(viewDate) {
    const cur = viewDate || Core.todayKey();
    const diff = Core.dayDiffFromToday(cur);
    if (diff > 0) return `提前安排的任务会在 ${Core.monthDayText(cur)} 自动出现，到那天就能勾选完成。`;
    return '新任务只加入今天，明天会自动回到 5 项默认任务。';
  },

  buildHomeVm(state, viewDate) {
    const now = new Date();
    const vs = Core.getDayViewModel(state, viewDate, now);
    const tasks = vs.tasks;
    const total = tasks.length;
    const done = tasks.filter((t) => t.done).length;
    const remaining = total - done;
    const allDone = total > 0 && done === total;
    const percent = total > 0 ? Math.round((done / total) * 100) : 0;
    const earned = Core.earnedOnDate(state, vs.key);
    const isToday = vs.isToday;
    const isPast = vs.mode === 'past';
    const isFuture = vs.mode === 'future';
    const presentPresets = new Set(tasks.map((t) => t.presetKey).filter(Boolean));
    const missingPresets = Core.PRESET_TASKS.some((p) => !presentPresets.has(p.key));
    const viewIsoDay = Core.isoDayOf(vs.date);
    const dayMemos = Core.memosForDay(state, viewIsoDay).map((m) => ({
      ...m,
      timeText: Core.memoTimeText(m),
    }));
    const relLabel = Core.relDayLabel(vs.diff, vs.date);
    const mdText = Core.monthDayText(vs.key);

    let heroTitle = '';
    let heroDesc = '';
    if (isToday) {
      heroTitle = allDone ? '今天的冒险全部完成！' : '今天也要去冒险呀！';
      heroDesc = '先从最容易的一项开始吧，完成一项就能收获一颗时间宝石。';
      if (allDone) heroDesc = '太厉害了，小勇者！今天的任务全部通关，时间宝石都收进口袋啦。';
      else if (done > 0) heroDesc = `已经完成 ${done} 项，再完成 ${remaining} 项，今天就能全部通关。`;
      else if (total === 0) heroDesc = '今天的清单还是空的，在下面添加第一项任务吧。';
    } else if (isPast) {
      if (!vs.record) {
        heroTitle = `${mdText} 没有记录`;
        heroDesc = '那天没有打开过手账，所以没有留下任务记录。看看别的日子吧。';
      } else {
        heroTitle = vs.diff === -1 ? '昨天的冒险回放' : `${mdText} 的冒险回放`;
        if (total === 0) heroDesc = '这天的任务清单是空的。';
        else if (allDone) heroDesc = '这天全部通关啦！时间宝石一颗都没落下。';
        else if (done > 0) heroDesc = `这天完成了 ${done} 项，还有 ${remaining} 项没来得及打勾。`;
        else heroDesc = '这天的任务都还没开始，没关系，新的日子继续加油。';
      }
    } else {
      heroTitle = `提前看${relLabel}的安排`;
      heroDesc = total === 0
        ? '这天的计划还是空的，可以在下面提前添几项。'
        : `下面是${relLabel}的安排，可以提前加减；到了当天才能勾选完成。`;
    }

    const today = Core.todayKey(now);
    const dayChips = [];
    for (let offset = -2; offset <= 2; offset += 1) {
      const d = new Date(vs.date.getFullYear(), vs.date.getMonth(), vs.date.getDate() + offset);
      const key = Core.todayKey(d);
      dayChips.push({
        key,
        isActive: key === vs.key,
        isToday: key === today,
        label: key === today ? '今天' : Core.DAY_NAMES[d.getDay()].replace('星期', '周'),
        dayNum: d.getDate(),
      });
    }

    return {
      key: vs.key,
      mode: vs.mode,
      isToday,
      isPast,
      isFuture,
      hasRecord: !!vs.record,
      greeting: `${Core.greetingForHour(now.getHours())}，${state.name}！`,
      cnDate: Core.formatCnDate(vs.date),
      relLabel,
      mdText,
      heroTitle,
      heroDesc,
      progressLabel: isToday ? '今日冒险进度' : isPast ? '这天的冒险进度' : '计划中的任务',
      cardTitle: isToday ? '今日任务清单' : isPast ? `回看 · ${mdText}` : `提前安排 · ${mdText}`,
      stampText: isToday ? '今日通关！' : '当天通关！',
      modeBanner: isPast
        ? `这是 ${mdText} 的记录，只能回看，不能修改。`
        : `这是提前安排的计划，到了 ${mdText} 那天才能勾选完成。`,
      emptyTitle: isPast
        ? vs.record ? '这天的清单是空的' : '这天没有留下记录'
        : isFuture ? '这天的计划还是空的' : '清单空空的',
      emptyText: isPast
        ? vs.record ? '那天没有添加任务。' : '那天没有打开过手账，看看别的日子吧。'
        : '在下面添加任务，或点右上角「补回默认」把 5 项默认任务找回来。',
      total,
      done,
      remaining,
      allDone,
      percent,
      earned,
      missingPresets,
      allCorrectMinutes: Core.ALL_CORRECT_MINUTES,
      dayChips,
      dayMemoLabel: Core.MEMO_DAYS[viewIsoDay - 1],
      dayMemos,
      tasks: tasks.map((t, i) => ({
        ...t,
        indexText: Core.pad2(i + 1),
        bonusLabel: t.bonusKind === 'dictation' ? '默写' : '口算',
      })),
    };
  },

  buildWordsVm(state) {
    const wk = Core.weekKeyOf(new Date());
    const mapWord = (w) => {
      const enParsed = (w.enLines || []).map((line, idx) => {
        const m = String(line).match(/^\[([^\]]+)\]\s*(.*)$/);
        return m ? { idx, pos: m[1], text: m[2] } : { idx, pos: '', text: String(line) };
      });
      const sources = [];
      if (w.source && w.source.zh) sources.push(`英汉·${w.source.zh}`);
      if (w.source && w.source.en) sources.push(`英英·${w.source.en}`);
      if (w.edited) sources.push('已手动修订');
      return {
        ...w,
        enParsed,
        formsText: (w.forms || []).join(' · '),
        sourceText: sources.length ? sources.join(' · ') : '自动查词',
        zhFirst: (w.zh && w.zh[0]) || '暂无中文释义',
      };
    };

    const current = (state.words || [])
      .filter((w) => w.weekKey === wk)
      .slice()
      .sort((a, b) => new Date(b.addedAt) - new Date(a.addedAt))
      .map(mapWord);

    const archived = (state.words || [])
      .filter((w) => w.weekKey !== wk)
      .slice()
      .sort((a, b) => (a.weekKey < b.weekKey ? 1 : a.weekKey > b.weekKey ? -1 : new Date(b.addedAt) - new Date(a.addedAt)));

    const groupsMap = new Map();
    for (const w of archived) {
      if (!groupsMap.has(w.weekKey)) groupsMap.set(w.weekKey, []);
      groupsMap.get(w.weekKey).push(mapWord(w));
    }
    const prevWk = Core.weekKeyFromDateKey(Core.dateKeyPlusDays(wk, -7));
    const archiveGroups = Array.from(groupsMap.entries())
      .sort((a, b) => (a[0] < b[0] ? 1 : -1))
      .map(([key, items]) => ({
        key,
        range: Core.weekRangeText(key),
        label: key === prevWk ? '上周' : '那一周',
        items,
      }));

    return {
      weekRange: Core.weekRangeText(wk),
      currentCount: current.length,
      current,
      archivedTotal: archived.length,
      archiveGroups,
    };
  },

  buildReadingVm(state) {
    const now = new Date();
    const stats = Core.readingStats(state, now);
    const mapShelf = (lang) => {
      const ls = Core.langStats(state, lang, now);
      const unit = lang === 'zh' ? '字' : '词';
      const items = (state.books || [])
        .filter((b) => b.lang === lang)
        .slice()
        .sort((a, b) => {
          if (a.status !== b.status) return a.status === 'reading' ? -1 : 1;
          if (a.status === 'reading') return new Date(b.addedAt) - new Date(a.addedAt);
          return new Date(b.finishedAt || b.addedAt) - new Date(a.finishedAt || a.addedAt);
        })
        .map((b) => {
          let finishedLabel = '已读完';
          if (b.status === 'finished' && b.finishedAt) {
            const d = new Date(b.finishedAt);
            const sameYear = d.getFullYear() === now.getFullYear();
            finishedLabel = sameYear
              ? `已读完 · ${d.getMonth() + 1}/${d.getDate()}`
              : `已读完 · ${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
          }
          const doubanUrl = Core.extractDoubanCoverUrl(b.cover);
          const displayCover =
            (doubanUrl && this._coverMap[doubanUrl]) ||
            api.getCachedCoverSync(b.cover) ||
            '';
          return {
            ...b,
            shortTitle: String(b.title || '书').slice(0, 10),
            displayCover,
            wordText: `${b.estimated ? '约 ' : ''}${Core.formatWan(b.wordCount)} 万字`,
            densityText: b.estimated && b.density ? `${b.density} · ${b.perPage} ${unit}/页` : '准确字数',
            finishedLabel,
          };
        });
      return {
        stats: { ...ls, finishedWan: Core.formatWan(ls.finishedWords) },
        items,
      };
    };

    return {
      stats: {
        ...stats,
        finishedWan: Core.formatWan(stats.finishedWords),
        readingWan: Core.formatWan(stats.readingWords),
      },
      zh: mapShelf('zh'),
      en: mapShelf('en'),
    };
  },

  async hydrateBookCovers(books) {
    let changed = false;
    for (const b of books) {
      const doubanUrl = Core.extractDoubanCoverUrl(b.cover);
      if (!doubanUrl || this._coverMap[doubanUrl]) continue;
      const resolved = await api.resolveCoverSrc(doubanUrl);
      if (resolved) {
        this._coverMap[doubanUrl] = resolved;
        changed = true;
      }
    }
    if (changed) {
      this.setData({ readingVm: this.buildReadingVm(this.getState()) });
    }
  },

  buildRewardVm(state, summary) {
    const now = new Date();
    const balance = summary.balance;
    const negative = balance < 0;
    const balanceText = negative ? `−${Math.abs(balance)}` : String(balance);
    const spentAbs = Math.abs(summary.spent);
    const goalSub = negative
      ? '现在欠着时间，先完成任务把时间赚回来，别担心。'
      : balance === 0
        ? '现在还没有游戏时间，完成今天的任务就能攒下新的。'
        : '这是现在可以玩的游戏时间；本周没用完的，会在下周一自动滚入下一周。';
    const defaultSpendHint = negative
      ? `现在欠着 ${Math.abs(balance)} 分钟，先赚回来再使用吧。`
      : balance === 0
        ? '现在没有可用的游戏时间，先去完成任务吧。'
        : `现在有 ${balance} 分钟可以使用。`;

    const sorted = (state.ledger || []).slice().sort((a, b) => new Date(b.at) - new Date(a.at));
    const wkNow = Core.weekKeyOf(now);
    const wkPrev = Core.weekKeyFromDateKey(Core.dateKeyPlusDays(wkNow, -7));
    const map = new Map();
    for (const e of sorted) {
      const key = Core.weekKeyOf(new Date(e.at));
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(e);
    }

    const iconFor = (e) => {
      if (e.category === 'task') return '/assets/icons/check.png';
      if (e.category === 'allcorrect') return e.kind === 'dictation' ? '/assets/icons/edit.png' : '/assets/icons/bolt.png';
      if (e.category === 'exam') return '/assets/icons/star-fill.png';
      if (e.category === 'spend') return '/assets/icons/clock.png';
      return '/assets/gem.png';
    };

    const groups = Array.from(map.entries())
      .sort((a, b) => (a[0] < b[0] ? 1 : -1))
      .map(([key, list]) => {
        const subtotal = list.reduce((s, e) => s + e.delta, 0);
        return {
          key,
          title: key === wkNow ? '本周' : key === wkPrev ? '上周' : `${Core.weekRangeText(key)} 那周`,
          range: key === wkNow || key === wkPrev ? ` · ${Core.weekRangeText(key)}` : '',
          subtotalText: Core.fmtDelta(subtotal),
          entries: list.map((e) => ({
            ...e,
            timeText: Core.formatEntryTime(e.at, now),
            deltaText: Core.fmtDelta(e.delta),
            minus: e.delta < 0,
            locked: !!e.taskId,
            iconSrc: iconFor(e),
            iconClass:
              e.delta < 0
                ? 'is-minus'
                : e.category === 'exam' || e.category === 'allcorrect'
                  ? 'is-exam'
                  : '',
          })),
        };
      });

    return {
      summary,
      balanceText,
      negative,
      carryText: Core.fmtSigned(summary.carry),
      carryClass: summary.carry > 0 ? 'is-plus' : summary.carry < 0 ? 'is-minus' : '',
      spentAbs,
      goalSub,
      defaultSpendHint,
      allCorrectMinutes: Core.ALL_CORRECT_MINUTES,
      totalEntries: sorted.length,
      groups,
    };
  },

  buildMemoVm(state) {
    const now = new Date();
    const today = Core.isoDayOf(now);
    const memos = Core.sortMemos(state.memos || []);
    const haveIds = new Set(memos.map((m) => m.id));
    const missingPresets = Core.PRESET_MEMOS.some((p) => !haveIds.has(p.id));
    const formatMemo = (m) => ({ ...m, timeText: Core.memoTimeText(m) });

    return {
      totalCount: memos.length,
      todayDateText: Core.formatCnDate(now),
      todayList: memos.filter((m) => m.day === today).map(formatMemo),
      missingPresets,
      rows: Core.MEMO_DAYS.map((label, idx) => {
        const day = idx + 1;
        return {
          day,
          label,
          isToday: day === today,
          items: memos.filter((m) => m.day === day).map(formatMemo),
        };
      }),
    };
  },

  buildCardsVm(state) {
    const owned = (state.cards && state.cards.items) || {};
    const pending = (state.cards && state.cards.pending) || 0;
    const { unique, copies, total } = Core.cardProgress(state);
    const pct = total ? Math.round((unique / total) * 100) : 0;

    const groupCopy = {
      legend: '最稀有的三张，抽到就是天选小勇者！',
      rare: '有一点点难度，但每一张都超有排面。',
      common: '最常来串门的朋友，重复了也能攒成一叠。',
    };

    const tally = ['legend', 'rare', 'common'].map((r) => {
      const list = Core.CARD_POOL.filter((c) => c.rarity === r);
      const got = list.filter((c) => owned[c.id]).length;
      return { key: r, label: Core.CARD_RARITY[r].label, got, total: list.length };
    });

    const groups = ['legend', 'rare', 'common'].map((r) => {
      const list = Core.CARD_POOL.filter((c) => c.rarity === r);
      const got = list.filter((c) => owned[c.id]).length;
      return {
        rarity: r,
        label: Core.CARD_RARITY[r].label,
        copy: groupCopy[r],
        got,
        total: list.length,
        cards: list.map((c) => {
          const it = owned[c.id];
          const meta = Core.CARD_RARITY[c.rarity];
          return {
            id: c.id,
            name: c.name,
            en: c.en,
            rarity: c.rarity,
            rarityLabel: meta.label,
            starsText: '★'.repeat(meta.stars),
            no: Core.pad2(Core.CARD_NO.get(c.id) || 0),
            locked: !it,
            count: it ? it.count : 0,
          };
        }),
      };
    });

    return {
      unique,
      copies,
      total,
      pct,
      pending,
      tally,
      groups,
      copiesNote:
        copies > unique
          ? `一共抽到 ${copies} 张卡，其中 ${copies - unique} 张是重复的。`
          : '还没抽到重复的卡，运气不错哦。',
    };
  },

  /* ------------------------------- Toast & 彩带 ------------------------------- */

  showToast(message, options = {}) {
    if (this._toastTimer) clearTimeout(this._toastTimer);
    this._toastCallback = typeof options.onAction === 'function' ? options.onAction : null;
    const duration = options.duration || (options.action && this._toastCallback ? 6000 : options.type === 'error' ? 4200 : 3000);
    this.setData({
      toast: {
        message,
        type: options.type || 'info',
        action: options.action || '',
      },
    });
    this._toastTimer = setTimeout(() => {
      this._toastTimer = null;
      this._toastCallback = null;
      this.setData({ toast: null });
    }, duration);
  },

  clearToast() {
    if (this._toastTimer) clearTimeout(this._toastTimer);
    this._toastTimer = null;
    this._toastCallback = null;
    if (this.data.toast) this.setData({ toast: null });
  },

  onToastAction() {
    const fn = this._toastCallback;
    this.clearToast();
    if (typeof fn === 'function') fn();
  },

  burstConfetti(count = 24) {
    if (this._confettiTimer) clearTimeout(this._confettiTimer);
    const colors = ['#FFD34E', '#8DC26A', '#FFE07A', '#5E9B45', '#FFFDF4', '#F6A77C'];
    const pieces = [];
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 80 + Math.random() * 190;
      pieces.push({
        id: `${Date.now()}-${i}`,
        left: 50,
        top: 38,
        dx: Math.round(Math.cos(angle) * dist),
        dy: Math.round(Math.sin(angle) * dist * 0.7 - 60 + Math.random() * 130),
        rot: Math.round(Math.random() * 720 - 360),
        delay: Math.round(Math.random() * 80),
        round: Math.random() < 0.35,
        color: colors[i % colors.length],
      });
    }
    this.setData({ confetti: pieces });
    this._confettiTimer = setTimeout(() => {
      this._confettiTimer = null;
      this.setData({ confetti: [] });
    }, 1350);
  },

  /* ------------------------------- 导航切换 ------------------------------- */

  onSwitchTab(e) {
    const next = e.currentTarget.dataset.tab;
    this.switchTab(next);
  },

  switchTab(next) {
    if (!Core.TABS.includes(next) || next === this.data.tab) return;
    audio.stop();
    this.setData({ tab: next });
    wx.pageScrollTo({ scrollTop: 0, duration: 180 });
  },

  onGoReward() { this.switchTab('reward'); },
  onGoMemo() { this.switchTab('memo'); },
  onGoHome() { this.switchTab('home'); },

  /* ------------------------------- 首页日期 & 迷你秒表 ------------------------------- */

  onDayPrev() { this.shiftViewDay(-1); },
  onDayNext() { this.shiftViewDay(1); },
  onDayPick(e) { this.setViewDate(e.detail.date); },
  onDayToday() {
    if (this.data.viewDate) {
      this.setViewDate(Core.todayKey());
      this.showToast('回到今天啦');
    }
  },

  setViewDate(key) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
    const diff = Core.dayDiffFromToday(key);
    if (diff < -Core.NAV_BACK_DAYS) return this.showToast(`最多回看最近 ${Core.NAV_BACK_DAYS} 天哦。`);
    if (diff > Core.NAV_FORWARD_DAYS) return this.showToast(`最多提前看后面 ${Core.NAV_FORWARD_DAYS} 天哦。`);
    const today = Core.todayKey();
    const next = key === today ? null : key;
    this.setData({ viewDate: next, taskHintError: false });
    this.refreshAll();
  },

  shiftViewDay(step) {
    const current = this.data.viewDate || Core.todayKey();
    const next = Core.dateKeyPlusDays(current, step);
    this.setViewDate(next);
  },

  stopStopwatchTick() {
    if (this._timer.tickId) {
      clearInterval(this._timer.tickId);
      this._timer.tickId = null;
    }
  },

  tickStopwatch() {
    const t = this._timer;
    if (!t.running) {
      this.stopStopwatchTick();
      return;
    }
    t.elapsedMs = Date.now() - t.startedAt;
    const display = Core.timerFormat(Math.floor(Math.max(0, t.elapsedMs) / 1000));
    if (display !== this.data.timerDisplay) {
      this.setData({ timerDisplay: display });
    }
  },

  onTimerToggle() {
    const t = this._timer;
    if (t.running) {
      t.elapsedMs = Date.now() - t.startedAt;
      t.running = false;
      this.stopStopwatchTick();
    } else {
      t.startedAt = Date.now() - t.elapsedMs;
      t.running = true;
      this.stopStopwatchTick();
      t.tickId = setInterval(() => this.tickStopwatch(), 300);
    }
    this.setData({
      timerRunning: t.running,
      timerPaused: !t.running && t.elapsedMs > 0,
      timerDisplay: Core.timerFormat(Math.floor(Math.max(0, t.elapsedMs) / 1000)),
    });
  },

  onTimerReset() {
    this._timer.running = false;
    this._timer.elapsedMs = 0;
    this._timer.startedAt = 0;
    this.stopStopwatchTick();
    this.setData({ timerRunning: false, timerPaused: false, timerDisplay: '00:00' });
  },

  /* ------------------------------- 今日作业交互 ------------------------------- */

  onToggleTask(e) {
    const id = e.detail.id;
    const state = this.getState();
    const vs = Core.getDayViewModel(state, this.data.viewDate);
    if (vs.mode === 'past') return this.showToast('过去的日子只能回看，不能再改任务啦。');
    if (vs.mode === 'future') return this.showToast(`还没到 ${Core.monthDayText(vs.key)}，到了那天才能勾选完成哦。`);

    const task = state.homework.tasks.find((t) => t.id === id);
    if (!task) return;

    if (!task.done) {
      task.done = true;
      task.completedAt = new Date().toISOString();
      task.bonusAwarded = false;
      const entry = Core.addLedgerEntry(state, {
        delta: 1,
        category: 'task',
        reason: `完成作业 · ${task.title}`,
        taskId: task.id,
      });
      task.entryIds = [entry.id];

      const allDone = state.homework.tasks.length > 0 && state.homework.tasks.every((t) => t.done);
      let earnsCard = false;
      if (!task.cardGiven) {
        earnsCard = true;
        task.cardGiven = true;
        state.cards.pending = Math.min(99, (state.cards.pending || 0) + 1);
        this._pendingDrawSource = { taskTitle: task.title, allDone };
      } else {
        this._pendingDrawSource = null;
      }
      app.commitState();

      if (task.bonusKind) {
        this.clearToast();
        this.setData({
          modal: {
            type: 'bonus',
            taskId: task.id,
            label: task.bonusKind === 'dictation' ? '默写' : '口算',
            minutes: Core.ALL_CORRECT_MINUTES,
          },
        });
        if (allDone) this.burstConfetti(30);
      } else if (earnsCard) {
        this.openNextDraw();
      } else if (allDone) {
        this.burstConfetti(32);
        this.showToast('完成一项，+1 分钟 · 今日任务全部完成！');
      } else {
        this.showToast('完成一项，+1 分钟游戏时间 · 这项的卡今天已抽过');
      }
    } else {
      const snapshotTask = Core.clone(task);
      const linked = state.ledger.filter((x) => x.taskId === id);
      const removed = linked.reduce((s, x) => s + x.delta, 0);
      state.ledger = state.ledger.filter((x) => x.taskId !== id);
      const idx = state.homework.tasks.findIndex((t) => t.id === id);
      task.done = false;
      task.completedAt = null;
      task.bonusAwarded = false;
      task.entryIds = [];
      app.commitState();

      const cardNote = task.cardGiven ? '（抽到的卡片留在卡册里）' : '';
      const msg = removed > 0 ? `已取消完成，收回 ${removed} 分钟${cardNote}` : `已取消完成${cardNote}`;
      this.showToast(msg, {
        action: '撤销',
        onAction: () => {
          const cur = state.homework.tasks.find((t) => t.id === snapshotTask.id);
          if (cur) Object.assign(cur, snapshotTask);
          else state.homework.tasks.splice(Math.min(idx, state.homework.tasks.length), 0, snapshotTask);
          for (const item of linked) {
            if (!state.ledger.some((x) => x.id === item.id)) state.ledger.push(item);
          }
          app.commitState();
        },
      });
    }
  },

  onAwardBonus(e) {
    const taskId = e.detail.id;
    const task = this.getState().homework.tasks.find((t) => t.id === taskId);
    if (!task || !task.done || task.bonusAwarded) return;
    this.clearToast();
    this.setData({
      modal: {
        type: 'bonus',
        taskId,
        label: task.bonusKind === 'dictation' ? '默写' : '口算',
        minutes: Core.ALL_CORRECT_MINUTES,
      },
    });
  },

  onBonusConfirm(e) {
    const taskId = e.detail.taskId;
    const state = this.getState();
    const task = state.homework.tasks.find((t) => t.id === taskId);
    if (!task || !task.done || task.bonusAwarded) {
      this.closeModal();
      return;
    }
    const label = task.bonusKind === 'dictation' ? '默写' : '口算';
    const entry = Core.addLedgerEntry(state, {
      delta: Core.ALL_CORRECT_MINUTES,
      category: 'allcorrect',
      kind: task.bonusKind,
      reason: `${label}全对 · ${task.title}`,
      taskId: task.id,
    });
    task.bonusAwarded = true;
    task.entryIds = [...(task.entryIds || []), entry.id];
    if (this._pendingDrawSource) {
      this._pendingDrawSource.extra = `${label}全对 +${Core.ALL_CORRECT_MINUTES} 分钟`;
    }
    app.commitState();
    this.closeModal();
    this.burstConfetti(28);
    const allDone = state.homework.tasks.length > 0 && state.homework.tasks.every((t) => t.done);
    this.showToast(
      allDone
        ? `太棒了！${label}全对 +${Core.ALL_CORRECT_MINUTES} 分钟 · 今日任务全部完成！`
        : `太棒了！${label}全对，再 +${Core.ALL_CORRECT_MINUTES} 分钟游戏时间`
    );
  },

  onDeleteTask(e) {
    const id = e.detail.id;
    const state = this.getState();
    const vs = Core.getDayViewModel(state, this.data.viewDate);
    if (vs.mode === 'past') return this.showToast('过去的日子只能回看，不能删除任务啦。');
    const isToday = vs.mode === 'today';
    const list = Core.getEditableTaskList(state, vs.key);
    if (!list) return;
    const idx = list.findIndex((t) => t.id === id);
    if (idx < 0) return;

    const snapshot = Core.clone(list[idx]);
    const linked = isToday ? state.ledger.filter((x) => x.taskId === id) : [];
    const removed = linked.reduce((s, x) => s + x.delta, 0);
    list.splice(idx, 1);
    if (isToday) state.ledger = state.ledger.filter((x) => x.taskId !== id);
    app.commitState();

    const dayNote = isToday ? '' : `（${Core.monthDayText(vs.key)}）`;
    const msg = removed > 0 ? `已删除「${snapshot.title}」${dayNote}，收回 ${removed} 分钟` : `已删除「${snapshot.title}」${dayNote}`;
    this.showToast(msg, {
      action: '撤销',
      onAction: () => {
        const targetList = Core.getEditableTaskList(state, vs.key);
        if (!targetList) return;
        if (!targetList.some((t) => t.id === snapshot.id)) {
          targetList.splice(Math.min(idx, targetList.length), 0, snapshot);
        }
        if (isToday) {
          for (const x of linked) {
            if (!state.ledger.some((l) => l.id === x.id)) state.ledger.push(x);
          }
        }
        app.commitState();
      },
    });
  },

  onRestorePresets() {
    const state = this.getState();
    const vs = Core.getDayViewModel(state, this.data.viewDate);
    if (vs.mode === 'past') return;
    const list = Core.getEditableTaskList(state, vs.key);
    if (!list) return;
    const isToday = vs.mode === 'today';
    const present = new Set(list.map((t) => t.presetKey).filter(Boolean));
    const missing = Core.PRESET_TASKS.filter((p) => !present.has(p.key));
    if (!missing.length) return;
    const now = new Date().toISOString();
    for (const p of missing) {
      list.push({
        id: isToday ? Core.uid() : `plan-${vs.key}-${p.key}`,
        presetKey: p.key,
        title: p.title,
        done: false,
        bonusKind: p.bonusKind,
        bonusAwarded: false,
        cardGiven: false,
        isCustom: false,
        createdAt: now,
        completedAt: null,
        entryIds: [],
      });
    }
    app.commitState();
    this.showToast(isToday ? `补回了 ${missing.length} 个默认任务` : `给 ${Core.monthDayText(vs.key)} 补回了 ${missing.length} 个默认任务`);
  },

  onTaskInput(e) {
    this.setData({
      newTaskTitle: e.detail.value,
      taskHintError: false,
      taskHint: this.defaultTaskHint(this.data.viewDate),
    });
  },

  onPickKind(e) {
    this.setData({ newTaskKind: e.detail.kind || '' });
  },

  onSubmitTask() {
    const state = this.getState();
    const vs = Core.getDayViewModel(state, this.data.viewDate);
    if (vs.mode === 'past') return;
    const list = Core.getEditableTaskList(state, vs.key);
    if (!list) return;
    const isToday = vs.mode === 'today';
    const check = Core.validateTaskTitle(this.data.newTaskTitle, list, isToday);
    if (!check.ok) {
      this.setData({ taskHint: check.message, taskHintError: true });
      return;
    }
    const kind = this.data.newTaskKind === 'oral' || this.data.newTaskKind === 'dictation' ? this.data.newTaskKind : '';
    list.push({
      id: Core.uid(),
      presetKey: null,
      title: check.title,
      done: false,
      bonusKind: kind,
      bonusAwarded: false,
      cardGiven: false,
      isCustom: true,
      createdAt: new Date().toISOString(),
      completedAt: null,
      entryIds: [],
    });
    this.setData({ newTaskTitle: '', newTaskKind: '', taskHintError: false });
    app.commitState();
    this.showToast(isToday ? `已添加「${check.title}」` : `已把「${check.title}」安排到 ${Core.monthDayText(vs.key)}`);
  },

  /* ------------------------------- 本周单词交互 ------------------------------- */

  onWordInput(e) {
    this.setData({ wordDraft: e.detail.value, wordError: '' });
  },

  async onLookupWord() {
    if (this.data.wordLoading) return;
    const check = Core.validateWordInput(this.data.wordDraft);
    if (!check.ok) {
      this.setData({ wordError: check.message });
      return;
    }
    const word = check.word;
    const state = this.getState();
    const wk = Core.weekKeyOf(new Date());
    if (state.words.some((w) => w.weekKey === wk && w.word.toLowerCase() === word.toLowerCase())) {
      this.setData({ wordError: `「${word}」已经在本周图鉴里啦，换一个词试试吧。` });
      return;
    }

    this.setData({ wordDraft: word, wordLoading: true, wordError: '' });
    try {
      const data = await api.lookupWord(word);
      const displayWord = String(data.word || word).trim();
      const enLines = Array.isArray(data.en)
        ? data.en.flatMap((m) => (m && Array.isArray(m.defs) ? m.defs.map((d) => `[${m.pos || 'def'}] ${d}`) : []))
        : [];
      const item = Core.normalizeWordItem({
        id: Core.uid(),
        word: displayWord || word,
        weekKey: wk,
        addedAt: new Date().toISOString(),
        phoneticUK: data.phoneticUK || '',
        phoneticUS: data.phoneticUS || '',
        zh: Array.isArray(data.zh) ? data.zh : [],
        enLines,
        forms: Array.isArray(data.forms) ? data.forms.slice(0, 4) : [],
        source: data.source || {},
        edited: false,
      });
      state.words.push(item);
      this.setData({ wordDraft: '', wordLoading: false, wordError: '' });
      app.commitState();
      this.showToast(`「${item.word}」已收进本周图鉴`);
    } catch (err) {
      this.setData({
        wordLoading: false,
        wordError: (err && err.message) || '词典暂时没有回应，检查一下网络再试试。',
      });
    }
  },

  async onSpeakWord(e) {
    const id = e.detail.id;
    const w = this.getState().words.find((x) => x.id === id);
    if (!w) return;
    const res = await audio.playWord(w);
    if (res && !res.ok && !res.cancelled) {
      this.showToast(res.error || '发音加载失败', { type: 'error' });
    }
  },

  onEditWord(e) {
    const w = this.getState().words.find((x) => x.id === e.detail.id);
    if (!w) return;
    this.clearToast();
    this.setData({
      modal: {
        type: 'word-edit',
        id: w.id,
        word: w.word,
        phoneticUK: w.phoneticUK || '',
        zhText: (w.zh || []).join('\n'),
        enText: (w.enLines || []).join('\n'),
      },
    });
  },

  onWordEditSubmit(e) {
    const { id, word, phoneticUK, zhText, enText, onError } = e.detail;
    const state = this.getState();
    const w = state.words.find((x) => x.id === id);
    if (!w) return this.closeModal();
    const check = Core.validateWordEditInput({ word, phoneticUK, zhText, enText }, state.words, w);
    if (!check.ok) {
      if (typeof onError === 'function') onError(check.message);
      return;
    }
    w.word = check.value.word;
    w.phoneticUK = check.value.phoneticUK;
    w.zh = check.value.zh;
    w.enLines = check.value.enLines;
    w.edited = true;
    w.audioUK = `/api/audio?word=${encodeURIComponent(w.word)}&type=1`;
    app.commitState();
    this.closeModal();
    this.showToast('单词卡已更新');
  },

  onDeleteWord(e) {
    const id = e.detail.id;
    const state = this.getState();
    const idx = state.words.findIndex((w) => w.id === id);
    if (idx < 0) return;
    audio.stop();
    const [removed] = state.words.splice(idx, 1);
    app.commitState();
    this.showToast(`已删除「${removed.word}」`, {
      action: '撤销',
      onAction: () => {
        state.words.splice(Math.min(idx, state.words.length), 0, removed);
        app.commitState();
      },
    });
  },

  /* ------------------------------- 阅读手账交互 ------------------------------- */

  onBookSearchInput(e) {
    const { lang, value } = e.detail;
    const key = lang === 'en' ? 'searchEn' : 'searchZh';
    this.setData({
      [key]: { query: value, loading: false, hasResults: false, results: [], error: '' },
    });
  },

  async onBookSearchSubmit(e) {
    const lang = e.detail.lang === 'en' ? 'en' : 'zh';
    const key = lang === 'en' ? 'searchEn' : 'searchZh';
    const current = this.data[key];
    const q = String(current.query || '').trim();
    if (!q || current.loading) return;

    this.setData({ [key]: { ...current, loading: true, error: '', hasResults: false, results: [] } });
    try {
      const data = await api.searchBooks(q);
      const results = (data.results || []).map((r) => ({
        ...r,
        initial: String(r.title || '书').slice(0, 1),
        meta: [r.author, r.year].filter(Boolean).join(' · ') || '豆瓣读书',
        displayCover: r.coverDataUri || '',
      }));
      this.setData({
        [key]: { query: q, loading: false, hasResults: true, results, error: '' },
      });
    } catch (err) {
      this.setData({
        [key]: {
          query: q,
          loading: false,
          hasResults: false,
          results: [],
          error: (err && err.message) || '搜索失败，请稍后再试或手动添加',
        },
      });
    }
  },

  onPickBook(e) {
    const lang = e.detail.lang === 'en' ? 'en' : 'zh';
    const id = String(e.detail.id || '');
    const key = lang === 'en' ? 'searchEn' : 'searchZh';
    const found = (this.data[key].results || []).find((x) => x.id === id);
    if (!found) return;
    this.clearToast();
    const token = ++this._bookDetailToken;
    const baseData = {
      title: found.title,
      author: found.author || '',
      cover: found.rawCover || found.cover || '',
      pages: null,
      source: '豆瓣读书',
      sourceUrl: `https://book.douban.com/subject/${found.id}/`,
      doubanId: String(found.id),
      sourceWords: null,
    };
    this.setData({
      modal: {
        type: 'book',
        lang,
        loading: true,
        manual: false,
        error: '',
        data: baseData,
        displayCover: found.displayCover || '',
        sourceChip: '页数来自豆瓣读书',
      },
    });
    this.loadBookDetail(token, lang, found.id, baseData, found.displayCover || '');
  },

  async loadBookDetail(token, lang, id, baseData, fallbackCover) {
    try {
      const d = await api.fetchBookDetail(id);
      if (token !== this._bookDetailToken) return;
      const merged = {
        ...baseData,
        ...d,
        title: d.title || baseData.title,
        author: d.author || baseData.author,
        cover: d.rawCover || d.cover || baseData.cover,
      };
      const sourceChip =
        merged.publisher || merged.published
          ? `豆瓣读书 · ${[merged.publisher, merged.published].filter(Boolean).join(' ')}`
          : '页数来自豆瓣读书';
      const displayCover = d.coverDataUri || fallbackCover || '';
      if (merged.cover && displayCover) {
        const doubanUrl = Core.extractDoubanCoverUrl(merged.cover);
        if (doubanUrl) this._coverMap[doubanUrl] = displayCover;
      }
      this.setData({
        modal: {
          type: 'book',
          lang,
          loading: false,
          manual: false,
          error: '',
          data: merged,
          displayCover,
          sourceChip,
        },
      });
    } catch (err) {
      if (token !== this._bookDetailToken) return;
      this.setData({
        modal: {
          type: 'book',
          lang,
          loading: false,
          manual: false,
          error: `${(err && err.message) || '没能从豆瓣读到页数'}。可以手动填写页数或字数。`,
          data: baseData,
          displayCover: fallbackCover,
          sourceChip: '页数来自豆瓣读书',
        },
      });
    }
  },

  onRetryBookDetail() {
    const m = this.data.modal;
    if (!m || m.type !== 'book' || !m.data || !m.data.doubanId) return;
    const token = ++this._bookDetailToken;
    this.setData({ modal: { ...m, loading: true, error: '' } });
    this.loadBookDetail(token, m.lang, m.data.doubanId, m.data, m.displayCover || '');
  },

  onManualBook(e) {
    const lang = e.detail.lang === 'en' ? 'en' : 'zh';
    this.clearToast();
    this.setData({
      modal: {
        type: 'book',
        lang,
        loading: false,
        manual: true,
        error: '',
        displayCover: '',
        sourceChip: '手动添加',
        data: {
          title: '',
          author: '',
          cover: '',
          pages: null,
          source: '手动添加',
          sourceUrl: '',
          doubanId: '',
          sourceWords: null,
        },
      },
    });
  },

  onBookSubmit(e) {
    const m = this.data.modal;
    if (!m || m.type !== 'book') return;
    const v = e.detail;
    const d = m.data || {};
    const now = new Date().toISOString();
    const book = Core.normalizeBook({
      id: Core.uid(),
      ...v,
      cover: d.cover || '',
      source: d.source || (m.manual ? '手动添加' : '豆瓣读书'),
      sourceUrl: d.sourceUrl || '',
      doubanId: d.doubanId || '',
      addedAt: now,
      finishedAt: v.status === 'finished' ? now : null,
    });
    const state = this.getState();
    state.books.unshift(book);
    const searchKey = v.lang === 'en' ? 'searchEn' : 'searchZh';
    this.setData({ [searchKey]: EMPTY_SEARCH() });
    this.closeModal();
    app.commitState();
    if (v.status === 'finished') {
      this.burstConfetti(30);
      this.showToast(`《${book.title}》读完啦！已计入今年阅读`);
    } else {
      this.showToast(`《${book.title}》已放上${v.lang === 'zh' ? '中文' : '英文'}书架`);
    }
  },

  onFinishBook(e) {
    const state = this.getState();
    const book = state.books.find((b) => b.id === e.detail.id);
    if (!book || book.status === 'finished') return;
    const prev = { status: book.status, finishedAt: book.finishedAt };
    book.status = 'finished';
    book.finishedAt = new Date().toISOString();
    app.commitState();
    this.burstConfetti(30);
    const stats = Core.readingStats(state);
    this.showToast(`读完《${book.title}》啦！今年已读完 ${stats.finishedCount} 本`, {
      action: '撤销',
      onAction: () => {
        book.status = prev.status;
        book.finishedAt = prev.finishedAt || null;
        app.commitState();
      },
    });
  },

  onDeleteBook(e) {
    const state = this.getState();
    const idx = state.books.findIndex((b) => b.id === e.detail.id);
    if (idx < 0) return;
    const [removed] = state.books.splice(idx, 1);
    app.commitState();
    this.showToast(`已从书架移除《${removed.title}》`, {
      action: '撤销',
      onAction: () => {
        state.books.splice(Math.min(idx, state.books.length), 0, removed);
        app.commitState();
      },
    });
  },

  /* ------------------------------- 奖励存折交互 ------------------------------- */

  onQuickReward(e) {
    const kind = e.detail.kind === 'dictation' ? 'dictation' : 'oral';
    const label = kind === 'dictation' ? '默写全对' : '口算全对';
    const state = this.getState();
    const entry = Core.addLedgerEntry(state, {
      delta: Core.ALL_CORRECT_MINUTES,
      category: 'allcorrect',
      kind,
      reason: label,
    });
    app.commitState();
    this.burstConfetti(24);
    this.showToast(`${label}，+${Core.ALL_CORRECT_MINUTES} 分钟游戏时间！`, {
      action: '撤销',
      onAction: () => {
        Core.removeLedgerEntryById(state, entry.id);
        app.commitState();
      },
    });
  },

  onOpenExam() {
    this.clearToast();
    this.setData({ modal: { type: 'exam' } });
  },

  onExamSubmit(e) {
    const { examName, score, scoreText, delta, reason } = e.detail;
    const state = this.getState();
    const entry = Core.addLedgerEntry(state, {
      delta,
      category: 'exam',
      reason,
      meta: { examName, score },
    });
    this.closeModal();
    app.commitState();
    if (delta > 0) this.burstConfetti(28);
    this.showToast(
      delta > 0 ? `考了 ${scoreText} 分，真棒！+10 分钟游戏时间` : `考了 ${scoreText} 分，扣 5 分钟，下次继续加油`,
      {
        action: '撤销',
        onAction: () => {
          Core.removeLedgerEntryById(state, entry.id);
          app.commitState();
        },
      }
    );
  },

  onSpendInput(e) {
    this.setData({ spendInput: e.detail.value, spendMsg: '', spendMsgError: false });
  },

  onSpendChip(e) {
    this.setData({ spendInput: e.detail.minutes, spendMsg: '', spendMsgError: false });
  },

  onSpendNote(e) {
    this.setData({ spendNote: e.detail.value });
  },

  onSpendSubmit() {
    const state = this.getState();
    const balance = Core.rewardSummary(state).balance;
    const check = Core.validateSpendInput(this.data.spendInput, balance);
    if (!check.ok) {
      this.setData({ spendMsg: check.message, spendMsgError: true });
      return;
    }
    const note = String(this.data.spendNote || '').trim().replace(/\s+/g, ' ').slice(0, 30);
    const reason = note ? `使用游戏时间 · ${note}` : '使用游戏时间';
    const entry = Core.addLedgerEntry(state, { delta: -check.amount, category: 'spend', reason });
    this.setData({ spendInput: '', spendNote: '', spendMsg: '', spendMsgError: false });
    app.commitState();
    this.showToast(`已使用 ${check.amount} 分钟，还剩 ${balance - check.amount} 分钟`, {
      action: '撤销',
      onAction: () => {
        Core.removeLedgerEntryById(state, entry.id);
        app.commitState();
      },
    });
  },

  onUndoEntry(e) {
    const state = this.getState();
    const removed = Core.removeLedgerEntryById(state, e.detail.id);
    if (!removed) return;
    app.commitState();
    this.showToast('已撤销这笔记录', {
      action: '再记回来',
      onAction: () => {
        if (!state.ledger.some((x) => x.id === removed.id)) state.ledger.push(removed);
        app.commitState();
      },
    });
  },

  /* ------------------------------- 每周备忘录交互 ------------------------------- */

  onAddMemo() {
    this.clearToast();
    this.setData({
      modal: { type: 'memo', id: null, day: Core.isoDayOf(new Date()), title: '', start: '', end: '', note: '' },
    });
  },

  onEditMemo(e) {
    const m = this.getState().memos.find((x) => x.id === e.detail.id);
    if (!m) return;
    this.clearToast();
    this.setData({
      modal: { type: 'memo', id: m.id, day: m.day, title: m.title, start: m.start, end: m.end, note: m.note },
    });
  },

  onMemoSubmit(e) {
    const { id, day, title, start, end, note, onError } = e.detail;
    const state = this.getState();
    const check = Core.validateMemoInput({ day, title, start, end, note }, state.memos, id);
    if (!check.ok) {
      if (typeof onError === 'function') onError(check.message);
      return;
    }
    const v = check.value;
    if (id) {
      const target = state.memos.find((x) => x.id === id);
      if (target) Object.assign(target, v);
    } else {
      state.memos.push({
        id: Core.uid(),
        ...v,
        tone: Core.MEMO_TONES[state.memos.length % Core.MEMO_TONES.length],
        preset: false,
        createdAt: new Date().toISOString(),
      });
    }
    this.closeModal();
    app.commitState();
    this.showToast(id ? `备忘「${v.title}」已更新` : `已记到${Core.MEMO_DAYS[v.day - 1]}：${v.title}`);
  },

  onDeleteMemo(e) {
    const state = this.getState();
    const idx = state.memos.findIndex((m) => m.id === e.detail.id);
    if (idx < 0) return;
    const [removed] = state.memos.splice(idx, 1);
    app.commitState();
    this.showToast(`已删除备忘「${removed.title}」`, {
      action: '撤销',
      onAction: () => {
        if (!state.memos.some((m) => m.id === removed.id)) {
          state.memos.splice(Math.min(idx, state.memos.length), 0, removed);
        }
        app.commitState();
      },
    });
  },

  onRestoreMemos() {
    const state = this.getState();
    const have = new Set(state.memos.map((m) => m.id));
    const missing = Core.PRESET_MEMOS.filter((p) => !have.has(p.id));
    if (!missing.length) return this.showToast('默认的每周安排都在啦');
    const now = new Date().toISOString();
    missing.forEach((p) => {
      state.memos.push({ ...p, note: '', preset: true, createdAt: now });
    });
    app.commitState();
    this.showToast(`补回了 ${missing.length} 条默认备忘`);
  },

  /* ------------------------------- 勇气卡册交互 ------------------------------- */

  buildCardModalPayload(card, { mode, isNew = false, source = null }) {
    const state = this.getState();
    const owned = state.cards.items[card.id];
    const rarity = Core.CARD_RARITY[card.rarity];
    const locked = !owned;
    const isView = mode === 'view';
    const progress = Core.cardProgress(state);

    let badgeText = '';
    let badgeKind = 'own';
    let praiseText = '';
    if (locked) {
      praiseText = `这张${rarity.label}卡还没抽到。去完成今日作业，抽卡的时候就有机会遇见它！`;
    } else if (isView) {
      badgeText = `已拥有 ×${owned.count}`;
      badgeKind = 'own';
      praiseText = `“${card.praise}”`;
    } else if (isNew) {
      badgeText = `新卡已收入卡册 · 已收集 ${progress.unique}/${progress.total}`;
      badgeKind = 'new';
      praiseText = `“${card.praise}”`;
    } else {
      badgeText = `重复卡 · 卡册里已有 ×${owned.count}`;
      badgeKind = 'dup';
      praiseText = `“${card.praise}”`;
    }

    let sourceLine = '完成今日作业即可获得抽卡机会';
    if (!isView) {
      if (source && source.taskTitle) {
        const bits = [`完成「${source.taskTitle}」`, '游戏时间 +1 分钟'];
        if (source.extra) bits.push(source.extra);
        if (source.allDone) bits.push('今日任务全部完成！');
        sourceLine = bits.join(' · ');
      } else {
        sourceLine = '完成今日作业 · 抽卡机会 +1';
      }
    } else if (!locked) {
      const firstText = Core.formatCnDate(new Date(owned.firstAt));
      const lastText = Core.formatCnDate(new Date(owned.lastAt));
      sourceLine = firstText === lastText ? `获得于：${firstText}` : `首次获得：${firstText} · 最近一张：${lastText}`;
    }

    return {
      type: 'card',
      mode,
      cardId: card.id,
      cardName: card.name,
      cardEn: card.en,
      rarity: card.rarity,
      rarityLabel: rarity.label,
      starsText: '★'.repeat(rarity.stars),
      no: Core.pad2(Core.CARD_NO.get(card.id) || 0),
      locked,
      animateFlip: !isView && !locked,
      kicker: isView
        ? locked ? 'CARD ALBUM · 神秘卡片' : 'CARD ALBUM · 卡片详情'
        : 'CARD DRAW · 抽卡时间',
      title: isView ? (locked ? '还没遇见的伙伴' : card.name) : isNew ? '新卡到手！' : '又是熟悉的伙伴！',
      badgeText,
      badgeKind,
      praiseText,
      sourceLine,
      pending: state.cards.pending || 0,
    };
  },

  onDrawCard() {
    this.openNextDraw();
  },

  onDrawNext() {
    const state = this.getState();
    if (!state.cards || !state.cards.pending) return this.closeModal();
    this.setData({ modal: null }, () => this.openNextDraw());
  },

  onViewCard(e) {
    const card = Core.CARD_BY_ID.get(e.detail.id);
    if (!card) return;
    this.clearToast();
    this.setData({ modal: this.buildCardModalPayload(card, { mode: 'view' }) });
  },

  onGoCardsFromModal() {
    this.setData({ modal: null });
    this.switchTab('cards');
  },

  openNextDraw() {
    if (this.data.modal) return;
    const state = this.getState();
    if (!state.cards || state.cards.pending <= 0) return;
    const card = Core.rollCard(state);
    const now = new Date().toISOString();
    const owned = state.cards.items[card.id];
    const isNew = !owned;
    if (owned) {
      owned.count = Math.min(999, owned.count + 1);
      owned.lastAt = now;
    } else {
      state.cards.items[card.id] = { count: 1, firstAt: now, lastAt: now };
    }
    state.cards.pending = Math.max(0, state.cards.pending - 1);
    const source = this._pendingDrawSource || null;
    this._pendingDrawSource = null;
    app.commitState();
    this.clearToast();
    this.setData({
      modal: this.buildCardModalPayload(card, { mode: 'draw', isNew, source }),
    });
    const pieces = card.rarity === 'legend' ? 36 : card.rarity === 'rare' ? 28 : 20;
    setTimeout(() => this.burstConfetti(pieces), 360);
  },

  /* ------------------------------- 设置、云同步与导入导出 ------------------------------- */

  onOpenSettings() {
    this.clearToast();
    this.setData({
      syncKey: storage.getSyncKey(),
      modal: { type: 'settings' },
    });
  },

  onNameSubmit(e) {
    const state = this.getState();
    state.name = e.detail.name;
    app.commitState();
    this.closeModal();
    this.showToast(`名字已更新，${state.name} 继续冒险吧！`);
  },

  async onSaveSyncKey(e) {
    const raw = String(e.detail.syncKey || '').trim();
    if (raw && raw.length < 6) {
      return this.showToast('家庭同步码请至少输入 6 个字符（留空则按当前微信号同步）', { type: 'error' });
    }
    const saved = storage.setSyncKey(raw);
    this.setData({ syncKey: saved });
    this.showToast(saved ? '已启用家庭同步码，正在同步…' : '已切回微信号默认同步');
    await app.syncFromCloud();
  },

  async onManualSync() {
    const res = await app.syncFromCloud();
    if (res && res.ok) {
      this.showToast('云端同步完成！');
    } else {
      this.showToast((res && res.error) || '请先开通云开发并部署 adventure-sync 云函数', { type: 'error' });
    }
  },

  onExportFile() {
    const state = this.getState();
    const payload = Core.buildExportPayload(state);
    const json = JSON.stringify(payload, null, 2);
    const fileName = `冒险手账-${state.name}-${Core.todayKey()}.json`;
    const filePath = `${wx.env.USER_DATA_PATH}/${fileName}`;
    try {
      wx.getFileSystemManager().writeFileSync(filePath, json, 'utf8');
      if (wx.shareFileMessage) {
        wx.shareFileMessage({
          filePath,
          fileName,
          success: () => this.showToast('存档已发送，可保存在文件传输助手里'),
          fail: () => this.onExportCopy(),
        });
      } else {
        this.onExportCopy();
      }
    } catch (err) {
      this.onExportCopy();
    }
  },

  onExportCopy() {
    const payload = Core.buildExportPayload(this.getState());
    wx.setClipboardData({
      data: JSON.stringify(payload),
      success: () => this.showToast('存档 JSON 已复制到剪贴板，可粘贴保存'),
      fail: () => this.showToast('复制失败，请稍后再试', { type: 'error' }),
    });
  },

  onImportFile() {
    if (!wx.chooseMessageFile) {
      this.showToast('当前环境不支持从聊天选文件，请改用「粘贴 JSON 导入」', { type: 'error' });
      return;
    }
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['json'],
      success: (res) => {
        const file = res.tempFiles && res.tempFiles[0];
        if (!file || !file.path) return;
        try {
          const text = wx.getFileSystemManager().readFileSync(file.path, 'utf8');
          this.previewImportJson(text);
        } catch (err) {
          this.showToast('文件读取失败，请选择手账导出的 JSON 存档', { type: 'error' });
        }
      },
    });
  },

  onImportJson(e) {
    this.previewImportJson(e.detail.rawText);
  },

  previewImportJson(rawText) {
    try {
      const parsed = Core.normalizeState(JSON.parse(String(rawText || '')), true);
      const taskCount = parsed.homework.tasks.length;
      const cardCount = Object.keys(parsed.cards.items).length;
      const logDays = Object.keys(parsed.homeworkLog || {}).length;
      const planDays = Object.keys(parsed.homeworkPlan || {}).length;
      const bits = [];
      if (logDays) bits.push(`${logDays} 天回看`);
      if (planDays) bits.push(`${planDays} 天提前安排`);
      const extra = bits.length ? `、${bits.join('、')}` : '';
      this.openConfirm({
        title: '导入这份存档？',
        message: `读取到 ${taskCount} 项今日任务${extra}、${parsed.words.length} 个单词、${parsed.books.length} 本书、${parsed.ledger.length} 条时间记录、${parsed.memos.length} 条备忘和 ${cardCount} 张卡片。\n导入后会覆盖当前设备存档并同步到云端。`,
        confirmLabel: '导入并覆盖',
        danger: false,
        onConfirm: () => {
          audio.stop();
          this.onTimerReset();
          app.globalData.state = parsed;
          Core.ensureTodayState(app.globalData.state);
          this.setData({ viewDate: null, searchZh: EMPTY_SEARCH(), searchEn: EMPTY_SEARCH() });
          app.commitState({ forceReplace: true });
          this.showToast('存档已导入，继续冒险吧！');
        },
      });
    } catch (err) {
      this.showToast('内容读不出来，请选择或粘贴本手账导出的 JSON 存档。', { type: 'error', duration: 4200 });
    }
  },

  onOpenClear() {
    this.openConfirm({
      title: '清空所有存档？',
      message: '今日任务、历史回看、未来安排、单词图鉴、书架、游戏时间存折、每周备忘录和勇气卡册都会被清空（包含云端存档），无法恢复。建议先导出备份。',
      confirmLabel: '确认清空',
      cancelLabel: '先不清空',
      danger: true,
      onConfirm: () => {
        audio.stop();
        this.onTimerReset();
        app.globalData.state = Core.defaultState();
        this.setData({
          tab: 'home',
          viewDate: null,
          newTaskTitle: '',
          newTaskKind: '',
          wordDraft: '',
          wordError: '',
          searchZh: EMPTY_SEARCH(),
          searchEn: EMPTY_SEARCH(),
          spendInput: '',
          spendNote: '',
        });
        app.commitState({ forceReplace: true });
        this.showToast('存档已清空，今天重新出发！');
      },
    });
  },

  /* ------------------------------- 弹窗统一控制 ------------------------------- */

  openConfirm(cfg) {
    this._confirmCallback = typeof cfg.onConfirm === 'function' ? cfg.onConfirm : null;
    this.setData({
      modal: {
        type: 'confirm',
        title: cfg.title,
        message: cfg.message,
        confirmLabel: cfg.confirmLabel || '确定',
        cancelLabel: cfg.cancelLabel || '取消',
        danger: !!cfg.danger,
      },
    });
  },

  onConfirmSubmit() {
    const fn = this._confirmCallback;
    this._confirmCallback = null;
    this.setData({ modal: null });
    if (typeof fn === 'function') fn();
  },

  onCloseModal() {
    this.closeModal();
  },

  closeModal() {
    const wasBonus = !!(this.data.modal && this.data.modal.type === 'bonus');
    this._confirmCallback = null;
    this.setData({ modal: null });
    if (wasBonus) {
      if (this._autoDrawTimer) clearTimeout(this._autoDrawTimer);
      this._autoDrawTimer = setTimeout(() => {
        this._autoDrawTimer = null;
        this.openNextDraw();
      }, 240);
    }
  },
});
