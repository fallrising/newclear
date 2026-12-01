class ReefRun {
  static WIDTH = 960;
  static BOAT_Y = 315;
  static MIN_X = 100;
  static MAX_X = 860;
  static FINISH = 1400;
  static PIER_X = 625;
  static CRUISE = 90;
  static SLOW = 32;
  static DRIFT = 45;
  static CAST_RANGE = 125;
  static ROCK_RADIUS = 36;
  static CHART = Object.freeze([
    Object.freeze({ x: 460, at: 760, bank: 0 }),
    Object.freeze({ x: 540, at: 1140, bank: 960 }),
  ]);

  constructor() {
    this.reset();
  }

  reset() {
    this.x = 480;
    this.distance = 0;
    this.towing = false;
    this.finished = false;
    this.status = "drifting";

    this._time = 0;
    this._boatVX = 0;
    this._impact = 0;
    this.recoiling = 0;
    this._skiffX = 275;
    this._skiffY = 76;
    this._skiffVX = 0;
    this._skiffVY = 0;

    // Screen coordinates. Entries stay in chart order and scroll with distance.
    this.rocks = ReefRun.CHART.map(({ x, at, bank }) => ({
      x, bank,
      y: ReefRun.BOAT_Y - at,
    }));
  }

  get y() { return ReefRun.BOAT_Y; }
  get skiffX() { return this._skiffX; }
  get skiffY() { return this._skiffY; }

  cast() {
    if (this.finished) return "inactive";

    if (this.towing) {
      this.towing = false;
      this.status = "slipped";
      return "released";
    }

    if (this.recoiling > 0) return "coiling";
    if (Math.hypot(this.skiffX - this.x, this.skiffY - this.y) > ReefRun.CAST_RANGE) {
      return "far";
    }

    this.towing = true;
    this.status = "towing";
    return "caught";
  }

  step(dtSeconds, steer, slow) {
    if (this.finished || !Number.isFinite(dtSeconds) || dtSeconds <= 0) return "";

    const dt = Math.min(dtSeconds, 0.1);
    const slices = Math.ceil(dt * 120);
    const h = dt / slices;
    const turn = Math.sign(steer) || 0;
    let event = "";

    for (let i = 0; i < slices; i++) {
      const next = this._advance(h, turn, slow);
      if (next === "finish") return next;
      if (next === "lost" || (next === "rock" && !event)) event = next;
    }
    return event;
  }

  _advance(h, steer, slow) {
    const R = ReefRun;
    this._time += h;
    this.recoiling = Math.max(0, this.recoiling - h);
    this._impact = Math.max(0, this._impact - h);

    const bumped = this._impact > 0;
    const speed = (slow ? R.SLOW : R.CRUISE) * (bumped ? 0.55 : 1);
    const travel = Math.min(speed * h, R.FINISH - this.distance);
    this.distance += travel;

    const crossCurrent = 21 * Math.sin(this.distance / 125);
    const targetVX = steer * (slow ? 125 : 200) + crossCurrent;
    this._boatVX += (targetVX - this._boatVX) * (1 - Math.exp(-(bumped ? 3 : 9) * h));
    const nextX = this.x + this._boatVX * h;
    this.x = Math.max(R.MIN_X, Math.min(R.MAX_X, nextX));
    if (this.x !== nextX) this._boatVX = 0;

    if (this.towing) {
      const trailX = this.x - this._boatVX * 0.24;
      const trailY = this.y + (slow ? 97 : 123);
      this._skiffVX += (14 * (trailX - this.skiffX) - 6 * this._skiffVX) * h;
      this._skiffVY += (14 * (trailY - this.skiffY) - 6 * this._skiffVY) * h;
    } else {
      // Slowing lets the current bring an overshot skiff back toward the ferry.
      const driftVX = 18 * Math.sin(this._time * 0.8);
      const blend = 1 - Math.exp(-4 * h);
      this._skiffVX += (driftVX - this._skiffVX) * blend;
      this._skiffVY += (travel / h - R.DRIFT - this._skiffVY) * blend;
    }
    this._skiffX += this._skiffVX * h;
    this._skiffY += this._skiffVY * h;
    const bankX = Math.max(65, Math.min(R.WIDTH - 65, this.skiffX));
    if (bankX !== this.skiffX) {
      this._skiffX = bankX;
      this._skiffVX = 0;
    }

    let event = "";
    for (let i = 0; i < this.rocks.length; i++) {
      const rock = this.rocks[i];
      rock.y = this.y + this.distance - R.CHART[i].at;

      // Each visible spur reaches from its charted tip to its own bank.
      const distanceFromSpur = (x,y) => {
        const nearX = Math.max(Math.min(rock.bank,rock.x), Math.min(x, Math.max(rock.bank,rock.x)));
        return Math.hypot(x - nearX, y - rock.y);
      };
      if (this._impact === 0 &&
          distanceFromSpur(this.x,this.y) < R.ROCK_RADIUS + 24) {
        const away = rock.bank === 0 ? 1 : -1;
        this._boatVX = away * 230;
        this._impact = 0.65;
        event = "rock";
      }

      if (this.towing &&
          distanceFromSpur(this.skiffX,this.skiffY) < R.ROCK_RADIUS + 15) {
        this.towing = false;
        this.status = "lost";
        this.recoiling = 1.4;
        this._skiffVX = (Math.sign(this.skiffX - rock.x) || 1) * 110;
        this._impact = Math.max(this._impact, 0.45);
        event = "lost";
      }
    }

    if (this.distance >= R.FINISH && Math.abs(this.x - R.PIER_X) < 70) {
      this.finished = true;
      if (this.towing) {
        this.towing = false;
        this.status = "delivered";
      }
      return "finish";
    }

    return event;
  }
}

