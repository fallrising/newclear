function reefOutcome(stage, lane) {
  const landing = lane + stage.flow;
  if (landing < 0 || landing > 2) return { landing, result: "outside" };
  return { landing, result: landing === stage.gap ? "clear" : "rock" };
}

const reefStages = [
  {gap: 1, flow: 1, start: 1},
  {gap: 1, flow: -1, start: 1},
  {gap: 2, flow: 1, start: 2}
];
const reefBoard = document.querySelector('#reef-stage');
const reefNav = document.querySelector('nav');
const reefOutput = document.querySelector('output');
const reefProgress = document.querySelector('#reef-progress');
const reefCourse = document.querySelector('#reef-course');
const reefReturn = document.querySelector('#return-ballast');
if(new URLSearchParams(location.search).get('via')==='ferry') reefReturn.href='ballast.html?via=ferry';
const reefToken = reefBoard.querySelector('#ferry-token');
const reefMarker = reefBoard.querySelector('#marker-pair');
const reefArrows = reefBoard.querySelector('#flow-arrows');
const reefLight = reefBoard.querySelector('#arrival-light');
const reefRocks = ['left', 'middle', 'right'].map(side => reefBoard.querySelector(`#reef-${side}`));
const reefCenters = [240, 480, 720];
const reefNames = ['左', '中', '右'];
const reefMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const reefPrompt = '左右選線，按 E 或「渡過」啟航。';
let reefIndex = 0;
let reefLane = reefStages[0].start;
let reefTimer = null;
let reefWon = false;

function reefPlace(element, x, y) {
  element.setAttribute('transform', `translate(${x} ${y})`);
}

function reefRender() {
  const stage = reefStages[reefIndex];
  reefRocks.forEach((rock, lane) => {
    rock.setAttribute('visibility', lane === stage.gap ? 'hidden' : 'visible');
  });
  reefPlace(reefMarker, reefCenters[stage.gap], 170);
  reefArrows.setAttribute('transform', `translate(480 260) scale(${stage.flow} 1)`);
  reefMarker.setAttribute('visibility', reefWon ? 'hidden' : 'visible');
  reefArrows.setAttribute('visibility', reefWon ? 'hidden' : 'visible');
  reefLight.setAttribute('visibility', reefWon ? 'visible' : 'hidden');
  reefBoard.classList.toggle('landed', reefWon);
  reefReturn.hidden = !reefWon;
  document.querySelector('#next-chapter').hidden = !reefWon;
  reefCrossButton.disabled = reefWon;
  reefCrossButton.textContent = reefWon ? '已靠岸' : '渡過 E';
  for (const button of reefHelm) button.disabled = reefWon;
  reefProgress.textContent = reefWon ? '第四關完成' : `第 ${reefIndex + 1}／3 渡｜缺口：${reefNames[stage.gap]}`;
  reefCourse.textContent = reefWon ? '' : `水流：向${stage.flow > 0 ? '右' : '左'}一線｜船：${reefNames[reefLane]}線`;
  reefPlace(reefToken, reefWon ? 700 : reefCenters[reefLane], reefWon ? 128 : 360);
}

function reefAct(key) {
  if (key === 'r') {
    clearTimeout(reefTimer);
    reefTimer = null;
    reefBoard.classList.remove('crossing');
    reefIndex = 0;
    reefLane = reefStages[0].start;
    reefWon = false;
    reefRender();
    reefOutput.textContent = reefPrompt;
    return;
  }
  if (reefWon || reefTimer !== null) return;

  if (key !== 'e') {
    const previousLane = reefLane;
    if (key === 'ArrowLeft') reefLane = Math.max(0, reefLane - 1);
    else if (key === 'ArrowRight') reefLane = Math.min(2, reefLane + 1);
    else return;
    if (previousLane === reefLane) return;
    reefOutput.textContent = `已選${reefNames[reefLane]}線，按 E 渡過。`;
    reefRender();
    return;
  }

  const stage = reefStages[reefIndex];
  const {landing, result} = reefOutcome(stage, reefLane);
  const finish = () => {
    reefTimer = null;
    reefBoard.classList.remove('crossing');
    if (result !== 'clear') {
      reefLane = stage.start;
      reefOutput.textContent = result === 'outside' ?
        '水流把船推出航道。已退回本渡，再選一次。' : `水流把船推到${reefNames[landing]}線，碰上礁石。再選一次。`;
    } else if (reefIndex === reefStages.length - 1) {
      reefWon = true;
      reefOutput.textContent = '第三道礁落在船尾。霧色轉白，晨光照上渡口。你靠岸了。';
    } else {
      reefIndex++;
      reefLane = reefStages[reefIndex].start;
      reefOutput.textContent = `船穿過缺口。前方第 ${reefIndex + 1} 渡，潮水向${reefStages[reefIndex].flow > 0 ? '右' : '左'}推。`;
    }
    reefRender();
  };

  if (!reefMotion.matches) reefBoard.classList.add('crossing');
  reefPlace(reefToken, landing < 0 ? 70 : landing > 2 ? 890 : reefCenters[landing], 170);
  if (reefMotion.matches) {
    finish();
  } else {
    reefTimer = setTimeout(finish, 380);
    reefCrossButton.disabled = true;
    for (const button of reefHelm) button.disabled = true;
  }
}

let reefCrossButton, reefHelm;
const reefParams = new URLSearchParams(location.search);
const rescueLink = document.querySelector('#take-helm');
if (reefParams.get('via') === 'ferry') rescueLink.href = 'reef.html?run=bell&via=ferry';
if (reefParams.get('run') === 'bell') {
  startBellRun();
} else {
  reefCrossButton = mountCrossingControls(reefNav, reefAct);
  reefHelm = reefNav.querySelectorAll('button[aria-label]');
  reefOutput.setAttribute('aria-atomic', 'true');
  bindCrossingKeyboard(reefAct);
  reefAct('r');
}
