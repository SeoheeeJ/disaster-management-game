// 게임 진행: 한 판의 상태와 "다음 주" 처리

const MAX_WEEKS = 24;
const ECON_FLOOR = -50; // 경제 위기: 0 아래로도 내려가며, 점수에는 이 값까지 반영된다

// 신뢰 회복 활동: 대응 중 언제든 쓸 수 있지만 3주 안에 반복하면 효과가 절반씩 줄어든다(경고 피로)
const TRUST_CAMPAIGN = { cost: 4, base: 6 };

function trustGain(g) {
  const recent = g.trustLog.filter(w => g.week - w < 3).length;
  return Math.round(TRUST_CAMPAIGN.base * Math.pow(0.5, recent) * 10) / 10;
}

function trustCampaign(g) {
  if (g.over || g.phase !== 'respond' || g.budget < TRUST_CAMPAIGN.cost || g.comp >= 100) return false;
  g.budget -= TRUST_CAMPAIGN.cost;
  g.comp = Math.min(100, g.comp + trustGain(g));
  g.trustLog.push(g.week);
  logDecision(g, '신뢰 회복 활동');
  return true;
}

function newGame(scenario) {
  // 대응이 시작되기 전에는 감염자가 없다. 첫 환자는 igniteOutbreak()에서 놓는다.
  const model = createModel(Object.assign({}, scenario.params, { seed: 0 }));
  const policies = {};
  for (const p of POLICIES) policies[p.id] = 0;
  const game = {
    scenario, model, policies,
    base: Object.assign({}, model.params), // 정책이 없을 때의 기본 변수
    week: 0, econ: 100, comp: scenario.start.comp, budget: scenario.start.budget,
    incomeMult: scenario.start.incomeMult,
    research: newResearch(scenario),
    mods: [], pending: [], log: [], notes: [], eventLog: [],
    zoneActions: [], zoneLog: [], zoneHist: [], // 지도에서 시작한 지역 조치와 그 기록, 주별 구역 감염자
    phase: 'prevent', plan: newPlan(scenario), prep: newPrep(), prepWeek: 0, news: [], phaseNote: null,
    recovery: null, seedCases: 0,
    over: false, firstPolicyWeek: null, pendingEvent: null,
    rnd: seededRandom(scenario.seed + 777), usedEvents: [],
    trustLog: [], decisions: [], laws: newLaws(scenario), lawLog: [], // 법·제도: 보유, 도입 중, 도입 기록
  };
  applyInitialLaws(game);
  return game;
}

// 결정 기록: 사후 평가(AAR)의 타임라인에 쓴다. 대응 중 결정은 "이번에 보낼 주"에 붙는다.
function logDecision(g, text) {
  const phase = g.phase === 'respond' ? 'respond' : g.phase === 'recover' ? 'recover' : 'prep';
  g.decisions.push({ phase, week: phase === 'respond' ? g.week + 1 : phase === 'prep' ? g.prepWeek + 1 : 0, text });
}

// 정책과 연구 투자가 지난번과 달라졌으면 결정으로 기록한다
function logChanges(g, prefix) {
  const snap = g._snap || { pol: {}, res: {} };
  for (const pol of POLICIES) {
    const a = snap.pol[pol.id] || 0, b = g.policies[pol.id];
    if (a !== b) logDecision(g, (prefix || '') + pol.name + ' ' + (pol.levels.length > 2 ? pol.levels[b].label : b ? '켬' : '끔'));
  }
  for (const t of RESEARCH) {
    const a = snap.res[t.id] || 0, b = g.research[t.id].level;
    if (a !== b) logDecision(g, (prefix || '') + t.name + ' 투자 ' + RESEARCH_LEVELS[b].label);
  }
  g._snap = { pol: Object.assign({}, g.policies), res: {} };
  for (const t of RESEARCH) g._snap.res[t.id] = g.research[t.id].level;
}

function policyText(g) {
  return POLICIES.filter(p => g.policies[p.id] > 0).map(p => (p.id === 'distance' ? p.name + ' ' + p.levels[g.policies[p.id]].label : p.name)).join(', ');
}

function weeklyIncome(g) {
  // 경제가 0 이하여도 최소한의 비상 재원(주당 2)은 남는다. 그래야 회복 수단에 쓸 예산이 완전히 막히지 않는다.
  return Math.max(2, Math.round(12 * Math.max(0, g.econ) / 100 * g.incomeMult));
}

function setPolicy(g, id, level) {
  const pol = POLICIES.find(p => p.id === id);
  if (!policyAvailable(g, pol)) return;
  g.policies[id] = level;
}

// 병상 확충: 예산을 쓰면 2주 뒤에 병상이 늘어난다
function buyBeds(g) {
  if (g.budget < BED_PURCHASE.cost || g.over) return false;
  g.budget -= BED_PURCHASE.cost;
  const add = Math.max(BED_PURCHASE.minAdd, Math.round(g.base.beds * BED_PURCHASE.ratio / 10) * 10);
  g.pending.push({ week: g.week + BED_PURCHASE.delayWeeks, beds: add });
  logDecision(g, '병상 확충 구매 (+' + add + '개, ' + BED_PURCHASE.delayWeeks + '주 뒤)');
  return true;
}

