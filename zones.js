// 지역 조치: 지도를 4x3 구역으로 나누고, 구역별 조치의 효과를 "그 구역의 감염자 비율"만큼 전체 전파에 반영한다
// 모형 자체는 공간 모형이 아니다. 지도 위 주민 점의 분포를 이용한 단순화다.

const ZONE_COLS = 4, ZONE_ROWS = 3;

function zoneOf(x, y) {
  const cx = Math.min(ZONE_COLS - 1, Math.floor(x / (MAP_W / ZONE_COLS)));
  const cy = Math.min(ZONE_ROWS - 1, Math.floor(y / (MAP_H / ZONE_ROWS)));
  return cy * ZONE_COLS + cx;
}

function zoneLabel(z) { return 'ABCD'[z % ZONE_COLS] + (Math.floor(z / ZONE_COLS) + 1); }

// 시대 순서(ERAS)에 맞춘 이름
const ACTION_NAMES = {
  alert: ['전령·방(榜) 게시', '신문·전단', '라디오 방송', 'TV 방송', '재난문자', '개인 알림'],
  facility: ['임시 격리소', '임시 격리 병사', '야전 병동', '임시 병동', '생활치료센터', '모듈형 임시병원'],
};

// 조치 정의: weeks 지속 주(0이면 해제할 때까지), cost 시작 예산, run 주당 비용
const ZONE_ACTIONS = [
  { id: 'alert', name: '지역 경보', desc: '그 구역에 이동·모임 자제를 알립니다. 접촉 수가 줄고 협조도가 조금 오릅니다.', weeks: 2, cost: 3, contacts: 0.85, comp: 2, color: '#f2c200' },
  { id: 'campaign', name: '지역 캠페인', desc: '마스크·손 씻기 같은 위생 수칙을 집중 홍보합니다. 접촉당 전파 확률이 줄어듭니다.', weeks: 3, cost: 5, p: 0.8, color: '#2f7de1' },
  { id: 'lockdown', name: '지역 봉쇄', desc: '그 구역의 이동과 모임을 강하게 막습니다. 접촉 수가 크게 줄지만 경제와 협조도 비용이 듭니다.', weeks: 2, cost: 0, run: { econ: 3, comp: 2 }, contacts: 0.4, color: '#d32f2f' },
  { id: 'trace', name: '집중 격리·추적', desc: '그 구역의 증상자를 빨리 가려내 격리합니다. 증상 후 감염가능기간이 줄어듭니다(증상 전 전파는 못 막음).', weeks: 3, cost: 6, sym: 0.6, color: '#0e8a7d' },
  { id: 'facility', name: '임시시설', desc: '이 구역에 임시 병상 15개를 바로 설치합니다. 주당 운영비가 들고 해제할 수 있습니다.', weeks: 0, cost: 10, run: { cost: 2 }, beds: 15, color: '#6a4fb3' },
];

function actionLabel(g, a) {
  const i = ERAS.indexOf(g.scenario.era);
  return ACTION_NAMES[a.id] ? ACTION_NAMES[a.id][i] : a.name;
}

// 구역별 인구와 감염자 수 (지도의 주민 점 분포 기준). 같은 상태면 다시 계산하지 않는다.
function zoneStats(g) {
  const s = g.model.state, key = g.model.day + ':' + Math.round(s.S) + ':' + Math.round(s.E1 + s.E2 + s.I1 + s.I2 + s.R + s.D);
  if (g._zs && g._zs.key === key) return g._zs;
  const m = buildMap(g.scenario), N = g.base.N, codes = residentCodes(m, s, N);
  const n = ZONE_COLS * ZONE_ROWS, pop = new Array(n).fill(0), inf = new Array(n).fill(0), sev = new Array(n).fill(0);
  for (let i = 0; i < N; i++) {
    const z = m.zone[i], c = codes[i];
    pop[z]++;
    if (c >= RC.E && c <= RC.I2) inf[z]++;
    if (c === RC.I2) sev[z]++;
  }
  const total = inf.reduce((a, b) => a + b, 0);
  g._zs = { key, pop, inf, sev, total };
  return g._zs;
}

