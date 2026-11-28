// 재난관리 단계: 예방(평시) → 대비 → 대응 → 복구
// 단계는 시간표가 아니라 사건으로 바뀐다. 시드마다 다음 중 하나가 정해지고, 플레이어는 미리 알 수 없다.
//  - 인근국 선행(70%): 평시 1~3주 뒤 인근국 발생 보도 → 대비 단계 2~4주 → 국내 첫 환자 → 대응
//  - 국내 돌발(30%): 평시 1~3주 뒤 국내에서 바로 발생 → 대비 없이 대응 (늦게 발견되어 처음 감염자가 많음)

const BASE_SEED_CASES = 20; // 대응이 시작될 때의 처음 감염자 수(기본)

// 예방·대비 투자. phase: 언제부터 살 수 있는지. weight: 준비 점수에서의 비중
const PREP_ITEMS = [
  { id: 'hygiene', name: '위생·보건 인프라', phase: 'prevent', max: 2, cost: 12, weight: 10,
    desc: '상하수도·위생·보건소 기반을 다집니다. 접촉당 전파 확률이 단계마다 4% 줄어듭니다.' },
  { id: 'stock', name: '병상·물자 비축', phase: 'prepare', max: 2, cost: 12, weight: 25,
    desc: '병상과 장비를 미리 갖춥니다. 병상이 단계마다 10개 늘어납니다.' },
  { id: 'surveil', name: '감시체계 강화', phase: 'prepare', max: 2, cost: 10, weight: 25,
    desc: '조기 탐지 체계를 갖춥니다. 병원체 규명 기간이 단계마다 20%, 대응 시작 때의 처음 감염자 수가 10% 줄어듭니다.' },
  { id: 'drill', name: '훈련·인력 확보', phase: 'prepare', max: 2, cost: 8, weight: 15,
    desc: '대응 인력과 지휘체계를 훈련합니다. 정책으로 인한 협조도 하락폭이 단계마다 15% 줄어듭니다.' },
  { id: 'comms', name: '위험 소통 체계', phase: 'prepare', max: 2, cost: 6, weight: 15,
    desc: '재난문자와 언론 소통 체계를 점검합니다. 협조도가 단계마다 5 오릅니다.' },
  { id: 'border', name: '국경 검역 강화', phase: 'prepare', max: 2, cost: 10, weight: 10, only: 'neighbor',
    desc: '인근국에서 오는 사람을 검사합니다. 처음 감염자 수가 단계마다 15% 줄지만 대비 기간 동안 주당 경제 -1이 듭니다.' },
];

const NEWS = {
  quiet: '평시입니다. 특이한 감염병 동향은 없습니다.',
  neighbor: '[속보] 인근 국가에서 원인을 알 수 없는 감염병이 발생했다는 보도가 나왔습니다. 대비 단계에 들어갑니다.',
  neighborUpdate: '인근국의 환자가 늘고 있다는 보도가 이어집니다. 국내 의심 신고는 아직 없습니다.',
  outbreak: '[속보] 국내에서 첫 환자가 확인되었습니다. 대응 단계로 전환합니다.',
  surprise: '[속보] 국내에서 원인 불명의 환자가 집단으로 발생했습니다. 대비 없이 곧바로 대응 단계에 들어갑니다.',
};

function newPlan(scenario) {
  const r = seededRandom(scenario.seed + 4242);
  if (r() < 0.7) {
    const news = 1 + Math.floor(r() * 3), lead = 2 + Math.floor(r() * 3);
    return { type: 'neighbor', newsWeek: news, outbreakWeek: news + lead };
  }
  return { type: 'domestic', newsWeek: null, outbreakWeek: 1 + Math.floor(r() * 3) };
}

function newPrep() {
  const p = {};
  for (const it of PREP_ITEMS) p[it.id] = 0;
  return p;
}

function prepItemState(g, it) {
  if (it.only && g.plan.type !== it.only) return 'na';
  if (g.phase === 'prevent' && it.phase !== 'prevent') return 'locked';
  if (g.prep[it.id] >= it.max) return 'maxed';
  return g.budget >= it.cost ? 'ok' : 'poor';
}

function buyPrepItem(g, id) {
  const it = PREP_ITEMS.find(x => x.id === id);
  if (!it || (g.phase !== 'prevent' && g.phase !== 'prepare')) return false;
  if (prepItemState(g, it) !== 'ok') return false;
  g.budget -= it.cost;
  g.prep[id] += 1;
  logDecision(g, '구매: ' + it.name + ' ' + g.prep[id] + '단계');
  if (id === 'hygiene') g.base.pTrans *= 0.96;
  if (id === 'stock') g.base.beds += 10;
  if (id === 'comms') g.comp = Math.min(100, g.comp + 5);
  if (id === 'surveil') { const st = g.research.identify; if (st.supported && !st.done) { st.actual *= 0.8; st.nominal *= 0.8; } }
  return true;
}

