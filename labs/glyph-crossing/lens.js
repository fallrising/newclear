(() => {
  const scene = document.querySelector('#scene');
  const nav = document.querySelector('nav');
  const output = document.querySelector('output');
  const readout = document.querySelector('#readout');
  const nextChapter = document.querySelector('#next-chapter');
  const onward = document.querySelector('#onward');
  const mirrors = [
    { name: '甲', x: 242, y: 227, start: 3 },
    { name: '乙', x: 478, y: 227, start: 0 },
    { name: '丙', x: 708, y: 227, start: 2 },
    { name: '丁', x: 242, y: 370, start: 1 },
    { name: '戊', x: 478, y: 370, start: 1 },
    { name: '己', x: 708, y: 370, start: 1 },
  ];
  const source = { x: 88, y: 370 };
  const receiver = { x: 840, y: 227 };
  const shutters = [{ x: 360, y: 370 }, { x: 595, y: 227 }];
  const stops = [...mirrors, ...shutters, source, receiver];
  const headings = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const angleNames = ['橫', '左高右低', '直', '左低右高'];
  const prompt = '點選鏡子或用方向鍵選鏡，按 E 或「旋鏡」轉一格。金色光路在遇到擋板或桌沿時中斷。';
  const svgNS = 'http://www.w3.org/2000/svg';
  const mirrorLayer = scene.querySelector('#lens-mirrors');
  const ray = scene.querySelectorAll('#lens-ray polyline');
  const spark = scene.querySelector('#lens-spark');
  let selected;
  let angles;
  let won;

  const mirrorNodes = mirrors.map(({ name, x, y }, i) => {
    const group = document.createElementNS(svgNS, 'g');
    group.classList.add('mirror-control');
    group.setAttribute('transform', `translate(${x} ${y})`);
    // The two pointer rows leave a one-unit gap at the board's midpoint.
    const hitY = i < 3 ? -74 : -72;
    group.innerHTML = `
      <g aria-hidden="true">
        <use href="#lens-mount"/>
        <g class="selection-collar" fill="none" stroke="#ffdd98" stroke-width="4">
          <circle r="44"/>
          <path d="M0-51v7m0 88v7M-51 0h7m88 0h7"/>
        </g>
        <g class="optic">
          <path d="M-37 5H37" stroke="#122024" stroke-width="17" stroke-linecap="round"/>
          <path d="M-34 0H34" stroke="#a27f55" stroke-width="13" stroke-linecap="round"/>
          <path class="glass" d="M-34 0H34" stroke-width="7" stroke-linecap="round"/>
          <path d="M-27-1H23" stroke="#fff3d4" stroke-opacity=".83" stroke-width="2" stroke-linecap="round"/>
        </g>
        <rect class="mirror-plaque" x="-85" y="-60" width="54" height="49" rx="6"/>
        <text class="mirror-name" x="-58" y="-35" dominant-baseline="central">${name}</text>
      </g>
      <foreignObject x="-97" y="${hitY}" width="146" height="144">
        <button class="mirror-hit" type="button" aria-label="${name}鏡"></button>
      </foreignObject>`;
    mirrorLayer.append(group);
    return group;
  });
  const mirrorButtons = mirrorNodes.map((node, i) => {
    const button = node.querySelector('button');
    button.addEventListener('click', () => selectMirror(i));
    return button;
  });

  function trace() {
    let position = source;
    let heading = 0;
    const points = [source];
    const touched = new Set();
    const visited = new Set();
    while (true) {
      const [dx, dy] = headings[heading];
      const edge = {
        x: dx === 0 ? position.x : dx > 0 ? 915 : 45,
        y: dy === 0 ? position.y : dy > 0 ? 452 : 182,
      };
      let next = edge;
      let distance = Math.abs(edge.x - position.x) + Math.abs(edge.y - position.y);
      for (const stop of stops) {
        const x = stop.x - position.x;
        const y = stop.y - position.y;
        const forward = dx * x + dy * y;
        if (dx * y === dy * x && forward > 0 && forward < distance) {
          next = stop;
          distance = forward;
        }
      }
      if (shutters.includes(next)) {
        points.push({ x: next.x + (dx > 0 ? -16 : 17), y: next.y });
        return { points, touched, end: '擋板' };
      }
      points.push(next);
      if (next === receiver) return { points, touched, arrived: true, end: '接光筒亮了' };
      if (next === edge) return { points, touched, end: '桌沿' };
      if (next === source) return { points, touched, end: '燈源' };
      const index = mirrors.indexOf(next);
      const visit = `${index}:${heading}`;
      if (visited.has(visit)) return { points, touched, end: '鏡間迴路' };
      visited.add(visit);
      touched.add(index);
      heading = (angles[index] - heading + 4) % 4;
      position = next;
    }
  }

  function render() {
    const path = trace();
    const points = path.points.map(({ x, y }) => `${x},${y}`).join(' ');
    const endpoint = path.points.at(-1);
    won = path.arrived === true;
    ray.forEach(line => line.setAttribute('points', points));
    spark.setAttribute('cx', endpoint.x);
    spark.setAttribute('cy', endpoint.y);
    mirrorNodes.forEach((node, i) => {
      const active = i === selected && !won;
      node.classList.toggle('selected', active);
      node.classList.toggle('lit', path.touched.has(i));
      node.querySelector('.optic').setAttribute('transform', `rotate(${angles[i] * 45})`);
      mirrorButtons[i].setAttribute('aria-pressed', active);
      mirrorButtons[i].disabled = won;
    });
    scene.classList.toggle('landed', won);
    onward.hidden = !won;
    nextChapter.hidden = !won;
    for (const button of moveButtons) button.disabled = won;
    turnButton.disabled = won;
    turnButton.textContent = won ? '航標已亮' : '旋鏡 E';
    readout.textContent = won ? '第九關完成　｜　航標已亮' :
      `${mirrors[selected].name}鏡 · ${angleNames[angles[selected]]}　｜　光止於${path.end}`;
    return path;
  }

  function selectMirror(index) {
    if (won) return;
    if (mirrorButtons.includes(document.activeElement)) {
      mirrorButtons[index].focus({ preventScroll: true });
    }
    if (selected === index) return;
    selected = index;
    render();
    output.textContent = `選中${mirrors[index].name}鏡，鏡面${angleNames[angles[index]]}。`;
  }

  function act(key) {
    if (key === 'r') {
      const focused = document.activeElement;
      selected = 3;
      angles = mirrors.map(mirror => mirror.start);
      render();
      output.textContent = prompt;
      if (mirrorButtons.includes(focused)) mirrorButtons[selected].focus({ preventScroll: true });
      if ([readout, onward, nextChapter].includes(focused)) turnButton.focus({ preventScroll: true });
      return;
    }
    if (won) return;
    if (key !== 'e') {
      if (key === 'ArrowLeft' && selected % 3 > 0) selectMirror(selected - 1);
      if (key === 'ArrowRight' && selected % 3 < 2) selectMirror(selected + 1);
      if (key === 'ArrowUp' && selected >= 3) selectMirror(selected - 3);
      if (key === 'ArrowDown' && selected < 3) selectMirror(selected + 3);
      return;
    }
    angles[selected] = (angles[selected] + 1) % angleNames.length;
    const path = render();
    if (won) {
      output.textContent = '金光沿著塔壁升起。外海有一盞燈回答，接著又有兩盞。船夫說：「家在那一頭，我們回去吧。」';
      readout.focus({ preventScroll: true });
    } else {
      output.textContent = `${mirrors[selected].name}鏡已轉向。光止於${path.end}。`;
    }
  }

  const turnButton = mountCrossingControls(nav, act);
  const moveButtons = [...nav.querySelectorAll('button[aria-label]')];
  moveButtons.forEach((button, i) => {
    button.setAttribute('aria-label', ['選左鏡', '選上鏡', '選下鏡', '選右鏡'][i]);
  });
  bindCrossingKeyboard(act);
  act('r');
})();