// 예산이 모자라면 비싼 유료 정책부터 끈다
function enforceBudget(g) {
  const income = weeklyIncome(g);
  // 연구 투자부터 줄인다 (비싼 것 먼저)
  const active = RESEARCH.filter(t => g.research[t.id].level > 0)
    .sort((a, b) => RESEARCH_LEVELS[g.research[b.id].level].cost - RESEARCH_LEVELS[g.research[a.id].level].cost);
  const runCost = () => sumPolicies(g).cost + researchCost(g) + zoneRunCosts(g).cost + lawRunCosts(g).cost;
  while (runCost() > g.budget + income && active.length) {
    const t = active.shift();
    g.research[t.id].level = 0;
    g.notes.push('예산 부족으로 ' + t.name + ' 투자 중단');
  }
  const paid = POLICIES.filter(p => p.levels[g.policies[p.id]].cost)
    .sort((a, b) => b.levels[g.policies[b.id]].cost - a.levels[g.policies[a.id]].cost);
  while (runCost() > g.budget + income && paid.length) {
    const pol = paid.shift();
    g.policies[pol.id] = 0;
    g.notes.push('예산 부족으로 ' + pol.name + ' 중단');
  }
  // 그래도 모자라면 임시시설을 닫는다
  while (runCost() > g.budget + income) {
    const f = g.zoneActions.find(a => a.id === 'facility');
    if (!f) break;
    removeZoneAction(g, f.zone, 'facility');
    g.notes.push('예산 부족으로 구역 ' + zoneLabel(f.zone) + ' 임시시설 폐쇄');
  }
  return income;
}

function advanceWeek(g) {
  if (g.over) return;
  logChanges(g);
  if (g.phase === 'prevent' || g.phase === 'prepare') { advancePrepWeek(g); return; }
  g.notes = [];
  const income = enforceBudget(g);
  logChanges(g, '예산 부족으로 ');
  const s = sumPolicies(g);
  const zr = zoneRunCosts(g), lr = lawRunCosts(g);
  g.budget += income - s.cost - researchCost(g) - zr.cost - lr.cost;

  for (const p of g.pending) {
    if (p.week <= g.week) { g.base.beds += p.beds; g.notes.push('병상 ' + p.beds + '개 증설 완료'); }
  }
  g.pending = g.pending.filter(p => p.week > g.week);

  const eff = effectiveParams(g);
  g.model.params = eff;
  if (s.vacc > 0) vaccinate(g.model, s.vacc);
  const rt = basicR0(eff) * g.model.state.S / eff.N;
  stepWeek(g.model);
  for (const m of g.mods) m.weeks -= 1;
  g.mods = g.mods.filter(m => m.weeks > 0);
  tickZoneActions(g);
  tickLaws(g);

  // 게이지 갱신: 정책 비용과 유행 피해가 경제를, 규제 피로가 협조도를 깎는다
  const prevalence = indicators(g.model).prevalence;
  const anyPolicy = POLICIES.some(p => g.policies[p.id] > 0) || g.zoneActions.length > 0 || g.zoneLog.length > 0;
  // 경제는 -50(경제 위기)까지 내려갈 수 있다. 지원금·휴업 보상은 정책으로 생기는 경제 피해를 줄인다.
  const polEcon = (s.econ + zr.econ) * subsidyMult(g).econ;
  const econRelax = polEcon <= 2 ? 2 : 0; // 출구 전략: 규제가 가벼운 주에는 회복이 빠르다
  g.econ = clamp(g.econ - polEcon - lr.econ - prevalence * 60 + 3 + econRelax, ECON_FLOOR, 100);
  // 협조도 하락: 법·제도(집행 방식), 훈련, 보상이 반영된다
  const compCost = compCostWeek(g, s, zr);
  g.comp = clamp(g.comp - compCost + 3 + (compCost <= 1.5 ? 2 : 0), 0, 100);
  g.week = g.model.day / 7;
  progressResearch(g);
  g.zoneHist.push(zoneStats(g).inf.slice());
  if (anyPolicy && g.firstPolicyWeek === null) g.firstPolicyWeek = g.week;
  const curNow = g.model.history[g.model.history.length - 1].current;
  g.log.push({ week: g.week, rt, anyPolicy, comp: g.comp, econ: g.econ, beds: g.base.beds, severe: g.model.state.I2,
    alert: typeof computeAlert === 'function' ? computeAlert(g).level : 0, cur: curNow, use: g.model.state.I2 / g.base.beds,
    pol: policyText(g), dist: g.policies.distance });

  const current = g.model.history[g.model.history.length - 1].current;
  if (g.week >= (g.maxWeeks || MAX_WEEKS) || (g.week >= 6 && current < g.base.N * 0.0005)) { g.over = true; g.phase = 'recover'; return; }
  if (!g.practice) rollEvent(g); // 연습에서는 사건이 없다
}
