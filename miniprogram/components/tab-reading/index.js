'use strict';

Component({
  options: { styleIsolation: 'apply-shared' },
  properties: {
    vm: { type: Object, value: {} },
    isWide: { type: Boolean, value: false },
    searchZh: { type: Object, value: {} },
    searchEn: { type: Object, value: {} },
  },
  data: {
    activeLang: 'zh',
  },
  methods: {
    onSwitchShelf(e) {
      this.setData({ activeLang: e.currentTarget.dataset.lang });
    },
    onSearchInput(e) {
      this.triggerEvent('searchinput', {
        lang: e.currentTarget.dataset.lang,
        value: e.detail.value,
      });
    },
    onSearchSubmit(e) {
      this.triggerEvent('searchsubmit', { lang: e.currentTarget.dataset.lang });
    },
    onPickBook(e) {
      this.triggerEvent('pickbook', {
        lang: e.currentTarget.dataset.lang,
        id: e.currentTarget.dataset.id,
      });
    },
    onManualBook(e) {
      this.triggerEvent('manualbook', { lang: e.currentTarget.dataset.lang });
    },
    onFinishBook(e) {
      this.triggerEvent('finishbook', { id: e.currentTarget.dataset.id });
    },
    onDeleteBook(e) {
      this.triggerEvent('deletebook', { id: e.currentTarget.dataset.id });
    },
  },
});
