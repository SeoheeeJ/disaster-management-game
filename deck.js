// 카드 덱: 나라, 시대, 병원체, 특성 카드
// 모든 수치는 학습용으로 단순화한 값이며 실제 통계가 아니다.
// 나라의 w는 인구 비율(%)을 어림한 값으로, 뽑힐 확률의 가중치로 쓴다.

// [이름, w, 하루 접촉 수, 병상 배율, 정부 신뢰(시작 협조도), 재정(1=보통), 고령 배율(중증 비율에 곱함)]
const COUNTRY_ROWS = [
  ['인도', 17.8, 15, 0.5, 75, 0.6, 0.7], ['중국', 17.7, 13, 1.1, 90, 1.0, 1.0],
  ['미국', 4.2, 11, 1.2, 60, 1.6, 1.2], ['인도네시아', 3.5, 13, 0.6, 75, 0.7, 0.7],
  ['파키스탄', 3.0, 15, 0.4, 65, 0.5, 0.6], ['나이지리아', 2.7, 14, 0.35, 60, 0.4, 0.5],
  ['브라질', 2.7, 12, 0.8, 65, 0.8, 0.9], ['방글라데시', 2.1, 17, 0.4, 70, 0.5, 0.7],
  ['러시아', 1.8, 10, 1.0, 60, 0.9, 1.3], ['멕시코', 1.6, 12, 0.7, 65, 0.8, 0.8],
  ['에티오피아', 1.5, 11, 0.3, 70, 0.4, 0.5], ['일본', 1.5, 11, 1.5, 85, 1.5, 1.6],
  ['이집트', 1.4, 14, 0.6, 70, 0.6, 0.7], ['필리핀', 1.4, 14, 0.5, 70, 0.6, 0.6],
  ['콩고민주공화국', 1.3, 12, 0.25, 55, 0.3, 0.5], ['베트남', 1.2, 12, 0.7, 90, 0.8, 0.9],
  ['이란', 1.1, 11, 0.8, 65, 0.6, 0.8], ['튀르키예', 1.1, 11, 1.0, 70, 0.9, 0.9],
  ['독일', 1.0, 9, 1.5, 80, 1.6, 1.4], ['태국', 0.9, 11, 0.9, 85, 0.9, 1.1],
  ['영국', 0.85, 10, 1.2, 70, 1.5, 1.3], ['프랑스', 0.8, 10, 1.4, 65, 1.5, 1.3],
  ['탄자니아', 0.8, 11, 0.3, 70, 0.4, 0.5], ['남아프리카공화국', 0.75, 12, 0.6, 60, 0.7, 0.6],
  ['이탈리아', 0.73, 10, 1.4, 65, 1.3, 1.5], ['케냐', 0.7, 11, 0.35, 70, 0.45, 0.5],
  ['콜롬비아', 0.65, 11, 0.7, 65, 0.7, 0.8], ['한국', 0.64, 12, 1.6, 85, 1.5, 1.2],
  ['아르헨티나', 0.55, 10, 0.9, 60, 0.7, 1.0], ['캐나다', 0.47, 7, 1.4, 80, 1.6, 1.3],
  ['사우디아라비아', 0.45, 10, 1.0, 75, 1.4, 0.6], ['페루', 0.42, 11, 0.5, 55, 0.6, 0.7],
  ['호주', 0.33, 7, 1.5, 80, 1.7, 1.2], ['싱가포르', 0.07, 16, 1.7, 95, 1.7, 1.1],
  ['아이슬란드', 0.005, 5, 1.6, 90, 1.5, 1.1],
];

const COUNTRIES = COUNTRY_ROWS.map(r => ({
  name: r[0], w: r[1], contacts: r[2], bedFactor: r[3], trust: r[4], income: r[5], aged: r[6], N: 10000,
}));

// 나라의 특징을 수치에서 뽑아 한 줄로 설명한다
function countryNote(c) {
  const t = [];
  if (c.contacts >= 14) t.push('접촉이 매우 많음');
  else if (c.contacts <= 8) t.push('접촉이 적은 편');
  if (c.bedFactor <= 0.5) t.push('병상이 크게 부족');
  else if (c.bedFactor >= 1.4) t.push('의료 체계가 탄탄');
  if (c.trust <= 60) t.push('정부 신뢰가 낮음');
  else if (c.trust >= 85) t.push('정부 신뢰가 높음');
  if (c.income <= 0.5) t.push('방역 예산이 빈약');
  else if (c.income >= 1.5) t.push('재정 여유가 있음');
  if (c.aged >= 1.3) t.push('고령 인구가 많음');
  else if (c.aged <= 0.6) t.push('젊은 인구가 많음');
  return t.length ? t.join(' · ') : '특별히 치우친 점이 없는 평균적인 조건';
}

// level: 정책과 연구의 기술 수준(0 옛날, 1 중간, 2 현대). beds: 기본 중증 병상
const ERAS = [
  { name: '14세기', level: 0, beds: 8, contactMult: 0.8, w: 8,
    tools: '검역(격리), 시장 폐쇄, 이동 통제 (검사·백신·치료제 없음)' },
  { name: '1900년대 초', level: 0, beds: 25, contactMult: 1.0, w: 14,
    tools: '격리, 휴교, 시장 폐쇄 (검사·백신 없음)' },
  { name: '1950년대', level: 1, beds: 40, contactMult: 1.0, w: 16,
    tools: '격리, 휴교, 마스크, 치료제 개발 (검사·백신 없음)' },
  { name: '1980년대', level: 1, beds: 55, contactMult: 1.05, w: 18,
    tools: '격리, 휴교, 마스크, 치료제 개발 (백신은 어려움)' },
  { name: '2020년대', level: 2, beds: 70, contactMult: 1.05, w: 32,
    tools: '검사, 추적, 마스크, 백신, 치료제 사용 가능' },
  { name: '2040년대', level: 2, beds: 100, contactMult: 1.1, w: 12, researchMult: 1.4,
    tools: '신속 검사, 감시망, 백신, 치료제 (개발 기간 단축)' },
];

