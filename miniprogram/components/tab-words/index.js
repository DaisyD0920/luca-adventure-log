'use strict';

Component({
  options: { styleIsolation: 'apply-shared' },
  properties: {
    vm: { type: Object, value: {} },
    isWide: { type: Boolean, value: false },
    isLandscape: { type: Boolean, value: false },
    wordDraft: { type: String, value: '' },
    wordLoading: { type: Boolean, value: false },
    wordError: { type: String, value: '' },
    playingWordId: { type: String, value: '' },
  },
  data: {
    archiveOpen: false,
  },
  methods: {
    onWordInput(e) { this.triggerEvent('wordinput', { value: e.detail.value }); },
    onLookup() { this.triggerEvent('lookup'); },
    onRetry() { this.triggerEvent('retry'); },
    onSpeak(e) { this.triggerEvent('speak', { id: e.currentTarget.dataset.id }); },
    onEdit(e) { this.triggerEvent('edit', { id: e.currentTarget.dataset.id }); },
    onDelete(e) { this.triggerEvent('delete', { id: e.currentTarget.dataset.id }); },
    onToggleArchive() {
      this.setData({ archiveOpen: !this.data.archiveOpen });
    },
  },
});
