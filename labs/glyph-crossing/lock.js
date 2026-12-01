(() => {
  const phase = document.querySelector('#lock-phase');
  const levels = document.querySelector('#lock-levels');
  const output = document.querySelector('output');
  const nav = document.querySelector('nav');
  const onward = document.querySelector('#onward');
  const chamberWater = document.querySelector('#lock-chamber-water');
  const entryLeaf = document.querySelector('#entry-leaf');
  const exitLeaf = document.querySelector('#exit-leaf');
  const keeper = document.querySelector('#lock-keeper');
  const wheel = document.querySelector('#lock-wheel');
  const launch = document.querySelector('#lock-launch');
  const arrival = document.querySelector('#lock-arrival');

  const stations = ['入口閘', '水輪', '出口閘'];
  const centers = [300, 480, 660];
  const harbor = 1;
  const river = 3;
  const arrivalParams = new URLSearchParams(location.search);
  const tender = arrivalParams.get('tender') === '1';
  if (arrivalParams.get('run') === 'bell') onward.href = 'reef.html?run=bell' + (arrivalParams.get('via') === 'ferry' ? '&via=ferry' : '');
  if (tender) {
    document.querySelector('#tender-at-gate').setAttribute('visibility','visible');
  }
  const prompt = tender ? '掌閘人提著銅鈴走上岸。「你留在水輪。水位齊了就搖鈴，入口交給我。」' : '船在港口等候。先對齊港口和閘室的水位，再開入口閘。';
  const actions = mountCrossingControls(nav, act);
  const [left, up, down, right] = nav.querySelectorAll('button[aria-label]');
  left.setAttribute('aria-label', '走向左側');
  right.setAttribute('aria-label', '走向右側');
  up.setAttribute('aria-label', '升高水位');
  down.setAttribute('aria-label', '降低水位');

  let station;
  let chamberLevel;
  let entryOpen;
  let aboard;
  let won;

  function surface(level) {
    return 391 - 26 * level;
  }

  function render() {
    const level = aboard ? (won ? river : chamberLevel) : harbor;
    phase.textContent = won ? '第五關完成' :
      `第 ${aboard ? 2 : 1}／2 道閘 · ${stations[station]}${entryOpen ? '（入口已開）' : ''}`;
    levels.textContent = `水位｜港口 ${harbor} · 閘室 ${chamberLevel} · 內河 ${river}`;
    chamberWater.setAttribute('transform', `translate(0 ${surface(chamberLevel)})`);
    entryLeaf.setAttribute('transform', `translate(0 ${entryOpen ? -148 : 0})`);
    exitLeaf.setAttribute('transform', `translate(0 ${won ? -148 : 0})`);
    keeper.setAttribute('transform', `translate(${centers[station]} 0)`);
    wheel.setAttribute('transform', `rotate(${(chamberLevel - 2) * 55})`);
    launch.setAttribute('transform', `translate(${won ? 761 : aboard ? 480 : 190} ${surface(level)})`);
    arrival.setAttribute('visibility', won ? 'visible' : 'hidden');
    onward.hidden = !won;
    document.querySelector('#next-chapter').hidden = !won;

    left.disabled = won || station === 0;
    right.disabled = won || station === 2;
    up.disabled = down.disabled = won || station !== 1;
    actions.disabled = won;
    actions.textContent = won ? '已過閘' :
      station === 0 ? (entryOpen ? '關入口閘 E' : '開入口閘 E') :
      station === 1 ? (tender && !aboard && chamberLevel === harbor ? '搖鈴接船 E' : '看水尺 E') : '開出口閘 E';
  }

  function adjustWater(direction) {
    if (station !== 1) return;
    if (entryOpen) {
      output.textContent = '入口閘還開著，水輪轉不動。回左側把入口閘關上。';
      return;
    }
    const next = chamberLevel + direction;
    if (next < harbor || next > river) {
      output.textContent = '水輪到頭了。閘室水位只能在 1 至 3 格之間。';
      return;
    }
    chamberLevel = next;
    render();
    const target = aboard ? river : harbor;
    if (tender && !aboard && chamberLevel === harbor) {
      output.textContent = '水位齊了。掌閘人已在入口等你的鈴聲。';
      return;
    }
    output.textContent = chamberLevel === target ? `水位齊了。去${aboard ? '右側開出口' : '左側開入口'}閘。` :
      `閘室水位${direction > 0 ? '升' : '降'}了一格。`;
  }

  function interact() {
    if (station === 1) {
      const target = aboard ? river : harbor;
      if (tender && !aboard && chamberLevel === harbor) {
        aboard = true;
        entryOpen = false;
        output.textContent = '你搖了一聲鈴。她提閘接船，再落閘回了兩聲。你仍在水輪旁，可以升水了。';
        render();
      } else if (entryOpen) {
        output.textContent = '先關入口閘，才能轉動水輪。';
      } else if (chamberLevel === target) {
        output.textContent = aboard ? '閘室和內河水位齊平。去右側開出口閘。' : '閘室和港口水位齊平。去左側開入口閘。';
      } else {
        output.textContent = `用 ↑／↓ 把閘室水位調到和${aboard ? '內河' : '港口'}一樣。`;
      }
      return;
    }
    if (station === 0) {
      if (entryOpen) {
        entryOpen = false;
        output.textContent = '入口閘落下，渡船留在閘室。去水輪前調到內河水位。';
      } else if (chamberLevel !== harbor) {
        output.textContent = aboard ? '入口兩側水位不齊。船已進閘室，接著對齊內河水位。' :
          '入口兩側水位不齊，閘門推不動。讓閘室水位對齊港口。';
      } else {
        entryOpen = !(tender && !aboard);
        output.textContent = aboard ? '入口閘再次抬起，船還在閘室。開出口前要先關入口。' :
          '入口閘抬起，渡船進了閘室。再按 E 關閘。';
        if (!entryOpen) output.textContent = '你的船剛過門檻，掌閘人就放下閘板，敲了兩聲鈴。水輪交給你。';
        aboard = true;
      }
      render();
      return;
    }

    if (!aboard) {
      output.textContent = '渡船還在港口。先開入口閘，接船進閘室。';
    } else if (entryOpen) {
      output.textContent = '入口閘還開著。先關入口閘，再開出口閘。';
    } else if (chamberLevel !== river) {
      output.textContent = '出口兩側水位不齊，閘門推不動。讓閘室水位對齊內河。';
    } else {
      won = true;
      output.textContent = '出口閘抬起，渡船順著內河滑出閘室。一盞岸燈在霧裡亮了。';
      render();
    }
  }

  function act(key) {
    if (key === 'r') {
      station = 0;
      chamberLevel = 2;
      entryOpen = aboard = won = false;
      output.textContent = prompt;
      render();
      return;
    }
    if (won) return;

    if (key === 'ArrowUp' || key === 'ArrowDown') {
      adjustWater(key === 'ArrowUp' ? 1 : -1);
    } else if (key === 'e') {
      interact();
    } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const next = station + (key === 'ArrowLeft' ? -1 : 1);
      if (next < 0 || next >= stations.length) return;
      station = next;
      output.textContent = station === 1 ? '水輪｜用 ↑／↓ 升降閘室水位。' : `走到${stations[station]}，按 E 操作閘門。`;
      render();
    }
  }

  bindCrossingKeyboard(act);
  act('r');
})();
