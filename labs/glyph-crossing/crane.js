(() => {
  const sectionWeights = [2, 3, 1];
  const positions = [248, 375, 493, 611];
  const bridgeHeight = [327, 315, 304, 293];
  const railHeight = [192, 184, 176, 168];
  const spans = ['左', '中央', '右'];
  const scene = document.querySelector('#scene');
  const nav = document.querySelector('nav');
  const readout = document.querySelector('#readout');
  const output = document.querySelector('output');
  const onward = document.querySelector('#onward');
  const trolley = scene.querySelector('#crane-trolley');
  const rope = scene.querySelector('#crane-rope');
  const load = scene.querySelector('#crane-load');
  const sling = scene.querySelector('#crane-sling');
  const target = scene.querySelector('#crane-target');
  const beam = scene.querySelector('#balance-beam');
  const weightPan = scene.querySelector('#weight-pan');
  const gradePan = scene.querySelector('#grade-pan');
  const weights = scene.querySelectorAll('#counterweights use');
  const gradeDots = scene.querySelectorAll('#grade-pan circle');
  const loadDots = scene.querySelectorAll('#load-grade circle');
  const sections = scene.querySelectorAll('[data-section]');
  const arrival = scene.querySelector('#crane-arrival');
  let section;
  let weightsOnPan;
  let lifted;
  let lowered;
  let trolleyPosition;

  function visible(element, show) {
    element.setAttribute('visibility', show ? 'visible' : 'hidden');
  }

  function position(element, x, y) {
    element.setAttribute('transform', `translate(${x} ${y})`);
  }

  function render() {
    const won = section === sections.length;
    const required = sectionWeights[section] || 0;
    const difference = weightsOnPan - required;
    const cargoY = lifted && !lowered ? bridgeHeight[trolleyPosition] - 68 : bridgeHeight[trolleyPosition];
    const pulleyY = railHeight[trolleyPosition];
    position(trolley, positions[trolleyPosition], pulleyY);
    position(load, positions[trolleyPosition], cargoY);
    rope.setAttribute('d', lifted && !won ? `M0 12v${cargoY - pulleyY - 36}` : 'M0 12v40m0 0q1 10 6 5l1-4');
    if (!won) position(target, positions[section + 1], bridgeHeight[section + 1]);
    visible(load, !won);
    visible(sling, lifted && !won);
    visible(target, !won);
    visible(arrival, won);
    scene.classList.toggle('bridge-complete', won);
    scene.setAttribute('aria-label', won ? '三段橋面已接通，守橋人攜工具箱過橋。' :
      `斷橋與配重塔，已固定 ${section}／3 段橋板，守橋人在西岸等候。`);
    sections.forEach((element, index) => visible(element, index < section));
    beam.setAttribute('transform', `rotate(${-difference * 5} 115 242)`);
    position(weightPan, 0, difference * 4);
    position(gradePan, 0, -difference * 4);
    weights.forEach((element, index) => visible(element, index < weightsOnPan));
    gradeDots.forEach((element, index) => visible(element, index < required));
    loadDots.forEach((element, index) => visible(element, index < required));
    onward.hidden = !won;
    document.querySelector('#next-chapter').hidden = !won;

    left.hidden = right.hidden = !lifted && !won;
    left.disabled = won || trolleyPosition === 0;
    right.disabled = won || trolleyPosition === positions.length - 1;
    up.disabled = won || (lifted ? !lowered : weightsOnPan === weights.length);
    down.disabled = won || (lifted ? lowered : weightsOnPan === 0);
    action.disabled = won;
    up.textContent = lifted ? '↑ 提高' : '↑ 加配重';
    down.textContent = lifted ? '↓ 降低' : '↓ 減配重';
    up.setAttribute('aria-label', lifted ? '提高橋板' : '增加配重');
    down.setAttribute('aria-label', lifted ? '降低橋板' : '減少配重');
    action.textContent = won ? '吊橋已接通' : lifted ? '固定 E' : '起吊 E';

    if (won) {
      readout.textContent = '第七關完成｜三段橋板已接通';
    } else {
      const current = trolleyPosition === 0 ? '裝載臺' : `${spans[trolleyPosition - 1]}槽上方`;
      const status = lifted ? `${current} · ${lowered ? '橋面高度' : '吊高'}` : `配重 ${weightsOnPan}／橋板 ${required}`;
      readout.textContent = `第 ${section + 1}／3 段｜目標${spans[section]}槽 · ${status}`;
    }
  }

  function act(key) {
    if (key === 'r') {
      section = 0;
      weightsOnPan = 0;
      lifted = false;
      lowered = false;
      trolleyPosition = 0;
      output.textContent = '用 ↑／↓ 調整配重。秤桿打平後，按 E 起吊。';
      render();
      return;
    }
    if (section === sections.length) return;

    if (!lifted) {
      if (key === 'ArrowUp' && weightsOnPan < weights.length) weightsOnPan++;
      else if (key === 'ArrowDown' && weightsOnPan > 0) weightsOnPan--;
      else if (key !== 'e') return;
      if (key === 'e' && weightsOnPan === sectionWeights[section]) {
        lifted = true;
        output.textContent = '橋板已吊高。用 ←／→ 對準金色虛線的目標槽，再按 ↓ 降至橋面。';
      } else {
        const difference = weightsOnPan - sectionWeights[section];
        const balance = difference === 0 ? '秤桿已打平。' : difference < 0 ? '配重太輕。' : '配重太重。';
        output.textContent = key === 'e' ? `${balance}吊臂卡住，橋板仍在裝載臺。` : balance;
      }
    } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const next = trolleyPosition + (key === 'ArrowLeft' ? -1 : 1);
      if (next < 0 || next >= positions.length) return;
      if (lowered && next > 0 && next <= section) {
        output.textContent = '橋板碰到已接好的橋面。把它提高再移動。';
      } else {
        trolleyPosition = next;
        const current = trolleyPosition === 0 ? '裝載臺' : `${spans[trolleyPosition - 1]}槽上方`;
        output.textContent = `滑車在${current}。目標是金線標出的${spans[section]}槽。`;
      }
    } else if (key === 'ArrowUp' && lowered) {
      lowered = false;
      output.textContent = '橋板已提高，可以越過接好的橋面。';
    } else if (key === 'ArrowDown' && !lowered) {
      if (trolleyPosition > 0 && trolleyPosition <= section) {
        output.textContent = '下方已有橋板。先移到空槽。';
      } else {
        lowered = true;
        output.textContent = '橋板已降至橋面高度。';
      }
    } else if (key === 'e') {
      if (trolleyPosition !== section + 1) {
        output.textContent = '橋板與這個位置的扣件對不上。找出金色虛線的空槽。';
      } else if (!lowered) {
        output.textContent = '橋板在空槽上方。先降至橋面，才能扣緊。';
      } else {
        section++;
        if (section === sections.length) {
          output.textContent = '最後一枚橋扣合上。守橋人提起工具箱，沿著三盞橋燈走向對岸的舊燈塔。';
        } else {
          lifted = false;
          lowered = false;
          trolleyPosition = 0;
          output.textContent = '橋板已扣緊。滑車回到裝載臺，下一段橋板等你起吊。';
        }
      }
    } else {
      return;
    }
    render();
  }

  const action = mountCrossingControls(nav, act);
  const [left, up, down, right] = nav.querySelectorAll('button');
  left.setAttribute('aria-label', '滑車左移');
  right.setAttribute('aria-label', '滑車右移');
  left.textContent = '← 左移';
  right.textContent = '→ 右移';
  bindCrossingKeyboard(act);
  act('r');
})();
