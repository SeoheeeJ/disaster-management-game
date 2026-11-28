// 시나리오 생성기: 시드로 나라, 시대, 병원체, 특성 카드를 뽑아 모형 변수로 바꾼다

// 같은 시드면 같은 수열이 나오는 난수 생성기
function seededRandom(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function weightedPick(list, rnd) {
  const total = list.reduce((a, x) => a + x.w, 0);
  let r = rnd() * total;
  for (const x of list) {
    r -= x.w;
    if (r < 0) return x;
  }
  return list[list.length - 1];
}

// 덱 안에서 뽑힐 확률(0~1)
function probOf(list, item) {
  return item.w / list.reduce((a, x) => a + x.w, 0);
}

function drawTraits(rnd) {
  const r = rnd();
  const count = r < 0.3 ? 0 : r < 0.75 ? 1 : 2;
  const pool = TRAITS.slice(), out = [];
  for (let i = 0; i < count; i++) {
    const t = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    out.push(t);
    for (let j = pool.length - 1; j >= 0; j--) if (t.group && pool[j].group === t.group) pool.splice(j, 1);
  }
  return out;
}

// 나라의 뽑힐 확률로 희귀도를 정한다
function rarityOf(p) {
  if (p >= 0.05) return { name: '흔함', cls: 'common' };
  if (p >= 0.015) return { name: '보통', cls: 'normal' };
  if (p >= 0.005) return { name: '드묾', cls: 'rare' };
  return { name: '전설', cls: 'legend' };
}

function clampNum(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function makeScenario(seed) {
  const rnd = seededRandom(seed);
  const country = weightedPick(COUNTRIES, rnd);
  const era = weightedPick(ERAS, rnd);
  const pathogen = weightedPick(PATHOGENS, rnd);
  const traits = drawTraits(rnd);

  const m = { contacts: 1, p: 1, sev: 1, beds: 1, income: 1, comp: 0, budget: 0, immune: 0 };
  for (const t of traits) {
    for (const k of Object.keys(t.mods)) {
      if (['comp', 'budget', 'immune'].includes(k)) m[k] += t.mods[k]; else m[k] *= t.mods[k];
    }
  }
  const params = {
    N: country.N,
    contacts: Math.round(country.contacts * era.contactMult * m.contacts * 10) / 10,
    pTrans: pathogen.pTrans * m.p,
    infDays: pathogen.infDays,
    e1Days: pathogen.e1Days,
    e2Days: pathogen.e2Days,
    severeRatio: clampNum(pathogen.severeRatio * country.aged * m.sev, 0.005, 0.6),
    beds: Math.max(5, Math.round(era.beds * country.bedFactor * m.beds / 5) * 5),
    immune: m.immune,
  };
  if (pathogen.baseFatality) params.baseFatality = pathogen.baseFatality;
  if (pathogen.overFatality) params.overFatality = pathogen.overFatality;

  const probs = { country: probOf(COUNTRIES, country), era: probOf(ERAS, era), pathogen: probOf(PATHOGENS, pathogen) };
  probs.combo = probs.country * probs.era * probs.pathogen;
  const sc = {
    seed, country, era, pathogen, traits, params,
    start: {
      comp: clampNum(country.trust + m.comp, 20, 100),
      budget: Math.round(35 + 25 * country.income + m.budget),
      incomeMult: (0.5 + 0.5 * country.income) * m.income,
    },
    probs, rarity: rarityOf(probs.country),
  };
  sc.difficulty = rateDifficulty(sc);
  return sc;
}

// 무대응으로 24주를 돌려 본 결과로 예상 난이도(★1~5)를 정한다
function rateDifficulty(sc) {
  const base = runBaseline(sc);
  const p = sc.params;
  const r0 = basicR0(p);
  const peakRatio = peakOf(base.history, 'severe') / p.beds;
  const deathRate = base.state.D / p.N;
  let pts = 0;
  pts += r0 < 1.5 ? 0 : r0 < 2.5 ? 1 : r0 < 3.5 ? 2 : 3;
  pts += peakRatio < 0.8 ? 0 : peakRatio < 1.5 ? 1 : peakRatio < 3 ? 2 : 3;
  pts += deathRate < 0.005 ? 0 : deathRate < 0.02 ? 1 : deathRate < 0.06 ? 2 : 3;
  if (sc.start.comp < 65 || sc.start.incomeMult < 0.75) pts += 1;
  return { stars: pts <= 2 ? 1 : pts <= 4 ? 2 : pts <= 6 ? 3 : pts <= 7 ? 4 : 5, points: pts, r0, peakRatio, deathRate };
}

function randomSeed() {
  return Math.floor(Math.random() * 90000) + 10000;
}
