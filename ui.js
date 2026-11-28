// 화면 연결: 렌더링, 버튼, 한 주 진행 흐름

let game, scenario;
let speed = 0, untilDecision = false, playTimer = null; // 자동 재생: 0이면 멈춤

const $ = id => document.getElementById(id);

function pct(v) { return fmtPct(v); }

function setTerm(id, text, changed) {
  const el = $(id);
  el.textContent = text;
  el.className = changed ? 'changed' : '';
}

// Rt 추이: 매주 시작할 때의 Rt와, 지금 선택대로 갈 때의 Rt(마지막 점)
function rtSeries(g, nowRt) {
  const pts = g.log.map(l => ({ day: (l.week - 1) * 7, rt: l.rt }));
  pts.push({ day: g.week * 7, rt: nowRt });
  return pts;
}

// 평시·대비 단계에는 감염 지표 대신 브리핑과 투자 패널을 보여 준다
function renderPhase(g) {
  const prepPhase = g.phase === 'prevent' || g.phase === 'prepare';
  $('dash').className = prepPhase ? 'ph-prep' : 'ph-resp';
  renderPhaseBar(g);
  if (prepPhase) {
    $('week').textContent = g.prepWeek;
    $('week-unit').textContent = g.phase === 'prevent' ? '주 · 평시' : '주 · 대비';
    renderBriefing(g);
    renderPrep(g);
  } else {
    $('week-unit').textContent = '/ 24주';
  }
  return prepPhase;
}

function render() {
  const g = game, p = g.base, s = g.model.state;
  const eff = effectiveParams(g);
  const sRatio = s.S / p.N;

  // 전파 공식: 정책으로 바뀐 항을 강조한다
  setTerm('f-contacts', eff.contacts.toFixed(1), Math.abs(eff.contacts - p.contacts) > 1e-9);
  setTerm('f-p', eff.pTrans.toFixed(3), Math.abs(eff.pTrans - p.pTrans) > 1e-9);
  setTerm('f-days', eff.infDays.toFixed(1), Math.abs(eff.infDays - p.infDays) > 1e-9);
  setTerm('f-s', sRatio.toFixed(2), s.V > 0);
  $('r0').textContent = basicR0(eff).toFixed(2);
  const rt = basicR0(eff) * sRatio;
  $('rt').textContent = rt.toFixed(2);
  $('rt').className = 'big ' + (rt >= 1 ? 'up' : 'down');
  $('rt-note').textContent = rt >= 1 ? '유행이 커지는 중' : '유행이 줄어드는 중';

  const ind = indicators(g.model);
  $('m-cum').textContent = pct(ind.cumulativeRate);
  $('m-prev').textContent = pct(ind.prevalence);
  $('m-sev').textContent = pct(ind.severeRate);
  $('m-cfr').textContent = pct(ind.cfr);
  if (g.phase === 'respond' || g.phase === 'recover') $('week').textContent = g.week;
  $('m-dead').textContent = Math.round(s.D).toLocaleString();
  $('warn').textContent = s.I2 > p.beds ? '병상 초과! 치료받지 못한 중증 환자의 사망 확률이 올라갑니다.' : '';

  const prepPhase = renderPhase(g);
  renderGauges(g);
  renderAlert(g);
  if (!prepPhase) { renderResearch(g); renderPolicies(g); }
  renderScenario();
  $('laws-btn').className = g.lawsSeen ? '' : 'pulse';
  $('next').disabled = g.over || !!g.pendingEvent;
  $('tb-sub').textContent = scenario.era.name + ' · ' + scenario.country.name;
  renderSpeeds();
  renderExtras(g);
  drawMap($('map'), g, selectedZone, mapView);
  renderMapTools();
  if (!prepPhase) renderZoneBar(g);
  renderTip(g);

  drawChart($('chart-cur'), g.model.history, [
    { key: 'current', label: '현재 감염자', color: CHART_COLORS.current, fill: true },
  ], null, '현재 감염자 (명)');
  drawChart($('chart-cum'), g.model.history, [
    { key: 'cumulative', label: '누적 감염자', color: CHART_COLORS.cumulative, fill: true },
  ], null, '누적 감염자 (명)');
  drawChart($('chart-icu'), g.model.history, [
    { key: 'severe', label: '중증 환자', color: CHART_COLORS.severe, fill: true },
  ], { value: p.beds, label: '의료 용량 ' + p.beds + '개', color: CHART_COLORS.beds }, '중증 환자와 의료 용량');
  drawChart($('chart-rt'), g.model.history, [
    { key: 'rt', label: 'Rt', color: CHART_COLORS.rt, data: rtSeries(g, rt) },
  ], { value: 1, label: 'Rt = 1 (이 위면 확산, 아래면 감소)', color: '#b3261e' }, '재생산수 Rt 추이', { decimals: 1 });
}

// 자동 재생 버튼 표시
function renderSpeeds() {
  $('sp-btns').innerHTML = [[0, '❚❚ 멈춤'], [1, '1×'], [2, '2×'], [4, '4×'], [8, '8×']].map(([v, label]) =>
    '<button data-sp="' + v + '"' + (speed === v && !untilDecision ? ' class="on"' : '') + '>' + label + '</button>').join('');
  $('ff').className = untilDecision ? 'on' : '';
}

function setSpeed(v, decision) {
  speed = v;
  untilDecision = !!decision;
  renderSpeeds();
  scheduleNext();
}

