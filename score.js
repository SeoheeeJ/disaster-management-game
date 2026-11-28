// 채점, 해설, 기록 저장

// 인명·의료·경제를 같은 비중으로 평가한다 (목표를 고르는 기능은 없앴다)
const SCORE_WEIGHTS = { lives: 1 / 3, med: 1 / 3, eco: 1 / 3 };

// 아무 정책도 쓰지 않았을 때의 곡선 (비교용)
function runBaseline(scenario) {
  const m = createModel(scenario.params);
  for (let i = 0; i < MAX_WEEKS; i++) stepWeek(m);
  return m;
}

function peakOf(history, key) {
  return Math.max(...history.map(h => h[key]));
}

// 경제 점수: 경제(-50~100)를 0~100으로 환산한다. 0 이하(경제 위기)에서도 비용이 계속 점수에 반영된다.
function econScore(e) {
  return clamp((e - ECON_FLOOR) / (100 - ECON_FLOOR) * 100, 0, 100);
}

function computeSummary(g, baseline) {
  const hist = g.model.history, st = g.model.state;
  const bst = baseline.state;
  const peakSevere = peakOf(hist, 'severe');
  const beds = g.base.beds;
  // 임시시설을 열고 닫아도 공정하도록, 주마다 그때의 병상 대비 중증 환자 비율의 최댓값을 쓴다
  let worstRatio = peakSevere / beds;
  if (g.log.length) worstRatio = Math.max(...g.log.map(l => l.severe / l.beds));
  const lives = clamp(100 * (1 - st.D / Math.max(1, bst.D)), 0, 100);
  const med = worstRatio <= 1 ? 100 : clamp(100 / worstRatio, 0, 100);
  const eco = econScore(g.econ);
  const w = SCORE_WEIGHTS;
  // 종합 점수: 대응 결과 85% + 예방·대비 7.5% + 복구 7.5%
  const resp = Math.round(lives * w.lives + med * w.med + eco * w.eco);
  const prep = prepScore(g), rec = recoveryScore(g);
  const raw = Math.round(resp * 0.85 + prep * 0.075 + rec * 0.075);
  // 어려운 판일수록 점수를 후하게, 쉬운 판일수록 박하게 보정한다 (★1 ×0.90 ~ ★5 ×1.10)
  const diffStars = g.scenario.difficulty.stars;
  const diffMult = 0.9 + 0.05 * (diffStars - 1);
  const score = Math.min(100, Math.round(raw * diffMult));
  return {
    lives, med, eco, score, raw, resp, prep, rec, diffStars, diffMult,
    stars: score >= 75 ? 3 : score >= 55 ? 2 : 1,
    deaths: st.D, baseDeaths: bst.D,
    peakSevere, beds, worstRatio,
    peakCurrent: peakOf(hist, 'current'),
    basePeakCurrent: peakOf(baseline.history, 'current'),
    basePeakWeek: Math.round(baseline.history.reduce((a, h) => (h.current > a.current ? h : a)).day / 7),
    cum: indicators(g.model).cumulativeRate,
    baseCum: indicators(baseline).cumulativeRate,
    cfr: indicators(g.model).cfr,
  };
}

// 수업 개념과 연결한 해설
function makeComments(g, sm) {
  const out = [];
  const N = g.base.N;
  if (sm.worstRatio > 1) {
    out.push('중증 환자가 최고 ' + Math.round(sm.peakSevere) + '명이었고, 병상 대비 최대 ' +
      Math.round((sm.worstRatio - 1) * 100) + '%를 넘겼습니다. 치료받지 못한 중증 환자의 사망 확률이 올라 치명률이 ' +
      (sm.cfr * 100).toFixed(1) + '%가 되었습니다. 곡선을 낮추거나 병상을 늘려 의료 용량 선 아래로 맞추는 것이 평탄화의 목표입니다.');
  } else {
    out.push('중증 환자가 병상(' + sm.beds + '개)을 넘지 않아 의료 체계가 버텼습니다. 치명률은 ' + (sm.cfr * 100).toFixed(1) + '%입니다.');
  }
  const drop = 1 - sm.peakCurrent / sm.basePeakCurrent;
  out.push('현재 감염자 최고점은 무대응(' + Math.round(sm.basePeakCurrent) + '명) 대비 ' + Math.round(drop * 100) +
    '% 낮아졌고, 누적 발생 비율은 ' + (sm.baseCum * 100).toFixed(0) + '%에서 ' + (sm.cum * 100).toFixed(0) +
    '%가 되었습니다. 평탄화는 총 감염자보다 최고점을 낮추고 시간을 버는 일입니다.');
  if (g.firstPolicyWeek === null) {
    out.push('이번 판에서는 정책을 쓰지 않았습니다. 같은 조건에서 정책을 쓰면 어떻게 달라지는지 다시 해 보세요.');
  } else {
    out.push('첫 정책은 ' + g.firstPolicyWeek + '주차에 시작했고, 무대응이었다면 ' + sm.basePeakWeek +
      '주차에 정점이었습니다. 잠복기(E1·E2)와 지연 때문에 정책 효과는 1~2주 뒤에야 곡선에 나타납니다.');
  }
  const isoWeeks = g.log.filter(l => l.anyPolicy).length;
  if (g.scenario.params.e2Days >= 3 && isoWeeks > 0 && g.log.every(l => l.rt >= 1 || !l.anyPolicy)) {
    out.push('이 병원체는 증상 전 전파(E2)가 ' + g.scenario.params.e2Days +
      '일로 깁니다. 격리와 검사는 증상 후 기간만 줄이므로, 접촉 수를 줄이는 정책이 더 필요했습니다.');
  }
  out.push(...phaseComments(g, sm));
  out.push(...lawComments(g));
  out.push(...researchComments(g));
  out.push(...zoneComments(g));
  if (g.comp < 40) out.push('협조도가 ' + Math.round(g.comp) + '까지 떨어져 정책 효과가 약해졌습니다. 규제의 강도와 기간은 상충 관계입니다.');
  if (g.econ < 0) out.push('경제가 위기선(0) 아래(' + Math.round(g.econ) + ')까지 내려갔습니다. 강한 규제를 오래 유지하면 세수와 예산이 줄고 회복도 늦어집니다. 지원금·휴업 보상, 규제 완화(출구 전략)로 경제와 재원을 지킬 수 있습니다.');
  else if (g.econ < 50) out.push('경제 수준이 낮습니다(' + Math.round(g.econ) + '). 정책 비용과 유행 피해가 함께 영향을 줍니다.');
  return out;
}

