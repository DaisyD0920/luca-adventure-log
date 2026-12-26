/* ==========================================================================
   小勇者的冒险手账 · app.js
   Vanilla JS, no build step. All data is stored in localStorage on this device.
   ========================================================================== */

(function () {
  'use strict';

  /* ------------------------------- 共享核心层 ------------------------------- */

  const Core = window.AdventureCore;
  const {
    STORAGE_KEY,
    DAY_NAMES,
    TABS,
    MEMO_DAYS,
    MEMO_TONES,
    PRESET_MEMOS,
    TIME_RE,
    ALL_CORRECT_MINUTES,
    NAV_BACK_DAYS,
    NAV_FORWARD_DAYS,
    CARD_RARITY,
    CARD_POOL,
    CARD_BY_ID,
    CARD_NO,
    PRESET_TASKS,
    DENSITY,
    ICON_PATHS,
    pad2,
    uid,
    esc,
    clone,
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
    formatWan,
    fmtSigned,
    fmtDelta,
    stripSlashes,
    dayDiffFromToday,
    monthDayText,
    relDayLabel,
    timerFormat,
    memoTimeText,
    sortMemos,
    makePresetTasks,
    presetTasksForKey,
    normalizeTaskItem,
    makePresetMemos,
    defaultState,
    normalizeCards,
    normalizeMemo,
    normalizeWordItem,
    normalizeEntry,
    validateWordInput,
  } = Core;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ------------------------------- 小图标 ------------------------------- */

  function icon(name, size = 20, extraClass = '') {
    const inner = ICON_PATHS[name] || '';
    return `<svg class="icon ${extraClass}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  }

  function speakerSvg(size = 22) {
    return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="currentColor" fill-opacity=".16"/>
      <path class="sound-wave wave-1" d="M15.2 9a4.2 4.2 0 010 6"/>
      <path class="sound-wave wave-2" d="M18.2 6.5a8 8 0 010 11"/>
    </svg>`;
  }

  function rupeeSvg(width = 68) {
    return `<svg class="vault-gem" viewBox="0 0 24 32" width="${width}" height="${Math.round(width * 4 / 3)}" aria-hidden="true">
      <path d="M7 2.5h10l4.5 8.2L12 29.5 2.5 10.7z" fill="#FFD34E" stroke="#2F3B2A" stroke-width="2.3" stroke-linejoin="round"/>
      <path d="M2.8 10.8h18.4M7.2 3l4.8 7.8L16.8 3M12 10.8v18.2" fill="none" stroke="#2F3B2A" stroke-width="1.8" stroke-linejoin="round" opacity=".75"/>
    </svg>`;
  }

  function emptyWordsArt() {
    return `<svg class="empty-art" viewBox="0 0 200 140" aria-hidden="true">
      <g stroke="#2F3B2A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
        <ellipse cx="100" cy="125" rx="66" ry="8" fill="#DCEBC9" stroke="none"/>
        <path d="M28 102c24-12 48-12 72-2 24-10 48-10 72 2V46c-24-10-48-10-72 2-24-12-48-12-72-2z" fill="#FFFDF4"/>
        <path d="M100 50v50"/>
        <path d="M40 63h31M40 75h25M160 63h-31M160 75h-25" stroke-width="3" opacity=".4"/>
        <path d="M100 45c0-17 11-28 29-30-2 18-11 28-29 30z" fill="#8DC26A" stroke-width="3.5"/>
        <path d="M100 45c-2-13-11-21-24-21 2 13 10 20 24 21z" fill="#5E9B45" stroke-width="3.5"/>
        <path d="M162 24l3 7 7 1-5.5 4.8 1.7 7.2-6.2-3.8-6.2 3.8 1.7-7.2-5.5-4.8 7-1z" fill="#FFD34E" stroke-width="3"/>
        <path d="M36 32l2.3 5.4 5.7.8-4.2 3.8 1.1 5.6-4.9-2.8-4.9 2.8 1.1-5.6-4.2-3.8 5.7-.8z" fill="#FFE07A" stroke-width="3"/>
      </g>
    </svg>`;
  }

  function emptyShelfArt(lang) {
    const flag = lang === 'zh' ? '中' : 'EN';
    return `<svg viewBox="0 0 120 86" aria-hidden="true">
      <g stroke="#2F3B2A" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
        <ellipse cx="60" cy="76" rx="40" ry="5" fill="#DCEBC9" stroke="none"/>
        <rect x="24" y="20" width="24" height="52" rx="4" fill="${lang === 'zh' ? '#CFE3B4' : '#FFE7A0'}" transform="rotate(-6 36 46)"/>
        <rect x="50" y="16" width="25" height="56" rx="4" fill="#FFD34E"/>
        <rect x="78" y="24" width="22" height="48" rx="4" fill="#8DC26A" transform="rotate(7 89 48)"/>
        <path d="M56 27h13M56 34h9" stroke-width="2.8" opacity=".6"/>
        <path d="M86 34h8M86 41h6" stroke-width="2.8" opacity=".6"/>
        <text x="62.5" y="58" text-anchor="middle" font-family="Patrick Hand, Chalkboard SE, Comic Sans MS, cursive" font-size="18" fill="#2F3B2A" stroke="none">${flag}</text>
        <path d="M16 14l2.2 5 5.3.6-4 3.5 1.2 5.2-4.7-2.8-4.7 2.8 1.2-5.2-4-3.5 5.3-.6z" fill="#FFD34E" stroke-width="2.6"/>
        <path d="M104 10l1.8 4.2 4.5.5-3.4 3 1 4.4-3.9-2.4-3.9 2.4 1-4.4-3.4-3 4.5-.5z" fill="#FFFDF4" stroke-width="2.4"/>
      </g>
    </svg>`;
  }

  function bookFallbackIcon() {
    return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#2F3B2A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6C9.5 4.4 7 4.3 4 5.2v12.6c3-.9 5.5-.8 8 .8 2.5-1.6 5-1.7 8-.8V5.2c-3-.9-5.5-.8-8 .8zM12 6v12.6"/></svg>`;
  }

  /* ------------------------------- 封面与状态封装 ------------------------------- */

  function safeCover(url) {
    const resolved = Core.safeCover(url, window.location.origin);
    if (!resolved) return '';
    if (resolved.startsWith('https://')) {
      return `/api/cover?url=${encodeURIComponent(resolved)}`;
    }
    return resolved;
  }

  function coverMarkup(book, extraClass = '') {
    const cover = safeCover(book.cover);
    const title = String(book.title || '书');
    return `<div class="book-cover ${extraClass}">
      ${cover ? `<img src="${esc(cover)}" alt="" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">` : ''}
      <div class="cover-fallback" ${cover ? 'style="display:none"' : ''}>${bookFallbackIcon()}<span>${esc(title.slice(0, 10))}</span></div>
    </div>`;
  }

  function normalizeBook(raw) {
    return Core.normalizeBook(raw, window.location.origin);
  }

  function normalizeState(raw, strict = false) {
    return Core.normalizeState(raw, strict, { origin: window.location.origin });
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return normalizeState(JSON.parse(raw), false);
    } catch (err) {
      console.warn('读取存档失败，使用默认状态', err);
      return defaultState();
    }
  }

  /* ------------------------------- 运行期 UI 状态 ------------------------------- */

  let state = loadState();

  const ui = {
    tab: 'home',
    newTaskKind: '',
    wordDraft: '',
    wordLoading: false,
    wordError: '',
    flashWordId: null,
    flashTaskId: null,
    flashBookId: null,
    celebrateHero: false,
    pulseHud: false,
    playingWordId: null,
    readingSearch: {
      zh: { query: '', loading: false, results: null, error: '' },
      en: { query: '', loading: false, results: null, error: '' },
    },
    modal: null,
    lastFocused: null,
    pendingImport: null,
    pendingDrawSource: null,
    // 首页正在看的日期：null = 今天；指定日期时用于回看过去或提前看后面几天
    viewDate: null,
  };

  let currentAudio = null;
  let audioSequence = 0;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('保存存档失败', err);
      showToast('浏览器没能保存记录，可能是存储空间满了或处于无痕模式。', { type: 'error', duration: 5000 });
    }
  }

  function stopAudio() {
    audioSequence += 1;
    if (currentAudio) {
      try {
        currentAudio.pause();
      } catch (err) {
        /* ignore */
      }
      currentAudio = null;
    }
    ui.playingWordId = null;
    syncPlayingButtons();
  }

  function syncPlayingButtons() {
    document.querySelectorAll('[data-action="speak-word"]').forEach((btn) => {
      btn.classList.toggle('is-playing', btn.dataset.id === ui.playingWordId);
    });
  }

  /* ------------------------------- 日期滚动与奖励计算 ------------------------------- */

  function ensureToday(notify) {
    const today = todayKey();
    if (!Core.ensureTodayState(state)) return false;
    if (ui.viewDate && ui.viewDate <= today) ui.viewDate = null;
    ui.flashTaskId = null;
    if (ui.modal && ui.modal.type === 'bonus') closeModal(false);
    saveState();
    if (notify) showToast('新的一天开始啦，今日任务已刷新！');
    return true;
  }

  function checkRollover() {
    if (state.homework.date !== todayKey()) {
      ensureToday(false);
      render();
      showToast('新的一天开始啦，今日任务已刷新！');
    }
  }

  function addEntry(data) {
    return Core.addLedgerEntry(state, data);
  }

  function removeEntryById(id) {
    return Core.removeLedgerEntryById(state, id);
  }

  function rewardSummary(now = new Date()) {
    return Core.rewardSummary(state, now);
  }

  function earnedOnDate(key) {
    return Core.earnedOnDate(state, key);
  }

  function todayEarned(now = new Date()) {
    return Core.todayEarned(state, now);
  }

  /* ------------------------------- 日期回看 / 提前看 ------------------------------- */

  function viewState() {
    return Core.getDayViewModel(state, ui.viewDate);
  }

  function editableTaskList(key) {
    return Core.getEditableTaskList(state, key);
  }

  function taskHintDefault() {
    const cur = ui.viewDate || todayKey();
    const diff = dayDiffFromToday(cur);
    if (diff > 0) return `提前安排的任务会在 ${monthDayText(cur)} 自动出现，到那天就能勾选完成。`;
    return '新任务只加入今天，明天会自动回到 5 项默认任务。';
  }

  function setViewDate(key) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
    const diff = dayDiffFromToday(key);
    if (diff < -NAV_BACK_DAYS) {
      showToast(`最多回看最近 ${NAV_BACK_DAYS} 天哦。`);
      return;
    }
    if (diff > NAV_FORWARD_DAYS) {
      showToast(`最多提前看后面 ${NAV_FORWARD_DAYS} 天哦。`);
      return;
    }
    const today = todayKey();
    ui.viewDate = key === today ? null : key;
    ui.flashTaskId = null;
    render();
  }

  function shiftViewDay(step) {
    const current = ui.viewDate || todayKey();
    const next = dateKeyPlusDays(current, step);
    const diff = dayDiffFromToday(next);
    if (diff < -NAV_BACK_DAYS) {
      showToast(`最多回看最近 ${NAV_BACK_DAYS} 天哦。`);
      return;
    }
    if (diff > NAV_FORWARD_DAYS) {
      showToast(`最多提前看后面 ${NAV_FORWARD_DAYS} 天哦。`);
      return;
    }
    const today = todayKey();
    ui.viewDate = next === today ? null : next;
    ui.flashTaskId = null;
    render();
  }

  function renderDayNav() {
    const today = todayKey();
    const viewKey = ui.viewDate || today;
    const viewDate = parseDateKey(viewKey);
    const chips = [];
    for (let offset = -2; offset <= 2; offset += 1) {
      const d = new Date(viewDate.getFullYear(), viewDate.getMonth(), viewDate.getDate() + offset);
      const key = todayKey(d);
      const isActive = key === viewKey;
      const isToday = key === today;
      const wd = DAY_NAMES[d.getDay()].replace('星期', '周');
      chips.push(`<button class="day-chip${isActive ? ' is-active' : ''}${isToday ? ' is-today' : ''}" type="button" data-action="day-pick" data-date="${key}" aria-pressed="${isActive ? 'true' : 'false'}" aria-label="${d.getMonth() + 1}月${d.getDate()}日 ${DAY_NAMES[d.getDay()]}${isToday ? '，今天' : ''}"><span class="day-chip-wd">${isToday ? '今天' : wd}</span><span class="day-chip-num">${d.getDate()}</span></button>`);
    }
    return `<div class="day-nav" role="group" aria-label="选择要查看的日期">
      <button class="day-arrow" type="button" data-action="day-prev" aria-label="前一天">${icon('arrow', 18)}</button>
      <div class="day-strip">${chips.join('')}</div>
      <button class="day-arrow is-next" type="button" data-action="day-next" aria-label="后一天">${icon('arrow', 18)}</button>
    </div>`;
  }

  /* ------------------------------- 首页小计时器 ------------------------------- */

  // 极简秒表：只记经过的时间，开始 / 暂停 / 重置
  const timer = {
    elapsedMs: 0,
    startedAt: 0,
    running: false,
    tickId: null,
  };

  function timerDisplaySeconds() {
    return Math.floor(Math.max(0, timer.elapsedMs) / 1000);
  }

  function renderHeroTimer() {
    const running = timer.running;
    return `<aside class="hero-timer${running ? ' is-running' : ''}" id="hero-timer" aria-label="计时器">
      <span class="timer-ico" aria-hidden="true">${icon('clock', 18)}</span>
      <span class="timer-display" id="timer-display" role="timer" aria-live="off">${timerFormat(timerDisplaySeconds())}</span>
      <button class="timer-round timer-toggle" type="button" data-action="timer-toggle" aria-label="${running ? '暂停计时' : '开始计时'}">${icon(running ? 'pause' : 'play', 16, 'is-fill')}</button>
      <button class="timer-round" type="button" data-action="timer-reset" aria-label="重置计时器">${icon('refresh', 15)}</button>
    </aside>`;
  }

  function updateTimerDom() {
    const root = document.getElementById('hero-timer');
    if (!root) return;
    root.classList.toggle('is-running', timer.running);
    root.classList.toggle('is-paused', !timer.running && timer.elapsedMs > 0);
    const disp = root.querySelector('#timer-display');
    if (disp) disp.textContent = timerFormat(timerDisplaySeconds());
    const toggle = root.querySelector('[data-action="timer-toggle"]');
    if (toggle) {
      toggle.innerHTML = icon(timer.running ? 'pause' : 'play', 16, 'is-fill');
      toggle.setAttribute('aria-label', timer.running ? '暂停计时' : timer.elapsedMs > 0 ? '继续计时' : '开始计时');
    }
  }

  function stopTimerTick() {
    if (timer.tickId) {
      clearInterval(timer.tickId);
      timer.tickId = null;
    }
  }

  function startTimerTick() {
    stopTimerTick();
    timer.tickId = setInterval(timerTick, 250);
  }

  function timerTick() {
    if (!timer.running) {
      stopTimerTick();
      return;
    }
    timer.elapsedMs = Date.now() - timer.startedAt;
    updateTimerDom();
  }

  function timerToggle() {
    if (timer.running) {
      timer.elapsedMs = Date.now() - timer.startedAt;
      timer.running = false;
      stopTimerTick();
    } else {
      timer.startedAt = Date.now() - timer.elapsedMs;
      timer.running = true;
      startTimerTick();
    }
    updateTimerDom();
  }

  function timerReset() {
    timer.running = false;
    timer.elapsedMs = 0;
    timer.startedAt = 0;
    stopTimerTick();
    updateTimerDom();
  }

  function resetTimerFully() {
    timerReset();
  }

  function readingStats() {
    return Core.readingStats(state);
  }

  function langStats(lang) {
    return Core.langStats(state, lang);
  }

  /* ------------------------------- Toast / Confetti ------------------------------- */

  function clearToasts() {
    const root = document.getElementById('toast-root');
    if (root) root.innerHTML = '';
  }

  function showToast(message, options = {}) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const type = options.type || 'info';
    const actionLabel = options.action || '';
    const onAction = typeof options.onAction === 'function' ? options.onAction : null;
    const duration = options.duration || (actionLabel && onAction ? 6500 : type === 'error' ? 4500 : 3200);

    root.innerHTML = '';

    const toast = document.createElement('div');
    toast.className = `toast${type === 'error' ? ' is-error' : ''}`;
    const msg = document.createElement('span');
    msg.className = 'toast-message';
    msg.textContent = message;
    toast.appendChild(msg);

    let timer = null;
    const dismiss = () => {
      if (!toast.isConnected) return;
      toast.classList.add('is-leaving');
      setTimeout(() => toast.remove(), 230);
    };

    if (actionLabel && onAction) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-action';
      btn.textContent = actionLabel;
      btn.addEventListener('click', () => {
        clearTimeout(timer);
        dismiss();
        try {
          onAction();
        } catch (err) {
          console.error(err);
        }
      });
      toast.appendChild(btn);
    }

    root.appendChild(toast);
    timer = setTimeout(dismiss, duration);
  }

  function burstConfetti(origin = { x: 0.5, y: 0.42 }, count = 28) {
    if (reducedMotion.matches) return;
    const root = document.getElementById('confetti-root');
    if (!root) return;
    const colors = ['#FFD34E', '#8DC26A', '#FFE07A', '#5E9B45', '#FFFDF4', '#F6A77C'];
    for (let i = 0; i < count; i += 1) {
      const piece = document.createElement('i');
      piece.className = `confetti-piece${Math.random() < 0.34 ? ' is-round' : ''}`;
      const angle = Math.random() * Math.PI * 2;
      const distance = 110 + Math.random() * 250;
      const dx = Math.cos(angle) * distance;
      const dy = Math.sin(angle) * distance * 0.7 - 80 + Math.random() * 160;
      piece.style.left = `${origin.x * window.innerWidth}px`;
      piece.style.top = `${origin.y * window.innerHeight}px`;
      piece.style.background = colors[i % colors.length];
      piece.style.setProperty('--dx', `${dx}px`);
      piece.style.setProperty('--dy', `${dy}px`);
      piece.style.setProperty('--rot', `${Math.round(Math.random() * 720 - 360)}deg`);
      piece.style.setProperty('--delay', `${Math.round(Math.random() * 80)}ms`);
      root.appendChild(piece);
      setTimeout(() => piece.remove(), 1500);
    }
  }

  /* ------------------------------- 顶部与标签切换 ------------------------------- */

  function updateHeader() {
    const summary = rewardSummary();
    document.getElementById('brand-name').textContent = state.name;
    document.title = `${state.name} 的冒险手账`;

    const hud = document.getElementById('hud-balance');
    const num = document.getElementById('hud-minutes');
    const unit = document.getElementById('hud-unit');
    const negative = summary.balance < 0;
    hud.classList.toggle('is-negative', negative);
    num.textContent = negative ? `−${Math.abs(summary.balance)}` : String(summary.balance);
    unit.textContent = '分钟';
    hud.setAttribute(
      'aria-label',
      negative
        ? `游戏时间欠 ${Math.abs(summary.balance)} 分钟，点击查看存折`
        : `游戏时间 ${summary.balance} 分钟，点击查看存折`
    );
    if (ui.pulseHud) {
      num.classList.remove('balance-pulse');
      void num.offsetWidth;
      num.classList.add('balance-pulse');
      ui.pulseHud = false;
    }
  }

  function updateTabs() {
    document.querySelectorAll('.tab').forEach((tab) => {
      const active = tab.dataset.tab === ui.tab;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    const view = document.getElementById('view');
    view.setAttribute('aria-labelledby', `tab-${ui.tab}`);
  }

  function switchTab(tab) {
    if (!TABS.includes(tab) || tab === ui.tab) return;
    stopAudio();
    ui.tab = tab;
    try {
      history.replaceState(null, '', `#${tab}`);
    } catch (err) {
      /* ignore */
    }
    render();
    window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  }

  /* ------------------------------- 渲染入口 ------------------------------- */

  function render() {
    ensureToday(false);
    updateHeader();
    updateTabs();

    let html = '';
    if (ui.tab === 'home') html = renderHome();
    else if (ui.tab === 'words') html = renderWords();
    else if (ui.tab === 'reading') html = renderReading();
    else if (ui.tab === 'memo') html = renderMemoBoard();
    else if (ui.tab === 'cards') html = renderCards();
    else html = renderReward();

    document.getElementById('view').innerHTML = html;
    // 只播放一次的高亮状态在这里消费掉
    ui.flashTaskId = null;
    ui.flashWordId = null;
    ui.flashBookId = null;
    ui.celebrateHero = false;
  }

  /* =============================== 备忘录 =============================== */

  function memosForDay(day) {
    return Core.memosForDay(state, day);
  }

  function memoTimeMarkup(m) {
    const text = memoTimeText(m);
    if (!text) return '<span class="memo-time is-soft">时间待定</span>';
    return `<span class="memo-time">${icon('clock', 15)}<span>${esc(text)}</span></span>`;
  }

  function renderMemoItem(m) {
    return `<div class="memo-item tone-${m.tone}" data-memo-id="${m.id}">
      ${memoTimeMarkup(m)}
      <div class="memo-main">
        <p class="memo-title">${esc(m.title)}</p>
        ${m.note ? `<p class="memo-note">${esc(m.note)}</p>` : ''}
      </div>
      <button class="icon-ghost" type="button" data-action="edit-memo" data-id="${m.id}" aria-label="修改备忘：${esc(m.title)}">${icon('edit', 18)}</button>
      <button class="icon-ghost is-danger" type="button" data-action="delete-memo" data-id="${m.id}" aria-label="删除备忘：${esc(m.title)}">${icon('trash', 18)}</button>
    </div>`;
  }

  function renderMemoBoard() {
    const now = new Date();
    const today = isoDayOf(now);
    const memos = sortMemos(state.memos);
    const todayList = memos.filter((m) => m.day === today);
    const haveIds = new Set(memos.map((m) => m.id));
    const missingPresets = PRESET_MEMOS.some((p) => !haveIds.has(p.id));

    const todayHtml = todayList.length
      ? `<ul class="memo-today-list">${todayList
          .map(
            (m) => `<li data-memo-id="${m.id}">
              ${memoTimeMarkup(m)}
              <span class="memo-today-name">${esc(m.title)}</span>
              ${m.note ? `<span class="memo-today-note">${esc(m.note)}</span>` : ''}
            </li>`
          )
          .join('')}</ul>`
      : `<p class="memo-today-free">今天没有固定安排，时间可以自己支配。</p>`;

    const rowsHtml = MEMO_DAYS.map((label, index) => {
      const day = index + 1;
      const list = memos.filter((m) => m.day === day);
      const isToday = day === today;
      return `<li class="memo-row${isToday ? ' is-today' : ''}${list.length ? '' : ' is-blank'}" data-day="${day}">
        <div class="memo-day">
          <span class="memo-day-name">${label}</span>
          ${isToday ? '<span class="memo-today-tag">今天</span>' : ''}
        </div>
        <div class="memo-items">
          ${list.length ? list.map(renderMemoItem).join('') : '<span class="memo-none">没有安排</span>'}
        </div>
      </li>`;
    }).join('');

    return `<div class="memo-view">
      <div class="page-head">
        <div>
          <p class="kicker">WEEKLY MEMO</p>
          <h2 class="page-title">每周备忘录 <span class="pill pill-sun">每周 ${memos.length} 项</span></h2>
          <p class="page-sub">每周固定要上的课和要参加的活动都记在这里，今天要做什么，一眼就知道。</p>
        </div>
      </div>

      <section class="card memo-today${todayList.length ? '' : ' is-free'}" aria-label="今天的安排">
        <span class="tape" aria-hidden="true"></span>
        <div class="memo-today-date">
          <p class="memo-today-kicker">TODAY · 今天</p>
          <p class="memo-today-day">${formatCnDate(now)}</p>
        </div>
        <div class="memo-today-body">${todayHtml}</div>
      </section>

      <section class="card memo-board" aria-labelledby="memo-board-title">
        <div class="memo-board-head">
          <div class="card-head-left">
            <span class="title-doodle" aria-hidden="true">${icon('bell', 22)}</span>
            <h3 class="card-title" id="memo-board-title">一周安排</h3>
            <span class="count-badge" aria-label="每周共 ${memos.length} 项">${memos.length} 项</span>
          </div>
          <div class="memo-board-actions">
            <button class="btn btn-ghost btn-sm" type="button" data-action="restore-memos" ${missingPresets ? '' : 'disabled'}>${icon('refresh', 16)} 补回默认</button>
            <button class="btn btn-sun btn-sm" type="button" data-action="add-memo">${icon('plus', 18)} 添加备忘</button>
          </div>
        </div>
        <ol class="memo-week">${rowsHtml}</ol>
      </section>
    </div>`;
  }

  function openMemoModal(id) {
    const memo = id ? state.memos.find((m) => m.id === id) : null;
    if (id && !memo) return;
    ui.lastFocused = document.activeElement;
    clearToasts();
    ui.modal = memo
      ? { type: 'memo', id: memo.id, day: memo.day, title: memo.title, start: memo.start, end: memo.end, note: memo.note }
      : { type: 'memo', id: null, day: isoDayOf(new Date()), title: '', start: '', end: '', note: '' };
    renderModal();
  }

  function renderMemoModal(m) {
    const editing = !!m.id;
    return `<div class="modal-overlay" id="modal-overlay">
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">
        ${modalCloseButton()}
        <p class="modal-kicker">MEMO NOTE</p>
        <h2 class="modal-title" id="modal-title">${editing ? '修改备忘' : '添加备忘'}</h2>
        <p class="modal-sub">每周重复的课程和活动，选好星期几，写清楚名字和时间就行。</p>
        <form class="memo-form" id="memo-form" novalidate>
          <input type="hidden" id="memo-day" value="${m.day}">
          <div class="field">
            <span class="field-label" id="memo-day-label">星期几</span>
            <div class="day-picker" role="radiogroup" aria-labelledby="memo-day-label">
              ${MEMO_DAYS.map((label, i) => {
                const on = m.day === i + 1;
                return `<button class="day-opt${on ? ' is-active' : ''}" type="button" role="radio" aria-checked="${on ? 'true' : 'false'}" data-action="pick-memo-day" data-day="${i + 1}">${label}</button>`;
              }).join('')}
            </div>
          </div>
          <div class="field">
            <label for="memo-title-input">备忘名称</label>
            <input class="input" id="memo-title-input" type="text" maxlength="20" value="${esc(m.title)}" placeholder="例如：秦老师英语课" autocomplete="off" enterkeyhint="done">
          </div>
          <div class="field-row">
            <div class="field">
              <label for="memo-start">开始时间 <span class="optional">（选填）</span></label>
              <input class="input time-input" id="memo-start" type="time" value="${esc(m.start)}">
            </div>
            <div class="field">
              <label for="memo-end">结束时间 <span class="optional">（选填）</span></label>
              <input class="input time-input" id="memo-end" type="time" value="${esc(m.end)}">
            </div>
          </div>
          <p class="field-hint">还没有定好时间的话，两格都空着，会显示成「时间待定」。</p>
          <div class="field">
            <label for="memo-note-input">备注 <span class="optional">（选填）</span></label>
            <input class="input" id="memo-note-input" type="text" maxlength="40" value="${esc(m.note)}" placeholder="例如：带上单词本" autocomplete="off">
          </div>
          <p class="form-error" id="modal-error" hidden></p>
          <div class="modal-actions is-sticky">
            <button class="btn btn-ghost" type="button" data-close-modal>取消</button>
            <button class="btn btn-sun" type="submit">${icon('check', 20)} ${editing ? '保存修改' : '加上备忘'}</button>
          </div>
        </form>
      </div>
    </div>`;
  }

  function handleMemoSubmit(form) {
    const m = ui.modal;
    if (!m || m.type !== 'memo') return;
    const errEl = document.getElementById('modal-error');
    const showErr = (msg) => {
      if (errEl) {
        errEl.textContent = msg;
        errEl.hidden = false;
      }
    };
    if (errEl) errEl.hidden = true;

    const titleInput = form.querySelector('#memo-title-input');
    const startInput = form.querySelector('#memo-start');
    const endInput = form.querySelector('#memo-end');
    const title = titleInput.value.trim().replace(/\s+/g, ' ');
    const day = Number(form.querySelector('#memo-day').value);
    const start = startInput.value || '';
    const end = endInput.value || '';
    const note = form.querySelector('#memo-note-input').value.trim().replace(/\s+/g, ' ').slice(0, 40);

    const fail = (msg, field) => {
      showErr(msg);
      if (field) {
        field.classList.remove('is-shake');
        void field.offsetWidth;
        field.classList.add('is-shake');
        field.focus();
      }
    };

    if (!(day >= 1 && day <= 7)) return fail('请先选一下是星期几。');
    if (!title) return fail('写一下这件备忘的名字吧，比如「秦老师英语课」。', titleInput);
    if (title.length > 20) return fail('名字最多 20 个字，短一点更好记。', titleInput);
    if (start && !TIME_RE.test(start)) return fail('开始时间的格式不对，请重新选择。', startInput);
    if (end && !TIME_RE.test(end)) return fail('结束时间的格式不对，请重新选择。', endInput);
    if (start && !end) return fail('填了开始时间，也请把结束时间填上；时间还没定就两格都空着。', endInput);
    if (end && !start) return fail('填了结束时间，也请补上开始时间；时间还没定就两格都空着。', startInput);
    if (start && end && end <= start) return fail('结束时间要晚于开始时间哦。', endInput);
    const duplicate = state.memos.some(
      (x) => x.id !== m.id && x.day === day && x.title.toLowerCase() === title.toLowerCase()
    );
    if (duplicate) return fail(`${MEMO_DAYS[day - 1]}已经有「${title}」啦，直接修改原来那条就好。`, titleInput);

    if (m.id) {
      const memo = state.memos.find((x) => x.id === m.id);
      if (!memo) {
        closeModal(false);
        return;
      }
      memo.title = title;
      memo.day = day;
      memo.start = start;
      memo.end = end;
      memo.note = note;
    } else {
      state.memos.push({
        id: uid(),
        title,
        day,
        start,
        end,
        note,
        tone: MEMO_TONES[state.memos.length % MEMO_TONES.length],
        preset: false,
        createdAt: new Date().toISOString(),
      });
    }
    saveState();
    closeModal(false);
    render();
    showToast(m.id ? `备忘「${title}」已更新` : `已记到${MEMO_DAYS[day - 1]}：${title}`);
  }

  function deleteMemo(id) {
    const idx = state.memos.findIndex((m) => m.id === id);
    if (idx < 0) return;
    if (ui.modal && ui.modal.type === 'memo' && ui.modal.id === id) closeModal(false);
    const [removed] = state.memos.splice(idx, 1);
    saveState();
    render();
    showToast(`已删除备忘「${removed.title}」`, {
      action: '撤销',
      onAction: () => {
        if (!state.memos.some((m) => m.id === removed.id)) {
          state.memos.splice(Math.min(idx, state.memos.length), 0, removed);
        }
        saveState();
        render();
      },
    });
  }

  function restorePresetMemos() {
    const have = new Set(state.memos.map((m) => m.id));
    const missing = PRESET_MEMOS.filter((p) => !have.has(p.id));
    if (!missing.length) {
      showToast('默认的每周安排都在啦');
      return;
    }
    const now = new Date().toISOString();
    missing.forEach((p) => {
      state.memos.push({ id: p.id, title: p.title, day: p.day, start: p.start, end: p.end, note: '', tone: p.tone, preset: true, createdAt: now });
    });
    saveState();
    render();
    showToast(`补回了 ${missing.length} 条默认备忘`);
  }

  /* =============================== 勇气卡册（集卡） =============================== */

  let autoDrawTimer = null;

  function cardArtSvg(card) {
    return `<svg class="tcg-art-svg" viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="#2F3B2A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${card.art}</g></svg>`;
  }

  function renderCardFace(card, opts = {}) {
    const rarity = CARD_RARITY[card.rarity];
    const locked = !!opts.locked;
    const stars = Array.from({ length: rarity.stars })
      .map(() => icon('star', 12, 'is-fill'))
      .join('');
    return `<span class="tcg rarity-${card.rarity}${locked ? ' is-locked' : ''}${opts.mini ? ' is-mini' : ''}">
      <span class="tcg-top">
        <span class="tcg-rarity">${stars}<em>${rarity.label}</em></span>
        <span class="tcg-no">No.${String(CARD_NO.get(card.id) || 0).padStart(2, '0')}</span>
      </span>
      <span class="tcg-art">${cardArtSvg(card)}${locked ? '<span class="tcg-mystery" aria-hidden="true">?</span>' : ''}</span>
      <span class="tcg-name">${locked ? '？？？' : esc(card.name)}</span>
      <span class="tcg-en">${locked ? 'NOT YET FOUND' : esc(card.en)}</span>
    </span>`;
  }

  function cardProgress() {
    return Core.cardProgress(state);
  }

  function rollCard() {
    return Core.rollCard(state);
  }

  function drawSourceText(source) {
    if (!source || !source.taskTitle) return '完成今日作业 · 抽卡机会 +1';
    const bits = [`完成「${source.taskTitle}」`, '游戏时间 +1 分钟'];
    if (source.extra) bits.push(source.extra);
    if (source.allDone) bits.push('今日任务全部完成！');
    return bits.join(' · ');
  }

  function renderCards() {
    const owned = state.cards.items;
    const pending = state.cards.pending || 0;
    const { unique, copies, total } = cardProgress();
    const pct = total ? Math.round((unique / total) * 100) : 0;

    const rarityTally = ['legend', 'rare', 'common']
      .map((r) => {
        const list = CARD_POOL.filter((c) => c.rarity === r);
        const got = list.filter((c) => owned[c.id]).length;
        return `<li class="tally is-${r}"><span class="tally-dot" aria-hidden="true"></span>${CARD_RARITY[r].label}<strong>${got}/${list.length}</strong></li>`;
      })
      .join('');

    const groupCopy = {
      legend: '最稀有的三张，抽到就是天选小勇者！',
      rare: '有一点点难度，但每一张都超有排面。',
      common: '最常来串门的朋友，重复了也能攒成一叠。',
    };

    const groupsHtml = ['legend', 'rare', 'common']
      .map((r) => {
        const list = CARD_POOL.filter((c) => c.rarity === r);
        const got = list.filter((c) => owned[c.id]).length;
        const slots = list
          .map((c) => {
            const it = owned[c.id];
            const locked = !it;
            const label = locked
              ? `${CARD_RARITY[r].label}卡片，还没抽到，点击查看`
              : `${c.name}，已拥有 ${it.count} 张，点击查看`;
            return `<button class="card-slot${locked ? ' is-locked' : ''}" type="button" data-action="view-card" data-id="${c.id}" aria-label="${esc(label)}">
              ${renderCardFace(c, { locked, mini: true })}
              ${!locked && it.count > 1 ? `<span class="card-count" aria-hidden="true">×${it.count}</span>` : ''}
            </button>`;
          })
          .join('');
        return `<section class="card card-group group-${r}" aria-labelledby="card-group-${r}">
          <div class="card-group-head">
            <div class="card-head-left">
              <span class="title-doodle" aria-hidden="true">${icon('cards', 22)}</span>
              <h3 class="card-title" id="card-group-${r}">${CARD_RARITY[r].label}卡片</h3>
              <span class="count-badge">${got}/${list.length}</span>
            </div>
            <p class="card-group-sub">${groupCopy[r]}</p>
          </div>
          <div class="tcg-grid">${slots}</div>
        </section>`;
      })
      .join('');

    const actionHtml =
      pending > 0
        ? `<button class="btn btn-sun btn-lg" type="button" data-action="draw-card">${icon('cards', 20)} 立即抽卡${pending > 1 ? `（还剩 ${pending} 次）` : ''}</button>`
        : `<button class="btn btn-ghost btn-lg" type="button" data-action="go-home">${icon('book', 18)} 去完成今日作业</button>`;

    return `<div class="cards-view">
      <div class="page-head">
        <div>
          <p class="kicker">CARD ALBUM</p>
          <h2 class="page-title">勇气卡册 <span class="pill pill-sun">已集 ${unique}/${total}</span></h2>
          <p class="page-sub">每完成一项今日作业，就会自动抽一张卡。每项作业每天只送一次抽卡机会，抽到的卡片会一直留在卡册里。</p>
        </div>
      </div>

      <section class="card draw-panel" aria-labelledby="draw-panel-title">
        <span class="tape" aria-hidden="true"></span>
        <div class="draw-panel-copy">
          <p class="kicker">CARD DRAW</p>
          <h3 class="draw-panel-title" id="draw-panel-title">${pending > 0 ? `还有 ${pending} 次抽卡机会在等你！` : '完成作业，卡片就会自己跳出来'}</h3>
          <p class="draw-panel-sub">${pending > 0 ? '点下面的按钮，看看这次会遇见谁。' : '回到「今日作业」勾选一项完成，抽卡弹窗会自动弹出，还附赠一句彩虹屁。'}</p>
          ${actionHtml}
        </div>
        <div class="draw-panel-progress">
          <div class="draw-progress-head"><span>卡册进度</span><strong><span class="draw-progress-num">${unique}</span> / ${total}</strong></div>
          <div class="draw-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${unique}" aria-label="卡册收集进度"><span style="width:${pct}%"></span></div>
          <ul class="draw-tally">${rarityTally}</ul>
          <p class="draw-panel-note">${copies > unique ? `一共抽到 ${copies} 张卡，其中 ${copies - unique} 张是重复的。` : '还没抽到重复的卡，运气不错哦。'}</p>
        </div>
      </section>

      ${groupsHtml}
    </div>`;
  }

  function openCardView(cardId) {
    const card = CARD_BY_ID.get(cardId);
    if (!card) return;
    ui.lastFocused = document.activeElement;
    clearToasts();
    ui.modal = { type: 'card', mode: 'view', cardId: card.id };
    renderModal();
  }

  function renderCardModal(m) {
    const card = CARD_BY_ID.get(m.cardId) || CARD_POOL[0];
    const owned = state.cards.items[card.id];
    const rarity = CARD_RARITY[card.rarity];
    const isView = m.mode === 'view';
    const locked = !owned;
    const pending = state.cards.pending || 0;
    const progress = cardProgress();
    const noFlip = isView || locked || reducedMotion.matches;

    const kicker = isView
      ? locked
        ? 'CARD ALBUM · 神秘卡片'
        : 'CARD ALBUM · 卡片详情'
      : 'CARD DRAW · 抽卡时间';
    let title;
    if (isView) title = locked ? '还没遇见的伙伴' : card.name;
    else title = m.isNew ? '新卡到手！' : '又是熟悉的伙伴！';

    let resultHtml = '';
    if (locked) {
      resultHtml = `<p class="draw-praise is-locked">这张${rarity.label}卡还没抽到。去完成今日作业，抽卡的时候就有机会遇见它！</p>`;
    } else if (isView) {
      resultHtml = `<span class="draw-badge is-own">${icon('check', 14)} 已拥有 ×${owned.count}</span>
        <p class="draw-praise">“${esc(card.praise)}”</p>`;
    } else if (m.isNew) {
      resultHtml = `<span class="draw-badge is-new">${icon('star', 14, 'is-fill')} 新卡已收入卡册 · 已收集 ${progress.unique}/${progress.total}</span>
        <p class="draw-praise">“${esc(card.praise)}”</p>`;
    } else {
      resultHtml = `<span class="draw-badge is-dup">重复卡 · 卡册里已有 ×${owned.count}</span>
        <p class="draw-praise">“${esc(card.praise)}”</p>`;
    }

    let sourceLine;
    if (!isView) {
      sourceLine = drawSourceText(m.source);
    } else if (locked) {
      sourceLine = '完成今日作业即可获得抽卡机会';
    } else {
      const firstText = formatCnDate(new Date(owned.firstAt));
      const lastText = formatCnDate(new Date(owned.lastAt));
      sourceLine = firstText === lastText ? `获得于：${firstText}` : `首次获得：${firstText} · 最近一张：${lastText}`;
    }

    let actionsHtml = '';
    if (isView) {
      actionsHtml = `<button class="btn btn-sun btn-block" type="button" data-close-modal>${icon('check', 20)} 关闭</button>`;
    } else if (pending > 0) {
      actionsHtml = `<button class="btn btn-ghost" type="button" data-close-modal>收进卡册</button>
        <button class="btn btn-sun" type="button" data-action="draw-next">${icon('cards', 20)} 再抽一张（还剩 ${pending} 次）</button>`;
    } else {
      actionsHtml = `<button class="btn btn-ghost" type="button" data-action="go-cards">${icon('cards', 18)} 去卡册看看</button>
        <button class="btn btn-sun" type="button" data-close-modal>${icon('check', 20)} 收进卡册</button>`;
    }

    return `<div class="modal-overlay" id="modal-overlay">
      <div class="modal-card draw-modal is-${card.rarity}${isView ? ' is-view' : ''}${noFlip ? '' : ' is-flipping'}" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">
        ${modalCloseButton()}
        <p class="modal-kicker">${kicker}</p>
        <h2 class="draw-heading" id="modal-title">${esc(title)}</h2>
        <div class="draw-stage is-${card.rarity}">
          <span class="draw-rays" aria-hidden="true"></span>
          <div class="draw-flipper${noFlip ? ' no-flip' : ''}">
            <div class="draw-face draw-face-front">${renderCardFace(card, { locked, mini: false })}</div>
            <div class="draw-face draw-face-back" aria-hidden="true">
              <span class="tcg-back">
                <span class="tcg-back-ring"><img src="/assets/logo.svg" width="62" height="62" alt=""></span>
                <span class="tcg-back-text">ADVENTURE CARD</span>
              </span>
            </div>
          </div>
        </div>
        <div class="draw-result">${resultHtml}</div>
        <p class="draw-source">${esc(sourceLine)}</p>
        <div class="draw-actions">${actionsHtml}</div>
      </div>
    </div>`;
  }

  function queueAutoDraw(delay = 220) {
    if (autoDrawTimer) clearTimeout(autoDrawTimer);
    autoDrawTimer = setTimeout(() => {
      autoDrawTimer = null;
      openNextDraw();
    }, delay);
  }

  function openNextDraw() {
    if (ui.modal) return;
    if (!state.cards || state.cards.pending <= 0) return;
    const card = rollCard();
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
    const source = ui.pendingDrawSource || null;
    ui.pendingDrawSource = null;
    saveState();
    ui.lastFocused = document.activeElement;
    clearToasts();
    ui.modal = { type: 'card', mode: 'draw', cardId: card.id, isNew, source };
    render();
    renderModal();
    const pieces = card.rarity === 'legend' ? 46 : card.rarity === 'rare' ? 32 : 22;
    setTimeout(
      () => {
        if (ui.modal && ui.modal.type === 'card' && ui.modal.cardId === card.id) burstConfetti({ x: 0.5, y: 0.34 }, pieces);
      },
      reducedMotion.matches ? 0 : 520
    );
  }

  function handleDrawNext() {
    if (!state.cards || !state.cards.pending) {
      closeModal(true);
      return;
    }
    ui.modal = null;
    renderModal();
    openNextDraw();
  }

  /* =============================== 今日作业 =============================== */

  function renderHome() {
    const vs = viewState();
    const tasks = vs.tasks;
    const total = tasks.length;
    const done = tasks.filter((t) => t.done).length;
    const remaining = total - done;
    const allDone = total > 0 && done === total;
    const percent = total > 0 ? Math.round((done / total) * 100) : 0;
    const now = new Date();
    const earned = earnedOnDate(vs.key);
    const isToday = vs.isToday;
    const isPast = vs.mode === 'past';
    const isFuture = vs.mode === 'future';
    const flashTaskId = isToday ? ui.flashTaskId : null;
    const presentPresets = new Set(tasks.map((t) => t.presetKey).filter(Boolean));
    const missingPresets = PRESET_TASKS.some((p) => !presentPresets.has(p.key));
    const viewIsoDay = isoDayOf(vs.date);
    const dayMemos = memosForDay(viewIsoDay);
    const dayMemoLabel = MEMO_DAYS[viewIsoDay - 1];
    const relLabel = relDayLabel(vs.diff, vs.date);
    const mdText = monthDayText(vs.key);

    const greeting = `${greetingForHour(now.getHours())}，${esc(state.name)}！`;

    let heroTitle;
    let desc;
    if (isToday) {
      heroTitle = allDone ? '今天的冒险全部完成！' : '今天也要去冒险呀！';
      desc = '先从最容易的一项开始吧，完成一项就能收获一颗时间宝石。';
      if (allDone) desc = '太厉害了，小勇者！今天的任务全部通关，时间宝石都收进口袋啦。';
      else if (done > 0) desc = `已经完成 ${done} 项，再完成 ${remaining} 项，今天就能全部通关。`;
      else if (total === 0) desc = '今天的清单还是空的，在下面添加第一项任务吧。';
    } else if (isPast) {
      if (!vs.record) {
        heroTitle = `${mdText} 没有记录`;
        desc = '那天没有打开过手账，所以没有留下任务记录。看看别的日子吧。';
      } else {
        heroTitle = vs.diff === -1 ? '昨天的冒险回放' : `${mdText} 的冒险回放`;
        if (total === 0) desc = '这天的任务清单是空的。';
        else if (allDone) desc = '这天全部通关啦！时间宝石一颗都没落下。';
        else if (done > 0) desc = `这天完成了 ${done} 项，还有 ${remaining} 项没来得及打勾。`;
        else desc = '这天的任务都还没开始，没关系，新的日子继续加油。';
      }
    } else {
      heroTitle = `提前看${relLabel}的安排`;
      if (total === 0) desc = '这天的计划还是空的，可以在下面提前添几项。';
      else desc = `下面是${relLabel}的安排，可以提前加减；到了当天才能勾选完成。`;
    }

    let chips = '';
    if (isToday) {
      chips = `<span class="pill pill-soft">${icon('gem', 15, 'is-fill')} 今日已赚 +${earned} 分钟</span>`;
      if (allDone) chips += `<span class="pill pill-leaf">${icon('star', 15, 'is-fill')} 今日通关</span>`;
      else if (total > 0) chips += `<span class="pill">${icon('leaf', 15)} 还差 ${remaining} 项通关</span>`;
    } else if (isPast) {
      if (vs.record || earned > 0) {
        chips += `<span class="pill pill-soft">${icon('gem', 15, 'is-fill')} 当日赚取 +${earned} 分钟</span>`;
      }
      if (allDone) chips += `<span class="pill pill-leaf">${icon('star', 15, 'is-fill')} 当天通关</span>`;
      chips += `<span class="pill">${icon('clock', 15)} 仅供回看</span>`;
    } else {
      chips = `<span class="pill pill-soft">${icon('clock', 15)} ${esc(relLabel)}</span><span class="pill">${icon('book', 15)} 计划 ${total} 项</span>`;
    }

    const cardTitle = isToday ? '今日任务清单' : isPast ? `回看 · ${mdText}` : `提前安排 · ${mdText}`;
    const progressLabel = isToday ? '今日冒险进度' : isPast ? '这天的冒险进度' : '计划中的任务';
    const stampText = isToday ? '今日通关！' : '当天通关！';

    const tasksHtml = tasks.length
      ? tasks
          .map((task, index) => {
            const justDone = flashTaskId === task.id;
            const bonusLabel = task.bonusKind === 'oral' ? '口算' : '默写';
            let bonusHtml = '';
            if (task.bonusKind) {
              if (task.bonusAwarded) {
                bonusHtml = `<span class="bonus-done">${icon('check', 14)} ${bonusLabel}全对 +${ALL_CORRECT_MINUTES} 已领</span>`;
              } else if (task.done) {
                bonusHtml = isToday
                  ? `<button class="bonus-btn" type="button" data-action="award-bonus" data-id="${task.id}" aria-label="领取${esc(task.title)}全对奖励 ${ALL_CORRECT_MINUTES} 分钟">${icon('star', 14, 'is-fill')} 全对？再领 +${ALL_CORRECT_MINUTES} 分钟</button>`
                  : `<span class="bonus-static">${icon('star', 14)} 全对 +${ALL_CORRECT_MINUTES} 没领</span>`;
              } else {
                bonusHtml = `<span class="bonus-static">${icon('star', 14)} 全对再 +${ALL_CORRECT_MINUTES} 分钟</span>`;
              }
            }
            const checkLabel = isPast
              ? `回看：${esc(task.title)}`
              : task.done
                ? `取消完成：${esc(task.title)}`
                : `标记完成：${esc(task.title)}`;
            const checkAttrs = isPast ? 'disabled aria-disabled="true"' : `aria-pressed="${task.done ? 'true' : 'false'}"`;
            return `<li class="task-item${task.done ? ' is-done' : ''}${justDone ? ' just-done' : ''}${isPast ? ' is-readonly' : ''}${isFuture ? ' is-planned' : ''}" data-task-id="${task.id}">
              <span class="task-index" aria-hidden="true">${pad2(index + 1)}</span>
              <button class="task-check" type="button" data-action="toggle-task" data-id="${task.id}" ${checkAttrs} aria-label="${checkLabel}">
                ${icon('check', 24)}
              </button>
              <div class="task-body">
                <div class="task-title-line"><p class="task-title">${esc(task.title)}</p></div>
                <div class="task-sub">
                  <span class="reward-tag">${icon('gem', 13)} 完成 <b>+1 分钟</b></span>
                  ${bonusHtml}
                </div>
              </div>
              ${isPast ? '' : `<button class="icon-ghost is-danger task-del" type="button" data-action="delete-task" data-id="${task.id}" aria-label="删除任务：${esc(task.title)}">${icon('trash', 20)}</button>`}
            </li>`;
          })
          .join('')
      : isPast
        ? `<li class="empty-state" style="padding:18px 10px 8px"><p class="empty-title">${vs.record ? '这天的清单是空的' : '这天没有留下记录'}</p><p class="empty-text">${vs.record ? '那天没有添加任务。' : '那天没有打开过手账，看看别的日子吧。'}</p></li>`
        : isFuture
          ? `<li class="empty-state" style="padding:18px 10px 8px"><p class="empty-title">这天的计划还是空的</p><p class="empty-text">在下面提前添加任务，或者点右上角的「补回默认」，把这天要做的 5 项找回来。</p></li>`
          : `<li class="empty-state" style="padding:18px 10px 8px"><p class="empty-title">清单空空的</p><p class="empty-text">在下面添加今天的任务，或者点右上角的「补回默认」，把 5 项默认任务找回来。</p></li>`;

    const kindOptions = [
      { value: '', label: '普通 · 完成 +1' },
      { value: 'oral', label: `口算 · 全对再 +${ALL_CORRECT_MINUTES}` },
      { value: 'dictation', label: `默写 · 全对再 +${ALL_CORRECT_MINUTES}` },
    ];

    const modeBannerHtml = isToday
      ? ''
      : `<p class="day-mode-banner">${
          isPast
            ? `${icon('clock', 17)} 这是 ${mdText} 的记录，只能回看，不能修改。`
            : `${icon('edit', 17)} 这是提前安排的计划，到了 ${mdText} 那天才能勾选完成。`
        }</p>`;

    const addFormHtml = isPast
      ? ''
      : `<div class="task-add">
            <p class="task-add-label">${icon('plus', 18)} ${isFuture ? `给 ${mdText} 添加任务` : '添加今天的任务'}</p>
            <form class="task-form" id="task-form" novalidate>
              <div class="add-row">
                <input class="input" id="task-input" type="text" maxlength="30" placeholder="例如：默写第三单元生字" autocomplete="off" enterkeyhint="done" aria-label="新任务名称">
                <button class="btn btn-sun" type="submit" id="task-add-btn">${icon('plus', 20)} 添加</button>
              </div>
              <div class="add-options">
                <span class="add-options-label">完成奖励：</span>
                <div class="kind-picker" role="radiogroup" aria-label="新任务的奖励类型">
                  ${kindOptions
                    .map(
                      (o) =>
                        `<button class="kind-opt${ui.newTaskKind === o.value ? ' is-active' : ''}" type="button" role="radio" aria-checked="${ui.newTaskKind === o.value ? 'true' : 'false'}" data-action="pick-kind" data-kind="${o.value}">${o.label}</button>`
                    )
                    .join('')}
                </div>
              </div>
              <p class="form-hint" id="task-add-hint" role="status">${taskHintDefault()}</p>
            </form>
          </div>`;

    return `<div class="home-view">
      <section class="hero-banner card${isToday ? '' : ' is-' + vs.mode}${ui.celebrateHero ? ' is-celebrating' : ''}" aria-label="今日冒险概览">
        ${renderHeroTimer()}
        <div class="hero-copy">
          <p class="hero-greeting">${greeting}</p>
          <div class="hero-datebar">
            <p class="hero-date">${formatCnDate(vs.date)}</p>
            ${
              isToday
                ? '<span class="hero-day-tag is-today">今天</span>'
                : `<span class="hero-day-tag">${esc(relLabel)}</span><button class="link-btn hero-back-today" type="button" data-action="day-today">回到今天</button>`
            }
          </div>
          <h2 class="hero-title">${heroTitle}</h2>
          <p class="hero-desc">${desc}</p>
          <div class="hero-progress">
            <div class="hero-progress-top">
              <span>${progressLabel}</span>
              <small>${done} / ${total}${total > 0 ? ` · ${percent}%` : ''}</small>
            </div>
            <div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="${total || 1}" aria-valuenow="${done}" aria-label="${progressLabel}">
              <div class="progress-fill${allDone ? ' is-full' : ''}" style="width:${percent}%"></div>
            </div>
            <div class="hero-chips">${chips}</div>
          </div>
          ${renderDayNav()}
        </div>
      </section>

      <div class="home-grid">
        <section class="card task-card" aria-labelledby="task-title">
          <span class="tape" aria-hidden="true"></span>
          <div class="task-card-head">
            <div class="card-head-left">
              <span class="title-doodle" aria-hidden="true">${icon('book', 22)}</span>
              <h2 class="card-title" id="task-title">${cardTitle}</h2>
              <span class="count-badge" aria-label="共 ${total} 项，完成 ${done} 项">${done}/${total}</span>
              ${allDone ? `<span class="stamp-clear">${icon('star', 15, 'is-fill')} ${stampText}</span>` : ''}
            </div>
            ${
              isPast
                ? ''
                : `<button class="btn btn-ghost btn-sm" type="button" data-action="restore-presets" ${missingPresets ? '' : 'disabled'}>${icon('refresh', 16)} 补回默认</button>`
            }
          </div>
          ${modeBannerHtml}
          <ul class="task-list">
            ${tasksHtml}
          </ul>
          ${addFormHtml}
        </section>

        <aside class="home-side">
          <section class="card rules-card" aria-labelledby="rules-title">
            <p class="kicker">HOW TO EARN</p>
            <h2 class="card-title" id="rules-title">冒险奖励规则</h2>
            <ul class="rules-list">
              <li><span class="rule-left"><span class="rule-dot">${icon('check', 19)}</span>完成一项作业</span><span class="rule-points is-plus">+1 分钟</span></li>
              <li><span class="rule-left"><span class="rule-dot">${icon('bolt', 19)}</span>口算全对</span><span class="rule-points is-plus">+${ALL_CORRECT_MINUTES} 分钟</span></li>
              <li><span class="rule-left"><span class="rule-dot">${icon('edit', 19)}</span>默写全对</span><span class="rule-points is-plus">+${ALL_CORRECT_MINUTES} 分钟</span></li>
              <li><span class="rule-left"><span class="rule-dot">${icon('star', 19)}</span>考试 95 分及以上</span><span class="rule-points is-plus">+10 分钟</span></li>
              <li><span class="rule-left"><span class="rule-dot">${icon('edit', 19)}</span>考试低于 95 分</span><span class="rule-points is-minus">−5 分钟</span></li>
              <li><span class="rule-left"><span class="rule-dot">${icon('refresh', 19)}</span>本周没用完的时间</span><span class="rule-points is-carry">滚入下周</span></li>
            </ul>
          </section>

          <section class="card today-memo-card" aria-labelledby="today-memo-title">
            <div class="today-memo-head">
              <span class="title-doodle" aria-hidden="true">${icon('bell', 20)}</span>
              <h2 class="card-title" id="today-memo-title">${isToday ? '今天的安排' : '那天的安排'}</h2>
              <span class="pill">${dayMemoLabel}</span>
            </div>
            ${
              dayMemos.length
                ? `<ul class="today-memo-list">${dayMemos
                    .map(
                      (m) => `<li>${memoTimeMarkup(m)}<span class="today-memo-name">${esc(m.title)}</span>${m.note ? `<span class="today-memo-note">${esc(m.note)}</span>` : ''}</li>`
                    )
                    .join('')}</ul>`
                : `<p class="today-memo-none">${isToday ? '今天' : '这天'}没有固定安排，可以自由安排时间。</p>`
            }
            <button class="link-btn today-memo-more" type="button" data-action="go-memo">看整周备忘录 ${icon('arrow', 16)}</button>
          </section>

          <section class="tip-note" aria-label="小提示">
            <span class="tape" aria-hidden="true"></span>
            <div class="tip-text">
              <p class="tip-title">小提示</p>
              <p class="tip-body">勾选「口算」或「默写」后，记得告诉我有没有全对，${ALL_CORRECT_MINUTES} 分钟奖励别漏领！</p>
            </div>
            <img class="tip-buddy" src="/assets/buddy-face.svg" width="66" height="66" alt="">
          </section>
        </aside>
      </div>
    </div>`;
  }

  /* ------------------------------- 今日作业交互 ------------------------------- */

  function toggleTask(id) {
    const vs = viewState();
    if (vs.mode === 'past') {
      showToast('过去的日子只能回看，不能再改任务啦。');
      return;
    }
    if (vs.mode === 'future') {
      showToast(`还没到 ${monthDayText(vs.key)}，到了那天才能勾选完成哦。`);
      return;
    }
    const task = state.homework.tasks.find((t) => t.id === id);
    if (!task) return;

    if (!task.done) {
      const now = new Date().toISOString();
      task.done = true;
      task.completedAt = now;
      task.bonusAwarded = false;
      const entry = addEntry({ delta: 1, category: 'task', reason: `完成作业 · ${task.title}`, taskId: task.id });
      task.entryIds = [entry.id];

      const allDone = state.homework.tasks.length > 0 && state.homework.tasks.every((t) => t.done);
      if (allDone) ui.celebrateHero = true;

      // 每项作业每天只送一次抽卡机会：取消后再勾回来不会重复送卡
      let earnsCard = false;
      if (!task.cardGiven) {
        earnsCard = true;
        task.cardGiven = true;
        state.cards.pending = Math.min(99, (state.cards.pending || 0) + 1);
        ui.pendingDrawSource = { taskTitle: task.title, allDone };
      } else {
        ui.pendingDrawSource = null;
      }
      saveState();
      ui.pulseHud = true;
      ui.flashTaskId = task.id;

      if (task.bonusKind) {
        ui.lastFocused = document.activeElement;
        clearToasts();
        ui.modal = { type: 'bonus', taskId: task.id };
        render();
        renderModal();
        if (!allDone) showToast(earnsCard ? '完成一项，+1 分钟游戏时间' : '完成一项，+1 分钟游戏时间 · 这项的卡今天已抽过');
        else {
          showToast('今日任务全部完成！太厉害了，小勇者！');
          burstConfetti({ x: 0.5, y: 0.35 }, 32);
        }
      } else {
        render();
        if (earnsCard) {
          // 完成作业的卡片自动弹出（弹窗里带着完成信息和彩虹屁）
          openNextDraw();
        } else if (allDone) {
          burstConfetti({ x: 0.5, y: 0.35 }, 36);
          showToast('完成一项，+1 分钟 · 今日任务全部完成！');
        } else {
          showToast('完成一项，+1 分钟游戏时间 · 这项的卡今天已抽过');
        }
      }
    } else {
      const snapshotTask = clone(task);
      const linked = state.ledger.filter((e) => e.taskId === id);
      const removed = linked.reduce((sum, e) => sum + e.delta, 0);
      state.ledger = state.ledger.filter((e) => e.taskId !== id);
      const idx = state.homework.tasks.findIndex((t) => t.id === id);
      task.done = false;
      task.completedAt = null;
      task.bonusAwarded = false;
      task.entryIds = [];
      saveState();
      ui.pulseHud = true;
      ui.flashTaskId = null;
      render();
      const cardNote = task.cardGiven ? '（抽到的卡片留在卡册里）' : '';
      const message = removed > 0 ? `已取消完成，收回 ${removed} 分钟${cardNote}` : `已取消完成${cardNote}`;
      showToast(message, {
        action: '撤销',
        onAction: () => {
          const current = state.homework.tasks.find((t) => t.id === snapshotTask.id);
          if (current) {
            Object.assign(current, snapshotTask);
          } else {
            state.homework.tasks.splice(Math.min(idx, state.homework.tasks.length), 0, snapshotTask);
          }
          for (const e of linked) {
            if (!state.ledger.some((x) => x.id === e.id)) state.ledger.push(e);
          }
          saveState();
          ui.pulseHud = true;
          ui.flashTaskId = snapshotTask.id;
          render();
        },
      });
    }
  }

  function openBonusModal(taskId) {
    const task = state.homework.tasks.find((t) => t.id === taskId);
    if (!task || !task.done || task.bonusAwarded) return;
    ui.lastFocused = document.activeElement;
    clearToasts();
    ui.modal = { type: 'bonus', taskId };
    renderModal();
  }

  function confirmBonus(taskId) {
    const task = state.homework.tasks.find((t) => t.id === taskId);
    if (!task || !task.done || task.bonusAwarded) {
      closeModal(false);
      return;
    }
    const label = task.bonusKind === 'oral' ? '口算' : '默写';
    const entry = addEntry({
      delta: ALL_CORRECT_MINUTES,
      category: 'allcorrect',
      kind: task.bonusKind,
      reason: `${label}全对 · ${task.title}`,
      taskId: task.id,
    });
    task.bonusAwarded = true;
    if (!Array.isArray(task.entryIds)) task.entryIds = [];
    task.entryIds.push(entry.id);
    // 刚完成的口算 / 默写任务还带着一次没翻的抽卡，把全对奖励也写进卡片下方的说明里
    if (ui.pendingDrawSource) ui.pendingDrawSource.extra = `${label}全对 +${ALL_CORRECT_MINUTES} 分钟`;
    saveState();
    ui.pulseHud = true;
    closeModal(false);
    render();
    const allDone = state.homework.tasks.length > 0 && state.homework.tasks.every((t) => t.done);
    burstConfetti({ x: 0.5, y: 0.4 }, 30);
    showToast(allDone ? `太棒了！${label}全对 +${ALL_CORRECT_MINUTES} 分钟 · 今日任务全部完成！` : `太棒了！${label}全对，再 +${ALL_CORRECT_MINUTES} 分钟游戏时间`);
  }

  function deleteTask(id) {
    const vs = viewState();
    if (vs.mode === 'past') {
      showToast('过去的日子只能回看，不能删除任务啦。');
      return;
    }
    const key = vs.key;
    const isToday = vs.mode === 'today';
    const list = editableTaskList(key);
    if (!list) return;
    const idx = list.findIndex((t) => t.id === id);
    if (idx < 0) return;
    const snapshot = clone(list[idx]);
    const linked = isToday ? state.ledger.filter((e) => e.taskId === id) : [];
    const removed = linked.reduce((sum, e) => sum + e.delta, 0);
    list.splice(idx, 1);
    if (isToday) state.ledger = state.ledger.filter((e) => e.taskId !== id);
    saveState();
    ui.pulseHud = isToday;
    render();
    const dayNote = isToday ? '' : `（${monthDayText(key)}）`;
    const message = removed > 0 ? `已删除「${snapshot.title}」${dayNote}，收回 ${removed} 分钟` : `已删除「${snapshot.title}」${dayNote}`;
    showToast(message, {
      action: '撤销',
      onAction: () => {
        const targetList = editableTaskList(key);
        if (!targetList) return;
        if (!targetList.some((t) => t.id === snapshot.id)) {
          targetList.splice(Math.min(idx, targetList.length), 0, snapshot);
        }
        if (isToday) {
          for (const e of linked) {
            if (!state.ledger.some((x) => x.id === e.id)) state.ledger.push(e);
          }
        }
        saveState();
        ui.pulseHud = isToday;
        render();
      },
    });
  }

  function restorePresets() {
    const vs = viewState();
    if (vs.mode === 'past') {
      showToast('过去的日子只能回看，不能修改啦。');
      return;
    }
    const list = editableTaskList(vs.key);
    if (!list) return;
    const isToday = vs.mode === 'today';
    const present = new Set(list.map((t) => t.presetKey).filter(Boolean));
    const missing = PRESET_TASKS.filter((p) => !present.has(p.key));
    if (!missing.length) return;
    const now = new Date().toISOString();
    for (const p of missing) {
      list.push({
        id: isToday ? uid() : `plan-${vs.key}-${p.key}`,
        presetKey: p.key,
        title: p.title,
        done: false,
        bonusKind: p.bonusKind,
        bonusAwarded: false,
        cardGiven: false,
        isCustom: false,
        createdAt: now,
      });
    }
    saveState();
    render();
    showToast(isToday ? `补回了 ${missing.length} 个默认任务` : `给 ${monthDayText(vs.key)} 补回了 ${missing.length} 个默认任务`);
  }

  function submitTaskForm(form) {
    const input = document.getElementById('task-input');
    const hint = document.getElementById('task-add-hint');
    if (!input || !hint) return;
    const vs = viewState();
    if (vs.mode === 'past') {
      showToast('过去的日子只能回看，不能添加任务啦。');
      return;
    }
    const list = editableTaskList(vs.key);
    if (!list) return;
    const isToday = vs.mode === 'today';
    const title = input.value.trim().replace(/\s+/g, ' ');
    const fail = (msg) => {
      hint.textContent = msg;
      hint.classList.add('is-error');
      input.classList.add('is-shake');
      setTimeout(() => input.classList.remove('is-shake'), 360);
      input.focus();
    };
    if (!title) return fail('先写下任务的名字，再点添加。');
    if (title.length > 30) return fail('任务名字太长啦，控制在 30 个字以内。');
    if (list.some((t) => t.title === title)) {
      return fail(isToday ? '今天的清单里已经有这项任务啦。' : '这天的计划里已经有这项任务啦。');
    }
    const kind = ui.newTaskKind === 'oral' || ui.newTaskKind === 'dictation' ? ui.newTaskKind : '';
    list.push({
      id: uid(),
      presetKey: null,
      title,
      done: false,
      bonusKind: kind,
      bonusAwarded: false,
      cardGiven: false,
      isCustom: true,
      createdAt: new Date().toISOString(),
    });
    ui.newTaskKind = '';
    saveState();
    render();
    const suffix = kind === 'oral' ? `（口算全对再 +${ALL_CORRECT_MINUTES} 分钟）` : kind === 'dictation' ? `（默写全对再 +${ALL_CORRECT_MINUTES} 分钟）` : '';
    showToast(isToday ? `已添加「${title}」${suffix}` : `已把「${title}」安排到 ${monthDayText(vs.key)}${suffix}`);
  }

  /* =============================== 本周单词 =============================== */

  function renderWordCard(w, flashId) {
    const isNew = flashId === w.id;
    const phon = w.phoneticUK;
    const zhLines = w.zh.length
      ? w.zh.map((line, i) => `<p>${i === 0 ? '<span class="badge-zh">英汉</span>' : ''}${esc(line)}</p>`).join('')
      : `<p><span class="badge-zh">英汉</span><span class="en-muted">暂时没有查到中文释义，点右下角的小铅笔补上吧。</span></p>`;

    const enLines = w.enLines.length
      ? w.enLines
          .map((line, i) => {
            const badge = i === 0 ? '<span class="badge-en">英英</span>' : '';
            const m = line.match(/^\[([^\]]+)\]\s*(.*)$/);
            const body = m ? `${m[1] ? `<span class="pos-chip">${esc(m[1])}</span>` : ''}${esc(m[2])}` : esc(line);
            return `<p>${badge}${body}</p>`;
          })
          .join('')
      : `<p><span class="badge-en">英英</span><span class="en-muted">暂时没有查到英英释义，可以点小铅笔手动补充。</span></p>`;

    const forms = w.forms.length
      ? `<p class="word-forms"><span class="badge-en">变形</span> ${w.forms.map(esc).join(' · ')}</p>`
      : '';

    const sources = [];
    if (w.source && w.source.zh) sources.push(`英汉·${w.source.zh}`);
    if (w.source && w.source.en) sources.push(`英英·${w.source.en}`);
    if (w.edited) sources.push('已手动修订');
    const sourceText = sources.length ? sources.join(' · ') : '自动查词';

    return `<article class="word-card${isNew ? ' is-new' : ''}" id="word-card-${w.id}" data-word-id="${w.id}">
      <div class="word-top">
        <div class="word-heading">
          <h3 class="word-main">${esc(w.word)}</h3>
          <div class="phon-row">
            <span class="uk-tag">英音</span>
            ${phon ? `<span class="phon">/${esc(phon)}/</span>` : '<span class="phon is-empty">音标暂缺</span>'}
          </div>
        </div>
        <button class="speak-btn" type="button" data-action="speak-word" data-id="${w.id}" aria-label="听 ${esc(w.word)} 的英音">${speakerSvg(23)}<span>英音</span></button>
      </div>
      <div class="meaning-zh">${zhLines}</div>
      <div class="meaning-en">${enLines}</div>
      ${forms}
      <div class="word-foot">
        <span class="word-source">${esc(sourceText)}</span>
        <div class="word-foot-actions">
          <button class="icon-ghost" type="button" data-action="edit-word" data-id="${w.id}" aria-label="修改 ${esc(w.word)} 的释义">${icon('edit', 19)}</button>
          <button class="icon-ghost is-danger" type="button" data-action="delete-word" data-id="${w.id}" aria-label="删除单词 ${esc(w.word)}">${icon('trash', 19)}</button>
        </div>
      </div>
    </article>`;
  }

  function renderWords() {
    const wk = weekKeyOf(new Date());
    const current = state.words
      .filter((w) => w.weekKey === wk)
      .slice()
      .sort((a, b) => new Date(b.addedAt) - new Date(a.addedAt));
    const archived = state.words
      .filter((w) => w.weekKey !== wk)
      .slice()
      .sort((a, b) => (a.weekKey < b.weekKey ? 1 : a.weekKey > b.weekKey ? -1 : new Date(b.addedAt) - new Date(a.addedAt)));

    const flashId = ui.flashWordId;
    const cardsHtml = current.length
      ? current.map((w) => renderWordCard(w, flashId)).join('')
      : `<div class="empty-state" style="grid-column:1/-1">
          ${emptyWordsArt()}
          <p class="empty-title">图鉴里还没有新单词</p>
          <p class="empty-text">把今天在书里、课上新遇到的单词输入上面的方框，它会自动配上英音、音标和两种释义，成为你的第一张单词卡。</p>
        </div>`;

    let archiveHtml = '';
    if (archived.length) {
      const groups = new Map();
      for (const w of archived) {
        if (!groups.has(w.weekKey)) groups.set(w.weekKey, []);
        groups.get(w.weekKey).push(w);
      }
      const prevWk = weekKeyFromDateKey(dateKeyPlusDays(wk, -7));
      const body = Array.from(groups.entries())
        .sort((a, b) => (a[0] < b[0] ? 1 : -1))
        .map(([key, list]) => {
          const label = key === prevWk ? '上周' : '那一周';
          return `<div class="archive-week">
            <p class="archive-week-title">${weekRangeText(key)} · ${label}（${list.length} 个）</p>
            ${list
              .map(
                (w) => `<div class="word-mini" data-word-id="${w.id}">
                  <div class="word-mini-main">
                    <span class="word-mini-word">${esc(w.word)}</span>
                    ${w.phoneticUK ? `<span class="word-mini-phon">/${esc(w.phoneticUK)}/</span>` : ''}
                    <span class="word-mini-zh">${esc(w.zh[0] || '暂无中文释义')}</span>
                  </div>
                  <button class="icon-ghost" type="button" data-action="speak-word" data-id="${w.id}" aria-label="听 ${esc(w.word)} 的英音">${speakerSvg(20)}</button>
                  <button class="icon-ghost" type="button" data-action="edit-word" data-id="${w.id}" aria-label="修改 ${esc(w.word)} 的释义">${icon('edit', 18)}</button>
                  <button class="icon-ghost is-danger" type="button" data-action="delete-word" data-id="${w.id}" aria-label="删除单词 ${esc(w.word)}">${icon('trash', 18)}</button>
                </div>`
              )
              .join('')}
          </div>`;
        })
        .join('');
      archiveHtml = `<details class="archive">
        <summary><span>往期单词</span><span class="archive-count">${archived.length} 个 · ${groups.size} 周</span></summary>
        <div class="archive-body">${body}</div>
      </details>`;
    }

    const errorHtml = ui.wordError
      ? `<div class="capture-error" role="alert">
          <span>${esc(ui.wordError)}</span>
          <button class="link-btn" type="button" data-action="retry-word" ${ui.wordLoading ? 'disabled' : ''}>${icon('refresh', 15)} 再查一次</button>
        </div>`
      : '';

    return `<div class="words-view">
      <div class="page-head">
        <div>
          <p class="kicker">WORD DEX</p>
          <h2 class="page-title">本周单词图鉴 <span class="pill pill-sun">本周 ${current.length} 个</span></h2>
          <p class="page-sub">${weekRangeText(wk)} · 输入单词，自动匹配英音、音标、英汉和英英释义。</p>
        </div>
      </div>

      <section class="card capture-card" aria-labelledby="capture-title">
        <span class="tape tape-green" aria-hidden="true"></span>
        <div class="capture-head">
          <div>
            <h3 class="capture-title" id="capture-title">捕捉新单词</h3>
            <p class="capture-sub">输入一个英文单词或短语，剩下的交给词典。</p>
          </div>
        </div>
        <form class="capture-form" id="word-form" novalidate>
          <input class="input" id="word-input" type="text" value="${esc(ui.wordDraft)}" maxlength="40" placeholder="输入英文单词，例如 adventure" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="输入英文单词" ${ui.wordLoading ? 'disabled' : ''}>
          <button class="btn btn-sun" type="submit" id="word-add-btn" ${ui.wordLoading ? 'disabled' : ''}>
            ${ui.wordLoading ? '<span class="spinner" aria-hidden="true"></span> 查词典中…' : `${icon('search', 20)} 收进图鉴`}
          </button>
        </form>
        ${errorHtml}
        <p class="field-hint">支持单词和短语（如 ice cream）；英式音标与发音来自有道词典，英英释义来自 Free Dictionary。</p>
      </section>

      <div class="word-grid" aria-live="polite">
        ${cardsHtml}
      </div>
      ${archiveHtml}
    </div>`;
  }

  async function fetchJson(url, options) {
    const res = await fetch(url, options);
    let data = null;
    try {
      data = await res.json();
    } catch (err) {
      data = null;
    }
    if (!res.ok) {
      throw new Error((data && data.error) || '请求没有成功，请稍后再试');
    }
    return data;
  }

  async function lookupAndAddWord(rawValue) {
    if (ui.wordLoading) return;
    const check = validateWordInput(rawValue);
    if (!check.ok) {
      ui.wordDraft = rawValue;
      ui.wordError = check.message;
      render();
      return;
    }
    const word = check.word;
    const wk = weekKeyOf(new Date());
    const duplicate = state.words.some((w) => w.weekKey === wk && w.word.toLowerCase() === word.toLowerCase());
    if (duplicate) {
      ui.wordDraft = word;
      ui.wordError = `「${word}」已经在本周图鉴里啦，换一个词试试吧。`;
      render();
      return;
    }

    ui.wordDraft = word;
    ui.wordLoading = true;
    ui.wordError = '';
    render();

    try {
      const data = await fetchJson(`/api/word?q=${encodeURIComponent(word)}`);
      const displayWord = (data.word || word).toString().trim();
      const enLines = Array.isArray(data.en)
        ? data.en.flatMap((m) => {
            if (!m || !Array.isArray(m.defs)) return [];
            return m.defs.map((d) => `[${m.pos || 'def'}] ${d}`);
          })
        : [];
      const item = normalizeWordItem({
        id: uid(),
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
      ui.wordLoading = false;
      ui.wordDraft = '';
      ui.wordError = '';
      state.words.push(item);
      saveState();
      ui.flashWordId = item.id;
      render();
      const newCard = document.getElementById(`word-card-${item.id}`);
      if (newCard && newCard.scrollIntoView) {
        const rect = newCard.getBoundingClientRect();
        if (rect.top > window.innerHeight * 0.82) newCard.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'center' });
      }
      showToast(`「${item.word}」已收进本周图鉴`);
    } catch (err) {
      ui.wordLoading = false;
      ui.wordError = err && err.message ? err.message : '词典暂时没有回应，检查一下网络再试试。';
      render();
    }
  }

  function playWord(id) {
    const w = state.words.find((x) => x.id === id);
    if (!w) return;
    stopAudio();
    const seq = audioSequence;
    const audio = new Audio(w.audioUK || `/api/audio?word=${encodeURIComponent(w.word)}&type=1`);
    currentAudio = audio;
    ui.playingWordId = id;
    syncPlayingButtons();

    let errored = false;
    const finish = (error) => {
      if (seq !== audioSequence) return;
      if (currentAudio === audio) currentAudio = null;
      ui.playingWordId = null;
      syncPlayingButtons();
      if (error && !errored) {
        errored = true;
        showToast('发音加载失败，检查一下网络再试试', { type: 'error' });
      }
    };
    audio.addEventListener('ended', () => finish(false));
    audio.addEventListener('error', () => finish(true));
    try {
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => finish(true));
      }
    } catch (err) {
      finish(true);
    }
  }

  function deleteWord(id) {
    const idx = state.words.findIndex((w) => w.id === id);
    if (idx < 0) return;
    stopAudio();
    const [item] = state.words.splice(idx, 1);
    saveState();
    render();
    showToast(`已删除「${item.word}」`, {
      action: '撤销',
      onAction: () => {
        state.words.splice(Math.min(idx, state.words.length), 0, item);
        saveState();
        render();
      },
    });
  }

  /* =============================== 阅读手账 =============================== */

  function renderSearchResults(lang) {
    const s = ui.readingSearch[lang];
    if (s.loading) {
      return `<div class="search-loading" role="status"><span class="spinner" aria-hidden="true"></span><span>正在豆瓣读书里找《${esc(s.query)}》…</span></div>`;
    }
    if (s.error) {
      return `<div class="search-error" role="alert"><span>${esc(s.error)}</span><button class="link-btn link-coral" type="button" data-action="retry-book-search" data-lang="${lang}">${icon('refresh', 15)} 再试一次</button></div>`;
    }
    if (!Array.isArray(s.results)) return '';
    if (!s.results.length) {
      return `<div class="search-empty"><span>没找到和「${esc(s.query)}」相关的书，换个书名试试？</span><button class="link-btn" type="button" data-action="manual-book" data-lang="${lang}">${icon('plus', 15)} 手动添加</button></div>`;
    }
    return `<ul class="search-list">${s.results
      .map(
        (r) => `<li>
          <button class="result-row" type="button" data-action="pick-book" data-lang="${lang}" data-id="${esc(r.id)}">
            <span class="result-thumb">${r.cover ? `<img src="${esc(safeCover(r.cover))}" alt="" loading="lazy">` : esc((r.title || '书').slice(0, 1))}</span>
            <span class="result-info">
              <span class="result-title">${esc(r.title)}</span>
              <span class="result-meta">${esc([r.author, r.year].filter(Boolean).join(' · ') || '豆瓣读书')}</span>
            </span>
            <span class="result-cta">选这本 →</span>
          </button>
        </li>`
      )
      .join('')}</ul>
      <p class="search-foot">点一本，自动读取页数并估算字数。</p>`;
  }

  function refreshSearchResults(lang) {
    const box = document.getElementById(`book-results-${lang}`);
    if (box) box.innerHTML = renderSearchResults(lang);
  }

  function renderBookCard(book, flashId) {
    const unit = book.lang === 'zh' ? '字' : '词';
    const finishedThisYear = book.status === 'finished' && book.finishedAt && new Date(book.finishedAt).getFullYear() === new Date().getFullYear();
    let finishedLabel = '已读完';
    if (book.status === 'finished' && book.finishedAt) {
      const d = new Date(book.finishedAt);
      finishedLabel = finishedThisYear
        ? `已读完 · ${d.getMonth() + 1}/${d.getDate()}`
        : `已读完 · ${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
    }
    const meta = [
      `<span class="meta-chip is-strong">${book.estimated ? '约 ' : ''}${formatWan(book.wordCount)} 万字</span>`,
      book.pages ? `<span class="meta-chip">${book.pages} 页</span>` : '',
      book.estimated && book.density
        ? `<span class="meta-chip">${esc(book.density)} · ${book.perPage} ${unit}/页</span>`
        : `<span class="meta-chip">准确字数</span>`,
    ]
      .filter(Boolean)
      .join('');

    const actionHtml =
      book.status === 'reading'
        ? `<button class="btn btn-sun" type="button" data-action="finish-book" data-id="${book.id}">${icon('check', 17)} 读完啦！</button>`
        : `<span class="status-stamp">${icon('check', 15)} ${finishedLabel}</span>`;

    return `<article class="book-card${book.status === 'finished' ? ' is-finished' : ''}${flashId === book.id ? ' is-new' : ''}" data-book-id="${book.id}">
      ${coverMarkup(book)}
      <div class="book-info">
        <h3 class="book-title">${esc(book.title)}</h3>
        ${book.author ? `<p class="book-author">${esc(book.author)}</p>` : ''}
        <div class="book-meta">${meta}</div>
        <div class="book-actions">
          ${actionHtml}
          <button class="icon-ghost is-danger" type="button" data-action="delete-book" data-id="${book.id}" aria-label="从书架移除《${esc(book.title)}》">${icon('trash', 18)}</button>
        </div>
      </div>
    </article>`;
  }

  function renderShelf(lang) {
    const isZh = lang === 'zh';
    const stats = langStats(lang);
    const s = ui.readingSearch[lang];
    const items = state.books
      .filter((b) => b.lang === lang)
      .slice()
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'reading' ? -1 : 1;
        if (a.status === 'reading') return new Date(b.addedAt) - new Date(a.addedAt);
        return new Date(b.finishedAt || b.addedAt) - new Date(a.finishedAt || a.addedAt);
      });
    const flashId = ui.flashBookId;
    const placeholder = isZh ? '输入中文书名，如 夏洛的网' : "输入英文书名，如 Charlotte's Web";
    const emptyHtml = `<div class="empty-shelf">
      ${emptyShelfArt(lang)}
      <p><strong>${isZh ? '中文书架还空着' : '英文书架还空着'}</strong>搜一本正在读的书，或者点「手动添加」把它放上来。</p>
    </div>`;

    return `<section class="card shelf shelf-${lang}" aria-labelledby="shelf-title-${lang}">
      <span class="tape ${isZh ? 'tape-green' : ''}" aria-hidden="true"></span>
      <div class="shelf-head">
        <div class="shelf-title-wrap">
          <span class="shelf-flag" aria-hidden="true">${isZh ? '中' : 'EN'}</span>
          <div>
            <h2 class="shelf-title" id="shelf-title-${lang}">${isZh ? '中文书架' : '英文书架'}</h2>
            <p class="shelf-meta">今年读完 ${stats.finishedCount} 本 · 在读 ${stats.readingCount} 本</p>
          </div>
        </div>
        <span class="shelf-total">今年 ${formatWan(stats.finishedWords)} 万字</span>
      </div>

      <form class="book-search" id="book-search-${lang}" data-lang="${lang}" novalidate>
        <input class="input" id="book-q-${lang}" type="search" value="${esc(s.query)}" maxlength="60" placeholder="${esc(placeholder)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="搜索${isZh ? '中文' : '英文'}书">
        <button class="btn btn-sun" type="submit">${icon('search', 18)} 找书</button>
      </form>
      <div class="shelf-hint-row">
        <p class="shelf-hint">页数、封面来自豆瓣读书，自动换算字数</p>
        <button class="link-btn" type="button" data-action="manual-book" data-lang="${lang}">${icon('plus', 15)} 手动添加</button>
      </div>
      <div class="search-results" id="book-results-${lang}">${renderSearchResults(lang)}</div>

      <div class="book-list">
        ${items.length ? items.map((b) => renderBookCard(b, flashId)).join('') : emptyHtml}
      </div>
    </section>`;
  }

  function renderReading() {
    const stats = readingStats();
    return `<div class="reading-view">
      <div class="page-head">
        <div>
          <p class="kicker">READING MAP</p>
          <h2 class="page-title">阅读藏宝图</h2>
          <p class="page-sub">${stats.year} 年 · 每读完一本，就点亮一颗星；字数按豆瓣读书的页数估算。</p>
        </div>
      </div>

      <section class="reading-stats" aria-label="今年阅读统计">
        <div class="stat-card">
          <span class="stat-icon" aria-hidden="true">${icon('book', 26)}</span>
          <div class="stat-content">
            <p class="stat-label">今年读完</p>
            <p class="stat-value">${stats.finishedCount}<small>本</small></p>
            <p class="stat-note">读完才算数，在读不算</p>
          </div>
        </div>
        <div class="stat-card is-sun">
          <span class="stat-icon" aria-hidden="true">${icon('star', 26, 'is-fill')}</span>
          <div class="stat-content">
            <p class="stat-label">今年累计阅读</p>
            <p class="stat-value">${formatWan(stats.finishedWords)}<small>万字</small></p>
            <p class="stat-note">只算读完的书 · 英文按词计</p>
          </div>
        </div>
        <div class="stat-card is-leaf">
          <span class="stat-icon" aria-hidden="true">${icon('leaf', 26)}</span>
          <div class="stat-content">
            <p class="stat-label">正在读</p>
            <p class="stat-value">${stats.readingCount}<small>本</small></p>
            <p class="stat-note">${stats.readingCount ? `合计约 ${formatWan(stats.readingWords)} 万字` : '读完就计入左边'}</p>
          </div>
        </div>
      </section>

      <div class="shelves">
        ${renderShelf('zh')}
        ${renderShelf('en')}
      </div>

      <div class="reading-note">
        ${icon('info', 22)}
        <div><strong>字数是怎么来的？</strong> 页数、封面来自豆瓣读书；字数 = 页数 × 每页字数估算（中文按字、英文按词，加入前可以在弹窗里改成准确字数）。只有读完的书才计入「今年读完」和「今年累计阅读」；豆瓣没收录或没联网时，可以手动添加。</div>
      </div>
    </div>`;
  }

  /* ------------------------------- 阅读交互 ------------------------------- */

  async function searchBooks(lang) {
    const s = ui.readingSearch[lang];
    const q = String(s.query || '').trim();
    if (!q) {
      const input = document.getElementById(`book-q-${lang}`);
      if (input) input.focus();
      return;
    }
    if (s.loading) return;
    s.loading = true;
    s.error = '';
    s.results = null;
    refreshSearchResults(lang);
    try {
      const data = await fetchJson(`/api/books/search?q=${encodeURIComponent(q)}`);
      s.results = Array.isArray(data.results) ? data.results : [];
    } catch (err) {
      s.error = err && err.message ? err.message : '搜索失败，请稍后再试或手动添加';
      s.results = null;
    } finally {
      s.loading = false;
      refreshSearchResults(lang);
    }
  }

  async function loadBookDetail(modalRef, lang, id) {
    try {
      const d = await fetchJson(`/api/books/detail?id=${encodeURIComponent(id)}`);
      if (ui.modal !== modalRef) return;
      const data = { ...modalRef.data, ...d };
      data.title = d.title || modalRef.data.title || '';
      data.author = d.author || modalRef.data.author || '';
      data.cover = d.cover || modalRef.data.cover || '';
      ui.modal = { ...modalRef, loading: false, error: '', data, detailLoaded: true };
      renderModal();
    } catch (err) {
      if (ui.modal !== modalRef) return;
      ui.modal = {
        ...modalRef,
        loading: false,
        error: `${(err && err.message) || '没能从豆瓣读到页数'}。可以手动填写页数，或改成「写准确字数」。`,
        detailLoaded: false,
      };
      renderModal();
    }
  }

  function pickBook(lang, id) {
    const s = ui.readingSearch[lang];
    const r = Array.isArray(s.results) ? s.results.find((x) => x.id === id) : null;
    if (!r) return;
    ui.lastFocused = document.activeElement;
    clearToasts();
    const modalRef = {
      type: 'book',
      lang,
      loading: true,
      error: '',
      manual: false,
      data: {
        title: r.title,
        author: r.author || '',
        cover: safeCover(r.cover),
        pages: null,
        source: '豆瓣读书',
        sourceUrl: `https://book.douban.com/subject/${r.id}/`,
        doubanId: String(r.id),
        sourceWords: null,
        year: r.year || '',
      },
    };
    ui.modal = modalRef;
    renderModal();
    loadBookDetail(modalRef, lang, r.id);
  }

  function openManualBookModal(lang) {
    ui.lastFocused = document.activeElement;
    clearToasts();
    ui.modal = {
      type: 'book',
      lang,
      loading: false,
      error: '',
      manual: true,
      data: { title: '', author: '', cover: '', pages: null, source: '手动添加', sourceUrl: '', doubanId: '', sourceWords: null },
    };
    renderModal();
  }

  function renderBookModal() {
    const m = ui.modal;
    const lang = m.lang;
    const langName = lang === 'zh' ? '中文' : '英文';
    const unit = lang === 'zh' ? '字' : '词';

    if (m.loading) {
      const title = esc((m.data && m.data.title) || '这本书');
      return `<div class="modal-overlay" id="modal-overlay">
        <div class="modal-card is-narrow" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">
          <button class="icon-ghost modal-x" type="button" data-close-modal aria-label="关闭">${icon('close', 22)}</button>
          <div class="modal-loading">
            <img class="modal-loading-art" src="/assets/buddy-face.svg" alt="">
            <h2 class="modal-title" id="modal-title">正在翻书页…</h2>
            <p class="modal-loading-text">去豆瓣读书找《${title}》的页数和封面，马上就好。</p>
            <span class="spinner" aria-hidden="true"></span>
          </div>
          <div class="modal-actions"><button class="btn btn-ghost" type="button" data-close-modal>先不看啦</button></div>
        </div>
      </div>`;
    }

    const d = m.data || {};
    const hasPages = Number(d.pages) > 0;
    const sourceWords = Number(d.sourceWords) > 0 ? Number(d.sourceWords) : null;
    const defaultMethod = m.manual || !hasPages || sourceWords ? 'exact' : 'estimate';
    const dens = DENSITY[lang];
    const defaultDensity = (dens.find((o) => o.def) || dens[dens.length - 1]).key;
    const exactDefault = sourceWords ? String(sourceWords / 10000) : '';
    const estimateHint = m.manual
      ? '知道页数就填上，用来估算字数'
      : hasPages
        ? '来自豆瓣读书，可改成你手上版本的页数'
        : '没读到页数，可直接填写准确字数';
    const sourceChip = m.manual ? '手动添加' : d.publisher || d.published ? `豆瓣读书 · ${[d.publisher, d.published].filter(Boolean).join(' ')}` : '页数来自豆瓣读书';
    const errorBanner = m.error
      ? `<div class="form-error" role="alert"><span>${esc(m.error)}</span>${d.doubanId ? `<button class="link-btn link-coral" type="button" data-action="retry-book-detail">再读一次</button>` : ''}</div>`
      : '';

    return `<div class="modal-overlay" id="modal-overlay">
      <div class="modal-card is-wide" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">
        <button class="icon-ghost modal-x" type="button" data-close-modal aria-label="关闭">${icon('close', 22)}</button>
        <div class="book-modal-head">
          ${coverMarkup({ cover: d.cover, title: d.title || '新书' }, 'book-modal-cover')}
          <div class="book-modal-headtext">
            <p class="modal-kicker">ADD TO SHELF</p>
            <h2 class="modal-title" id="modal-title">加入${langName}书架</h2>
            <p class="modal-sub">核对一下信息，再决定字数怎么算。</p>
            <span class="source-chip">${icon(m.manual ? 'edit' : 'book', 14)} ${esc(sourceChip)}</span>
          </div>
        </div>
        ${errorBanner}
        <form id="book-form" novalidate>
          <div class="field">
            <label for="book-title">书名</label>
            <input class="input" id="book-title" type="text" maxlength="60" value="${esc(d.title || '')}" placeholder="${lang === 'zh' ? '如：夏洛的网' : '如：Charlotte\'s Web'}" autocomplete="off" required>
          </div>
          <div class="field">
            <label for="book-author">作者 <span class="optional">（选填）</span></label>
            <input class="input" id="book-author" type="text" maxlength="60" value="${esc(d.author || '')}" placeholder="作者 / 译者" autocomplete="off">
          </div>
          <div class="field-row">
            <div class="field">
              <label for="book-pages">页数 <span class="optional" id="book-pages-optional">（估算用）</span></label>
              <input class="input" id="book-pages" type="number" inputmode="numeric" min="1" max="9999" step="1" value="${hasPages ? Math.round(Number(d.pages)) : ''}" placeholder="如 176">
              <p class="field-hint" id="book-pages-hint" data-estimate-hint="${esc(estimateHint)}">${esc(estimateHint)}</p>
            </div>
            <div class="field">
              <span class="field-label">阅读状态</span>
              <div class="seg" role="radiogroup" aria-label="阅读状态">
                <label><input type="radio" name="book-status" value="reading" checked><span>正在读</span></label>
                <label><input type="radio" name="book-status" value="finished"><span>已读完</span></label>
              </div>
              <p class="field-hint">读完才计入今年统计</p>
            </div>
          </div>

          <div class="field">
            <span class="field-label">字数怎么算？</span>
            <div class="seg" role="radiogroup" aria-label="字数计算方式">
              <label><input type="radio" name="book-method" value="estimate" ${defaultMethod === 'estimate' ? 'checked' : ''}><span>按页数估算</span></label>
              <label><input type="radio" name="book-method" value="exact" ${defaultMethod === 'exact' ? 'checked' : ''}><span>写准确字数</span></label>
            </div>
          </div>

          <div class="field" id="density-field">
            <span class="field-label">每页大概多少${unit}？</span>
            <div class="seg" role="radiogroup" aria-label="每页${unit}数估算档位">
              ${dens.map((o) => `<label><input type="radio" name="book-density" value="${o.key}" ${o.key === defaultDensity ? 'checked' : ''}><span>${esc(o.label)} · ${o.perPage}</span></label>`).join('')}
            </div>
            <p class="field-hint">单位：${unit}/页；拿不准就先用默认档位。</p>
          </div>

          <div class="estimate-box">
            <div class="estimate-main">
              <span class="estimate-label" id="estimate-label">${defaultMethod === 'exact' ? '准确字数' : '预计字数'}</span>
              <span class="estimate-value" id="estimate-value">—</span>
            </div>
            <p class="estimate-sub" id="estimate-sub"></p>
            <div id="exact-wrap" ${defaultMethod === 'exact' ? '' : 'hidden'}>
              <label class="field-label exact-label" for="book-exact">准确字数（万字）</label>
              <input class="input" id="book-exact" type="number" inputmode="decimal" min="0.01" step="0.01" value="${esc(exactDefault)}" placeholder="例如 8.8">
            </div>
          </div>

          <p class="form-error" id="book-form-error" hidden></p>
          <div class="modal-actions is-sticky">
            <button class="btn btn-ghost" type="button" data-close-modal>取消</button>
            <button class="btn btn-sun" type="submit">${icon('book', 20)} 放上书架</button>
          </div>
        </form>
      </div>
    </div>`;
  }

  function initBookModal() {
    const form = document.getElementById('book-form');
    if (!form || !ui.modal || ui.modal.type !== 'book') return;
    const lang = ui.modal.lang;
    const unit = lang === 'zh' ? '字' : '词';
    const dens = DENSITY[lang];
    const pagesEl = document.getElementById('book-pages');
    const exactEl = document.getElementById('book-exact');
    const densityField = document.getElementById('density-field');
    const exactWrap = document.getElementById('exact-wrap');
    const estLabel = document.getElementById('estimate-label');
    const estValue = document.getElementById('estimate-value');
    const estSub = document.getElementById('estimate-sub');
    const pagesHint = document.getElementById('book-pages-hint');

    const update = () => {
      const methodEl = form.querySelector('input[name="book-method"]:checked');
      const method = methodEl ? methodEl.value : 'estimate';
      const pages = parseInt(pagesEl.value, 10);
      const densityEl = form.querySelector('input[name="book-density"]:checked');
      const option = dens.find((o) => o.key === (densityEl && densityEl.value)) || dens.find((o) => o.def) || dens[dens.length - 1];

      densityField.hidden = method !== 'estimate';
      exactWrap.hidden = method !== 'exact';
      pagesHint.textContent = method === 'estimate' ? pagesHint.dataset.estimateHint || '' : '选填；填了会显示在书架卡片上。';

      if (method === 'estimate') {
        estLabel.textContent = '预计字数';
        if (Number.isFinite(pages) && pages > 0) {
          const total = pages * option.perPage;
          estValue.textContent = `≈ ${formatWan(total)} 万字`;
          estSub.textContent = `${pages} 页 × ${option.perPage} ${unit}/页 = ${total.toLocaleString('en-US')} ${unit}`;
        } else {
          estValue.textContent = '待填写页数';
          estSub.textContent = '填好页数就会自动估算；也可以改成「写准确字数」。';
        }
      } else {
        estLabel.textContent = '准确字数';
        const wan = parseFloat(exactEl.value);
        if (Number.isFinite(wan) && wan > 0) {
          const total = Math.round(wan * 10000);
          estValue.textContent = `= ${formatWan(total)} 万字`;
          estSub.textContent = `${total.toLocaleString('en-US')} ${unit}，按你填写的准确字数计入统计。`;
        } else {
          estValue.textContent = '待填写';
          estSub.textContent = '填上准确字数（单位：万字），例如 8.8 就是 88,000 字。';
        }
      }
    };

    form.addEventListener('change', update);
    form.addEventListener('input', update);
    update();
  }

  function handleBookSubmit(form) {
    const m = ui.modal;
    if (!m || m.type !== 'book') return;
    const lang = m.lang;
    const unit = lang === 'zh' ? '字' : '词';
    const errEl = document.getElementById('book-form-error');
    const showErr = (msg) => {
      if (!errEl) return;
      errEl.textContent = msg;
      errEl.hidden = false;
      if (errEl.scrollIntoView) errEl.scrollIntoView({ block: 'nearest' });
    };
    if (errEl) errEl.hidden = true;

    const title = form.querySelector('#book-title').value.trim().replace(/\s+/g, ' ');
    const author = form.querySelector('#book-author').value.trim().replace(/\s+/g, ' ');
    const pagesRaw = form.querySelector('#book-pages').value.trim();
    const pages = parseInt(pagesRaw, 10);
    const methodEl = form.querySelector('input[name="book-method"]:checked');
    const method = methodEl ? methodEl.value : 'estimate';
    const densityEl = form.querySelector('input[name="book-density"]:checked');
    const densityOpt =
      DENSITY[lang].find((o) => o.key === (densityEl && densityEl.value)) || DENSITY[lang].find((o) => o.def) || DENSITY[lang][DENSITY[lang].length - 1];
    const statusEl = form.querySelector('input[name="book-status"]:checked');
    const status = statusEl && statusEl.value === 'finished' ? 'finished' : 'reading';

    if (!title) return showErr('先写上书名吧。');
    if (title.length > 60) return showErr('书名太长啦，控制在 60 个字以内。');
    if (pagesRaw && (!/^\d+$/.test(pagesRaw) || !Number.isFinite(pages) || pages <= 0 || pages > 9999)) {
      return showErr('页数要填 1–9999 之间的整数。');
    }

    let wordCount = 0;
    let estimated = false;
    let densityLabel = '';
    let perPage = null;

    if (method === 'estimate') {
      if (!Number.isFinite(pages) || pages <= 0 || pages > 9999) {
        return showErr('按页数估算需要先填页数（1–9999）；不知道页数就选「写准确字数」。');
      }
      wordCount = pages * densityOpt.perPage;
      densityLabel = densityOpt.label;
      perPage = densityOpt.perPage;
      estimated = true;
    } else {
      const exactRaw = form.querySelector('#book-exact').value.trim();
      const wan = parseFloat(exactRaw);
      if (!Number.isFinite(wan) || wan <= 0) return showErr('请填写大于 0 的准确字数（单位：万字）。');
      if (wan > 10000) return showErr('这个字数有点太大啦，检查一下单位是不是「万字」。');
      wordCount = Math.round(wan * 10000);
      estimated = false;
    }

    const d = m.data || {};
    const now = new Date().toISOString();
    const book = normalizeBook({
      id: uid(),
      lang,
      title,
      author,
      pages: Number.isFinite(pages) && pages > 0 ? pages : null,
      wordCount,
      estimated,
      density: densityLabel,
      perPage,
      cover: d.cover,
      source: d.source || (m.manual ? '手动添加' : '豆瓣读书'),
      sourceUrl: d.sourceUrl || '',
      doubanId: d.doubanId || '',
      status,
      addedAt: now,
      finishedAt: status === 'finished' ? now : null,
    });

    state.books.unshift(book);
    saveState();
    closeModal(false);
    ui.flashBookId = book.id;
    ui.readingSearch[lang] = { query: '', loading: false, results: null, error: '' };
    render();

    const messages = [`《${book.title}》已放上${lang === 'zh' ? '中文' : '英文'}书架`];
    if (status === 'finished') {
      messages.push('读完啦！已计入今年阅读');
    } else {
      messages.push(`约 ${formatWan(book.wordCount)} 万字`);
    }
    showToast(messages.join('，'));
    if (status === 'finished') burstConfetti({ x: 0.5, y: 0.36 }, 34);
  }

  function finishBook(id) {
    const book = state.books.find((b) => b.id === id);
    if (!book || book.status === 'finished') return;
    const previous = { status: book.status, finishedAt: book.finishedAt };
    book.status = 'finished';
    book.finishedAt = new Date().toISOString();
    saveState();
    ui.flashBookId = id;
    render();
    const stats = readingStats();
    burstConfetti({ x: 0.5, y: 0.38 }, 34);
    showToast(`读完《${book.title}》啦！今年已读完 ${stats.finishedCount} 本`, {
      action: '撤销',
      onAction: () => {
        book.status = previous.status;
        book.finishedAt = previous.finishedAt || null;
        saveState();
        render();
      },
    });
  }

  function deleteBook(id) {
    const idx = state.books.findIndex((b) => b.id === id);
    if (idx < 0) return;
    const [book] = state.books.splice(idx, 1);
    saveState();
    render();
    showToast(`已从书架移除《${book.title}》`, {
      action: '撤销',
      onAction: () => {
        state.books.splice(Math.min(idx, state.books.length), 0, book);
        saveState();
        render();
      },
    });
  }

  /* =============================== 奖励存折 =============================== */

  function renderReward() {
    const summary = rewardSummary();
    const balance = summary.balance;
    const negative = balance < 0;
    const balanceText = negative ? `−${Math.abs(balance)}` : String(balance);
    const carryClass = summary.carry > 0 ? 'is-plus' : summary.carry < 0 ? 'is-minus' : '';
    const spentAbs = Math.abs(summary.spent);
    const goalSub = negative
      ? '现在欠着时间，先完成任务把时间赚回来，别担心。'
      : balance === 0
        ? '现在还没有游戏时间，完成今天的任务就能攒下新的。'
        : '这是现在可以玩的游戏时间；本周没用完的，会在下周一自动滚入下一周。';

    const spendHint = negative
      ? `现在欠着 ${Math.abs(balance)} 分钟，先赚回来再使用吧。`
      : balance === 0
        ? '现在没有可用的游戏时间，先去完成任务吧。'
        : `现在有 ${balance} 分钟可以使用。`;

    // 时间记录按周分组，最新在前
    const sorted = state.ledger.slice().sort((a, b) => new Date(b.at) - new Date(a.at));
    const wkNow = weekKeyOf(new Date());
    const wkPrev = weekKeyFromDateKey(dateKeyPlusDays(wkNow, -7));
    const groups = new Map();
    for (const entry of sorted) {
      const key = weekKeyOf(new Date(entry.at));
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(entry);
    }

    const entryTime = (iso) => {
      const d = new Date(iso);
      const hhmm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
      if (todayKey(d) === todayKey()) return `今天 ${hhmm}`;
      return `${d.getMonth() + 1}月${d.getDate()}日 ${hhmm}`;
    };

    const ledgerIcon = (entry) => {
      let name = 'gem';
      if (entry.category === 'task') name = 'check';
      else if (entry.category === 'allcorrect') name = entry.kind === 'dictation' ? 'edit' : 'bolt';
      else if (entry.category === 'exam') name = 'star';
      else if (entry.category === 'spend') name = 'clock';
      let cls = '';
      if (entry.category === 'spend') cls = ' is-spend';
      else if (entry.category === 'exam' || entry.category === 'allcorrect') cls = ' is-exam';
      if (entry.delta < 0) cls = ' is-minus';
      return `<span class="ledger-icon${cls}" aria-hidden="true">${icon(name, 20, entry.category === 'exam' || entry.category === 'allcorrect' ? 'is-fill' : '')}</span>`;
    };

    const groupsHtml = Array.from(groups.entries())
      .sort((a, b) => (a[0] < b[0] ? 1 : -1))
      .map(([key, entries]) => {
        const subtotal = entries.reduce((sum, e) => sum + e.delta, 0);
        const title = key === wkNow ? '本周' : key === wkPrev ? '上周' : `${weekRangeText(key)} 那周`;
        const range = key === wkNow || key === wkPrev ? ` · ${weekRangeText(key)}` : '';
        const rows = entries
          .map((e) => {
            const locked = !!e.taskId;
            const minus = e.delta < 0;
            return `<div class="ledger-item">
              ${ledgerIcon(e)}
              <div class="ledger-info">
                <p class="ledger-reason">${esc(e.reason)}</p>
                <span class="ledger-time">${entryTime(e.at)}</span>
              </div>
              <span class="ledger-delta${minus ? ' is-minus' : ''}">${fmtDelta(e.delta)}</span>
              ${locked ? '<span class="ledger-locked">作业里撤销</span>' : `<button class="ledger-undo" type="button" data-action="undo-entry" data-id="${e.id}">撤销</button>`}
            </div>`;
          })
          .join('');
        return `<div class="ledger-group">
          <div class="ledger-group-head"><span>${title}<small>${range}</small></span><small>小计 ${subtotal > 0 ? '+' : subtotal < 0 ? '−' : ''}${Math.abs(subtotal)} 分钟</small></div>
          ${rows}
        </div>`;
      })
      .join('');

    return `<div class="reward-view">
      <div class="page-head">
        <div>
          <p class="kicker">TIME VAULT</p>
          <h2 class="page-title">游戏时间存折</h2>
          <p class="page-sub">完成冒险赚时间，用掉的时间记在这里；本周剩下的，下周一自动滚入下一周。</p>
        </div>
      </div>

      <section class="card vault-card" aria-label="游戏时间余额">
        <div class="vault-main">
          ${rupeeSvg(68)}
          <div class="vault-main-text">
            <p class="vault-label">现在可以玩</p>
            <div class="vault-number-row">
              <span class="vault-number${negative ? ' is-negative' : ''}" id="vault-number">${balanceText}</span>
              <span class="vault-unit">${negative ? '分钟（欠着）' : '分钟'}</span>
            </div>
            <p class="vault-sub">${goalSub}</p>
          </div>
        </div>
        <div class="vault-breakdown">
          <div class="bd-row"><span class="bd-label">上周结余</span><span class="bd-num ${carryClass}">${fmtSigned(summary.carry)} 分钟</span></div>
          <div class="bd-row"><span class="bd-label">本周赚到</span><span class="bd-num is-plus">+${summary.earned} 分钟</span></div>
          <div class="bd-row"><span class="bd-label">本周已用</span><span class="bd-num ${spentAbs > 0 ? 'is-minus' : ''}">−${spentAbs} 分钟</span></div>
          <div class="bd-row is-total"><span class="bd-label">本周剩余</span><span class="bd-num">${balanceText} 分钟</span></div>
          <p class="vault-next">${icon('refresh', 14)} 每周一自动开启新一周，上面这些剩余会原封不动滚入下周。</p>
        </div>
      </section>

      <div class="reward-grid">
        <section class="card earn-card" aria-labelledby="earn-title">
          <span class="tape" aria-hidden="true"></span>
          <div class="card-head">
            <div class="card-head-left">
              <span class="title-doodle" aria-hidden="true">${icon('star', 22, 'is-fill')}</span>
              <div>
                <p class="kicker">EARN</p>
                <h2 class="card-title" id="earn-title">赚游戏时间</h2>
              </div>
            </div>
          </div>
          <div class="earn-buttons">
            <button class="earn-btn" type="button" data-action="quick-reward" data-kind="oral">
              <span class="earn-left"><span class="earn-icon" aria-hidden="true">${icon('bolt', 21)}</span><span><span class="earn-title">口算全对</span><span class="earn-sub">学校口算一次全对</span></span></span>
              <span class="earn-value">+${ALL_CORRECT_MINUTES} 分钟</span>
            </button>
            <button class="earn-btn" type="button" data-action="quick-reward" data-kind="dictation">
              <span class="earn-left"><span class="earn-icon" aria-hidden="true">${icon('edit', 21)}</span><span><span class="earn-title">默写全对</span><span class="earn-sub">学校默写一次全对</span></span></span>
              <span class="earn-value">+${ALL_CORRECT_MINUTES} 分钟</span>
            </button>
            <button class="earn-btn is-white" type="button" data-action="open-exam">
              <span class="earn-left"><span class="earn-icon" aria-hidden="true">${icon('star', 21)}</span><span><span class="earn-title">登记考试成绩</span><span class="earn-sub">95 分及以上 +10，低于 95 分 −5</span></span></span>
              <span class="earn-value is-exam"><b>≥95 +10</b><i>&lt;95 −5</i></span>
            </button>
          </div>
          <p class="card-footnote">完成作业的 +1 分钟会在「今日作业」里自动入账。口算和默写点一下就会记录，点错了可以在下面的记录里撤销。</p>
        </section>

        <section class="card spend-card" aria-labelledby="spend-title">
          <span class="tape tape-green tape-right" aria-hidden="true"></span>
          <div class="card-head">
            <div class="card-head-left">
              <span class="title-doodle" aria-hidden="true">${icon('clock', 22)}</span>
              <div>
                <p class="kicker">SPEND</p>
                <h2 class="card-title" id="spend-title">使用游戏时间</h2>
              </div>
            </div>
          </div>
          <div class="spend-row">
            <div class="spend-input-wrap">
              <input class="input" id="spend-input" type="number" inputmode="numeric" min="1" max="600" step="1" placeholder="0" autocomplete="off" aria-label="要使用的游戏时间，单位分钟">
              <span class="spend-unit">分钟</span>
            </div>
          </div>
          <div class="quick-chips" role="group" aria-label="快捷选择分钟数">
            ${[5, 10, 15, 20, 30].map((n) => `<button class="chip" type="button" data-action="spend-chip" data-minutes="${n}">${n} 分钟</button>`).join('')}
          </div>
          <input class="input spend-note" id="spend-note" type="text" maxlength="30" placeholder="用途（可不填），如：看动画 / 玩游戏" autocomplete="off" aria-label="游戏时间用途（可不填）">
          <p class="spend-msg" id="spend-msg" role="status">${esc(spendHint)}</p>
          <button class="btn btn-leaf btn-spend" type="button" data-action="spend-minutes">${icon('clock', 20)} 花掉这些时间</button>
          <p class="card-footnote">花掉的时间会从余额里扣掉；如果撤销了某笔奖励，余额也会跟着变回去。</p>
        </section>
      </div>

      <section class="card ledger-card" aria-labelledby="ledger-title">
        <div class="card-head">
          <div class="card-head-left">
            <span class="title-doodle" aria-hidden="true">${icon('book', 22)}</span>
            <h2 class="card-title" id="ledger-title">时间记录</h2>
            ${state.ledger.length ? `<span class="pill pill-soft">共 ${state.ledger.length} 条</span>` : ''}
          </div>
        </div>
        <div class="ledger-list">
          ${state.ledger.length ? groupsHtml : '<div class="ledger-empty">还没有时间记录。完成第一项作业，或者记一次口算全对，第一颗时间宝石就会出现在这里。</div>'}
        </div>
      </section>
    </div>`;
  }

  /* ------------------------------- 奖励交互 ------------------------------- */

  function quickReward(kind) {
    const label = kind === 'dictation' ? '默写全对' : '口算全对';
    const entry = addEntry({ delta: ALL_CORRECT_MINUTES, category: 'allcorrect', kind: kind === 'dictation' ? 'dictation' : 'oral', reason: label });
    saveState();
    ui.pulseHud = true;
    render();
    burstConfetti({ x: 0.38, y: 0.46 }, 26);
    showToast(`${label}，+${ALL_CORRECT_MINUTES} 分钟游戏时间！`, {
      action: '撤销',
      onAction: () => {
        removeEntryById(entry.id);
        saveState();
        ui.pulseHud = true;
        render();
      },
    });
  }

  function updateExamPreview() {
    const scoreEl = document.getElementById('exam-score');
    const preview = document.getElementById('exam-preview');
    const valueEl = document.getElementById('exam-preview-value');
    const textEl = document.getElementById('exam-preview-text');
    if (!scoreEl || !preview || !valueEl || !textEl) return;
    const raw = scoreEl.value.trim();
    const score = Number(raw);
    if (raw === '' || !Number.isFinite(score) || score < 0 || score > 100) {
      preview.classList.remove('is-minus');
      textEl.textContent = '输入分数，看看能得多少分钟';
      valueEl.textContent = '—';
      return;
    }
    if (score >= 95) {
      preview.classList.remove('is-minus');
      textEl.textContent = '考得真棒！奖励 10 分钟游戏时间';
      valueEl.textContent = '+10 分钟';
    } else {
      preview.classList.add('is-minus');
      textEl.textContent = '别灰心，扣 5 分钟，下次继续加油';
      valueEl.textContent = '−5 分钟';
    }
  }

  function initExamModal() {
    ['exam-score', 'exam-name'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', updateExamPreview);
    });
    updateExamPreview();
  }

  function handleExamSubmit(form) {
    const nameEl = document.getElementById('exam-name');
    const scoreEl = document.getElementById('exam-score');
    const errEl = document.getElementById('exam-error');
    const scoreRaw = scoreEl.value.trim();
    const score = Number(scoreRaw);
    const showErr = (msg) => {
      errEl.textContent = msg;
      errEl.hidden = false;
      scoreEl.focus();
    };
    errEl.hidden = true;
    if (scoreRaw === '' || !Number.isFinite(score)) return showErr('先填一个分数吧，比如 98 或 92。');
    if (score < 0 || score > 100) return showErr('分数要在 0 到 100 之间哦。');
    const examName = nameEl.value.trim().replace(/\s+/g, ' ').slice(0, 20);
    const scoreText = String(Math.round(score * 10) / 10);
    const delta = score >= 95 ? 10 : -5;
    const reason = examName ? `考试 ${scoreText} 分 · ${examName}` : `考试 ${scoreText} 分`;
    const entry = addEntry({ delta, category: 'exam', reason, meta: { examName, score } });
    saveState();
    ui.pulseHud = true;
    closeModal(false);
    render();
    if (delta > 0) {
      burstConfetti({ x: 0.5, y: 0.42 }, 32);
      showToast(`考了 ${scoreText} 分，真棒！+10 分钟游戏时间`, {
        action: '撤销',
        onAction: () => {
          removeEntryById(entry.id);
          saveState();
          ui.pulseHud = true;
          render();
        },
      });
    } else {
      showToast(`考了 ${scoreText} 分，扣 5 分钟，下次继续加油`, {
        action: '撤销',
        onAction: () => {
          removeEntryById(entry.id);
          saveState();
          ui.pulseHud = true;
          render();
        },
      });
    }
  }

  function setSpendMessage(text, type) {
    const msg = document.getElementById('spend-msg');
    if (!msg) return;
    msg.textContent = text;
    msg.classList.toggle('is-error', type === 'error');
    msg.classList.toggle('is-ok', type === 'ok');
  }

  function defaultSpendHint() {
    const balance = rewardSummary().balance;
    if (balance < 0) return `现在欠着 ${Math.abs(balance)} 分钟，先赚回来再使用吧。`;
    if (balance === 0) return '现在没有可用的游戏时间，先去完成任务吧。';
    return `现在有 ${balance} 分钟可以使用。`;
  }

  function syncSpendChips(value) {
    document.querySelectorAll('.chip[data-action="spend-chip"]').forEach((chip) => {
      chip.classList.toggle('is-active', chip.dataset.minutes === String(value));
    });
  }

  function handleSpendInput() {
    const input = document.getElementById('spend-input');
    if (!input) return;
    input.classList.remove('is-shake');
    syncSpendChips(input.value.trim());
    setSpendMessage(defaultSpendHint(), '');
  }

  function spendMinutes() {
    const input = document.getElementById('spend-input');
    const noteEl = document.getElementById('spend-note');
    if (!input) return;
    const raw = input.value.trim();
    const amount = Number(raw);
    const fail = (msg) => {
      setSpendMessage(msg, 'error');
      input.classList.remove('is-shake');
      void input.offsetWidth;
      input.classList.add('is-shake');
      input.focus();
    };
    if (raw === '' || !Number.isInteger(amount) || amount <= 0) {
      return fail('请输入大于 0 的整数分钟，比如 10。');
    }
    if (amount > 600) return fail('一次最多使用 600 分钟，检查一下是不是多写了一个 0？');
    const balance = rewardSummary().balance;
    if (balance <= 0) {
      return fail(balance < 0 ? `现在欠着 ${Math.abs(balance)} 分钟，还不能使用哦，先去赚时间吧。` : '现在没有可用的游戏时间，先去完成任务吧。');
    }
    if (amount > balance) {
      return fail(`游戏时间不够，还差 ${amount - balance} 分钟。`);
    }
    const note = (noteEl ? noteEl.value : '').trim().replace(/\s+/g, ' ').slice(0, 30);
    const reason = note ? `使用游戏时间 · ${note}` : '使用游戏时间';
    const entry = addEntry({ delta: -amount, category: 'spend', reason });
    saveState();
    ui.pulseHud = true;
    render();
    showToast(`已使用 ${amount} 分钟，还剩 ${balance - amount} 分钟`, {
      action: '撤销',
      onAction: () => {
        removeEntryById(entry.id);
        saveState();
        ui.pulseHud = true;
        render();
      },
    });
  }

  function undoEntry(id) {
    const removed = removeEntryById(id);
    if (!removed) return;
    saveState();
    ui.pulseHud = true;
    render();
    showToast('已撤销这笔记录', {
      action: '再记回来',
      onAction: () => {
        if (!state.ledger.some((e) => e.id === removed.id)) state.ledger.push(removed);
        saveState();
        ui.pulseHud = true;
        render();
      },
    });
  }

  /* =============================== 弹窗 =============================== */

  function closeModal(restoreFocus = true) {
    const prev = ui.lastFocused;
    const wasBonus = !!(ui.modal && ui.modal.type === 'bonus');
    ui.modal = null;
    renderModal();
    if (restoreFocus && prev && prev.isConnected) {
      try {
        prev.focus({ preventScroll: true });
      } catch (err) {
        /* ignore */
      }
    }
    // 勾选口算 / 默写时会先问「全对了吗」，回答完或关掉后再把完成作业抽到的卡亮出来
    if (wasBonus) queueAutoDraw(240);
  }

  function openExamModal() {
    ui.lastFocused = document.activeElement;
    clearToasts();
    ui.modal = { type: 'exam' };
    renderModal();
  }

  function openWordEditModal(id) {
    const w = state.words.find((x) => x.id === id);
    if (!w) return;
    ui.lastFocused = document.activeElement;
    clearToasts();
    ui.modal = {
      type: 'word-edit',
      id: w.id,
      word: w.word,
      phoneticUK: w.phoneticUK,
      zhText: w.zh.join('\n'),
      enText: w.enLines.join('\n'),
    };
    renderModal();
  }

  function openSettingsModal() {
    ui.lastFocused = document.activeElement;
    clearToasts();
    ui.modal = { type: 'settings' };
    renderModal();
  }

  function openConfirm(config) {
    ui.lastFocused = document.activeElement;
    clearToasts();
    ui.modal = { type: 'confirm', ...config };
    renderModal();
  }

  function renderModal() {
    const root = document.getElementById('modal-root');
    if (!root) return;
    const m = ui.modal;
    if (!m) {
      root.innerHTML = '';
      document.body.classList.remove('modal-open');
      return;
    }

    let html = '';
    if (m.type === 'bonus') html = renderBonusModal(m);
    else if (m.type === 'exam') html = renderExamModal();
    else if (m.type === 'book') html = renderBookModal();
    else if (m.type === 'word-edit') html = renderWordEditModal(m);
    else if (m.type === 'memo') html = renderMemoModal(m);
    else if (m.type === 'card') html = renderCardModal(m);
    else if (m.type === 'settings') html = renderSettingsModal();
    else if (m.type === 'confirm') html = renderConfirmModal(m);

    root.innerHTML = html;
    document.body.classList.add('modal-open');
    afterModalRender();
  }

  function afterModalRender() {
    const m = ui.modal;
    if (!m) return;
    if (m.type === 'book' && !m.loading) initBookModal();
    if (m.type === 'exam') initExamModal();
    const card = document.querySelector('#modal-root .modal-card');
    if (card) {
      setTimeout(() => {
        if (card.isConnected) {
          try {
            card.focus({ preventScroll: true });
          } catch (err) {
            /* ignore */
          }
        }
      }, 40);
    }
  }

  function modalCloseButton() {
    return `<button class="icon-ghost modal-x" type="button" data-close-modal aria-label="关闭">${icon('close', 22)}</button>`;
  }

  function renderBonusModal(m) {
    const task = state.homework.tasks.find((t) => t.id === m.taskId);
    const label = task && task.bonusKind === 'dictation' ? '默写' : '口算';
    return `<div class="modal-overlay" id="modal-overlay">
      <div class="modal-card bonus-card" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">
        ${modalCloseButton()}
        <img class="bonus-art" src="/assets/buddy-face.svg" alt="">
        <p class="modal-kicker">ALL CORRECT?</p>
        <h2 class="bonus-title" id="modal-title">${label}全对了吗？</h2>
        <p class="bonus-sub">全对的话，<span class="bonus-highlight">再奖励 ${ALL_CORRECT_MINUTES} 分钟</span>游戏时间！<br>如果检查出小错误也没关系，下次再来领。</p>
        <div class="bonus-actions">
          <button class="btn btn-sun btn-lg btn-block" type="button" data-action="bonus-confirm" data-id="${esc(m.taskId)}">${icon('star', 22, 'is-fill')} 全对！再领 +${ALL_CORRECT_MINUTES} 分钟</button>
          <button class="btn btn-ghost btn-block" type="button" data-close-modal>这次没有全对，先不加</button>
        </div>
      </div>
    </div>`;
  }

  function renderExamModal() {
    return `<div class="modal-overlay" id="modal-overlay">
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">
        ${modalCloseButton()}
        <p class="modal-kicker">EXAM REPORT</p>
        <h2 class="modal-title" id="modal-title">登记考试成绩</h2>
        <p class="modal-sub">95 分及以上奖励 10 分钟；低于 95 分扣 5 分钟。分数填一次就会自动算好。</p>
        <div class="exam-rule">
          <span class="pill pill-leaf">≥ 95 分 +10 分钟</span>
          <span class="pill pill-coral">&lt; 95 分 −5 分钟</span>
        </div>
        <form id="exam-form" novalidate>
          <div class="field">
            <label for="exam-name">考试名称 <span class="optional">（选填）</span></label>
            <input class="input" id="exam-name" type="text" maxlength="20" placeholder="如：数学单元测验" autocomplete="off">
          </div>
          <div class="field">
            <label for="exam-score">考了多少分？</label>
            <input class="input big-score-input" id="exam-score" type="number" inputmode="decimal" min="0" max="100" step="0.5" placeholder="0 – 100" autocomplete="off">
          </div>
          <div class="exam-preview" id="exam-preview">
            <span id="exam-preview-text">输入分数，看看能得多少分钟</span>
            <strong id="exam-preview-value">—</strong>
          </div>
          <p class="form-error" id="exam-error" hidden></p>
          <div class="modal-actions">
            <button class="btn btn-ghost" type="button" data-close-modal>取消</button>
            <button class="btn btn-sun" type="submit">${icon('gem', 19, 'is-fill')} 记入存折</button>
          </div>
        </form>
      </div>
    </div>`;
  }

  function renderWordEditModal(m) {
    return `<div class="modal-overlay" id="modal-overlay">
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">
        ${modalCloseButton()}
        <p class="modal-kicker">EDIT WORD CARD</p>
        <h2 class="modal-title" id="modal-title">修改单词卡</h2>
        <p class="modal-sub">自动查到的释义不合适时，可以在这里改成更适合自己的说法。</p>
        <form id="word-edit-form" novalidate>
          <div class="field-row">
            <div class="field">
              <label for="edit-word">单词</label>
              <input class="input" id="edit-word" type="text" maxlength="40" value="${esc(m.word)}" autocomplete="off" autocapitalize="off" spellcheck="false">
            </div>
            <div class="field">
              <label for="edit-phonetic">英音音标</label>
              <input class="input" id="edit-phonetic" type="text" maxlength="60" value="${esc(m.phoneticUK)}" placeholder="不用写斜杠，如 ˈæpl" autocomplete="off">
            </div>
          </div>
          <div class="field">
            <label for="edit-zh">中文释义 <span class="optional">（每行一条）</span></label>
            <textarea class="textarea" id="edit-zh" rows="3" placeholder="如：n. 苹果；苹果树">${esc(m.zhText)}</textarea>
          </div>
          <div class="field">
            <label for="edit-en">英英释义 <span class="optional">（每行一条，行首 [noun] 会显示成词性标签）</span></label>
            <textarea class="textarea" id="edit-en" rows="4" placeholder="如：[noun] A round fruit with red or green skin.">${esc(m.enText)}</textarea>
          </div>
          <p class="form-error" id="modal-error" hidden></p>
          <div class="modal-actions">
            <button class="btn btn-ghost" type="button" data-close-modal>取消</button>
            <button class="btn btn-sun" type="submit">${icon('check', 20)} 保存修改</button>
          </div>
        </form>
      </div>
    </div>`;
  }

  function renderSettingsModal() {
    return `<div class="modal-overlay" id="modal-overlay">
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">
        ${modalCloseButton()}
        <p class="modal-kicker">SAVE ROOM</p>
        <h2 class="modal-title" id="modal-title">存档与设置</h2>
        <p class="modal-sub">记录只保存在这台设备的浏览器里，不会上传到服务器。</p>

        <div class="settings-block">
          <h3 class="settings-block-title">小勇者的名字</h3>
          <form class="name-form" id="name-form" novalidate>
            <input class="input" id="name-input" type="text" maxlength="10" value="${esc(state.name)}" autocomplete="off" aria-label="小勇者的名字">
            <button class="btn btn-sun btn-sm" type="submit">保存</button>
          </form>
          <p class="form-hint" id="name-hint" role="status">最多 10 个字，会显示在标题和问候语里。</p>
        </div>

        <div class="settings-block">
          <h3 class="settings-block-title">存档备份</h3>
          <p class="settings-desc">换设备、清理浏览器数据或很久不用之前，先导出一份存档。导出的文件会存到 iPad 的「文件」里；换设备时再导入就行。</p>
          <div class="settings-actions">
            <button class="btn btn-sun btn-sm" type="button" data-action="export-data">${icon('download', 18)} 导出存档</button>
            <button class="btn btn-white btn-sm" type="button" data-action="import-data">${icon('upload', 18)} 导入存档</button>
          </div>
          <p class="settings-note">提示：无痕浏览模式下，关闭标签页后记录会丢失；把本页「添加到主屏幕」，用起来更像一个 App，存档也更稳。</p>
        </div>

        <div class="settings-block">
          <h3 class="settings-block-title">联网与隐私</h3>
          <p class="settings-note" style="margin-top:0">查单词、听英音和查豆瓣图书时需要联网；今日作业（含历史回看和未来几天的安排）、单词图鉴、书架、游戏时间存折、每周备忘录和勇气卡册都在本机保存。词典与豆瓣偶尔连不上时，可以重试或手动填写。勇气卡册里的卡片和彩虹屁是内置的手绘内容，不联网也能收集。</p>
        </div>

        <div class="settings-danger">
          <button class="link-btn link-coral" type="button" data-action="open-clear-data">清空所有存档…</button>
        </div>
      </div>
    </div>`;
  }

  function renderConfirmModal(m) {
    return `<div class="modal-overlay" id="modal-overlay">
      <div class="modal-card confirm-card" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">
        ${modalCloseButton()}
        <p class="modal-kicker">${m.danger ? 'PLEASE CONFIRM' : 'CONFIRM'}</p>
        <h2 class="modal-title" id="modal-title">${esc(m.title)}</h2>
        <p class="confirm-message">${esc(m.message || '')}</p>
        <form id="confirm-form">
          <div class="modal-actions">
            <button class="btn btn-ghost" type="button" data-close-modal>${esc(m.cancelLabel || '取消')}</button>
            <button class="btn ${m.danger ? 'btn-coral' : 'btn-sun'}" type="submit">${esc(m.confirmLabel || '确定')}</button>
          </div>
        </form>
      </div>
    </div>`;
  }

  function handleConfirmSubmit() {
    const m = ui.modal;
    if (!m || m.type !== 'confirm') return;
    const fn = m.onConfirm;
    ui.modal = null;
    renderModal();
    if (typeof fn === 'function') fn();
  }

  /* ------------------------------- 存档导入导出 ------------------------------- */

  function exportData() {
    const payload = { ...state, app: 'adventure-log', exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `冒险手账-${state.name}-${todayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast('存档已导出，去「文件」App 里找找吧');
  }

  function handleImportFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result));
        const parsed = normalizeState(raw, true);
        const taskCount = parsed.homework.tasks.length;
        const cardCount = Object.keys(parsed.cards.items).length;
        const logDays = Object.keys(parsed.homeworkLog || {}).length;
        const planDays = Object.keys(parsed.homeworkPlan || {}).length;
        const dayBits = [];
        if (logDays) dayBits.push(`${logDays} 天回看记录`);
        if (planDays) dayBits.push(`${planDays} 天提前安排`);
        const dayText = dayBits.length ? `、${dayBits.join('、')}` : '';
        openConfirm({
          title: '导入这份存档？',
          message: `读取到 ${taskCount} 项今日任务${dayText}、${parsed.words.length} 个单词、${parsed.books.length} 本书、${parsed.ledger.length} 条时间记录、${parsed.memos.length} 条每周备忘和 ${cardCount} 张卡片。\n导入后会覆盖这台设备上现在的存档。`,
          confirmLabel: '导入并覆盖',
          danger: false,
          onConfirm: () => {
            state = parsed;
            ui.newTaskKind = '';
            ui.wordDraft = '';
            ui.wordError = '';
            ui.wordLoading = false;
            ui.pendingDrawSource = null;
            ui.viewDate = null;
            resetTimerFully();
            if (autoDrawTimer) {
              clearTimeout(autoDrawTimer);
              autoDrawTimer = null;
            }
            ui.readingSearch = {
              zh: { query: '', loading: false, results: null, error: '' },
              en: { query: '', loading: false, results: null, error: '' },
            };
            stopAudio();
            ensureToday(false);
            saveState();
            ui.modal = null;
            renderModal();
            render();
            showToast('存档已导入，继续冒险吧！');
          },
        });
      } catch (err) {
        showToast('这个文件读不出来，请选择本手账导出的 JSON 存档。', { type: 'error', duration: 4500 });
      }
    };
    reader.onerror = () => showToast('文件读取失败，请再试一次。', { type: 'error' });
    reader.readAsText(file);
  }

  function clearAllData() {
    stopAudio();
    const fresh = defaultState();
    state = fresh;
    ui.tab = 'home';
    ui.newTaskKind = '';
    ui.wordDraft = '';
    ui.wordError = '';
    ui.wordLoading = false;
    ui.flashWordId = null;
    ui.flashTaskId = null;
    ui.flashBookId = null;
    ui.playingWordId = null;
    ui.pulseHud = false;
    ui.pendingDrawSource = null;
    ui.viewDate = null;
    resetTimerFully();
    if (autoDrawTimer) {
      clearTimeout(autoDrawTimer);
      autoDrawTimer = null;
    }
    ui.readingSearch = {
      zh: { query: '', loading: false, results: null, error: '' },
      en: { query: '', loading: false, results: null, error: '' },
    };
    try {
      history.replaceState(null, '', '#home');
    } catch (err) {
      /* ignore */
    }
    saveState();
    ui.modal = null;
    renderModal();
    render();
    showToast('存档已清空，今天重新出发！');
  }

  /* =============================== 事件处理 =============================== */

  function handleAction(target) {
    const action = target.dataset.action;
    const id = target.dataset.id;
    const lang = target.dataset.lang;
    const taskId = target.dataset.id;

    switch (action) {
      case 'go-reward':
        switchTab('reward');
        break;
      case 'open-settings':
        openSettingsModal();
        break;
      case 'day-prev':
        shiftViewDay(-1);
        break;
      case 'day-next':
        shiftViewDay(1);
        break;
      case 'day-pick':
        if (target.dataset.date) setViewDate(target.dataset.date);
        break;
      case 'day-today':
        if (ui.viewDate) {
          setViewDate(todayKey());
          showToast('回到今天啦');
        }
        break;
      case 'timer-toggle':
        timerToggle();
        break;
      case 'timer-reset':
        timerReset();
        break;
      case 'toggle-task':
        toggleTask(id);
        break;
      case 'award-bonus':
        openBonusModal(taskId);
        break;
      case 'bonus-confirm':
        confirmBonus(taskId);
        break;
      case 'delete-task':
        deleteTask(id);
        break;
      case 'pick-kind': {
        const kind = target.dataset.kind || '';
        ui.newTaskKind = kind;
        document.querySelectorAll('.kind-opt').forEach((btn) => {
          const active = (btn.dataset.kind || '') === kind;
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-checked', active ? 'true' : 'false');
        });
        break;
      }
      case 'restore-presets':
        restorePresets();
        break;
      case 'speak-word':
        playWord(id);
        break;
      case 'retry-word':
        lookupAndAddWord(ui.wordDraft);
        break;
      case 'edit-word':
        openWordEditModal(id);
        break;
      case 'delete-word':
        if (ui.modal && ui.modal.type === 'word-edit' && ui.modal.id === id) closeModal(false);
        deleteWord(id);
        break;
      case 'manual-book':
        if (lang === 'zh' || lang === 'en') openManualBookModal(lang);
        break;
      case 'retry-book-search':
        if (lang === 'zh' || lang === 'en') searchBooks(lang);
        break;
      case 'pick-book':
        if (lang === 'zh' || lang === 'en') pickBook(lang, id);
        break;
      case 'retry-book-detail': {
        const m = ui.modal;
        if (m && m.type === 'book' && m.data && m.data.doubanId) {
          const modalRef = { ...m, loading: true, error: '' };
          ui.modal = modalRef;
          renderModal();
          loadBookDetail(modalRef, modalRef.lang, modalRef.data.doubanId);
        }
        break;
      }
      case 'finish-book':
        finishBook(id);
        break;
      case 'delete-book':
        deleteBook(id);
        break;
      case 'quick-reward':
        quickReward(target.dataset.kind);
        break;
      case 'open-exam':
        openExamModal();
        break;
      case 'spend-chip': {
        const input = document.getElementById('spend-input');
        if (!input) break;
        input.value = target.dataset.minutes || '';
        syncSpendChips(input.value);
        input.classList.remove('is-shake');
        setSpendMessage(defaultSpendHint(), '');
        break;
      }
      case 'spend-minutes':
        spendMinutes();
        break;
      case 'undo-entry':
        undoEntry(id);
        break;
      case 'go-memo':
        switchTab('memo');
        break;
      case 'go-home':
        switchTab('home');
        break;
      case 'draw-card':
        openNextDraw();
        break;
      case 'draw-next':
        handleDrawNext();
        break;
      case 'view-card':
        openCardView(id);
        break;
      case 'go-cards':
        if (ui.modal) {
          ui.modal = null;
          renderModal();
        }
        if (ui.tab === 'cards') render();
        else switchTab('cards');
        break;
      case 'add-memo':
        openMemoModal(null);
        break;
      case 'edit-memo':
        openMemoModal(id);
        break;
      case 'delete-memo':
        deleteMemo(id);
        break;
      case 'restore-memos':
        restorePresetMemos();
        break;
      case 'pick-memo-day': {
        const day = Number(target.dataset.day);
        if (!(day >= 1 && day <= 7)) break;
        const hidden = document.getElementById('memo-day');
        if (hidden) hidden.value = String(day);
        document.querySelectorAll('.day-opt').forEach((btn) => {
          const active = Number(btn.dataset.day) === day;
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-checked', active ? 'true' : 'false');
        });
        const err = document.getElementById('modal-error');
        if (err) err.hidden = true;
        break;
      }
      case 'export-data':
        exportData();
        break;
      case 'import-data': {
        const fileInput = document.getElementById('import-file');
        if (fileInput) {
          fileInput.value = '';
          fileInput.click();
        }
        break;
      }
      case 'open-clear-data':
        openConfirm({
          title: '清空所有存档？',
          message: '今日任务、历史回看、未来几天的安排、单词图鉴、书架、游戏时间存折、每周备忘录和勇气卡册都会被清空，而且无法恢复。\n如果只是换设备，建议先点「导出存档」备份；确定要清空吗？',
          confirmLabel: '确认清空',
          cancelLabel: '先不清空',
          danger: true,
          onConfirm: clearAllData,
        });
        break;
      default:
        break;
    }
  }

  function onDocumentClick(event) {
    // 点击遮罩关闭弹窗
    if (event.target && event.target.id === 'modal-overlay') {
      closeModal(true);
      return;
    }
    const closeBtn = event.target.closest && event.target.closest('[data-close-modal]');
    if (closeBtn) {
      if (ui.modal && ui.modal.type === 'book' && ui.modal.loading) {
        closeModal(true);
      } else {
        closeModal(true);
      }
      return;
    }
    const tab = event.target.closest && event.target.closest('.tab[data-tab]');
    if (tab) {
      switchTab(tab.dataset.tab);
      return;
    }
    const actionEl = event.target.closest && event.target.closest('[data-action]');
    if (actionEl && !actionEl.disabled) {
      handleAction(actionEl);
    }
  }

  function onDocumentSubmit(event) {
    const form = event.target;
    if (!form || !form.id) return;
    switch (form.id) {
      case 'task-form':
        event.preventDefault();
        submitTaskForm(form);
        break;
      case 'word-form':
        event.preventDefault();
        lookupAndAddWord(ui.wordDraft);
        break;
      case 'exam-form':
        event.preventDefault();
        handleExamSubmit(form);
        break;
      case 'book-form':
        event.preventDefault();
        handleBookSubmit(form);
        break;
      case 'word-edit-form':
        event.preventDefault();
        handleWordEditSubmit(form);
        break;
      case 'memo-form':
        event.preventDefault();
        handleMemoSubmit(form);
        break;
      case 'name-form':
        event.preventDefault();
        handleNameSubmit(form);
        break;
      case 'confirm-form':
        event.preventDefault();
        handleConfirmSubmit();
        break;
      case 'book-search-zh':
      case 'book-search-en':
        event.preventDefault();
        searchBooks(form.id === 'book-search-zh' ? 'zh' : 'en');
        break;
      default:
        break;
    }
  }

  function onDocumentInput(event) {
    const t = event.target;
    if (!t || !t.id) return;

    if (t.id === 'task-input') {
      const hint = document.getElementById('task-add-hint');
      if (hint && hint.classList.contains('is-error')) {
        hint.classList.remove('is-error');
        hint.textContent = taskHintDefault();
      }
      return;
    }

    if (t.id === 'word-input') {
      ui.wordDraft = t.value;
      if (ui.wordError) {
        ui.wordError = '';
        const err = document.querySelector('.capture-error');
        if (err) err.remove();
      }
      return;
    }

    if (t.id === 'book-q-zh' || t.id === 'book-q-en') {
      const lang = t.id === 'book-q-zh' ? 'zh' : 'en';
      const s = ui.readingSearch[lang];
      s.query = t.value;
      if (s.results !== null || s.error || s.loading) {
        s.results = null;
        s.error = '';
        s.loading = false;
        refreshSearchResults(lang);
      }
      return;
    }

    if (t.id === 'spend-input') {
      handleSpendInput();
      return;
    }

    if (t.id === 'name-input') {
      const hint = document.getElementById('name-hint');
      if (hint) {
        hint.classList.remove('is-error');
        hint.textContent = '最多 10 个字，会显示在标题和问候语里。';
      }
    }
  }

  function handleWordEditSubmit(form) {
    const m = ui.modal;
    if (!m || m.type !== 'word-edit') return;
    const w = state.words.find((x) => x.id === m.id);
    if (!w) {
      closeModal(false);
      return;
    }
    const errEl = document.getElementById('modal-error');
    const showErr = (msg) => {
      if (!errEl) return;
      errEl.textContent = msg;
      errEl.hidden = false;
    };
    if (errEl) errEl.hidden = true;

    const word = form.querySelector('#edit-word').value.trim().replace(/\s+/g, ' ');
    const phonetic = stripSlashes(form.querySelector('#edit-phonetic').value);
    const zhLines = form
      .querySelector('#edit-zh')
      .value.split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const enLines = form
      .querySelector('#edit-en')
      .value.split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    if (!word) return showErr('单词不能为空哦。');
    if (!/^[A-Za-z][A-Za-z' -]*$/.test(word)) return showErr('单词只能包含英文字母、空格、撇号或连字符。');
    const duplicate = state.words.some(
      (x) => x.id !== w.id && x.weekKey === w.weekKey && x.word.toLowerCase() === word.toLowerCase()
    );
    if (duplicate) return showErr(`「${word}」已经在本周图鉴里啦。`);

    w.word = word;
    w.phoneticUK = phonetic;
    w.zh = zhLines;
    w.enLines = enLines;
    w.edited = true;
    w.audioUK = `/api/audio?word=${encodeURIComponent(word)}&type=1`;
    saveState();
    closeModal(false);
    render();
    showToast('单词卡已更新');
  }

  function handleNameSubmit(form) {
    const input = document.getElementById('name-input');
    const hint = document.getElementById('name-hint');
    const name = input.value.trim().replace(/\s+/g, ' ');
    if (!name) {
      hint.textContent = '名字不能为空哦，写一个喜欢的名字吧。';
      hint.classList.add('is-error');
      input.classList.add('is-shake');
      setTimeout(() => input.classList.remove('is-shake'), 360);
      input.focus();
      return;
    }
    if (name.length > 10) {
      hint.textContent = '名字最多 10 个字。';
      hint.classList.add('is-error');
      input.focus();
      return;
    }
    state.name = name;
    saveState();
    closeModal(false);
    render();
    showToast(`名字已更新，${name} 继续冒险吧！`);
  }

  function onDocumentKeydown(event) {
    if (event.key === 'Escape' && ui.modal) {
      event.preventDefault();
      closeModal(true);
    }
  }

  /* ------------------------------- 初始化 ------------------------------- */

  function bindEvents() {
    document.addEventListener('click', onDocumentClick);
    document.addEventListener('submit', onDocumentSubmit);
    document.addEventListener('input', onDocumentInput);
    document.addEventListener('keydown', onDocumentKeydown);

    const fileInput = document.getElementById('import-file');
    if (fileInput) {
      fileInput.addEventListener('change', () => {
        const file = fileInput.files && fileInput.files[0];
        fileInput.value = '';
        handleImportFile(file);
      });
    }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        checkRollover();
        timerTick();
      }
    });
    window.addEventListener('focus', () => {
      checkRollover();
      timerTick();
    });
    setInterval(checkRollover, 60000);
  }

  function init() {
    const hash = String(window.location.hash || '').replace('#', '');
    if (TABS.includes(hash)) ui.tab = hash;
    ensureToday(false);
    bindEvents();
    render();
  }

  init();
})();
