'use strict';

const Core = require('../../core/index');

Component({
  options: { styleIsolation: 'apply-shared' },
  properties: {
    modal: { type: Object, value: null },
    isWide: { type: Boolean, value: false },
    syncStatus: { type: Object, value: {} },
    syncKey: { type: String, value: '' },
    heroName: { type: String, value: 'Luca' },
  },
  data: {
    // Exam form
    examName: '',
    examScore: '',
    examPreviewText: '输入分数，看看能得多少分钟',
    examPreviewValue: '—',
    examPreviewMinus: false,
    examError: '',

    // Book form
    bookTitle: '',
    bookAuthor: '',
    bookPages: '',
    bookStatus: 'reading',
    bookMethod: 'estimate',
    bookDensity: '',
    bookExact: '',
    bookDensities: [],
    bookEstimateLabel: '预计字数',
    bookEstimateValue: '—',
    bookEstimateSub: '',
    bookError: '',

    // Word edit form
    editWord: '',
    editPhonetic: '',
    editZh: '',
    editEn: '',
    wordEditError: '',

    // Memo form
    memoDays: Core.MEMO_DAYS,
    memoDay: 1,
    memoTitle: '',
    memoStart: '',
    memoEnd: '',
    memoNote: '',
    memoError: '',

    // Settings form
    nameInput: '',
    nameError: '',
    syncKeyInput: '',
    pasteOpen: false,
    pasteJson: '',
  },
  observers: {
    modal(m) {
      if (!m) return;
      if (m.type === 'exam') {
        this.setData({
          examName: '',
          examScore: '',
          examPreviewText: '输入分数，看看能得多少分钟',
          examPreviewValue: '—',
          examPreviewMinus: false,
          examError: '',
        });
      } else if (m.type === 'book' && !m.loading) {
        const lang = m.lang === 'en' ? 'en' : 'zh';
        const d = m.data || {};
        const dens = Core.DENSITY[lang];
        const hasPages = Number(d.pages) > 0;
        const sourceWords = Number(d.sourceWords) > 0 ? Number(d.sourceWords) : null;
        const defaultMethod = m.manual || !hasPages || sourceWords ? 'exact' : 'estimate';
        const defaultDensity = (dens.find((o) => o.def) || dens[dens.length - 1]).key;
        this.setData(
          {
            bookTitle: d.title || '',
            bookAuthor: d.author || '',
            bookPages: hasPages ? String(Math.round(Number(d.pages))) : '',
            bookStatus: 'reading',
            bookMethod: defaultMethod,
            bookDensity: defaultDensity,
            bookExact: sourceWords ? String(sourceWords / 10000) : '',
            bookDensities: dens,
            bookError: '',
          },
          () => this.refreshBookEstimate()
        );
      } else if (m.type === 'word-edit') {
        this.setData({
          editWord: m.word || '',
          editPhonetic: m.phoneticUK || '',
          editZh: m.zhText || '',
          editEn: m.enText || '',
          wordEditError: '',
        });
      } else if (m.type === 'memo') {
        this.setData({
          memoDay: m.day || 1,
          memoTitle: m.title || '',
          memoStart: m.start || '',
          memoEnd: m.end || '',
          memoNote: m.note || '',
          memoError: '',
        });
      } else if (m.type === 'settings') {
        this.setData({
          nameInput: this.data.heroName || 'Luca',
          nameError: '',
          syncKeyInput: this.data.syncKey || '',
          pasteOpen: false,
          pasteJson: '',
        });
      }
    },
  },
  methods: {
    noop() {},
    onClose() { this.triggerEvent('close'); },
    onBonusConfirm() { this.triggerEvent('bonusconfirm', { taskId: this.data.modal.taskId }); },
    onDrawNext() { this.triggerEvent('drawnext'); },
    onGoCards() { this.triggerEvent('gocards'); },
    onConfirmSubmit() { this.triggerEvent('confirm'); },

    // ---- Exam ----
    onExamNameInput(e) { this.setData({ examName: e.detail.value, examError: '' }); },
    onExamScoreInput(e) {
      const val = e.detail.value;
      const raw = String(val || '').trim();
      const score = Number(raw);
      if (raw === '' || !Number.isFinite(score) || score < 0 || score > 100) {
        this.setData({
          examScore: val,
          examError: '',
          examPreviewText: '输入分数，看看能得多少分钟',
          examPreviewValue: '—',
          examPreviewMinus: false,
        });
        return;
      }
      if (score >= 95) {
        this.setData({
          examScore: val,
          examError: '',
          examPreviewText: '考得真棒！奖励 10 分钟游戏时间',
          examPreviewValue: '+10 分钟',
          examPreviewMinus: false,
        });
      } else {
        this.setData({
          examScore: val,
          examError: '',
          examPreviewText: '别灰心，扣 5 分钟，下次继续加油',
          examPreviewValue: '−5 分钟',
          examPreviewMinus: true,
        });
      }
    },
    onExamSubmit() {
      const check = Core.validateExamInput(this.data.examScore, this.data.examName);
      if (!check.ok) {
        this.setData({ examError: check.message });
        return;
      }
      this.triggerEvent('examsubmit', check.value);
    },

    // ---- Book ----
    refreshBookEstimate() {
      const m = this.data.modal;
      if (!m || m.type !== 'book') return;
      const lang = m.lang === 'en' ? 'en' : 'zh';
      const unit = lang === 'zh' ? '字' : '词';
      const dens = Core.DENSITY[lang];
      const opt = dens.find((o) => o.key === this.data.bookDensity) || dens[dens.length - 1];
      if (this.data.bookMethod === 'estimate') {
        const pages = parseInt(this.data.bookPages, 10);
        if (Number.isFinite(pages) && pages > 0) {
          const total = pages * opt.perPage;
          this.setData({
            bookEstimateLabel: '预计字数',
            bookEstimateValue: `≈ ${Core.formatWan(total)} 万字`,
            bookEstimateSub: `${pages} 页 × ${opt.perPage} ${unit}/页 = ${total} ${unit}`,
          });
        } else {
          this.setData({
            bookEstimateLabel: '预计字数',
            bookEstimateValue: '待填写页数',
            bookEstimateSub: '填好页数会自动估算；也可以改成「写准确字数」。',
          });
        }
      } else {
        const wan = parseFloat(this.data.bookExact);
        if (Number.isFinite(wan) && wan > 0) {
          const total = Math.round(wan * 10000);
          this.setData({
            bookEstimateLabel: '准确字数',
            bookEstimateValue: `= ${Core.formatWan(total)} 万字`,
            bookEstimateSub: `${total} ${unit}，按填写的准确字数计入统计。`,
          });
        } else {
          this.setData({
            bookEstimateLabel: '准确字数',
            bookEstimateValue: '待填写',
            bookEstimateSub: '填上准确字数（单位：万字），例如 8.8 就是 88,000 字。',
          });
        }
      }
    },
    onBookTitleInput(e) { this.setData({ bookTitle: e.detail.value, bookError: '' }); },
    onBookAuthorInput(e) { this.setData({ bookAuthor: e.detail.value, bookError: '' }); },
    onBookPagesInput(e) {
      this.setData({ bookPages: e.detail.value, bookError: '' }, () => this.refreshBookEstimate());
    },
    onBookExactInput(e) {
      this.setData({ bookExact: e.detail.value, bookError: '' }, () => this.refreshBookEstimate());
    },
    onBookStatusPick(e) { this.setData({ bookStatus: e.currentTarget.dataset.value }); },
    onBookMethodPick(e) {
      this.setData({ bookMethod: e.currentTarget.dataset.value, bookError: '' }, () => this.refreshBookEstimate());
    },
    onBookDensityPick(e) {
      this.setData({ bookDensity: e.currentTarget.dataset.value }, () => this.refreshBookEstimate());
    },
    onRetryBookDetail() { this.triggerEvent('retrybookdetail'); },
    onBookSubmit() {
      const m = this.data.modal;
      if (!m || m.type !== 'book') return;
      const check = Core.validateBookInput(
        {
          title: this.data.bookTitle,
          author: this.data.bookAuthor,
          pagesRaw: this.data.bookPages,
          method: this.data.bookMethod,
          density: this.data.bookDensity,
          exactRaw: this.data.bookExact,
          status: this.data.bookStatus,
        },
        m.lang
      );
      if (!check.ok) {
        this.setData({ bookError: check.message });
        return;
      }
      this.triggerEvent('booksubmit', check.value);
    },

    // ---- Word Edit ----
    onEditWordInput(e) { this.setData({ editWord: e.detail.value, wordEditError: '' }); },
    onEditPhoneticInput(e) { this.setData({ editPhonetic: e.detail.value, wordEditError: '' }); },
    onEditZhInput(e) { this.setData({ editZh: e.detail.value, wordEditError: '' }); },
    onEditEnInput(e) { this.setData({ editEn: e.detail.value, wordEditError: '' }); },
    onWordEditSubmit() {
      this.triggerEvent('wordeditsubmit', {
        id: this.data.modal.id,
        word: this.data.editWord,
        phoneticUK: this.data.editPhonetic,
        zhText: this.data.editZh,
        enText: this.data.editEn,
        onError: (msg) => this.setData({ wordEditError: msg }),
      });
    },

    // ---- Memo ----
    onMemoDayPick(e) { this.setData({ memoDay: Number(e.currentTarget.dataset.day), memoError: '' }); },
    onMemoTitleInput(e) { this.setData({ memoTitle: e.detail.value, memoError: '' }); },
    onMemoStartChange(e) { this.setData({ memoStart: e.detail.value, memoError: '' }); },
    onMemoEndChange(e) { this.setData({ memoEnd: e.detail.value, memoError: '' }); },
    onMemoClearTime() { this.setData({ memoStart: '', memoEnd: '', memoError: '' }); },
    onMemoNoteInput(e) { this.setData({ memoNote: e.detail.value, memoError: '' }); },
    onMemoSubmit() {
      this.triggerEvent('memosubmit', {
        id: this.data.modal.id || null,
        day: this.data.memoDay,
        title: this.data.memoTitle,
        start: this.data.memoStart,
        end: this.data.memoEnd,
        note: this.data.memoNote,
        onError: (msg) => this.setData({ memoError: msg }),
      });
    },

    // ---- Settings ----
    onNameInput(e) { this.setData({ nameInput: e.detail.value, nameError: '' }); },
    onNameSubmit() {
      const check = Core.validateNameInput(this.data.nameInput);
      if (!check.ok) {
        this.setData({ nameError: check.message });
        return;
      }
      this.triggerEvent('namesubmit', { name: check.name });
    },
    onSyncKeyInput(e) { this.setData({ syncKeyInput: e.detail.value }); },
    onSaveSyncKey() {
      this.triggerEvent('savesynckey', { syncKey: this.data.syncKeyInput });
    },
    onManualSync() { this.triggerEvent('manualsync'); },
    onExportShareFile() { this.triggerEvent('exportfile'); },
    onExportCopy() { this.triggerEvent('exportcopy'); },
    onImportFile() { this.triggerEvent('importfile'); },
    onTogglePaste() { this.setData({ pasteOpen: !this.data.pasteOpen }); },
    onPasteInput(e) { this.setData({ pasteJson: e.detail.value }); },
    onImportPaste() {
      this.triggerEvent('importjson', { rawText: this.data.pasteJson });
    },
    onOpenClear() { this.triggerEvent('openclear'); },
  },
});
