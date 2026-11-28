// 감염병 모형 엔진: S, E1, E2, I1, I2, R, D (하루 단위 계산)
// 전파를 정하는 요소: 하루 접촉 수 × 접촉당 전파 확률 × 감염가능기간 × 상대가 감수성자일 비율
// 단순화: 감염가능기간 = E2 기간 + 증상 기간(I). I1, I2는 같은 전파력으로 본다.

const DEFAULT_PARAMS = {
  N: 10000,          // 인구
  contacts: 10,      // 하루 접촉 수
  pTrans: 0.05,      // 접촉당 전파 확률
  infDays: 5,        // 감염가능기간(일) = E2 기간 + 증상 기간
  e1Days: 2,         // E1: 잠복 중, 전파 불가
  e2Days: 2,         // E2: 잠복 중, 전파 가능(증상 전)
  severeRatio: 0.05, // 중증 비율 (감염자 중 I2로 가는 비율)
  baseFatality: 0.2, // 병상 안에서 치료받는 중증 환자의 사망 확률
  overFatality: 0.6, // 병상이 없는 중증 환자의 사망 확률
  beds: 150,         // 의료 용량(중증 병상)
  seed: 20,          // 처음 감염자 수
  immune: 0,         // 처음부터 면역을 가진 인구 비율
};

function createModel(overrides) {
  const params = Object.assign({}, DEFAULT_PARAMS, overrides);
  const state = {
    S: params.N * (1 - params.immune) - params.seed, E1: 0, E2: params.seed,
    I1: 0, I2: 0, R: 0, D: 0,
    V: params.N * params.immune, // 면역자(백신 접종 + 처음부터 면역)
    cumSevere: 0,   // 지금까지 중증이 된 사람 수
  };
  const model = { params, state, day: 0, history: [] };
  record(model);
  return model;
}

function record(model) {
  const s = model.state;
  model.history.push({
    day: model.day,
    current: s.E1 + s.E2 + s.I1 + s.I2,  // 현재 감염자
    cumulative: model.params.N - s.S - s.V, // 누적 감염자
    severe: s.I2,
    dead: s.D,
  });
}

// 증상 기간(일): 감염가능기간에서 E2 기간을 뺀 값, 최소 1일
function symptomDays(p) {
  return Math.max(1, p.infDays - p.e2Days);
}

function stepDay(model) {
  const p = model.params, s = model.state;
  const sympt = symptomDays(p);
  const infectious = s.E2 + s.I1 + s.I2;

  const newInf = Math.min(s.S, p.contacts * p.pTrans * s.S * infectious / p.N);
  const e1out = s.E1 / p.e1Days;
  const e2out = s.E2 / p.e2Days;
  const i1out = s.I1 / sympt;
  const i2out = s.I2 / sympt;

  // 병상을 넘는 중증 환자는 사망 확률이 커진다
  const covered = s.I2 > 0 ? Math.min(1, p.beds / s.I2) : 1;
  const deathProb = p.baseFatality * covered + p.overFatality * (1 - covered);

  const toSevere = e2out * p.severeRatio;
  s.S -= newInf;
  s.E1 += newInf - e1out;
  s.E2 += e1out - e2out;
  s.I1 += e2out - toSevere - i1out;
  s.I2 += toSevere - i2out;
  s.R += i1out + i2out * (1 - deathProb);
  s.D += i2out * deathProb;
  s.cumSevere += toSevere;
  model.day += 1;
  record(model);
}

// 백신 접종: 인구의 frac만큼 감수성자(S)가 면역자(V)로 바뀐다
function vaccinate(model, frac) {
  const s = model.state;
  const n = Math.min(s.S, model.params.N * frac);
  s.S -= n;
  s.V += n;
}

// 마지막 기록을 현재 상태로 다시 쓴다(주 중간에 상태를 직접 바꿨을 때)
function refreshLast(model) {
  model.history.pop();
  record(model);
}

function stepWeek(model) {
  for (let i = 0; i < 7; i++) stepDay(model);
}

// 기초감염재생산수 R0 = 접촉 수 × 전파 확률 × 감염가능기간
function basicR0(p) {
  return p.contacts * p.pTrans * p.infDays;
}

// 감염재생산지수 Rt = R0 × 감수성자 비율
function currentRt(model) {
  return basicR0(model.params) * model.state.S / model.params.N;
}

// 유행을 읽는 지표
function indicators(model) {
  const s = model.state, N = model.params.N;
  const everInfected = N - s.S - s.V;
  return {
    cumulativeRate: everInfected / N,                              // 누적 발생 비율
    prevalence: (s.E1 + s.E2 + s.I1 + s.I2) / N,                   // 유병률(현재 감염자 비율)
    severeRate: everInfected > 0 ? s.cumSevere / everInfected : 0, // 중증화율
    cfr: everInfected > 0 ? s.D / everInfected : 0,                // 치명률
  };
}
