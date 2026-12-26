'use strict';

Component({
  options: { styleIsolation: 'apply-shared' },
  properties: {
    vm: { type: Object, value: {} },
    isWide: { type: Boolean, value: false },
  },
  methods: {
    onAddMemo() { this.triggerEvent('addmemo'); },
    onEditMemo(e) { this.triggerEvent('editmemo', { id: e.currentTarget.dataset.id }); },
    onDeleteMemo(e) { this.triggerEvent('deletememo', { id: e.currentTarget.dataset.id }); },
    onRestoreMemos() { this.triggerEvent('restorememos'); },
  },
});
