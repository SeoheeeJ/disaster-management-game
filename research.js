// 연구 개발 트랙: 병원체 규명 → 백신 / 치료제
// weeks: 시대별(0=1900년대, 1=1950년대, 2=2020년대) 기본 개발 기간(주). 투자 "보통" 기준이다.
// 실제 걸리는 시간은 시드마다 0.85~1.25배로 달라지고, 화면에는 기본 기간 기준의 "예상"만 보여 준다.

const RESEARCH = [
  { id: 'identify', name: '병원체 규명', needs: null, passive: 0.5,
    weeks: { 0: 5, 1: 4, 2: 3 }, effect: '병원체 특징 공개, 검사·추적 사용 가능, 증상자 격리 효과 정상화' },
  { id: 'vaccine', name: '백신 개발', needs: 'identify',
    weeks: { 2: 10 }, effect: '완료되면 백신 접종 가능' },
  { id: 'treatment', name: '치료제 개발', needs: 'identify',
    weeks: { 1: 14, 2: 8 }, effect: '완료되면 중증 환자의 사망 확률 감소' },
];

const RESEARCH_LEVELS = [
  { label: '꺼짐', speed: 0, cost: 0 },
  { label: '보통', speed: 1, cost: 4 },
  { label: '집중', speed: 1.8, cost: 9 },
];

const TREATMENT_EFFECT = { base: 0.5, over: 0.6 }; // 치료제 완료 후 사망 확률 배율

function newResearch(scenario) {
  const rnd = seededRandom(scenario.seed + 999);
  const r = {};
  for (const t of RESEARCH) {
    const w = t.weeks[scenario.era.level];
    const nominal = w ? w / (scenario.era.researchMult || 1) : null;
    const factor = 0.85 + 0.4 * rnd(); // 항상 한 번씩 뽑아 시드마다 같은 결과를 만든다
    r[t.id] = { level: 0, progress: 0, done: false, doneWeek: null,
      supported: nominal !== null, nominal, actual: nominal ? nominal * factor : null };
  }
  return r;
}

function researchLocked(g, t) {
  return !!t.needs && !g.research[t.needs].done;
}

// 이번 주 진행률 증가량(%)
function researchRate(g, t) {
  const st = g.research[t.id];
  if (!st.supported || st.done || researchLocked(g, t)) return 0;
  let speed = RESEARCH_LEVELS[st.level].speed;
  if (st.level === 0 && t.passive) speed = t.passive; // 규명은 투자하지 않아도 천천히 진행
  return (100 / st.actual) * speed;
}

// 화면에 보여 줄 예상 남은 주 (기본 기간 기준)
function researchEstimate(g, t) {
  const st = g.research[t.id];
  let speed = RESEARCH_LEVELS[st.level].speed;
  if (st.level === 0 && t.passive) speed = t.passive;
  if (!speed) return null;
  return Math.ceil((100 - st.progress) / ((100 / st.nominal) * speed));
}

function setResearch(g, id, level) {
  const t = RESEARCH.find(x => x.id === id), st = g.research[id];
  if (!st.supported || st.done || researchLocked(g, t)) return;
  st.level = level;
}

function researchCost(g) {
  let c = 0;
  for (const t of RESEARCH) {
    const st = g.research[t.id];
    if (st.supported && !st.done) c += RESEARCH_LEVELS[st.level].cost;
  }
  return c;
}

// 한 주가 끝날 때 진행률을 올리고 완료를 처리한다 (효과는 다음 주부터)
function progressResearch(g) {
  for (const t of RESEARCH) {
    const st = g.research[t.id];
    const rate = researchRate(g, t);
    if (!rate) continue;
    st.progress = Math.min(100, st.progress + rate);
    if (st.progress >= 100) {
      st.done = true;
      st.doneWeek = g.week;
      st.level = 0;
      g.notes.push(t.name + ' 완료!');
    }
  }
}
