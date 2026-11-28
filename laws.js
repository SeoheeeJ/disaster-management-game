// 법·제도 카드: 법은 정책의 "도구 상자와 한계"를 정한다
// 근거는 실제 법·기관(앞서 웹 검색으로 확인한 내용)이고, 효과 수치는 학습용으로 단순화한 값이다.
// 내 나라가 실제로 가진 제도는 시대가 맞으면 처음부터 보유하고, 다른 나라 제도는 비용과 시간을 들여 도입한다.

// 카드 연도와 비교하는 시대의 기준 연도 (14세기는 라구사·베네치아의 검역 규칙을 담도록 14세기 말로 본다)
const LAW_ERA_YEAR = { '14세기': 1380, '1900년대 초': 1910, '1950년대': 1955, '1980년대': 1985, '2020년대': 2025, '2040년대': 2045 };

// mods: contactEff/pEff/symEff 접촉·전파·격리 감소 폭의 배율, contactMult/pMult/symMult 해당 조치를 쓸 때 추가로 곱하는 값,
//       compMult 협조도 하락폭 배율, idMult 병원체 규명 기간 배율, importMult 해외 유입 감염자 배율,
//       zoneCostMult 지역 조치 비용 배율, researchSpeed 연구 속도, run 주당 유지비
const LAWS = [
  { id: 'advisory', group: 'enforce', name: '권고 중심 체계', year: 0, cost: 0, weeks: 0,
    basis: '법적 강제력 없이 권고와 협조에 기대는 체계입니다. 제도가 없던 시기나 법적 근거가 약한 나라의 모습입니다.',
    pro: '정책으로 인한 협조도 하락폭이 30% 줄어듦(덜 떨어짐)', con: '접촉·전파·격리의 감소 효과가 15% 약해지고, 강한 조치(거리두기 3단계, 지역 봉쇄)는 협조도가 60% 더 떨어짐',
    mods: { contactEff: 0.85, pEff: 0.85, symEff: 0.85, compMult: 0.7 } },
  { id: 'kdcpa', group: 'enforce', name: '감염병예방법형', year: 2010, cost: 8, weeks: 4,
    basis: '한국 감염병예방법(2010년 제정, 2020년 개정으로 마스크 착용 의무와 과태료가 법에 담김). 역학조사·격리 등을 한 법에서 다룹니다.',
    pro: '격리 효과 ↑(감염가능기간 15% 추가 단축), 마스크 효과 ↑(전파 확률 5% 추가 감소)', con: '역학조사 정보 공개를 둘러싼 개인정보 논란 사건이 생길 수 있음',
    mods: { symMult: 0.85, pMult: 0.95 } },
  { id: 'broad', group: 'enforce', name: '광범위 권한형', year: 1897, cost: 4, weeks: 2,
    basis: '인도 전염병법(1897): 정부에 격리, 감염된 시설 철거, 순례 금지 등 넓은 권한을 줬습니다. 절차적 안전장치가 약하다는 비판이 있습니다(EPW).',
    pro: '거리두기·휴교·봉쇄 효과 ↑(접촉 10% 추가 감소)', con: '협조도가 30% 더 떨어짐, 권한 남용 논란 사건이 생길 수 있음',
    mods: { contactMult: 0.9, compMult: 1.3 } },
  { id: 'quarantine', name: '검역법형', year: 1377, cost: 6, weeks: 3,
    basis: '라구사(1377년, 입항자를 30일 격리)와 베네치아(1423년, 격리 시설 라자레토)에서 비롯된 검역 규칙입니다. 검역(quarantine)은 "40일"이라는 말에서 나왔습니다.',
    pro: '해외 유입 사건의 감염자가 절반으로 줄어듦', con: '입국·교역 제한으로 주당 경제 -1',
    mods: { importMult: 0.5 }, run: { econ: 1 } },
  { id: 'rki', name: '전문기관·신고체계형', year: 1891, cost: 7, weeks: 4,
    basis: '독일 로베르트 코흐 연구소(1891)와 감염보호법(2001): 감염병 신고와 감시를 전문기관이 맡습니다.',
    pro: '병원체 규명 기간 25% 단축', con: '유지비 예산 -1/주',
    mods: { idMult: 0.75 }, run: { cost: 1 } },
  { id: 'classify', name: '위험도 분류·감시형', year: 1989, cost: 7, weeks: 4,
    basis: '일본 감염증법(1998 제정, 1999 시행)과 중국 전염병방치법(1989, 2004 개정)은 감염병을 위험도에 따라 분류하고 조치와 감시를 정리했습니다.',
    pro: '조기 감시로 병원체 규명 기간 15% 단축', con: '분류 절차 때문에 협조도가 10% 더 떨어짐',
    mods: { idMult: 0.85, compMult: 1.1 } },
  { id: 'home', name: '자택격리 명령형', year: 1976, cost: 6, weeks: 3,
    basis: '싱가포르 감염병법(1976 제정, 1977 시행, 2003년 사스 중 개정): 의심 환자와 접촉자를 자택에 격리하도록 명령할 수 있습니다.',
    pro: '격리·추적 효과 ↑(감염가능기간 15% 추가 단축)', con: '격리 지원과 감시로 주당 경제 -1',
    mods: { symMult: 0.85 }, run: { econ: 1 } },
  { id: 'integrated', name: '통합 지휘기관형', year: 2020, cost: 10, weeks: 5,
    basis: '한국 질병관리청 승격(2020)과 영국 UKHSA(2021): 감염병 대응을 한 기관으로 모아 지휘를 일원화했습니다.',
    pro: '지역 조치 비용 -20%, 연구 속도 +10%', con: '조직 개편에 시간이 오래 걸림(5주)',
    mods: { zoneCostMult: 0.8, researchSpeed: 1.1 } },
];

