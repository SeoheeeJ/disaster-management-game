// 연습 과제: 고정된 작은 시나리오를 3주만 운영하며, 교관이 화면을 하이라이트하고 알려 준다

const coach = { active: false, i: 0, shown: -1, timer: null, onDone: null, hl: [] };
const PH_INDEX = { prevent: 0, prepare: 1, respond: 2, recover: 3 };

// phase: 이 단계에서 보여 줄 말풍선, manual: 버튼으로 넘김, when: 이 조건이 되면 자동으로 다음으로
const COACH_STEPS = [
  { phase: 0, manual: true, target: ['alert', 'phasebar'], text: '연습 과제입니다. 위쪽의 위기경보 배지와 단계 표시를 보세요. 지금은 평시, 예방 단계라 "특이 동향 없음"입니다.' },
  { phase: 0, target: ['prep'], when: g => g.prep.hygiene >= 1, text: '예방 투자를 해 볼까요? 오른쪽 패널에서 "위생·보건 인프라"의 [구매]를 눌러 보세요.' },
  { phase: 0, target: ['next'], when: g => g.prepWeek >= 1, text: '이제 위쪽의 [다음 주] 버튼으로 시간을 보내세요. 재난이 언제 올지는 모릅니다.' },
  { phase: 1, manual: true, target: ['alert', 'phasebar'], text: '인근국 발생 보도가 나와 대비 단계에 들어왔습니다. 경보는 "관심"입니다. 한국의 감염병 위기경보도 해외 발생 시 관심에서 시작합니다. 대비 항목이 열렸어요.' },
  { phase: 1, target: ['prep'], when: g => g.prep.stock >= 1, text: '"병상·물자 비축"을 구매해 보세요. 대응이 시작되기 전에만 싸게 갖출 수 있는 대비입니다.' },
  { phase: 1, target: ['prep'], when: g => g.research.identify.level > 0 || g.research.identify.done, text: '인근국 정보를 활용해 병원체 연구를 미리 시작할 수 있습니다. "정보·연구"에서 [보통]을 눌러 보세요.' },
  { phase: 1, target: ['next'], when: g => g.phase === 'respond', text: '[다음 주]를 눌러 국내 첫 환자가 나오는지 지켜보세요.' },
  { phase: 2, manual: true, target: ['map'], text: '국내 첫 환자가 확인되어 대응 단계입니다. 지도의 주황·붉은 점이 감염자입니다. 위쪽 도구로 히트맵과 점을 바꿔 볼 수 있어요.' },
  { phase: 2, manual: true, target: ['kpis', 'formula'], text: '지도 아래는 감염 지표와 재생산수입니다. Rt가 1 이상이면 유행이 커지고, 1 미만이면 줄어듭니다.' },
  { phase: 2, manual: true, target: ['col-charts'], text: '가운데는 곡선입니다. 중증 환자 곡선의 점선은 병상(의료 용량)이에요. 곡선이 점선을 넘으면 사망 위험이 커집니다.' },
  { phase: 2, target: ['policies'], when: g => g.policies.distance >= 1, text: '정책을 켜 볼까요? 오른쪽 "방역 정책"에서 거리두기 [1단계]를 눌러 보세요.' },
  { phase: 2, manual: true, target: ['formula'], text: '공식에서 "접촉" 항이 파란색으로 바뀌고 Rt가 줄었죠? 정책은 이 네 항 중 하나를 건드립니다.' },
  { phase: 2, target: ['map', 'zone-bar'], when: g => g.zoneActions.length > 0, text: '이번에는 지도입니다. 감염이 몰린 구역을 눌러 [지역 경보]를 시작해 보세요. 감염자가 많은 구역일수록 효과가 큽니다.' },
  { phase: 2, manual: true, target: ['laws-btn', 'calc-btn'], text: '위쪽의 [법·제도]에서 제도를 도입하고, [계산기]는 퀴즈를 풀 때 씁니다. 연습에서는 퀴즈가 나오지 않아요.' },
  { phase: 2, target: ['next'], when: g => g.over, text: '[다음 주]를 눌러 연습 3주를 마쳐 보세요.' },
];

