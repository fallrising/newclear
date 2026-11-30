(() => {
  const scene = document.querySelector('#scene');
  const readout = document.querySelector('#readout');
  const output = document.querySelector('output');
  const nav = document.querySelector('nav');
  const onward = document.querySelector('#onward');
  const epilogue = document.querySelector('#homefire-epilogue');
  const ending = document.querySelector('#homefire-ending');
  const notes = document.querySelector('#harbour-notes');
  const preview = scene.querySelector('#homefire-preview');
  const berths = [
    { name: '左岸', mark: '淺水', x: 250, deep: false, sheltered: false },
    { name: '中岸', mark: '避風・深水', x: 480, deep: true, sheltered: true },
    { name: '右岸', mark: '深水', x: 710, deep: true, sheltered: false },
  ];
  const boats = [
    { name: '燈匠舟', short: '燈匠舟', x: 250, y: 380, sail: '#dfcf98', needs: null },
    { name: '壓艙渡船', short: '渡船', x: 480, y: 405, sail: '#9ac2b6', needs: 'deep' },
    { name: '號燈船', short: '號燈船', x: 710, y: 380, sail: '#c4a99e', needs: 'sheltered' },
  ];
  const mooringY = 205;
  const prompt = '上下選來船、左右選泊位，打燈 E 後船才進港。泊妥後可再選空位調泊。';
  const svgNS = 'http://www.w3.org/2000/svg';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let selectedBoat;
  let selectedBerth;
  let moorings;
  let frame = null;
  let won;

  const berthLayer = scene.querySelector('#homefire-berths');
  const berthNodes = berths.map(({ name, mark, x }) => {
    const group = document.createElementNS(svgNS, 'g');
    group.classList.add('berth');
    group.setAttribute('transform', `translate(${x} 153)`);
    group.innerHTML = `
      <path class="pier" d="M-69-44H69v79H-69Z" fill="#23383b" stroke="#657d77" stroke-width="3"/>
      <use href="#homefire-pier"/>
      <path d="M-74 18h15v18h-15Zm133 0h15v18H59Z" fill="#203437" stroke="#b69572" stroke-width="2"/>
      <path class="quay-light" d="M-73 19h12v10h-12Zm133 0h12v10H60Z" fill="#789287"/>
      <text y="-68" fill="currentColor">${name}</text>
      <rect x="-93" y="-52" width="186" height="40" rx="8" fill="#183138" fill-opacity=".94"/>
      <text y="-23" fill="currentColor">${mark}</text>`;
    berthLayer.append(group);
    return group;
  });

  const boatLayer = scene.querySelector('#homefire-ships');
  const boatNodes = boats.map(({ short, sail }, i) => {
    const group = document.createElementNS(svgNS, 'g');
    group.classList.add('ship');
    const cargo = i === 1 ? `<path d="M-26 4h22v18h-22Zm29-5h19v23H3Z" fill="#a68760" stroke="#443529" stroke-width="3"/>` : '';
    const canvas = i === 2 ? 'M-2-42-24-12-8-16-16-2H-2Zm7 7v24l13-8Z' : 'M-1-42-24-3h23ZM6-31v20h17Z';
    group.innerHTML = `
      <ellipse class="selection" cy="7" rx="69" ry="41" fill="#ebc48a" fill-opacity=".12" stroke="#ffdb9a" stroke-width="4" stroke-dasharray="29 13"/>
      <path d="M-53 20q46 21 108 0c-18 23-91 29-108 0Z" fill="#80b8ae" fill-opacity=".39"/>
      <path d="M-51 8q51-26 102 0l-11 20H-39Z" fill="#4a372d" stroke="#bd9b73" stroke-width="3"/>
      <path d="M-43 8Q0-9 43 8l-9 11H-34Z" fill="#8b7055"/>
      <path d="M-16 22h48" stroke="#c5a180" stroke-width="2"/>
      <path d="M1-45v53m1-47 15 3-15 7" fill="none" stroke="#e5c396" stroke-width="3"/>
      <path d="${canvas}" fill="${sail}" stroke="#273d40" stroke-width="2"/>
      ${cargo}
      <circle cx="37" cy="6" r="21" fill="url(#homefire-gold)"/>
      <path d="M33 1h8v9h-8Z" fill="#ffe9b2"/>
      <text y="62">${short}</text>`;
    boatLayer.append(group);
    return group;
  });

  function place(boat, x, y) {
    boatNodes[boat].setAttribute('transform', `translate(${x} ${y})`);
  }

  function course(boat, berth) {
    const start = moorings[boat] === null ? boats[boat] : berths[moorings[boat]];
    const y = moorings[boat] === null ? start.y : mooringY;
    const end = berths[berth].x;
    if (moorings[boat] === berth) return '';
    return `M${start.x} ${y} C${start.x} ${y < 300 ? 282 : 330} 480 346 480 313 Q480 265 ${end} ${mooringY}`;
  }

  function render() {
    const count = moorings.filter(berth => berth !== null).length;
    won = count === boats.length;
    scene.classList.toggle('landed', won);
    epilogue.hidden = !won;
    onward.hidden = !won;
    notes.hidden = won;
    preview.setAttribute('d', won ? '' : course(selectedBoat, selectedBerth));
    preview.removeAttribute('data-result');
    for (const [i, node] of berthNodes.entries()) {
      node.classList.toggle('selected', i === selectedBerth && !won);
      node.classList.toggle('occupied', moorings.includes(i));
    }
    for (const [i, node] of boatNodes.entries()) {
      const berth = moorings[i];
      node.classList.toggle('selected', i === selectedBoat && !won);
      place(i, berth === null ? boats[i].x : berths[berth].x, berth === null ? boats[i].y : mooringY);
    }
    const berth = berths[selectedBerth];
    const occupant = moorings.indexOf(selectedBerth);
    const status = occupant === -1 ? '空位' : `有${boats[occupant].name}`;
    readout.textContent = won ? '第十關完成　｜　3／3 艘平安靠岸' :
      `${count}／3 艘靠岸　｜　${boats[selectedBoat].name} → ${berth.name}（${status}）`;
    signalButton.textContent = won ? '全船靠岸' : moorings[selectedBoat] === null ? '打燈 E' : '調泊 E';
    signalButton.disabled = won;
    for (const button of moveButtons) button.disabled = won;
  }

  function signal() {
    const berth = berths[selectedBerth];
    const boat = boats[selectedBoat];
    const previousBerth = moorings[selectedBoat];
    if (previousBerth === selectedBerth) {
      output.textContent = `${boat.name}已在${berth.name}。可選空著的泊位調泊。`;
      return;
    }
    let failure = '';
    if (moorings[0] === null && selectedBoat !== 0) {
      failure = '碼頭還沒纜繩。先接燈匠舟，其他船在港外等候。';
    } else if (boat.needs && !berth[boat.needs]) {
      failure = boat.needs === 'deep' ? '渡船吃水深，左岸太淺。船夫收住舵，等你的深水信號。' :
        '風從泊位直灌進來，裂帆的號燈船退回港口外。中岸有堤，可以避風。';
    } else if (moorings.includes(selectedBerth)) {
      const occupant = boats[moorings.indexOf(selectedBerth)];
      failure = occupant.needs === 'sheltered' ? `${berth.name}已有號燈船。它要留在避風處，請另選泊位。` :
        `${berth.name}已有${occupant.name}。可把它調到適合的空位，再打燈。`;
    }
    if (failure) {
      output.textContent = failure;
      preview.setAttribute('data-result', 'unsafe');
      return;
    }

    const finish = () => {
      frame = null;
      moorings[selectedBoat] = selectedBerth;
      render();
      if (won) {
        output.textContent = '最後一根纜繩繫好，三艘船都回到岸邊。天際開始泛白。';
        ending.focus({ preventScroll: true });
      } else if (previousBerth !== null) output.textContent = `${boat.name}已移到${berth.name}，${berths[previousBerth].name}空了出來。`;
      else if (selectedBoat === 0) output.textContent = '燈匠舟拋上纜繩。渡船吃水深，外頭還有一艘裂帆船，都在等信號。';
      else output.textContent = `${boat.name}已繫在${berth.name}。還有一艘船在等。`;
    };
    if (reducedMotion.matches) {
      finish();
      return;
    }
    output.textContent = `信號已送出。${boat.name}正往${berth.name}。`;
    preview.setAttribute('data-result', 'sending');
    signalButton.disabled = true;
    for (const button of moveButtons) button.disabled = true;
    const length = preview.getTotalLength();
    let start;
    function sail(now) {
      start ??= now;
      const progress = Math.min(1, (now - start) / 670);
      const point = preview.getPointAtLength(length * progress);
      place(selectedBoat, point.x, point.y);
      if (progress === 1) finish();
      else frame = requestAnimationFrame(sail);
    }
    frame = requestAnimationFrame(sail);
  }

  function act(key) {
    if (key === 'r') {
      const returnFocus = document.activeElement === ending || document.activeElement === onward;
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      selectedBoat = 0;
      selectedBerth = 1;
      moorings = boats.map(() => null);
      render();
      output.textContent = prompt;
      if (returnFocus) signalButton.focus({ preventScroll: true });
      return;
    }
    if (won || frame !== null) return;
    if (key === 'e') {
      signal();
      return;
    }
    const beforeBoat = selectedBoat;
    const beforeBerth = selectedBerth;
    if (key === 'ArrowUp') selectedBoat = Math.max(0, selectedBoat - 1);
    if (key === 'ArrowDown') selectedBoat = Math.min(boats.length - 1, selectedBoat + 1);
    if (key === 'ArrowLeft') selectedBerth = Math.max(0, selectedBerth - 1);
    if (key === 'ArrowRight') selectedBerth = Math.min(berths.length - 1, selectedBerth + 1);
    if (beforeBoat === selectedBoat && beforeBerth === selectedBerth) return;
    render();
    const boat = boats[selectedBoat];
    const berth = berths[selectedBerth];
    output.textContent = `選中${boat.name}，信號朝${berth.name}（${berth.mark}）。`;
  }

  const signalButton = mountCrossingControls(nav, act);
  const moveButtons = [...nav.querySelectorAll('button[aria-label]')];
  moveButtons.forEach((button, i) => {
    button.setAttribute('aria-label', ['選左一泊位', '選上一艘船', '選下一艘船', '選右一泊位'][i]);
  });
  bindCrossingKeyboard(act);
  act('r');
})();
