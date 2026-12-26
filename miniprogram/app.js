'use strict';

const Core = require('./core/index');
const storage = require('./services/storage');

App({
  globalData: {
    state: null,
    syncStatus: {
      status: 'local', // local | syncing | synced | error
      message: '仅本机保存',
      mode: 'account',
      lastSyncedAt: 0,
    },
    layout: {
      windowWidth: 375,
      windowHeight: 812,
      statusBarHeight: 20,
      safeBottom: 0,
      capsuleTop: 24,
      capsuleHeight: 32,
      capsuleRightInset: 96,
      mode: 'phone', // phone | tablet-portrait | tablet-landscape
      isWide: false,
      isLandscape: false,
    },
  },

  listeners: [],

  onLaunch() {
    this.updateLayoutMetrics();
    storage.initCloud();

    const state = storage.loadLocalState();
    Core.ensureTodayState(state);
    this.globalData.state = state;
    storage.saveLocalState(state, { markDirty: false });

    if (wx.onWindowResize) {
      wx.onWindowResize(() => {
        this.updateLayoutMetrics();
        this.emit('layout');
      });
    }

    this.syncFromCloud();
  },

  onShow() {
    this.updateLayoutMetrics();
    if (this.globalData.state) {
      const rolled = Core.ensureTodayState(this.globalData.state);
      if (rolled) {
        storage.saveLocalState(this.globalData.state, { markDirty: true });
        this.emit('rollover');
      }
    }
    this.syncFromCloud();
  },

  subscribe(fn) {
    if (typeof fn === 'function' && !this.listeners.includes(fn)) {
      this.listeners.push(fn);
    }
  },

  unsubscribe(fn) {
    this.listeners = this.listeners.filter((x) => x !== fn);
  },

  emit(type, payload) {
    for (const fn of this.listeners.slice()) {
      try {
        fn(type, payload);
      } catch (err) {
        console.error('[app.emit]', type, err);
      }
    }
  },

  updateLayoutMetrics() {
    let win = { windowWidth: 375, windowHeight: 812, statusBarHeight: 20, safeArea: null, screenHeight: 812 };
    try {
      if (wx.getWindowInfo) {
        win = wx.getWindowInfo();
      } else {
        win = wx.getSystemInfoSync();
      }
    } catch (err) {
      // keep default
    }

    let menu = { top: (win.statusBarHeight || 20) + 4, height: 32, left: (win.windowWidth || 375) - 94, right: (win.windowWidth || 375) - 7 };
    try {
      if (wx.getMenuButtonBoundingClientRect) {
        const rect = wx.getMenuButtonBoundingClientRect();
        if (rect && rect.width > 0 && rect.height > 0) menu = rect;
      }
    } catch (err) {
      // keep default
    }

    const windowWidth = Math.max(320, Math.round(win.windowWidth || 375));
    const windowHeight = Math.max(480, Math.round(win.windowHeight || 812));
    const statusBarHeight = Math.round(win.statusBarHeight || 20);
    const safeBottom =
      win.safeArea && win.screenHeight
        ? Math.max(0, Math.round(win.screenHeight - win.safeArea.bottom))
        : 0;
    const capsuleRightInset = Math.max(92, Math.round(windowWidth - menu.left + 10));

    const isWide = windowWidth >= 740;
    const isLandscape = windowWidth >= 960;
    const mode = isLandscape ? 'tablet-landscape' : isWide ? 'tablet-portrait' : 'phone';

    this.globalData.layout = {
      windowWidth,
      windowHeight,
      statusBarHeight,
      safeBottom,
      capsuleTop: Math.round(menu.top || statusBarHeight + 4),
      capsuleHeight: Math.round(menu.height || 32),
      capsuleRightInset,
      mode,
      isWide,
      isLandscape,
    };
    return this.globalData.layout;
  },

  setSyncStatus(patch) {
    this.globalData.syncStatus = { ...this.globalData.syncStatus, ...patch };
    this.emit('sync', this.globalData.syncStatus);
  },

  commitState({ push = true, forceReplace = false } = {}) {
    storage.saveLocalState(this.globalData.state, { markDirty: true });
    this.emit('state');
    if (!push) return;
    if (forceReplace) {
      storage.pushNow(this.globalData.state, {
        forceReplace: true,
        onStatusChange: (s) => this.setSyncStatus(s),
      });
    } else {
      storage.schedulePush(
        () => this.globalData.state,
        {
          onStatusChange: (s) => this.setSyncStatus(s),
          onMergedState: (merged) => {
            this.globalData.state = merged;
            Core.ensureTodayState(this.globalData.state);
            this.emit('state');
          },
        }
      );
    }
  },

  async syncFromCloud() {
    if (!this.globalData.state) return { ok: false };
    const res = await storage.pullAndMerge(this.globalData.state, (s) => this.setSyncStatus(s));
    if (res && res.ok && res.changed && res.state) {
      this.globalData.state = res.state;
      Core.ensureTodayState(this.globalData.state);
      this.emit('state');
    }
    return res;
  },
});