function startBellRun() {
  const get = id => document.getElementById(id);
  const run = new ReefRun();
  const boat = get('ferry-token');
  const skiff = get('run-skiff');
  const ropes = [get('tow-rope'), get('rope-shadow')];
  const rocks = [get('reef-left'), get('reef-right')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const south = new URLSearchParams(location.search).get('via') === 'ferry';
  const soloLock = 'lock.html?run=bell' + (south ? '&via=ferry' : '');
  const notes = {
    far: '繩頭落進水裡，還差一截。收回來，再靠近些。',
    caught: '她把繩套上船頭。「拉住了！」小艇拖在你身後，轉彎要留餘地。',
    released: '你鬆開拖索。她把繩圈留在手裡，只要靠得夠近就能再接。',
    lost: '小艇擦礁，繩結脫了！她還在招手。',
    coiling: '散繩還在水裡，等繩圈收回來再拋。',
    rock: '礁石擦過船底，渡船頓了一下。',
  };

  let underway = false;
  let paused = false;
  let slow = false;
  let previousTime = null;
  let frame;
  let flash = 0;
  let pulse = 0;
  const held = new Map();

  get('distress-call').hidden = true;
  reefNav.hidden = true;
  get('run-controls').hidden = false;
  reefBoard.setAttribute('aria-label','渡船與斷槳小艇，水道前方有兩座礁石');
  document.title = '斷纜灣 · 霧渡口';
  document.querySelector('h1').textContent = '斷纜灣';
  get('reef-intro').textContent = '槳只剩半截。掌閘人在小艇上敲著銅鈴：「帶我一程！你進閘，我替你落門。」';
  for (const id of ['reef-middle','marker-pair','lane-ticks','flow-arrows'])
    get(id).setAttribute('visibility','hidden');
  rocks.forEach((rock,i) => {
    const towardsBank = i === 0 ? -1 : 1;
    for (let n=1; n<=8; n++) {
      const stone = document.createElementNS('http://www.w3.org/2000/svg','use');
      stone.setAttribute('href','#rc-basalt');
      stone.setAttribute('transform','translate(' + n * 82 * towardsBank + ' ' + ((n%3)-1)*6 + ') rotate(' + (n%4)*19 + ')');
      rock.prepend(stone);
    }
  });
  for (const id of ['rescue-tackle','reef-left','reef-right'])
    get(id).setAttribute('visibility','visible');

  function withinReach() {
    return run.recoiling === 0 && Math.hypot(run.x - run.skiffX, run.y - run.skiffY) <= ReefRun.CAST_RANGE;
  }

  function paint() {
    const together = run.towing || run.status === 'delivered';
    const steer = [...held.values()].at(-1) || Math.sign(pulse);
    const heel = motion.matches || paused || !underway || run.finished ? 0 : steer * 9;
    boat.setAttribute('transform', 'translate(' + run.x + ' ' + run.y + ') rotate(' + heel + ') scale(.73)');
    skiff.setAttribute('transform', 'translate(' + run.skiffX + ' ' + run.skiffY + ')');
    get('bell-signal').setAttribute('visibility',together ? 'hidden' : 'visible');
    const rope = together ? 'M' + run.x + ' ' + (run.y + 32) + ' Q' +
      ((run.x + run.skiffX)/2 + (slow ? 20 : 10)) + ' ' + (run.skiffY - 38) + ' ' + run.skiffX + ' ' + (run.skiffY - 26) : '';
    for (const line of ropes) line.setAttribute('d',rope);
    rocks.forEach((rock,i) => rock.setAttribute('transform','translate(' + run.rocks[i].x + ' ' + run.rocks[i].y + ') scale(.72)'));
    get('run-foam').setAttribute('visibility', motion.matches ? 'hidden' : 'visible');
    get('run-foam').setAttribute('transform','translate(0 ' + (run.distance % 92) + ')');
    // The lock pier emerges ahead of the ferry near the end of the run.
    get('rc-dock').setAttribute('transform','translate(-70 ' + (run.distance - ReefRun.FINISH + 215) + ')');
    get('arrival-light').setAttribute('transform',get('rc-dock').getAttribute('transform'));
    get('arrival-light').setAttribute('visibility',run.distance > ReefRun.FINISH - 240 ? 'visible' : 'hidden');
    const range = !together && withinReach();
    const castLabel = together ? '解索 E' : run.recoiling > 0 ? '收繩中' : range ? '接住她的繩 E' : '拋索 E';
    if (get('cast').textContent !== castLabel) get('cast').textContent = castLabel;
    get('cast').classList.toggle('in-range', range && underway && !paused);
    get('port').classList.toggle('steering', steer < 0);
    get('starboard').classList.toggle('steering', steer > 0);
    const stretch = run.distance < 700 ? '斷槳灘' : run.distance < 1220 ? '雙礁口' : '潮閘外港';
    const progress = run.finished ? '第四關完成' : run.distance >= ReefRun.FINISH ?
      (run.x < ReefRun.PIER_X ? '向右靠上亮燈的棧橋 →' : '← 向左靠上亮燈的棧橋') : stretch + ' · 餘 ' + Math.ceil((ReefRun.FINISH - run.distance)/50) + ' 船身';
    if (reefProgress.textContent !== progress) reefProgress.textContent = progress;
    const course = together ? '拖索已繫' : range ? '小艇在拋索範圍內' : '拖索在船上';
    if (reefCourse.textContent !== course) reefCourse.textContent = course;
    reefBoard.classList.toggle('scraped', flash > 0);
  }

  function controls() {
    get('sail-run').hidden = underway || run.finished;
    for (const id of ['port','starboard','brake','cast','pause-run']) get(id).hidden = !underway || run.finished;
    get('retry-run').hidden = !underway;
    for (const id of ['port','starboard','brake','cast']) get(id).disabled = paused || run.finished;
    get('pause-run').disabled = !underway || run.finished;
    get('pause-run').textContent = paused ? '繼續航行' : '暫停';
    get('brake').setAttribute('aria-pressed',String(slow));
    get('brake').textContent = slow ? '放帆 ↓' : '收帆 ↓';
    get('next-chapter').hidden = reefReturn.hidden = !run.finished;
  }

  function tick(now) {
    const dt = previousTime === null ? 0 : Math.min(.1,(now - previousTime)/1000);
    previousTime = now;
    const steer = [...held.values()].at(-1) || Math.sign(pulse);
    const event = run.step(dt,steer,slow);
    pulse = Math.sign(pulse) * Math.max(0,Math.abs(pulse) - dt);
    flash = Math.max(0,flash - dt);
    if (event === 'finish') {
      held.clear();
      pulse = 0;
      const rescued = run.status === 'delivered';
      get('next-chapter').href = soloLock + (rescued ? '&tender=1' : '');
      reefOutput.textContent = rescued ? '兩隻船一起靠岸。她揣著銅鈴跳上石階，先你一步跑到入口閘。' :
        '貨船到了。岸上沒人接纜，你把繩繞上木樁，自己走向閘輪。';
      controls();
    } else {
      if (event) { reefOutput.textContent = notes[event]; flash = .6; }
      frame = requestAnimationFrame(tick);
    }
    paint();
  }

  function sail() {
    if (underway || run.finished) return;
    underway = true;
    reefOutput.textContent = '水流把你往礁口送。可以靠近小艇拋索，也可以繼續送貨。';
    controls();
    frame = requestAnimationFrame(tick);
  }

  function pause() {
    if (!underway || run.finished) return;
    paused = !paused;
    held.clear();
    pulse = 0;
    previousTime = null;
    if (paused) cancelAnimationFrame(frame);
    else frame = requestAnimationFrame(tick);
    controls();
    paint();
  }

  function reset() {
    cancelAnimationFrame(frame);
    held.clear();
    pulse = flash = 0;
    previousTime = null;
    underway = paused = slow = false;
    run.reset();
    reefOutput.textContent = '接舵後船會前進。按住 ← → 操舵，↓ 收放帆，靠近小艇按 E 拋索。';
    controls();
    paint();
  }

  get('sail-run').onclick = sail;
  function onDeckAction(button,action) {
    // Secondary touches may never synthesize a click while another finger holds the helm.
    let secondaryTouchHandled = false;
    button.onpointerdown = () => { secondaryTouchHandled = false; };
    button.onpointerup = e => {
      if (e.pointerType === 'touch' && !e.isPrimary) {
        secondaryTouchHandled = true;
        action();
      }
    };
    button.onclick = e => {
      if (!secondaryTouchHandled || e.detail === 0) action();
      secondaryTouchHandled = false;
    };
  }
  onDeckAction(get('cast'), () => { reefOutput.textContent = notes[run.cast()]; paint(); });
  onDeckAction(get('brake'), () => { slow = !slow; reefOutput.textContent = slow ? '帆收小了。船慢下來，順流的小艇會往前滑。' : '帆吃滿了風。渡船加速追上去。'; controls(); });
  get('retry-run').onclick = reset;
  get('pause-run').onclick = pause;
  for (const [id,dir] of [['port',-1],['starboard',1]]) {
    const button = get(id);
    button.onpointerdown = e => {
      button.setPointerCapture(e.pointerId);
      held.set(e.pointerId,dir);
      pulse = dir * .15;
    };
    button.onlostpointercapture = e => held.delete(e.pointerId);
    button.onclick = e => { if (!e.detail) pulse = dir * .2; };
  }
  window.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const key = e.key.toLowerCase();
    if (!['arrowleft','arrowright','arrowdown','e','r','p'].includes(key)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (key === 'r') reset();
    else if (key === 'p') pause();
    else if (!underway && key === 'e') sail();
    else if (underway && !paused && !run.finished) {
      if (key === 'e') get('cast').click();
      if (key === 'arrowdown') get('brake').click();
      if (key === 'arrowleft' || key === 'arrowright') {
        const direction = key === 'arrowleft' ? -1 : 1;
        held.set(key,direction);
        pulse = direction * .15;
      }
    }
  });
  window.addEventListener('keyup', e => held.delete(e.key.toLowerCase()));
  function suspend() { if (underway && !paused && !run.finished) pause(); }
  window.addEventListener('blur',suspend);
  window.addEventListener('pagehide',suspend);
  document.addEventListener('visibilitychange',() => { if (document.hidden) suspend(); });
  reset();
}
