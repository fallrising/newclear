(() => {
  const calls = [
    ['triangle', 'round'],
    ['square', 'square', 'triangle'],
    ['round', 'triangle', 'square', 'round']
  ];
  const shapes = { round: '圓', square: '方', triangle: '三角' };
  const names = ['圓鐘', '方鐘', '三角鐘', '轉報臺'];
  const centers = [153, 331, 509, 758];
  const noteByStation = ['round', 'square', 'triangle'];
  const dispatch = names.length - 1;

  const phase = document.querySelector('#bell-phase');
  const target = document.querySelector('#bell-target');
  const notes = document.querySelector('#bell-notes');
  const output = document.querySelector('output');
  const onward = document.querySelector('#onward');
  const keeper = document.querySelector('#bell-keeper');
  const lamps = document.querySelectorAll('#bell-sent use');
  const signalSymbols = document.querySelectorAll('#bell-call use');
  const logSymbols = document.querySelectorAll('#bell-log use');
  const bells = document.querySelectorAll('.bell-choice');
  const rescue = document.querySelector('#bell-rescue');
  const nav = document.querySelector('nav');
  const action = mountCrossingControls(nav, act);
  const [left, up, erase, right] = nav.querySelectorAll('button[aria-label]');
  left.setAttribute('aria-label', '走向左側');
  right.setAttribute('aria-label', '走向右側');
  up.hidden = true;
  erase.setAttribute('aria-label', '擦去最後一記');
  erase.textContent = '擦去 ↓';

  let station;
  let callIndex;
  let recording;
  let mismatch;
  let won;

  function setGlyph(element, shape) {
    element.setAttribute('href', `#bell-glyph-${shape || 'empty'}`);
  }

  function render() {
    const call = calls[callIndex];
    phase.textContent = won ? '第六關完成' : `第 ${callIndex + 1}／${calls.length} 段 · ${names[station]}`;
    target.textContent = won ? '三段求援皆已轉報' : `求援燈｜${call.map(shape => shapes[shape]).join('、')}`;
    notes.textContent = won ? '' : `已敲｜${recording.map(shape => shapes[shape]).join('、') || '—'}`;
    keeper.setAttribute('transform', `translate(${centers[station]} 0)`);
    rescue.setAttribute('visibility', won ? 'visible' : 'hidden');
    onward.hidden = !won;
    document.querySelector('#next-chapter').hidden = !won;

    signalSymbols.forEach((element, index) => {
      setGlyph(element, call[index]);
      element.setAttribute('visibility', index < call.length ? 'visible' : 'hidden');
    });
    logSymbols.forEach((element, index) => {
      setGlyph(element, recording[index]);
      element.setAttribute('visibility', index < call.length ? 'visible' : 'hidden');
      element.setAttribute('stroke', index === mismatch ? '#FFA48C' : '#FFE4A5');
    });
    lamps.forEach((lamp, index) => {
      lamp.setAttribute('color', won || index < callIndex ? '#F9D48E' : '#4C585A');
    });
    bells.forEach(bell => {
      const wasRung = bell.dataset.bell === recording.at(-1);
      const degrees = recording.length % 2 === 0 ? -6 : 6;
      bell.setAttribute('transform', wasRung ? `rotate(${degrees})` : 'rotate(0)');
    });

    left.disabled = won || station === 0;
    right.disabled = won || station === dispatch;
    erase.disabled = won || recording.length === 0;
    action.disabled = won;
    action.textContent = won ? '已回應' : station === dispatch ? '轉報 E' : '敲鐘 E';
  }

  function dispatchCall() {
    const call = calls[callIndex];
    mismatch = recording.findIndex((shape, index) => shape !== call[index]);
    if (mismatch >= 0) {
      output.textContent = `第 ${mismatch + 1} 記對不上。按 ↓ 擦到這一記，再重敲。`;
    } else if (recording.length < call.length) {
      output.textContent = `還差 ${call.length - recording.length} 記。依求援燈的順序接著敲鐘。`;
    } else if (callIndex === calls.length - 1) {
      won = true;
      output.textContent = '救援艇沿著岸塔的回燈，駛向霧中的船。';
    } else {
      callIndex++;
      recording = [];
      output.textContent = '岸塔亮起一盞回燈。下一段求援到了。';
    }
    render();
  }

  function act(key) {
    if (key === 'r') {
      station = 0;
      callIndex = 0;
      recording = [];
      mismatch = -1;
      won = false;
      output.textContent = '霧中閃起求援燈。從左到右讀記號，依序敲鐘。';
      render();
      return;
    }
    if (won) return;

    if (key === 'ArrowDown') {
      if (recording.length === 0) return;
      const removed = recording.pop();
      if (mismatch >= recording.length) mismatch = -1;
      const remaining = recording.length ? `轉報臺還有 ${recording.length} 記。` : '轉報臺已空。';
      output.textContent = `擦掉最後一記${shapes[removed]}鐘。${remaining}`;
    } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const next = station + (key === 'ArrowLeft' ? -1 : 1);
      if (next < 0 || next > dispatch) return;
      station = next;
      output.textContent = station === dispatch ? '轉報臺｜按 E 核對並轉報。' : `${names[station]}｜按 E 敲鐘，記下一筆。`;
    } else if (key === 'e') {
      if (station === dispatch) {
        dispatchCall();
        return;
      }
      if (recording.length >= calls[callIndex].length) {
        output.textContent = '這段記滿了。去右端轉報，或按 ↓ 擦去最後一記。';
        return;
      }
      recording.push(noteByStation[station]);
      output.textContent = `記下第 ${recording.length} 記${names[station]}。`;
    } else {
      return;
    }
    render();
  }

  window.addEventListener('keydown', event => {
    if (event.key !== 'ArrowDown' || !event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, {capture: true});
  bindCrossingKeyboard(act);
  act('r');
})();