function scheduleNext() {
  clearTimeout(playTimer);
  if (!speed || game.over) return;
  playTimer = setTimeout(() => {
    if (!$('modal').className.includes('hidden')) { scheduleNext(); return; }
    stepOnce();
  }, 1300 / speed);
}

function stepOnce() {
  if (!game || game.over || game.pendingEvent) return;
  advanceWeek(game);
  afterWeek();
}

// 한 주를 보낸 뒤: 결과 → 사건 카드 → 퀴즈 순서로 보여 준다
function afterWeek() {
  render();
  if (game.over && game.practice) { speed = 0; untilDecision = false; renderSpeeds(); endPractice(false); return; }
  if (game.over) {
    speed = 0; untilDecision = false; renderSpeeds();
    showRecovery(game, () => { render(); showResult(game); });
    return;
  }
  const steps = [];
  if (game.phaseNote) steps.push(done => showPhaseNote(game, done));
  if (game.pendingEvent) steps.push(done => showEvent(game, done));
  if (game.phase === 'respond' && !game.practice && game.week > 0 && game.week % 3 === 0) steps.push(done => showQuiz(game, done));
  if (steps.length && untilDecision) { speed = 0; untilDecision = false; renderSpeeds(); }
  (function next() {
    const step = steps.shift();
    if (step) step(() => { render(); next(); }); else scheduleNext();
  })();
}

// 병원체 정보는 규명이 끝나야 공개된다
function renderScenario() {
  const sc = scenario, known = game.research.identify.done;
  $('sc-title').textContent = sc.era.name + ' · ' + sc.country.name + ' · ' + (known ? sc.pathogen.name + ' 병원체' : '미확인 병원체');
  $('sc-goal').textContent = '난이도 ' + starText(sc.difficulty.stars);
  $('sc-country').textContent = countryNote(sc.country);
  $('sc-era').textContent = '쓸 수 있는 수단: ' + sc.era.tools;
  $('sc-pathogen').textContent = known
    ? sc.pathogen.note + ' (잠복 E1 ' + sc.params.e1Days + '일, 증상 전 전파 E2 ' + sc.params.e2Days +
      '일, 중증 비율 ' + Math.round(sc.params.severeRatio * 100) + '%)'
    : '병원체가 아직 규명되지 않았습니다. 잠복기, 증상 전 전파 기간, 중증 비율을 알 수 없습니다.';
  $('sc-traits').innerHTML = sc.traits.map(t => '<span class="chip" title="' + t.desc + '">' + t.name + '</span>').join('');
}

// 새 판을 뽑는다. autoStart가 true이면 임명장 화면을 건너뛰고 바로 시작한다.
function startScenario(seed, autoStart) {
  selectedZone = null;
  if (typeof coach !== 'undefined' && coach.active) stopCoach();
  hideIntro();
  clearTimeout(playTimer);
  speed = 0;
  untilDecision = false;
  scenario = makeScenario(seed);
  game = newGame(scenario);
  closeModal();
  if (autoStart) { showGame(); render(); return; }
  $('appoint').className = 'hidden';
  $('game').className = 'hidden';
  rollReveal(scenario, showAppoint);
}

// 임명장 화면에서 "임기 시작"
function beginTerm() {
  const go = () => { showGame(); render(); showLaws(game, true); }; // 임기 첫날 법·제도 창을 한 번 자동으로 연다
  // 도입부를 거쳐 왔으면 평시 첫날 장면을 보여 준다
  if (introFlow && !window.__noAnim) { introFlow = false; showStartScene(go); } else go();
}

function readSeed() {
  const v = Math.floor(Number($('seed').value));
  return v > 0 ? v : randomSeed();
}

function init() {
  $('start').addEventListener('click', beginTerm);
  $('research').addEventListener('click', e => {
    if (game.over || game.pendingEvent) return;
    const b = e.target.closest('[data-res]');
    if (b) setResearch(game, b.dataset.res, Number(b.dataset.lv));
    render();
  });
  $('policies').addEventListener('click', e => {
    if (game.over || game.pendingEvent) return;
    const b = e.target.closest('[data-pol]');
    if (b) setPolicy(game, b.dataset.pol, Number(b.dataset.lv));
    if (e.target.id === 'buy-beds') buyBeds(game);
    if (e.target.id === 'trust-btn') trustCampaign(game);
    render();
  });
  $('next').addEventListener('click', stepOnce);
  $('sp-btns').addEventListener('click', e => {
    const b = e.target.closest('[data-sp]');
    if (b) setSpeed(Number(b.dataset.sp), false);
  });
  bindZoneBar();
  bindPrep();
  initCalc();
  $('calc-btn').addEventListener('click', () => toggleCalc());
  $('laws-btn').addEventListener('click', () => {
    if (game.over || !$('modal').className.includes('hidden')) return;
    showLaws(game);
  });
  $('ff').addEventListener('click', () => setSpeed(8, true));
  $('tip-next').addEventListener('click', () => { game.tipShift = (game.tipShift || 0) + 1; renderTip(game); });
  $('sound').addEventListener('click', () => { toggleSound(); renderSoundBtn(); });
  bindSound();
  $('reset').addEventListener('click', () => startScenario(scenario.seed, true));
  $('new-scenario').addEventListener('click', () => startScenario(randomSeed()));
  $('redraw').addEventListener('click', () => startScenario(randomSeed()));
  $('load-seed').addEventListener('click', () => startScenario(readSeed()));
  window.addEventListener('resize', () => { if (game) render(); });
  bindIntro();
  bindCoach();
  bindHelp();
  $('ap-brief').addEventListener('click', showIntroMenu);
  showIntroMenu();
}

init();