function setHighlight(ids) {
  for (const id of coach.hl || []) {
    const el = document.getElementById(id);
    if (el) el.className = el.className.replace(/ ?coach-hl/g, '');
  }
  coach.hl = [];
  for (const id of ids || []) {
    const el = document.getElementById(id);
    if (el && !el.className.includes('coach-hl')) { el.className += ' coach-hl'; coach.hl.push(id); }
  }
}

function startPractice(onDone) {
  hideIntro();
  coach.onDone = onDone;
  scenario = makeScenario(PRACTICE_SEED);
  game = newGame(scenario, 'balanced');
  game.practice = true;           // 연습: 기록하지 않고 사건·퀴즈도 없다
  game.maxWeeks = 3;
  game.plan = { type: 'neighbor', newsWeek: 1, outbreakWeek: 2 };
  game.budget = 80;
  selectedZone = null;
  setSpeed(0, false);
  showGame();
  render();
  coach.active = true;
  coach.i = 0;
  coach.shown = -1;
  clearInterval(coach.timer);
  coach.timer = setInterval(coachTick, 300);
  coachTick();
}

function coachTick() {
  if (!coach.active || !game) return;
  const bubble = document.getElementById('coach');
  // 사건·속보 팝업이 떠 있는 동안에는 말풍선을 숨긴다
  if (!document.getElementById('modal').className.includes('hidden')) { bubble.className = 'coach hidden'; return; }
  let step = COACH_STEPS[coach.i];
  // 이미 지나간 단계이거나 조건을 채웠으면 건너뛴다
  while (step && (PH_INDEX[game.phase] > step.phase || (step.when && step.when(game)))) { coach.i += 1; coach.shown = -1; step = COACH_STEPS[coach.i]; }
  // 마지막 단계까지 끝났거나, 아직 이 단계에 이르지 않았으면 말풍선과 하이라이트를 거둔다
  if (!step || PH_INDEX[game.phase] < step.phase) { setHighlight([]); bubble.className = 'coach hidden'; return; }
  if (coach.shown !== coach.i) {
    coach.shown = coach.i;
    document.getElementById('coach-text').textContent = step.text;
    document.getElementById('coach-next').style.display = step.manual ? '' : 'none';
    drawAvatar(document.getElementById('coach-avatar'), 'coach');
  }
  setHighlight(step.target);
  bubble.className = 'coach';
}

function coachNext() {
  if (coach.active) { coach.i += 1; coach.shown = -1; coachTick(); }
}

function stopCoach() {
  coach.active = false;
  clearInterval(coach.timer);
  setHighlight([]);
  document.getElementById('coach').className = 'coach hidden';
}

// 연습이 끝났다: 짧은 정리를 보여 주고 도입부로 돌아간다
function endPractice(skipped) {
  stopCoach();
  const g = game, last = g.log[g.log.length - 1];
  const leave = () => {
    closeModal();
    $('game').className = 'hidden';
    game = null;
    const f = coach.onDone;
    coach.onDone = null;
    if (f) f();
  };
  if (skipped || !last) { leave(); return; }
  openModal('<h2>연습 과제 완료</h2><p>수고하셨습니다. 연습에서 해 본 일을 정리해 볼게요.</p><table class="score">' +
    '<tr><td>R0 (정책이 없을 때)</td><td>' + fmtNum(basicR0(g.base)) + '</td></tr><tr><td>마지막 주의 Rt (정책 반영)</td><td>' + fmtNum(last.rt) + '</td></tr>' +
    '<tr><td>현재 감염자</td><td>' + Math.round(last.cur) + '명</td></tr>' +
    '<tr><td>예방·대비 투자</td><td>' + PREP_ITEMS.reduce((a, it) => a + g.prep[it.id], 0) + '단계</td></tr>' +
    '<tr><td>쓴 정책</td><td>' + (last.pol || '없음') + '</td></tr><tr><td>지역 조치</td><td>' + g.zoneLog.length + '번</td></tr></table>' +
    '<p class="note">실전은 대응 최대 24주이고 사건과 퀴즈가 나옵니다. 연습에서 쓴 예산·정책은 실전에 이어지지 않습니다.</p>' +
    '<button id="practice-done" class="primary">본 과제로 ▸</button>');
  document.getElementById('modal-box').onclick = e => { if (e.target.id === 'practice-done') leave(); };
}

function bindCoach() {
  document.getElementById('coach-next').addEventListener('click', coachNext);
  document.getElementById('coach-skip').addEventListener('click', () => endPractice(true));
}