// 병원체 카드. baseFatality/overFatality는 병상 안/밖 중증 환자의 사망 확률
const PATHOGENS = [
  { name: '급성 확산형', w: 10, pTrans: 0.06, infDays: 4, e1Days: 2, e2Days: 1, severeRatio: 0.04,
    note: '전파 확률이 높고 빠르게 퍼짐' },
  { name: '은밀 전파형', w: 10, pTrans: 0.04, infDays: 6, e1Days: 2, e2Days: 3, severeRatio: 0.05,
    note: '증상 전(E2)에 오래 전파해 발견이 늦음' },
  { name: '중증형', w: 10, pTrans: 0.035, infDays: 5, e1Days: 3, e2Days: 2, severeRatio: 0.12,
    note: '퍼지는 속도는 느리지만 중증 비율이 높음' },
  { name: '완만형', w: 10, pTrans: 0.03, infDays: 7, e1Days: 2, e2Days: 2, severeRatio: 0.03,
    note: '감염가능기간이 길고 중증은 드묾' },
  { name: '흑사병형', w: 5, pTrans: 0.05, infDays: 6, e1Days: 3, e2Days: 1, severeRatio: 0.25,
    baseFatality: 0.6, overFatality: 0.9, note: '중증 비율과 치명률이 매우 높은 병' },
  { name: '1918 인플루엔자형', w: 7, pTrans: 0.045, infDays: 5, e1Days: 1, e2Days: 1, severeRatio: 0.08,
    baseFatality: 0.25, overFatality: 0.55, note: '잠복기가 짧아 대응할 시간이 거의 없음' },
  { name: '메르스형', w: 6, pTrans: 0.02, infDays: 7, e1Days: 3, e2Days: 1, severeRatio: 0.25,
    baseFatality: 0.35, overFatality: 0.7, note: '전파력은 낮지만 걸리면 위중함' },
  { name: '코로나19형', w: 12, pTrans: 0.04, infDays: 7, e1Days: 2, e2Days: 3, severeRatio: 0.06,
    note: '증상 전 전파가 길고 고령층에서 위중함' },
  { name: '홍역형', w: 4, pTrans: 0.08, infDays: 5, e1Days: 2, e2Days: 2, severeRatio: 0.03,
    baseFatality: 0.1, overFatality: 0.3, note: '전파력이 매우 강해 R0가 크게 나옴' },
  { name: '콜레라형', w: 5, pTrans: 0.03, infDays: 5, e1Days: 1, e2Days: 1, severeRatio: 0.15,
    baseFatality: 0.3, overFatality: 0.6, note: '빠르게 중증으로 진행함' },
  { name: '에볼라형', w: 4, pTrans: 0.02, infDays: 8, e1Days: 3, e2Days: 1, severeRatio: 0.5,
    baseFatality: 0.7, overFatality: 0.9, note: '전파력은 낮지만 치명적임' },
  { name: '가벼운 감기형', w: 8, pTrans: 0.035, infDays: 4, e1Days: 1, e2Days: 1, severeRatio: 0.01,
    note: '중증이 드물어 비교적 다루기 쉬움' },
];

// 특성 카드: 0~2장이 붙는다. group이 같은 카드는 함께 나오지 않는다.
// 곱하는 값: contacts, p, sev, beds, income / 더하는 값: comp, budget, immune
const TRAITS = [
  { name: '항구 도시', desc: '사람과 물자 이동이 잦아 접촉이 15% 늘어남', mods: { contacts: 1.15 } },
  { name: '대이동 시기', desc: '명절·순례로 접촉이 20% 늘어남', mods: { contacts: 1.2 } },
  { name: '혹독한 계절', desc: '실내 밀집으로 전파 확률이 15% 높아짐', mods: { p: 1.15 } },
  { name: '위생 문화', desc: '손 씻기 습관으로 전파 확률이 10% 낮아짐', mods: { p: 0.9 } },
  { name: '정치 불안', desc: '정부 신뢰가 낮아 시작 협조도 -20', group: 'trust', mods: { comp: -20 } },
  { name: '신뢰받는 보건당국', desc: '시작 협조도 +15', group: 'trust', mods: { comp: 15 } },
  { name: '의료진 부족', desc: '병상 운영 인력이 모자라 병상 30% 감소', mods: { beds: 0.7 } },
  { name: '넉넉한 비축', desc: '시작 예산 +25', mods: { budget: 25 } },
  { name: '국제 원조', desc: '주당 예산 수입 25% 증가', mods: { income: 1.25 } },
  { name: '젊은 인구', desc: '중증 비율 30% 감소', group: 'age', mods: { sev: 0.7 } },
  { name: '고령 사회', desc: '중증 비율 40% 증가', group: 'age', mods: { sev: 1.4 } },
  { name: '과거 유행 경험', desc: '인구 12%가 이미 면역을 가짐', mods: { immune: 0.12 } },
];