// 법·제도 해설
function lawComments(g) {
  const names = g.laws.adopted.map(id => lawById(id).name);
  const own = g.laws.own.map(id => lawById(id).name);
  const intro = g.lawLog.map(l => lawById(l.id).name);
  const out = ['이번 판의 법·제도: ' + names.join(', ') + '.' + (own.length ? ' (내 나라가 원래 가진 제도: ' + own.join(', ') + ')' : '') +
    (intro.length ? ' 직접 도입한 제도: ' + intro.join(', ') + '.' : ' 새로 도입한 제도는 없습니다.')];
  if (lawActive(g, 'advisory')) out.push('권고 중심 체계는 협조도가 덜 깎이지만 조치의 효과가 약하고, 법적 근거가 약한 강한 조치는 반발이 큽니다. 법은 정책의 도구 상자와 한계를 정합니다.');
  if (lawActive(g, 'broad')) out.push('광범위 권한형은 강한 조치를 바로 쓸 수 있지만 협조도가 더 크게 깎이고, 절차적 안전장치가 약하면 권한 남용 논란으로 이어질 수 있습니다.');
  if (lawActive(g, 'kdcpa')) out.push('감염병예방법형은 격리와 마스크 효과를 높이지만, 역학조사 정보 공개를 둘러싼 개인정보 문제를 함께 관리해야 합니다.');
  const issues = g.eventLog.filter(e => ['역학조사 정보 공개 논란', '권한 남용 논란', '법적 근거 논란'].includes(e.title));
  if (issues.length) out.push('법·제도 관련 사건: ' + issues.map(e => e.title + '(' + e.choice + ')').join(', ') + '.');
  return out;
}

// 예방·대비·복구 단계 해설
function phaseComments(g, sm) {
  const pl = g.plan, out = [];
  const bought = PREP_ITEMS.reduce((a, it) => a + g.prep[it.id], 0);
  if (pl.type === 'neighbor') {
    out.push('이번 시나리오는 평시 ' + pl.newsWeek + '주 뒤 인근국 발생 보도가 나오고, 그로부터 ' + (pl.outbreakWeek - pl.newsWeek) +
      '주 뒤 국내 첫 환자가 나온 경우였습니다. 대비 단계에 ' + bought + '단계를 투자했고(준비 점수 ' + sm.prep + '점) 대응 시작 때의 감염자는 ' +
      g.seedCases + '명이었습니다. 감시체계와 국경 검역은 처음 감염자 수를 줄이고, 비축·훈련은 대응 때의 여력을 만듭니다.');
  } else {
    out.push('이번 시나리오는 국내에서 바로 발생한 경우였습니다(평시 ' + pl.outbreakWeek + '주 뒤). 대비 단계 없이 대응으로 넘어갔고, 늦게 발견되어 처음 감염자가 ' +
      g.seedCases + '명으로 많았습니다. 이때는 평시에 해 둔 예방 투자(위생 인프라 ' + g.prep.hygiene + '단계)가 전부입니다. 감염병은 예고 없이 시작될 수 있습니다.');
  }
  const rc = g.recovery;
  out.push('복구 단계의 점수는 ' + sm.rec + '점입니다' + (rc && rc.chosen.length ? ' (고른 조치 ' + rc.chosen.length + '개).' : '.') +
    ' 복구는 경제·신뢰를 되살리는 데서 끝나지 않고, 다음 유행에 대한 준비도(' + Math.round(rc ? rc.ready : sm.prep) + ')를 높이는 일입니다.');
  return out;
}

