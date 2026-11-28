// 사건 카드: 선택에 따라 접촉 수, 전파 확률, 병상, 감염자, 게이지가 바뀐다
// 각 선택지의 desc에는 어느 변수를 건드리는지 적는다.

const EVENTS = [
  { id: 'holiday', title: '명절 대이동', text: '명절을 앞두고 많은 사람이 지역을 오가려 합니다.',
    choices: [
      { label: '이동 제한', desc: '경제 -6, 협조도 -4 (접촉 증가 없음)',
        apply: g => { adj(g, 'econ', -6); adj(g, 'comp', -4); } },
      { label: '권고만 한다', desc: '2주간 하루 접촉 수 30% 증가',
        apply: g => addMod(g, 2, { contacts: 1.3 }) },
    ] },
  { id: 'imported', title: '해외 유입 확진자', text: '입국자 중에서 증상 전 감염자가 발견되었습니다.',
    choices: [
      { label: '검역 강화', desc: '예산 -8, 경제 -4 (유입 약 3명)',
        apply: g => { adj(g, 'budget', -8); adj(g, 'econ', -4); addInfected(g, Math.max(1, Math.round(3 * lawEffects(g).importMult))); } },
      { label: '그대로 둔다', desc: '감염자 약 20명이 지역에 퍼짐 (검역법형 제도가 있으면 절반)',
        apply: g => addInfected(g, Math.max(1, Math.round(20 * lawEffects(g).importMult))) },
    ] },
  { id: 'fake', title: '가짜 뉴스 확산', text: '"이 병은 괜찮다"는 소문이 퍼지며 방역 지침을 무시하는 사람이 늘고 있습니다.',
    choices: [
      { label: '정보 캠페인', desc: '예산 -10, 협조도 -4',
        apply: g => { adj(g, 'budget', -10); adj(g, 'comp', -4); } },
      { label: '무시한다', desc: '협조도 -15 (정책 효과 약화)',
        apply: g => adj(g, 'comp', -15) },
    ] },
  { id: 'burnout', title: '의료진 번아웃', text: '장기간 근무로 의료진이 지쳐 병상 운영이 어려워지고 있습니다.',
    choices: [
      { label: '수당과 휴식 보장', desc: '예산 -15',
        apply: g => adj(g, 'budget', -15) },
      { label: '버티게 한다', desc: '병상 15% 감소',
        apply: g => { g.base.beds = Math.max(10, Math.round(g.base.beds * 0.85)); } },
    ] },
  { id: 'school', title: '개학 시기', text: '개학일이 다가옵니다. 아이들이 모이면 접촉이 늘어납니다.',
    choices: [
      { label: '예정대로 개학', desc: '4주간 하루 접촉 수 12% 증가',
        apply: g => addMod(g, 4, { contacts: 1.12 }) },
      { label: '개학 연기', desc: '경제 -3, 협조도 -3',
        apply: g => { adj(g, 'econ', -3); adj(g, 'comp', -3); } },
    ] },
  { id: 'variant', title: '변이 출현', text: '더 잘 퍼지는 변이가 감지되었습니다.',
    choices: [
      { label: '연구·감시에 투자', desc: '예산 -20 (변이로 전파 확률이 10%만 늘어남)',
        apply: g => { adj(g, 'budget', -20); g.base.pTrans *= 1.1; } },
      { label: '대응하지 않는다', desc: '변이로 접촉당 전파 확률 25% 증가 (영구)',
        apply: g => { g.base.pTrans *= 1.25; } },
    ] },
  { id: 'festival', title: '대형 축제 개최 요구', text: '상인들이 지역 축제를 열게 해 달라고 요구합니다.',
    choices: [
      { label: '허가', desc: '경제 +8, 1주간 접촉 수 25% 증가, 감염자 10명 유입',
        apply: g => { adj(g, 'econ', 8); addMod(g, 1, { contacts: 1.25 }); addInfected(g, 10); } },
      { label: '금지', desc: '경제 -2, 협조도 -5',
        apply: g => { adj(g, 'econ', -2); adj(g, 'comp', -5); } },
    ] },
  { id: 'trial', title: '임상시험 안전성 논란', text: '개발 중인 약에서 부작용 가능성이 보고되었습니다. 검증을 더 할지, 서둘러 승인할지 정해야 합니다.',
    when: g => ['vaccine', 'treatment'].some(id => trialTarget(g, id)),
    choices: [
      { label: '엄격한 검증 유지', desc: '개발 진행률 -10%p (개발이 늦어짐)',
        apply: g => { const st = g.research[trialPick(g)]; st.progress = Math.max(0, st.progress - 10); } },
      { label: '신속 승인 추진', desc: '개발 진행률 +15%p, 협조도 -12 (불신 확산)',
        apply: g => { const st = g.research[trialPick(g)]; st.progress = Math.min(99, st.progress + 15); adj(g, 'comp', -12); } },
    ] },
  { id: 'privacy', title: '역학조사 정보 공개 논란', text: '확진자의 동선과 개인정보가 과도하게 공개된다는 비판이 나옵니다.',
    when: g => lawActive(g, 'kdcpa') && g.week >= 2,
    choices: [
      { label: '공개 범위를 줄이고 보호 지침 마련', desc: '예산 -6, 협조도 +3',
        apply: g => { adj(g, 'budget', -6); adj(g, 'comp', 3); } },
      { label: '지금처럼 유지', desc: '협조도 -10 (신뢰 하락)',
        apply: g => adj(g, 'comp', -10) },
    ] },
  { id: 'abuse', title: '권한 남용 논란', text: '강제 격리와 시설 철거 과정에서 절차를 어겼다는 사례가 보도됩니다. 절차적 안전장치가 약하다는 비판이 커집니다.',
    when: g => lawActive(g, 'broad') && g.week >= 2,
    choices: [
      { label: '독립 감독과 절차 보완', desc: '예산 -10, 협조도 -3',
        apply: g => { adj(g, 'budget', -10); adj(g, 'comp', -3); } },
      { label: '그대로 강행', desc: '협조도 -15',
        apply: g => adj(g, 'comp', -15) },
    ] },
  { id: 'lawsuit', title: '법적 근거 논란', text: '법적 근거가 약한 상태에서 강한 제한을 한다는 이의가 이어지고 소송이 제기되었습니다.',
    when: g => lawActive(g, 'advisory') && (g.policies.distance === 3 || g.zoneActions.some(a => a.id === 'lockdown')),
    choices: [
      { label: '긴급 입법 추진', desc: '예산 -8, 광범위 권한형을 2주 안에 도입',
        apply: g => { adj(g, 'budget', -8); startLaw(g, 'broad', 2); } },
      { label: '조치를 완화', desc: '거리두기 한 단계 완화와 지역 봉쇄 해제, 협조도 +4',
        apply: g => { if (g.policies.distance === 3) g.policies.distance = 2; for (const a of g.zoneActions.filter(x => x.id === 'lockdown')) removeZoneAction(g, a.zone, 'lockdown'); adj(g, 'comp', 4); } },
    ] },
  { id: 'fiscal', urgent: true, title: '재정 위기', text: '경제가 위기선 아래로 내려가 세수가 급감했습니다. 방역에 쓸 재원이 바닥나고 있습니다.',
    when: g => g.econ < 0 && g.week >= 3,
    choices: [
      { label: '긴급 재정 지원(예비비·국채)', desc: '경제 +12, 예산 +10, 협조도 -4 (재정 부담 논란)',
        apply: g => { adj(g, 'econ', 12); adj(g, 'budget', 10); adj(g, 'comp', -4); } },
      { label: '규제를 풀어 경제 회복 우선', desc: '거리두기 한 단계 완화, 경제 +6, 협조도 +4',
        apply: g => { if (g.policies.distance > 0) g.policies.distance -= 1; adj(g, 'econ', 6); adj(g, 'comp', 4); } },
    ] },
  { id: 'trustcrisis', urgent: true, title: '신뢰 위기', text: '방역 조치에 대한 불신이 커져 시민들이 지침을 따르지 않습니다. 정책 효과가 크게 약해지고 있습니다.',
    when: g => g.comp < 25 && g.week >= 3,
    choices: [
      { label: '정보 공개와 대국민 사과', desc: '예산 -6, 협조도 +12',
        apply: g => { adj(g, 'budget', -6); adj(g, 'comp', 12); } },
      { label: '현재 방침 고수', desc: '협조도 -5 (정책 효과 약화가 이어짐)',
        apply: g => adj(g, 'comp', -5) },
    ] },
  { id: 'relax', title: '경제계의 완화 요구', text: '경제가 급격히 나빠지자 규제를 풀어 달라는 목소리가 커집니다.',
    when: g => g.econ < 70 && g.policies.distance > 0,
    choices: [
      { label: '거리두기 한 단계 완화', desc: '거리두기 -1단계, 협조도 +8',
        apply: g => { g.policies.distance -= 1; adj(g, 'comp', 8); } },
      { label: '거부한다', desc: '경제 -3',
        apply: g => adj(g, 'econ', -3) },
    ] },
];