// 나라가 실제로 가진 제도 (시대가 맞을 때만 처음부터 보유)
const OWN_LAWS = {
  '한국': ['kdcpa', 'integrated'], '일본': ['classify'], '중국': ['classify'], '독일': ['rki'],
  '인도': ['broad'], '싱가포르': ['home'], '영국': ['integrated'], '이탈리아': ['quarantine'],
};

const LAW_NEUTRAL = { contactEff: 1, pEff: 1, symEff: 1, contactMult: 1, pMult: 1, symMult: 1, compMult: 1, idMult: 1, importMult: 1, zoneCostMult: 1, researchSpeed: 1 };

function lawById(id) { return LAWS.find(l => l.id === id); }
function lawActive(g, id) { return g.laws.adopted.includes(id); }
function lawEraYear(g) { return LAW_ERA_YEAR[g.scenario.era.name] || 2025; }

// 채택한 제도의 효과를 모두 곱한 값
function lawEffects(g) {
  const key = g.laws.adopted.join(',');
  if (g._lawKey === key) return g._lawFx;
  const fx = Object.assign({}, LAW_NEUTRAL);
  for (const id of g.laws.adopted) for (const k of Object.keys(lawById(id).mods)) fx[k] *= lawById(id).mods[k];
  g._lawKey = key;
  g._lawFx = fx;
  return fx;
}

function lawRunCosts(g) {
  const r = { cost: 0, econ: 0 };
  for (const id of g.laws.adopted) { const run = lawById(id).run; if (run) { r.cost += run.cost || 0; r.econ += run.econ || 0; } }
  return r;
}

// 상태: owned 보유, pending 도입 중, era 아직 없는 제도, poor 예산 부족, ok 도입 가능
function lawStatus(g, law) {
  if (lawActive(g, law.id)) return 'owned';
  if (g.laws.pending.some(p => p.id === law.id)) return 'pending';
  if (law.year > lawEraYear(g)) return 'era';
  return g.budget >= law.cost ? 'ok' : 'poor';
}

function scaleResearch(g, id, mult) {
  const st = g.research[id];
  if (st.supported && !st.done) { st.actual *= mult; st.nominal *= mult; }
}

function completeLaw(g, id, silent) {
  const law = lawById(id);
  if (law.group) g.laws.adopted = g.laws.adopted.filter(x => lawById(x).group !== law.group);
  g.laws.adopted.push(id);
  if (law.mods.idMult) scaleResearch(g, 'identify', law.mods.idMult);
  if (law.mods.researchSpeed) for (const t of RESEARCH) scaleResearch(g, t.id, 1 / law.mods.researchSpeed);
  if (!silent) { g.notes.push('법·제도 도입 완료: ' + law.name); logDecision(g, '법·제도 도입 완료: ' + law.name); }
}

// 도입을 시작한다 (비용은 호출한 쪽에서 낸다)
function startLaw(g, id, weeks) {
  if (lawActive(g, id) || g.laws.pending.some(p => p.id === id)) return false;
  if (weeks <= 0) completeLaw(g, id); else g.laws.pending.push({ id, weeks });
  return true;
}

function adoptLaw(g, id) {
  const law = lawById(id);
  if (!law || lawStatus(g, law) !== 'ok' || g.over) return false;
  g.budget -= law.cost;
  g.lawLog.push({ week: g.week, prepWeek: g.prepWeek, id });
  logDecision(g, '법·제도 도입 시작: ' + law.name + (law.weeks ? ' (' + law.weeks + '주)' : ''));
  return startLaw(g, id, law.weeks);
}

function tickLaws(g) {
  for (const p of g.laws.pending) p.weeks -= 1;
  for (const p of g.laws.pending.filter(x => x.weeks <= 0)) completeLaw(g, p.id);
  g.laws.pending = g.laws.pending.filter(p => p.weeks > 0);
}

function newLaws(scenario) {
  const yr = LAW_ERA_YEAR[scenario.era.name] || 2025;
  const own = (OWN_LAWS[scenario.country.name] || []).filter(id => lawById(id).year <= yr);
  return { own, adopted: [], pending: [] };
}

// 게임을 시작할 때 나라의 고유 제도를 적용한다 (연구가 만들어진 뒤에 호출)
function applyInitialLaws(g) {
  for (const id of g.laws.own) completeLaw(g, id, true);
  if (!g.laws.adopted.some(id => lawById(id).group === 'enforce')) completeLaw(g, 'advisory', true);
}

// 정책 유지로 이번 주에 깎이는 협조도 (법적 근거가 약하면 강한 조치의 반발이 크다)
function compCostWeek(g, s, zr) {
  const lw = lawEffects(g);
  const strong = (g.policies.distance === 3 ? POLICIES[0].levels[3].comp : 0) + g.zoneActions.filter(a => a.id === 'lockdown').length * 2;
  const normal = Math.max(0, s.comp + zr.comp - strong);
  const strongMult = lawActive(g, 'advisory') ? 1.6 : lw.compMult;
  return (normal * lw.compMult + strong * strongMult) * drillMult(g) * subsidyMult(g).comp;
}

// 지역 조치의 시작 비용 (통합 지휘기관형이면 20% 할인)
function zoneActionCost(g, def) {
  return def.cost ? Math.max(1, Math.round(def.cost * lawEffects(g).zoneCostMult)) : 0;
}
