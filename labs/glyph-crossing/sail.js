(() => {
  const legs = [
    { wind: -1, strength: '穩風', reef: false, entry: 0, gate: 1, distance: 1 },
    { wind: 1, strength: '強風', reef: true, entry: 1, gate: -1, distance: 2 },
    { wind: 0, strength: '弱風', reef: false, entry: -1, gate: -1, distance: 2 }
  ];
  const directions = ['左前', '正前', '右前'];
  const lanes = ['左', '中央', '右'];
  const scene = document.querySelector('#scene');
  const nav = document.querySelector('nav');
  const progress = document.querySelector('#sail-progress');
  const status = document.querySelector('#sail-status');
  const output = document.querySelector('output');
  const onward = document.querySelector('#onward');
  const wind = scene.querySelector('#sail-wind');
  const ribbons = scene.querySelectorAll('#sail-telltales path');
  const gate = scene.querySelector('#sail-gate');
  const track = scene.querySelector('#sail-visited');
  const course = scene.querySelector('#sail-course');
  const craft = scene.querySelector('#sail-craft');
  const full = scene.querySelector('#sail-full');
  const reefed = scene.querySelector('#sail-reefed');
  const luff = scene.querySelector('#sail-luff');
  const trim = scene.querySelector('#sail-trim');
  const arrival = scene.querySelector('#sail-arrival');
  let legIndex;
  let heading;
  let shortSail;
  let path;

  const x = lane => 480 + lane * 177;
  const y = reach => 392 - reach * 78;

  function visible(element, show) {
    element.setAttribute('visibility', show ? 'visible' : 'hidden');
  }

  function render() {
    const won = legIndex === legs.length;
    const leg = legs[Math.min(legIndex, legs.length - 1)];
    const lane = path.at(-1);
    const reach = path.length - 1;
    const facingWind = heading === leg.wind;
    const boatX = x(lane);
    const boatY = y(reach);
    const turn = heading * 60;
    const windAngle = 90 + leg.wind * 48;
    const windsockLength = legIndex === 1 ? 1.24 : legIndex === 2 ? .74 : 1;
    const courseLane = lane + heading;
    const courseX = x(courseLane);
    const blocked = facingWind || Math.abs(courseLane) > 1;
    const courseY = y(reach + 1);
    wind.setAttribute('transform', `rotate(${windAngle}) scale(${windsockLength})`);
    ribbons.forEach((ribbon, i) => visible(ribbon, !won && (legIndex === 1 || i < (legIndex === 2 ? 1 : 2))));
    gate.setAttribute('transform', `translate(${x(leg.gate)} ${y(leg.distance)})`);
    craft.setAttribute('transform', won ? 'translate(254 235) rotate(-35)' : `translate(${boatX} ${boatY}) rotate(${turn})`);
    trim.setAttribute('transform', `scale(${heading > leg.wind ? 1 : -1} 1)`);
    visible(full, won || (!facingWind && !shortSail));
    visible(reefed, !won && !facingWind && shortSail);
    visible(luff, !won && facingWind);
    luff.setAttribute('transform', shortSail ? 'scale(.72)' : '');
    visible(arrival, won);
    visible(course, !won);
    visible(wind, !won);
    visible(gate, !won);
    visible(track, !won);
    track.setAttribute('d', path.map((position, i) => `${i === 0 ? 'M' : 'L'}${x(position)} ${y(i)}`).join(' '));
    course.setAttribute('d', `M${boatX} ${boatY - 5} ${courseX} ${courseY}`);
    course.setAttribute('stroke', blocked ? '#e5a682' : '#f9da94');
    course.setAttribute('stroke-dasharray', blocked ? '2 9' : '7 9');
    onward.hidden = !won;
    document.querySelector('#next-chapter').hidden = !won;

    left.disabled = won || heading === -1;
    right.disabled = won || heading === 1;
    raise.disabled = won || !shortSail;
    lower.disabled = won || shortSail;
    action.disabled = won;
    action.textContent = won ? '航道已過' : '駛一段 E';
    progress.textContent = won ? '第八關完成｜已到舊燈塔外灣' :
      `第 ${legIndex + 1}／3 航道 · ${reach}／${leg.distance} 段 · ${lanes[leg.gate + 1]}門`;
    status.textContent = won ? '' :
      `${leg.strength}從${directions[leg.wind + 1]}來 · 船頭${directions[heading + 1]} · ${shortSail ? '縮帆' : '全帆'}`;
  }

  function sail(leg) {
    if (heading === leg.wind) return '船頭正迎風，帆拍打、船不走。轉舵避開來風，讓風從帆側吹過。';
    if (leg.reef && !shortSail) return '強風把全帆壓得太斜。先按 ↓ 縮帆，再駛一段。';
    if (!leg.reef && shortSail) return '縮帆的推力不夠。先按 ↑ 展帆，再駛一段。';
    const nextLane = path.at(-1) + heading;
    if (nextLane < -1 || nextLane > 1) return '再朝外會離開航道。轉舵朝內，從這裡續航。';
    path.push(nextLane);
    if (path.length <= leg.distance) return '船已駛過一段。再看船頭的虛線能否通到金色浮標門。';
    if (nextLane !== leg.gate) {
      path = [leg.entry];
      return '船到了出口水線，但沒穿過浮標門。退回本航道起點，重選航線。';
    }
    legIndex++;
    if (legIndex === legs.length) return '船穿過最後一對浮標，在舊燈塔外灣放下工具和燈油。';
    path = [legs[legIndex].entry];
    return legIndex === 1 ? '風帶拉長，強風換到右前方。縮帆後再進第二道。' :
      '風弱了，轉為正前方。展帆後斜駛兩段，繞過迎風的直線。';
  }

  function act(key) {
    if (key === 'r') {
      legIndex = 0;
      heading = 0;
      shortSail = false;
      path = [legs[0].entry];
      output.textContent = '←／→ 轉舵，↑ 展帆、↓ 縮帆。按 E 沿船頭的虛線駛一段。';
      render();
      return;
    }
    if (legIndex === legs.length) return;
    const leg = legs[legIndex];
    if (key === 'ArrowLeft' && heading > -1) heading--;
    else if (key === 'ArrowRight' && heading < 1) heading++;
    else if (key === 'ArrowUp' && shortSail) shortSail = false;
    else if (key === 'ArrowDown' && !shortSail) shortSail = true;
    else if (key !== 'e') return;

    if (key === 'e') {
      output.textContent = sail(leg);
    } else if (key === 'ArrowUp' || key === 'ArrowDown') {
      const adjustment = shortSail ? '帆面已縮小。' : '全帆已展開。';
      const condition = heading === leg.wind ? '風仍正對船頭。' : '讓風從帆側吹過，再駛一段。';
      output.textContent = adjustment + condition;
    } else {
      output.textContent = heading === leg.wind ? '風正對船頭，帆鬆垂拍打。把船頭轉離來風方向。' :
        `帆已朝風的另一側拉開。船頭${directions[heading + 1]}，目前${shortSail ? '縮帆' : '全帆'}。`;
    }
    render();
  }

  const action = mountCrossingControls(nav, act);
  const [left, raise, lower, right] = nav.querySelectorAll('button');
  left.textContent = '← 左轉';
  right.textContent = '→ 右轉';
  raise.textContent = '↑ 展帆';
  lower.textContent = '↓ 縮帆';
  left.setAttribute('aria-label', '船頭左轉');
  right.setAttribute('aria-label', '船頭右轉');
  raise.setAttribute('aria-label', '展帆');
  lower.setAttribute('aria-label', '縮帆');
  bindCrossingKeyboard(act);
  act('r');
})();