// 진행 중(20~90%)인 백신·치료제 연구
function trialTarget(g, id) {
  const st = g.research[id];
  return st.supported && !st.done && st.progress >= 20 && st.progress < 90;
}

function trialPick(g) {
  return trialTarget(g, 'vaccine') ? 'vaccine' : 'treatment';
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function adj(g, key, delta) {
  g[key] = key === 'budget' ? Math.max(0, g[key] + delta) : key === 'econ' ? clamp(g[key] + delta, ECON_FLOOR, 100) : clamp(g[key] + delta, 0, 100);
}

function addMod(g, weeks, mod) {
  g.mods.push(Object.assign({ weeks }, mod)); // 다음 주부터 weeks주 동안 적용
}

function addInfected(g, n) {
  const s = g.model.state;
  const k = Math.min(n, s.S);
  s.S -= k;
  s.E2 += k;
  refreshLast(g.model);
}

// 매주 한 번 사건 여부를 정한다 (같은 시드면 같은 사건이 나온다)
function rollEvent(g) {
  const chance = g.rnd(), pickR = g.rnd();
  // 경제·신뢰 위기는 조건이 되면 평소보다 훨씬 자주 나타난다
  const urgent = EVENTS.filter(x => x.urgent && !g.usedEvents.includes(x.id) && x.when(g));
  if (urgent.length && chance < 0.7) {
    g.pendingEvent = urgent[Math.floor(pickR * urgent.length)];
    g.usedEvents.push(g.pendingEvent.id);
    return;
  }
  if (g.week < 2 || chance > 0.4) return;
  const ok = EVENTS.filter(e => !e.urgent && !g.usedEvents.includes(e.id) && (!e.when || e.when(g)));
  if (!ok.length) return;
  g.pendingEvent = ok[Math.floor(pickR * ok.length)];
  g.usedEvents.push(g.pendingEvent.id);
}

function resolveEvent(g, index) {
  const ev = g.pendingEvent, ch = ev.choices[index];
  ch.apply(g);
  g.notes.push('사건 「' + ev.title + '」: ' + ch.label);
  g.eventLog.push({ week: g.week, title: ev.title, choice: ch.label });
  g.pendingEvent = null;
}
