export const MAX_ACTIONS = 200;

// Snapshots belong to the engine. Public getters return detached JSON values.
export class Experiment {
  constructor(adapter, scenarioId) {
    this.adapter = adapter;
    this.scenario = adapter.scenarios.find((scenario) => scenario.id === scenarioId);
    if (!this.scenario) throw new Error(`未知情境：${scenarioId}`);
    this.reset();
  }

  reset() {
    this._history = [{ state: structuredClone(this.adapter.initialState()), event: null,
      action: null, guideIndex: 0, mode: 'guided', caption: '先預測，再單步觀察。' }];
    this.cursor = 0;
  }

  get current() { return structuredClone(this._history[this.cursor]); }
  get history() { return structuredClone(this._history); }
  get canStep() {
    const current = this._history[this.cursor];
    return this.cursor < this._history.length - 1 ||
      (current.mode === 'guided' && current.guideIndex < this.scenario.steps.length);
  }

  seek(index) {
    if (!Number.isInteger(index) || index < 0 || index >= this._history.length) {
      throw new Error('事件位置不在紀錄範圍內。');
    }
    this.cursor = index;
    return this.current;
  }

  back() { return this.seek(Math.max(0, this.cursor - 1)); }

  step() {
    if (this.cursor < this._history.length - 1) return this.seek(this.cursor + 1);
    if (!this.canStep) throw new Error('目前沒有下一步；可自由操作，或重設情境。');
    const current = this._history[this.cursor];
    const step = this.scenario.steps[current.guideIndex];
    return this._apply(step.action, 'guided', current.guideIndex + 1, step.caption);
  }

  act(actionId) {
    const action = this.adapter.actions.find((item) => item.id === actionId);
    if (!action) throw new Error(`未知操作：${actionId}`);
    return this._apply(actionId, 'sandbox', this._history[this.cursor].guideIndex, action.description);
  }

  _apply(action, mode, guideIndex, caption) {
    if (this.cursor >= MAX_ACTIONS) throw new Error(`已達 ${MAX_ACTIONS} 步上限，請匯出紀錄後重設。`);
    const result = this.adapter.transition(structuredClone(this._history[this.cursor].state), action);
    if (!result || !result.state || !result.event) throw new Error('模型未回傳完整狀態與事件。');
    // Compute first; a failed transition must not discard a valid future.
    const snapshot = structuredClone({ ...result, action, mode, guideIndex, caption });
    this._history.splice(this.cursor + 1);
    this._history.push(snapshot);
    this.cursor += 1;
    return this.current;
  }

  exportRecord() {
    return {
      schema: 'middleware-observatory/v1', adapter: this.adapter.id,
      scenario: this.scenario.id, actions: this._history.slice(1, this.cursor + 1).map((item) => item.action),
      state: this.current.state,
      note: '教學模型的操作紀錄；未連線真實中間件。',
    };
  }
}