// 진행 중인 지역 조치를 전체 전파 변수에 반영하는 배율 (감염자 비율로 가중 평균)
function zoneFactors(g) {
  const out = { contacts: 1, p: 1, sym: 1 };
  if (!g.zoneActions.length) return out;
  const zs = zoneStats(g);
  if (zs.total <= 0) return out;
  let c = 0, p = 0, sy = 0;
  for (let z = 0; z < zs.inf.length; z++) {
    const w = zs.inf[z] / zs.total;
    let mc = 1, mp = 1, ms = 1;
    for (const a of g.zoneActions) if (a.zone === z) { mc *= a.contacts || 1; mp *= a.p || 1; ms *= a.sym || 1; }
    c += w * mc; p += w * mp; sy += w * ms;
  }
  return { contacts: c, p, sym: sy };
}

// 구역별 전주 대비 감염자 증감. 기록이 두 주 이상 쌓여야 한다. dir: +1 늘어남, -1 줄어듦, 0 비슷함
function zoneGrowth(g) {
  const h = g.zoneHist;
  if (!h || h.length < 2) return null;
  const prev = h[h.length - 2], cur = h[h.length - 1];
  return cur.map((v, i) => ({ cur: v, prev: prev[i], diff: v - prev[i],
    dir: v - prev[i] >= 4 && v >= prev[i] * 1.25 ? 1 : prev[i] - v >= 4 && v <= prev[i] * 0.75 ? -1 : 0 }));
}

// 조치를 시작하면 전체 전파가 얼마나 줄어드는지 어림한 값 (화면 안내용)
function actionImpact(g, zone, a) {
  const zs = zoneStats(g);
  const w = zs.total > 0 ? zs.inf[zone] / zs.total : 0;
  const parts = [];
  if (a.contacts) parts.push('전체 접촉 -' + Math.round(w * (1 - a.contacts) * 100) + '%');
  if (a.p) parts.push('전체 전파 확률 -' + Math.round(w * (1 - a.p) * 100) + '%');
  if (a.sym) parts.push('전체 감염기간 -' + Math.round(w * (1 - a.sym) * 100) + '%');
  if (a.beds) parts.push('병상 +' + a.beds);
  return parts.join(' · ');
}

function zoneActionActive(g, zone, id) {
  return g.zoneActions.some(a => a.zone === zone && a.id === id);
}

function startZoneAction(g, zone, id) {
  const def = ZONE_ACTIONS.find(a => a.id === id);
  if (!def || g.over || zoneActionActive(g, zone, id)) return false;
  const price = zoneActionCost(g, def);
  if (g.budget < price) return false;
  const zs = zoneStats(g);
  g.budget -= price;
  g.zoneActions.push({ zone, id, weeks: def.weeks || Infinity, contacts: def.contacts, p: def.p, sym: def.sym });
  if (def.comp) g.comp = Math.min(100, g.comp + def.comp);
  if (def.beds) g.base.beds += def.beds;
  const share = zs.total > 0 ? zs.inf[zone] / zs.total : 0;
  g.zoneLog.push({ week: g.week, zone, id, share });
  logDecision(g, '구역 ' + zoneLabel(zone) + ' ' + actionLabel(g, def) + ' (감염자 비중 ' + Math.round(share * 100) + '%)');
  return true;
}

function removeZoneAction(g, zone, id) {
  const i = g.zoneActions.findIndex(a => a.zone === zone && a.id === id);
  if (i < 0) return;
  g.zoneActions.splice(i, 1);
  logDecision(g, '구역 ' + zoneLabel(zone) + ' ' + ZONE_ACTIONS.find(d => d.id === id).name + ' 해제');
  if (id === 'facility') g.base.beds = Math.max(5, g.base.beds - 15);
}

// 이번 주에 드는 지역 조치의 주당 비용
function zoneRunCosts(g) {
  const r = { cost: 0, econ: 0, comp: 0 };
  for (const a of g.zoneActions) {
    const run = ZONE_ACTIONS.find(d => d.id === a.id).run;
    if (run) { r.cost += run.cost || 0; r.econ += run.econ || 0; r.comp += run.comp || 0; }
  }
  return r;
}

// 한 주가 지나면 지속 기간을 줄이고, 끝난 조치를 정리한다
function tickZoneActions(g) {
  for (const a of g.zoneActions) if (a.weeks !== Infinity) a.weeks -= 1;
  const ended = g.zoneActions.filter(a => a.weeks <= 0);
  for (const a of ended) {
    const def = ZONE_ACTIONS.find(d => d.id === a.id);
    g.notes.push('구역 ' + zoneLabel(a.zone) + ' ' + def.name + ' 종료');
  }
  g.zoneActions = g.zoneActions.filter(a => a.weeks > 0);
}
