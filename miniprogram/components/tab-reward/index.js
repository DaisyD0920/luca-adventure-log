'use strict';

Component({
  options: { styleIsolation: 'apply-shared' },
  properties: {
    vm: { type: Object, value: {} },
    isWide: { type: Boolean, value: false },
    spendInput: { type: String, value: '' },
    spendNote: { type: String, value: '' },
    spendMsg: { type: String, value: '' },
    spendMsgError: { type: Boolean, value: false },
  },
  data: {
    quickChips: [5, 10, 15, 20, 30],
  },
  methods: {
    onQuickReward(e) {
      this.triggerEvent('quickreward', { kind: e.currentTarget.dataset.kind });
    },
    onOpenExam() {
      this.triggerEvent('openexam');
    },
    onSpendInput(e) {
      this.triggerEvent('spendinput', { value: e.detail.value });
    },
    onSpendChip(e) {
      this.triggerEvent('spendchip', { minutes: String(e.currentTarget.dataset.minutes) });
    },
    onSpendNote(e) {
      this.triggerEvent('spendnote', { value: e.detail.value });
    },
    onSpendSubmit() {
      this.triggerEvent('spendsubmit');
    },
    onUndoEntry(e) {
      this.triggerEvent('undoentry', { id: e.currentTarget.dataset.id });
    },
  },
});
