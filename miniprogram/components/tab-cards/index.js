'use strict';

Component({
  options: { styleIsolation: 'apply-shared' },
  properties: {
    vm: { type: Object, value: {} },
    isWide: { type: Boolean, value: false },
    isLandscape: { type: Boolean, value: false },
  },
  methods: {
    onDrawCard() { this.triggerEvent('drawcard'); },
    onGoHome() { this.triggerEvent('gohome'); },
    onViewCard(e) { this.triggerEvent('viewcard', { id: e.currentTarget.dataset.id }); },
  },
});
