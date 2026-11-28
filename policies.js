// 정책 정의: 각 정책이 전파 공식의 어느 항을 건드리는지, 무슨 비용이 드는지
// level 하나의 필드: contacts(접촉 수 배율), p(전파 확률 배율), sym(증상 후 감염가능기간 배율),
// vacc(주당 접종 비율), econ(주당 경제 비용), comp(주당 협조도 하락), cost(주당 예산)

const POLICIES = [
  { id: 'distance', name: '거리두기', minEra: 0, target: '하루 접촉 수 ↓', term: 'contacts',
    levels: [
      { label: '없음' },
      { label: '1단계', contacts: 0.8, econ: 2, comp: 2 },
      { label: '2단계', contacts: 0.55, econ: 5, comp: 4 },
      { label: '3단계', contacts: 0.3, econ: 10, comp: 7 },
    ] },
  { id: 'school', name: '휴교', minEra: 0, target: '하루 접촉 수 ↓', term: 'contacts',
    levels: [{ label: '꺼짐' }, { label: '켜짐', contacts: 0.88, econ: 2, comp: 2 }] },
  { id: 'mask', name: '마스크 착용', minEra: 1, target: '접촉당 전파 확률 ↓', term: 'p',
    levels: [{ label: '꺼짐' }, { label: '켜짐', p: 0.75, econ: 1, comp: 1 }] },
  { id: 'isolate', name: '증상자 격리', minEra: 0, target: '감염가능기간 ↓ (증상 후만, E2는 못 막음)', term: 'days',
    levels: [{ label: '꺼짐' }, { label: '켜짐', sym: 0.6, econ: 1, comp: 1, cost: 3 }] },
  { id: 'subsidy', name: '지원금·휴업 보상', minEra: 0, target: '경제 피해·협조도 하락 완화', term: 'support',
    levels: [{ label: '꺼짐' }, { label: '보상 지급', cost: 6, econMult: 0.7, compMult: 0.9 }] },
  { id: 'trace', name: '검사·추적', minEra: 2, needs: 'identify', needsText: '병원체 규명 후 가능', target: '감염가능기간 ↓ (증상 후만, E2는 못 막음)', term: 'days',
    levels: [{ label: '꺼짐' }, { label: '켜짐', sym: 0.7, econ: 1, comp: 0, cost: 6 }] },
  { id: 'vaccine', name: '백신 접종', minEra: 2, needs: 'vaccine', needsText: '백신 개발 완료 후 가능', target: '감수성자 비율 ↓', term: 's',
    levels: [{ label: '꺼짐' }, { label: '켜짐', vacc: 0.025, cost: 8 }] },
];

const BED_PURCHASE = { cost: 15, delayWeeks: 2, ratio: 0.25, minAdd: 10 };

// 지원금·휴업 보상: 정책으로 생기는 경제 피해와 협조도 하락폭에 곱하는 배율
function subsidyMult(g) {
  let econ = 1, comp = 1;
  for (const pol of POLICIES) {
    const lv = pol.levels[g.policies[pol.id] || 0];
    if (lv.econMult) econ *= lv.econMult;
    if (lv.compMult) comp *= lv.compMult;
  }
  return { econ, comp };
}

function policyAvailable(g, pol) {
  if (g.scenario.era.level < pol.minEra) return false;
  return !pol.needs || g.research[pol.needs].done;
}

// 선택한 정책 단계들의 효과를 합친다
function sumPolicies(g) {
  const r = { contacts: 1, p: 1, sym: 1, vacc: 0, econ: 0, comp: 0, cost: 0 };
  for (const pol of POLICIES) {
    const lv = pol.levels[g.policies[pol.id] || 0];
    r.contacts *= lv.contacts || 1;
    r.p *= lv.p || 1;
    r.sym *= lv.sym || 1;
    r.vacc += lv.vacc || 0;
    r.econ += lv.econ || 0;
    r.comp += lv.comp || 0;
    r.cost += lv.cost || 0;
  }
  return r;
}

// 협조도가 낮으면 정책의 감소 효과가 줄어든다 (협조도 0이면 효과 40%)
function complianceFactor(comp) {
  return 0.4 + 0.6 * comp / 100;
}

// 감소 폭(1 - 배율)에 eff를 곱한다. eff가 1보다 작으면 효과가 약해진다.
function reduceBy(mult, eff) {
  return 1 - (1 - Math.max(0.05, mult)) * eff;
}

function soften(mult, f) {
  return 1 - (1 - mult) * f;
}

// 정책, 협조도, 사건 효과를 반영한 이번 주의 실제 모형 변수
function effectiveParams(g) {
  const base = g.base, f = complianceFactor(g.comp), s = sumPolicies(g);
  const zf = zoneFactors(g); // 지도에서 시작한 지역 조치 (감염자가 많은 구역일수록 효과가 큼)
  const lw = lawEffects(g);  // 법·제도: 조치의 효과 폭과 추가 배율
  const cm = s.contacts * zf.contacts, pm = s.p * zf.p, sm = s.sym * zf.sym;
  let contacts = base.contacts * soften(reduceBy(cm, lw.contactEff) * (cm < 1 ? lw.contactMult : 1), f);
  let pTrans = base.pTrans * soften(reduceBy(pm, lw.pEff) * (pm < 1 ? lw.pMult : 1), f);
  for (const m of g.mods) {
    contacts *= m.contacts || 1;
    pTrans *= m.p || 1;
  }
  const symBase = Math.max(1, base.infDays - base.e2Days);
  // 병원체를 규명하기 전에는 증상자를 가려내기 어려워 격리 효과가 절반이다
  const known = g.research.identify.done ? 1 : 0.5;
  const symMult = reduceBy(sm, lw.symEff) * (sm < 1 ? lw.symMult : 1);
  const sym = Math.max(1, symBase * soften(1 - (1 - symMult) * known, f));
  const eff = Object.assign({}, base, { contacts, pTrans, infDays: base.e2Days + sym });
  if (g.research.treatment.done) {
    eff.baseFatality = base.baseFatality * TREATMENT_EFFECT.base;
    eff.overFatality = base.overFatality * TREATMENT_EFFECT.over;
  }
  return eff;
}