function drillMult(g) { return Math.pow(0.85, g.prep.drill); }

// 지금까지의 준비 점수(0~100): 그 시나리오에서 살 수 있었던 투자 중 얼마나 갖췄는지
function prepScore(g) {
  let got = 0, total = 0;
  for (const it of PREP_ITEMS) {
    if (it.only && g.plan.type !== it.only) continue;
    if (g.plan.type === 'domestic' && it.phase !== 'prevent') continue; // 대비 단계가 없었으므로 살 수 없었다
    total += it.weight;
    got += it.weight * g.prep[it.id] / it.max;
  }
  return total ? Math.round(100 * got / total) : 100;
}

// 대응이 시작된다: 처음 감염자를 놓는다
function igniteOutbreak(g) {
  let n = BASE_SEED_CASES * (g.plan.type === 'domestic' ? 2 : 1);
  n *= Math.pow(0.9, g.prep.surveil) * Math.pow(0.85, g.prep.border);
  n = Math.max(5, Math.round(n));
  const s = g.model.state;
  s.S -= n;
  s.E2 += n;
  refreshLast(g.model);
  g.seedCases = n;
  g.phase = 'respond';
  g.phaseNote = { title: g.plan.type === 'domestic' ? '국내 돌발 발생' : '국내 첫 환자 발생',
    text: (g.plan.type === 'domestic' ? NEWS.surprise : NEWS.outbreak) + ' 처음 확인된 감염자는 ' + n + '명입니다.' };
  g.news.push(g.phaseNote.text);
}

// 평시·대비 단계의 한 주
function advancePrepWeek(g) {
  g.notes = [];
  g.phaseNote = null;
  g.prepWeek += 1;
  const lr = lawRunCosts(g);
  g.budget += weeklyIncome(g) - lr.cost;
  g.comp = Math.min(100, g.comp + 2);
  g.econ = Math.max(0, g.econ - lr.econ - (g.phase === 'prepare' ? g.prep.border : 0));
  tickLaws(g);
  progressResearch(g);
  const plan = g.plan;
  if (plan.type === 'neighbor' && g.prepWeek === plan.newsWeek) {
    g.phase = 'prepare';
    g.phaseNote = { title: '인근국 발생 보도', text: NEWS.neighbor };
    g.news.push(NEWS.neighbor);
  } else if (g.prepWeek === plan.outbreakWeek) {
    igniteOutbreak(g);
  } else {
    const line = g.phase === 'prepare' ? NEWS.neighborUpdate : NEWS.quiet;
    g.news.push(line);
    g.notes.push(line);
  }
}

// ---- 복구 단계 ----
const RECOVERY_OPTIONS = [
  { id: 'aid', name: '경제 지원금·상권 회복', cost: 8, desc: '피해를 본 가계와 상인을 지원합니다. 경제 +10' },
  { id: 'trust', name: '신뢰 회복', cost: 8, desc: '대응 과정을 공개하고 사후 평가를 발표합니다. 협조도 +12' },
  { id: 'medical', name: '의료 체계 복원', cost: 8, desc: '번아웃된 인력과 병상을 재정비합니다. 다음 유행 준비도 +15' },
  { id: 'reform', name: '제도·계획 정비', cost: 8, desc: '이번 경험을 법·제도와 대응 계획에 반영합니다. 다음 유행 준비도 +15' },
];

// 4주 동안 자연 회복(경제·협조도 +12)에 고른 복구 조치를 더한 결과
function computeRecovery(g, chosen) {
  let econ = g.econ + 12, comp = g.comp + 12, ready = prepScore(g);
  for (const id of chosen) {
    if (id === 'aid') econ += 10;
    if (id === 'trust') comp += 12;
    if (id === 'medical' || id === 'reform') ready += 15;
  }
  econ = clampNum(econ, ECON_FLOOR, 100); comp = clampNum(comp, 0, 100); ready = clampNum(ready, 0, 100);
  return { chosen, econ, comp, ready, score: Math.round(0.4 * econScore(econ) + 0.3 * comp + 0.3 * ready) };
}

function applyRecovery(g, chosen) {
  g.budget -= chosen.length * 8;
  for (const id of chosen) logDecision(g, '복구 조치: ' + RECOVERY_OPTIONS.find(o => o.id === id).name);
  g.recovery = computeRecovery(g, chosen);
  return g.recovery;
}

function recoveryScore(g) {
  return (g.recovery || computeRecovery(g, [])).score;
}

function gradeOf(score) {
  return score >= 85 ? 'A' : score >= 70 ? 'B' : score >= 50 ? 'C' : 'D';
}
