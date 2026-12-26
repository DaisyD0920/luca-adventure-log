'use strict';

Component({
  options: { styleIsolation: 'apply-shared' },
  properties: {
    vm: { type: Object, value: {} },
    isWide: { type: Boolean, value: false },
    timerDisplay: { type: String, value: '00:00' },
    timerRunning: { type: Boolean, value: false },
    timerPaused: { type: Boolean, value: false },
    newTaskTitle: { type: String, value: '' },
    newTaskKind: { type: String, value: '' },
    taskHint: { type: String, value: '' },
    taskHintError: { type: Boolean, value: false },
  },
  methods: {
    onDayPrev() { this.triggerEvent('dayprev'); },
    onDayNext() { this.triggerEvent('daynext'); },
    onDayPick(e) { this.triggerEvent('daypick', { date: e.currentTarget.dataset.date }); },
    onDayToday() { this.triggerEvent('daytoday'); },
    onTimerToggle() { this.triggerEvent('timertoggle'); },
    onTimerReset() { this.triggerEvent('timerreset'); },
    onToggleTask(e) { this.triggerEvent('toggletask', { id: e.currentTarget.dataset.id }); },
    onAwardBonus(e) { this.triggerEvent('awardbonus', { id: e.currentTarget.dataset.id }); },
    onDeleteTask(e) { this.triggerEvent('deletetask', { id: e.currentTarget.dataset.id }); },
    onRestorePresets() { this.triggerEvent('restorepresets'); },
    onTaskInput(e) { this.triggerEvent('taskinput', { value: e.detail.value }); },
    onPickKind(e) { this.triggerEvent('pickkind', { kind: e.currentTarget.dataset.kind || '' }); },
    onSubmitTask() { this.triggerEvent('submittask'); },
    onGoMemo() { this.triggerEvent('gomemo'); },
  },
});