function zoneComments(g) {
  if (!g.zoneLog.length) return ['지도의 지역 조치를 쓰지 않았습니다. 감염이 몰린 구역을 찾아 경보·캠페인·봉쇄를 써 보면 효과의 차이를 볼 수 있습니다.'];
  const acts = g.zoneLog.filter(z => z.id !== 'facility');
  if (!acts.length) return ['임시시설만 사용했습니다. 임시시설은 곡선을 낮추지 않고 의료 용량만 늘립니다.'];
  const avg = acts.reduce((a, z) => a + z.share, 0) / acts.length;
  const out = ['지역 조치를 ' + acts.length + '번 썼고, 조치 당시 그 구역에는 전체 감염자의 평균 ' + Math.round(avg * 100) + '%가 있었습니다. ' +
    (avg >= 0.2 ? '감염이 몰린 구역을 잘 겨냥했습니다.' : '감염자가 적은 구역에 쓴 경우가 많아, 조치 비용에 비해 전체 효과가 작았습니다. 감염이 번지는 구역의 고리를 따라가 보세요.')];
  return out;
}

function researchComments(g) {
  const r = g.research, out = [], era = g.scenario.era.name;
  if (r.identify.done && r.identify.doneWeek === 0) {
    out.push('인근국 정보를 활용해 대응이 시작되기 전(대비 단계)에 병원체 규명을 마쳤습니다. 그래서 첫 주부터 격리가 제 효과를 냈습니다.');
  } else if (r.identify.done) {
    out.push('병원체 규명은 ' + r.identify.doneWeek + '주차에 끝났습니다. 그 전에는 병원체 특징을 몰라 증상자 격리 효과가 절반이었습니다.');
  } else {
    out.push('끝까지 병원체를 규명하지 못했습니다. 원인을 모르면 검사·추적을 쓸 수 없고 격리도 효과가 절반입니다.');
  }
  if (r.vaccine.supported) {
    out.push(r.vaccine.done
      ? '백신은 ' + r.vaccine.doneWeek + '주차에 완성되어 접종이 가능했습니다. 개발 중에는 곡선 평탄화로 시간을 벌어야 합니다.'
      : '백신은 끝내 완성되지 못했습니다(진행 ' + Math.round(r.vaccine.progress) + '%). 개발 시간이 걸리므로 그동안 정책으로 유행을 눌러야 했습니다.');
  } else {
    out.push(era + '에는 백신을 만들 수 없어 접촉과 전파 확률을 줄이는 정책만 쓸 수 있었습니다.');
  }
  if (r.treatment.supported && r.treatment.done) {
    out.push('치료제는 ' + r.treatment.doneWeek + '주차에 완성되어 중증 환자의 사망 확률이 낮아졌습니다. 치료제는 전파를 막지 못하고 치명률만 낮춥니다.');
  } else if (r.treatment.supported) {
    out.push('치료제는 완성되지 못했습니다(진행 ' + Math.round(r.treatment.progress) + '%).');
  }
  return out;
}

// ---- 기록 저장 (브라우저 localStorage) ----
const RECORD_KEY = 'epidemic-leader-records';

function loadRecords() {
  try { return JSON.parse(localStorage.getItem(RECORD_KEY)) || []; } catch (e) { return []; }
}

// 시도끼리 비교할 값들 (게임 기록과 사후 평가의 비교표에서 같이 쓴다)
function recordMetrics(g, sm) {
  const log = g.log;
  return { score: sm.score, deaths: Math.round(sm.deaths), peak: Math.round(sm.peakCurrent), eco: Math.round(sm.eco), fp: g.firstPolicyWeek,
    worst: Math.round(sm.worstRatio * 100), zones: g.zoneLog.filter(z => z.id !== 'facility').length, lawsAdded: g.lawLog.length,
    minEcon: log.length ? Math.round(Math.min(...log.map(l => l.econ))) : null, minComp: log.length ? Math.round(Math.min(...log.map(l => l.comp))) : null };
}

function saveRecord(g, sm) {
  const all = loadRecords();
  const prevSame = all.filter(r => r.seed === g.scenario.seed);
  const prevBest = prevSame.reduce((a, r) => Math.max(a, r.score), -1);
  const rec = Object.assign({ seed: g.scenario.seed, stars: sm.stars, econ: Math.round(sm.eco),
    prep: sm.prep, rec: sm.rec, resp: sm.resp, t: Date.now(), title: g.scenario.era.name + ' ' + g.scenario.country.name }, recordMetrics(g, sm));
  all.push(rec);
  try { localStorage.setItem(RECORD_KEY, JSON.stringify(all.slice(-200))); } catch (e) { /* 저장 실패는 무시 */ }
  return { rec, prevBest, broke: prevBest >= 0 && sm.score > prevBest, first: prevBest < 0 };
}

function topRecords(n) {
  return loadRecords().sort((a, b) => b.score - a.score).slice(0, n);
}
