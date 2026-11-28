// 퀴즈 문제 은행: 지금 판의 실제 숫자로 문제를 만들고, 오답은 "헷갈리기 쉬운 다른 개념의 값"으로 만든다
// level 1 기초(지표 정의), 2 응용(계산·적용), 3 종합(상황 판단)

function quizState(g) {
  const s = g.model.state, N = g.base.N, r = Math.round;
  return { N, eff: effectiveParams(g), beds: g.base.beds,
    S: r(s.S), cur: r(s.E1 + s.E2 + s.I1 + s.I2), ever: r(N - s.S - s.V), dead: r(s.D),
    sev: r(s.cumSevere), icu: r(s.I2) };
}

function shuffled(a) { return a.slice().sort(() => Math.random() - 0.5); }

// 숫자 문제: correct {val, why}, wrong [{val, why}], fmt 표시 함수
function numericQuiz(o) {
  const kept = [o.correct];
  for (const w of o.wrong) if (isFinite(w.val) && w.val > 1e-9 && !kept.some(k => Math.abs(k.val - w.val) <= 1e-9 * Math.max(1, Math.abs(k.val)))) kept.push(w);
  if (kept.length < 3) return null;
  const texts = fmtDistinct(kept.map(k => k.val), o.fmt);
  const options = kept.map((k, i) => ({ text: texts[i], ok: i === 0, why: k.why }));
  return { level: o.level, topic: o.topic, q: o.q, table: o.table, steps: o.steps, calc: true, options: shuffled(options) };
}

// 개념 문제: 보기 문장과 이유를 직접 적는다. 첫 항목이 정답.
function conceptQuiz(o) {
  return { level: o.level, topic: o.topic, q: o.q, table: o.table, steps: o.steps,
    options: shuffled(o.options.map((x, i) => ({ text: x[0], ok: i === 0, why: x[1] }))) };
}

const n0 = v => v.toLocaleString();

const QUIZ_BANK = [
  { id: 'prevalence', level: 1, gen(g) {
    const t = quizState(g);
    if (t.cur < 1 || t.ever <= t.cur) return null;
    return numericQuiz({ level: 1, topic: '유병률', fmt: fmtPct,
      q: '표의 숫자로 지금의 유병률을 계산하세요.',
      table: [['인구', n0(t.N)], ['현재 감염자 (잠복·경증·중증)', n0(t.cur)], ['누적 감염자 (회복·사망 포함)', n0(t.ever)], ['감수성자', n0(t.S)]],
      correct: { val: t.cur / t.N, why: '현재 감염자 ÷ 인구 = 유병률입니다. "지금" 감염 상태인 사람의 비율입니다.' },
      wrong: [
        { val: t.ever / t.N, why: '누적 감염자 ÷ 인구 = 누적 발생 비율입니다. 지금까지 감염된 모든 사람(회복·사망 포함)을 센 값이라 유병률보다 큽니다.' },
        { val: t.cur / t.ever, why: '현재 감염자 ÷ 누적 감염자입니다. 분모가 인구가 아니라서 유병률이 아닙니다.' },
        { val: t.cur / Math.max(1, t.S), why: '현재 감염자 ÷ 감수성자입니다. 유병률의 분모는 인구 전체입니다.' }],
      steps: '유병률 = 현재 감염자 ÷ 인구 = ' + n0(t.cur) + ' ÷ ' + n0(t.N) + ' = ' + fmtPct(t.cur / t.N) });
  } },
  { id: 'cumulative', level: 1, gen(g) {
    const t = quizState(g);
    if (t.ever < 2 || t.cur === t.ever || t.dead < 1) return null;
    return numericQuiz({ level: 1, topic: '누적 발생 비율', fmt: fmtPct,
      q: '표의 숫자로 누적 발생 비율을 계산하세요.',
      table: [['인구', n0(t.N)], ['누적 감염자 (회복·사망 포함)', n0(t.ever)], ['현재 감염자', n0(t.cur)], ['사망자', n0(t.dead)]],
      correct: { val: t.ever / t.N, why: '누적 감염자 ÷ 인구 = 누적 발생 비율입니다. 회복·사망한 사람도 포함하므로 줄지 않고 계속 올라갑니다.' },
      wrong: [
        { val: t.cur / t.N, why: '현재 감염자 ÷ 인구 = 유병률입니다. 지금 감염 중인 사람만 센 값입니다.' },
        { val: (t.ever - t.dead) / t.N, why: '사망자를 뺐습니다. 누적 발생 비율에는 사망자도 포함됩니다.' },
        { val: t.dead / t.N, why: '사망자 ÷ 인구입니다. 인구 대비 사망률이며 감염 발생 비율이 아닙니다.' }],
      steps: '누적 발생 비율 = 누적 감염자 ÷ 인구 = ' + n0(t.ever) + ' ÷ ' + n0(t.N) + ' = ' + fmtPct(t.ever / t.N) });
  } },
  { id: 'cfr', level: 1, gen(g) {
    const t = quizState(g);
    if (t.dead < 1 || t.sev < 1) return null;
    return numericQuiz({ level: 1, topic: '치명률', fmt: fmtPct,
      q: '표의 숫자로 치명률을 계산하세요.',
      table: [['인구', n0(t.N)], ['누적 감염자', n0(t.ever)], ['중증이 된 사람 (누적)', n0(t.sev)], ['사망자', n0(t.dead)]],
      correct: { val: t.dead / t.ever, why: '사망자 ÷ 감염자 = 치명률입니다. 감염된 사람 중 사망한 비율입니다.' },
      wrong: [
        { val: t.dead / t.N, why: '사망자 ÷ 인구입니다. 인구 대비 사망률이며, 치명률의 분모는 감염자입니다.' },
        { val: t.sev / t.ever, why: '중증이 된 사람 ÷ 감염자 = 중증화율입니다. 사망이 아니라 중증 진행의 비율입니다.' },
        { val: t.dead / t.sev, why: '사망자 ÷ 중증 환자입니다. 중증 환자 중 사망 비율이라 치료·병상 상황에 좌우되며 치명률과 분모가 다릅니다.' }],
      steps: '치명률 = 사망자 ÷ 누적 감염자 = ' + n0(t.dead) + ' ÷ ' + n0(t.ever) + ' = ' + fmtPct(t.dead / t.ever) });
  } },
  { id: 'severity', level: 1, gen(g) {
    const t = quizState(g);
    if (t.sev < 1 || t.dead < 1) return null;
    return numericQuiz({ level: 1, topic: '중증화율', fmt: fmtPct,
      q: '표의 숫자로 중증화율을 계산하세요.',
      table: [['인구', n0(t.N)], ['누적 감염자', n0(t.ever)], ['중증이 된 사람 (누적)', n0(t.sev)], ['현재 중증 환자', n0(t.icu)], ['사망자', n0(t.dead)]],
      correct: { val: t.sev / t.ever, why: '중증이 된 사람 ÷ 감염자 = 중증화율입니다. 감염자 중 중증으로 진행한 비율입니다.' },
      wrong: [
        { val: t.dead / t.ever, why: '사망자 ÷ 감염자 = 치명률입니다. 중증화율과 다른 지표입니다.' },
        { val: t.sev / t.N, why: '중증이 된 사람 ÷ 인구입니다. 분모가 인구라서 중증화율이 아닙니다.' },
        { val: t.icu / Math.max(1, t.cur), why: '현재 중증 환자 ÷ 현재 감염자입니다. "지금 시점"의 구성비이며 누적 기준의 중증화율과 다릅니다.' }],
      steps: '중증화율 = 중증이 된 사람 ÷ 누적 감염자 = ' + n0(t.sev) + ' ÷ ' + n0(t.ever) + ' = ' + fmtPct(t.sev / t.ever) });
  } },
  { id: 'r0', level: 2, gen(g) {
    const t = quizState(g), c = Math.round(t.eff.contacts * 10) / 10, p = Math.round(t.eff.pTrans * 1000) / 1000, d = Math.round(t.eff.infDays * 10) / 10;
    const r0 = c * p * d, ratio = t.S / t.N;
    return numericQuiz({ level: 2, topic: 'R0 계산', fmt: fmtNum,
      q: '지금 적용 중인 값으로 기초감염재생산수 R0를 계산하세요.',
      table: [['하루 접촉 수', fmtNum(c)], ['접촉당 전파 확률', String(p)], ['감염가능기간 (일)', fmtNum(d)], ['감수성자 비율', fmtNum(ratio)]],
      correct: { val: r0, why: 'R0 = 하루 접촉 수 × 접촉당 전파 확률 × 감염가능기간입니다. 한 명이 감염가능기간 동안 퍼뜨릴 사람의 수입니다.' },
      wrong: [
        { val: c * p, why: '하루 접촉 수 × 전파 확률입니다. "하루"의 기대 전파 수이며 감염가능기간을 곱하지 않았습니다.' },
        { val: c * d, why: '하루 접촉 수 × 감염가능기간입니다. 접촉 횟수일 뿐 전파 확률이 빠졌습니다.' },
        { val: r0 * ratio, why: 'R0에 감수성자 비율을 곱한 값은 Rt(감염재생산지수)입니다. R0가 아닙니다.' },
        { val: p * d, why: '전파 확률 × 감염가능기간입니다. 접촉 수가 빠졌습니다.' }],
      steps: 'R0 = ' + fmtNum(c) + ' × ' + p + ' × ' + fmtNum(d) + ' = ' + fmtNum(r0, 1) });
  } },
  { id: 'rt', level: 2, gen(g) {
    const t = quizState(g), ratio = Math.round(t.S / t.N * 1000) / 1000;
    const r0 = Math.round(basicR0(t.eff) * 100) / 100;
    if (ratio >= 0.999 || ratio <= 0.02) return null;
    const rt = r0 * ratio;
    return numericQuiz({ level: 2, topic: 'Rt 계산', fmt: fmtNum,
      q: '표의 값으로 감염재생산지수 Rt를 계산하세요. (소수점 아래는 그대로 곱합니다)',
      table: [['R0', fmtNum(r0)], ['감수성자 비율 (S ÷ 인구)', String(ratio)], ['인구', n0(t.N)]],
      correct: { val: rt, why: 'Rt = R0 × 감수성자 비율입니다. 이미 감염·면역된 사람이 많을수록 새로 감염될 사람이 줄어 Rt가 낮아집니다.' },
      wrong: [
        { val: r0, why: 'R0 그대로입니다. 감수성자 비율을 곱하지 않았습니다. R0는 모두가 감수성자일 때의 값입니다.' },
        { val: r0 * (1 - ratio), why: 'R0에 (1 − 감수성자 비율)을 곱했습니다. 이미 감염·면역된 사람의 비율이라 거꾸로입니다.' },
        { val: r0 / ratio, why: 'R0를 감수성자 비율로 나누었습니다. 곱해야 합니다.' }],
      steps: 'Rt = R0 × 감수성자 비율 = ' + fmtNum(r0) + ' × ' + ratio + ' = ' + fmtNum(rt, 1) + (rt >= 1 ? ' (1 이상: 유행이 커지는 중)' : ' (1 미만: 유행이 줄어드는 중)') });
  } },
  { id: 'beds', level: 2, gen(g) {
    const t = quizState(g);
    if (t.icu < 1) return null;
    const use = t.icu / t.beds;
    return numericQuiz({ level: 2, topic: '병상 사용률', fmt: fmtPct,
      q: '의료 용량(중증 병상)이 얼마나 쓰이고 있는지 병상 사용률을 계산하세요.',
      table: [['현재 중증 환자', n0(t.icu)], ['중증 병상', n0(t.beds)], ['인구', n0(t.N)]],
      correct: { val: use, why: '중증 환자 ÷ 병상 = 병상 사용률입니다. 100%를 넘으면 치료받지 못하는 환자가 생겨 사망 확률이 올라갑니다.' },
      wrong: [
        { val: t.beds / t.icu, why: '병상 ÷ 중증 환자입니다. 사용률의 역수이며, 병상이 환자 대비 얼마나 여유 있는지를 뜻합니다.' },
        { val: t.icu / t.N, why: '중증 환자 ÷ 인구입니다. 의료 용량과 무관한 인구 대비 비율입니다.' },
        { val: t.icu / (t.icu + t.beds), why: '중증 환자 ÷ (중증 환자 + 병상)입니다. 병상은 환자와 더하는 값이 아니라 나눌 기준입니다.' }],
      steps: '병상 사용률 = ' + n0(t.icu) + ' ÷ ' + n0(t.beds) + ' = ' + fmtPct(use) + (use > 1 ? ' (병상 초과)' : ' (병상 안)') });
  } },
  { id: 'zoneShare', level: 2, gen(g) {
    const zs = zoneStats(g);
    if (zs.total < 20) return null;
    const z = zs.inf.indexOf(Math.max(...zs.inf)), share = Math.round(zs.inf[z] / zs.total * 100);
    if (share < 10 || share > 95) return null;
    const cut = share * 0.6;
    return numericQuiz({ level: 2, topic: '지역 조치 효과', fmt: (v, e) => fmtNum(v, e) + '%',
      q: '구역 ' + zoneLabel(z) + '에 지역 봉쇄를 했습니다. 봉쇄는 그 구역의 접촉 수를 60% 줄입니다(접촉 ×0.4). 전체 접촉은 약 몇 % 줄어드나요?',
      table: [['구역 ' + zoneLabel(z) + '의 감염자 비중', share + '%'], ['봉쇄 구역 안의 접촉 감소', '60%']],
      correct: { val: cut, why: '전체 감소율 = 구역의 감염자 비중 × 구역 안 감소율입니다. 전파는 감염자가 있는 곳에서 일어나므로 비중만큼만 전체에 반영됩니다.' },
      wrong: [
        { val: 60, why: '구역 안의 감소율 그대로입니다. 구역 밖의 접촉은 그대로이므로 전체 감소율은 더 작습니다.' },
        { val: share, why: '구역의 감염자 비중 그대로입니다. 비중에 감소율(0.6)을 곱해야 합니다.' },
        { val: share * 0.4, why: '비중에 남는 접촉(0.4)을 곱했습니다. 줄어드는 몫(0.6)을 곱해야 합니다.' }],
      steps: '전체 접촉 감소 = ' + share + '% × 60% = ' + fmtNum(cut) + '%. 감염이 몰린 구역을 노릴수록 효과가 큽니다.' });
  } },
  { id: 'vaccineS', level: 2, gen(g) {
    const t = quizState(g);
    if (t.S < 1500) return null;
    const dose = Math.round(t.N * 0.025), after = (t.S - dose) / t.N;
    return numericQuiz({ level: 2, topic: '백신과 감수성자 비율', fmt: fmtPct,
      q: '이번 주에 인구의 2.5%에게 백신을 접종하면 감수성자 비율은 얼마가 되나요? (접종받은 사람은 감수성자에서 빠집니다)',
      table: [['인구', n0(t.N)], ['지금 감수성자', n0(t.S)], ['이번 주 접종 인원 (인구의 2.5%)', n0(dose)]],
      correct: { val: after, why: '(감수성자 − 접종 인원) ÷ 인구입니다. 백신은 감수성자 비율을 줄여 Rt를 낮춥니다.' },
      wrong: [
        { val: t.S / t.N, why: '접종 전의 감수성자 비율입니다. 접종 인원을 빼야 합니다.' },
        { val: (t.S + dose) / t.N, why: '접종 인원을 더했습니다. 백신은 감수성자를 줄입니다.' },
        { val: dose / t.N, why: '접종 인원 ÷ 인구, 즉 접종률일 뿐 감수성자 비율이 아닙니다.' }],
      steps: '(' + n0(t.S) + ' − ' + n0(dose) + ') ÷ ' + n0(t.N) + ' = ' + fmtPct(after) });
  } },
  { id: 'policyTerm', level: 2, gen() {
    const sets = [
      ['마스크 착용', '접촉당 전파 확률', '마스크는 전파 경로를 차단해 한 번의 접촉에서 감염될 확률을 낮춥니다.'],
      ['거리두기·휴교', '하루 접촉 수', '거리두기는 사람 사이의 접촉 횟수 자체를 줄입니다.'],
      ['증상자 격리', '감염가능기간', '격리는 증상이 나타난 뒤 남에게 퍼뜨릴 수 있는 기간을 줄입니다. 증상 전 전파(E2)는 못 막습니다.'],
      ['백신 접종', '감수성자 비율', '백신은 감염될 수 있는 사람(감수성자)의 비율을 줄입니다.']];
    const pick = sets[Math.floor(Math.random() * sets.length)];
    const whys = { '접촉당 전파 확률': '마스크·손 씻기처럼 한 번의 접촉에서 전파될 확률을 줄이는 조치가 바꾸는 항입니다.',
      '하루 접촉 수': '거리두기·휴교·봉쇄처럼 접촉 횟수를 줄이는 조치가 바꾸는 항입니다.',
      '감염가능기간': '증상자 격리·검사·추적처럼 남에게 퍼뜨릴 수 있는 기간을 줄이는 조치가 바꾸는 항입니다.',
      '감수성자 비율': '백신처럼 감염될 수 있는 사람의 비율을 줄이는 조치가 바꾸는 항입니다.' };
    return conceptQuiz({ level: 2, topic: '정책이 건드리는 항',
      q: '"' + pick[0] + '"은(는) 전파를 정하는 요소 중 어느 항을 바꾸는 정책인가요?',
      options: [[pick[1], pick[2]]].concat(Object.keys(whys).filter(k => k !== pick[1]).map(k => [k, whys[k] + ' ("' + pick[0] + '"이 바꾸는 항이 아닙니다.)'])),
      steps: 'R0 = 하루 접촉 수 × 접촉당 전파 확률 × 감염가능기간, Rt = R0 × 감수성자 비율. 정책은 이 네 항 중 어디를 건드리는지로 나눌 수 있습니다.' });
  } },
  { id: 'alert', level: 3, gen(g) {
    const a = computeAlert(g), t = quizState(g);
    const rt = Math.round(a.rt * 100) / 100, use = Math.round(a.use * 100), prev = (t.cur / t.N) * 100;
    const why = [
      '병상이 초과되었거나 이에 가깝지 않고 Rt와 유병률도 크지 않아 이 단계에 해당합니다. (기준: Rt < 1이고 병상 사용 < 40%)',
      'Rt ≥ 1이고 유병률 ≥ 0.5%이거나 병상 사용 40% 이상이면 "주의"입니다.',
      '병상 사용 70% 이상이거나 (Rt ≥ 1.5이고 유병률 ≥ 2%)이면 "경계"입니다.',
      '병상 사용이 100%를 넘으면 "심각"입니다.'];
    const names = ALERT_LEVELS.map(l => l.name);
    return conceptQuiz({ level: 3, topic: '위기경보 판단',
      q: '지금 상황의 위기경보 단계를 고르세요. (게임용 단순 기준표를 참고하세요)',
      table: [['Rt', fmtNum(rt)], ['병상 사용률', use + '%'], ['유병률', fmtNum(prev) + '%'],
        ['관심', 'Rt < 1, 병상 사용 < 40%'], ['주의', 'Rt ≥ 1이고 유병률 ≥ 0.5%, 또는 병상 40% 이상'],
        ['경계', '병상 70% 이상, 또는 Rt ≥ 1.5이고 유병률 ≥ 2%'], ['심각', '병상 100% 초과']],
      options: [[names[a.level], '정답입니다. ' + why[a.level]]].concat(names.map((n, i) => [n, why[i]]).filter((x, i) => i !== a.level)),
      steps: 'Rt ' + fmtNum(rt) + ', 병상 사용 ' + use + '%, 유병률 ' + fmtNum(prev) + '% → ' + names[a.level] + '. 실제 위기경보 기준은 아니고 게임용으로 단순화한 값입니다.' });
  } },
  { id: 'flatten', level: 3, gen() {
    const peak = 2000 + Math.floor(Math.random() * 20) * 100, cut = 30 + Math.floor(Math.random() * 4) * 5, w1 = 5, w2 = 8;
    const cum1 = 85, cum2 = 78;
    return conceptQuiz({ level: 3, topic: '곡선 평탄화',
      q: '어떤 방역 정책을 쓴 뒤 곡선이 아래 표처럼 바뀌었습니다. 이 결과를 가장 잘 설명하는 것은?',
      table: [['현재 감염자 최고점', n0(peak) + '명 → ' + n0(Math.round(peak * (1 - cut / 100))) + '명 (−' + cut + '%)'], ['정점이 오는 시점', w1 + '주 → ' + w2 + '주'], ['누적 발생 비율', cum1 + '% → ' + cum2 + '%']],
      options: [['평탄화: 최고점을 낮추고 정점을 늦춰 의료 용량 안에서 버틸 시간을 번 것', '정답입니다. 평탄화는 총 감염자를 크게 줄이지 못해도 최고점을 낮추고 늦춰 의료 체계를 지키는 것입니다.'],
        ['감염 억제에 성공해 총 감염자가 사라진 것', '누적 발생 비율이 85%에서 78%로 조금만 줄었습니다. 총 감염자가 사라진 것이 아닙니다.'],
        ['병상 확충: 곡선 자체를 낮춘 것', '병상 확충은 의료 용량선을 올릴 뿐 곡선을 바꾸지 않습니다. 곡선이 바뀐 것은 전파가 줄었기 때문입니다.'],
        ['집단면역에 도달해 유행이 끝난 것', '집단면역은 감수성자 비율이 충분히 낮아져 Rt가 1 아래로 내려가는 상태입니다. 누적 발생 비율이 78%지만 정점이 늦어진 것과는 다른 설명입니다.']],
      steps: '평탄화의 목표는 "총량"이 아니라 "최고점과 시점"입니다. 의료 용량선 아래로 곡선을 눌러 시간을 버는 것이 핵심입니다.' });
  } },
  { id: 'phase', level: 3, gen() {
    const cases = [
      ['평시에 상하수도·위생·보건소 기반을 넓혔다', '예방', '위험 자체를 줄이는 장기 투자는 예방입니다.'],
      ['인근국 발생 보도 뒤 병상과 물자를 미리 비축했다', '대비', '발생에 앞서 대응 능력을 갖추는 일은 대비입니다.'],
      ['국내 환자 발생 후 거리두기와 증상자 격리를 시행했다', '대응', '발생 후 피해를 줄이는 조치는 대응입니다.'],
      ['유행이 끝난 뒤 지원금을 주고 사후 평가를 공개했다', '복구', '일상과 체계를 되살리고 교훈을 반영하는 일은 복구입니다.']];
    const pick = cases[Math.floor(Math.random() * cases.length)];
    const names = ['예방', '대비', '대응', '복구'];
    return conceptQuiz({ level: 3, topic: '재난관리 단계',
      q: '다음 활동은 재난관리의 어느 단계인가요? "' + pick[0] + '"',
      options: [[pick[1], '정답입니다. ' + pick[2]]].concat(cases.filter(c => c[1] !== pick[1]).map(c => [c[1], '"' + c[1] + '"의 예는 "' + c[0] + '"처럼 ' + c[2]])),
      steps: '예방(위험을 줄임) · 대비(능력을 미리 갖춤) · 대응(발생 후 피해를 줄임) · 복구(되살리고 교훈을 반영). 감염병은 예방과 대비의 경계가 애매하지만 "발생 소식이 오기 전/후"로 구분해 볼 수 있습니다.' });
  } },
  { id: 'lawCase', level: 3, gen() {
    const cases = [
      ['법적 근거가 약한 채 지역 봉쇄를 했더니 소송과 반발이 이어졌다. 어떤 체계의 한계인가?', '권고 중심 체계', '법적 강제력이 약하면 강한 조치의 반발이 큽니다(협조도 하락폭 ×1.6).'],
      ['격리·시설 철거 같은 강한 조치가 절차 없이 이뤄져 권한 남용 논란이 커졌다. 어떤 체계의 위험인가?', '광범위 권한형', '권한이 넓고 절차적 안전장치가 약하면 효과는 크지만 신뢰와 협조도 비용이 큽니다(인도 전염병법 1897의 사례).'],
      ['접촉자를 자택에 격리하라고 명령할 수 있도록 법을 고쳐 격리 효과를 높였다. 어떤 제도인가?', '자택격리 명령형', '싱가포르 감염병법(2003년 개정)처럼 명령 권한으로 격리 효과를 높입니다.'],
      ['감염병 신고와 감시를 전문 연구기관이 맡아 병원체를 더 빨리 규명했다. 어떤 제도인가?', '전문기관·신고체계형', '독일 로베르트 코흐 연구소와 감염보호법처럼 감시·신고를 전문기관이 맡는 제도입니다.']];
    const pick = cases[Math.floor(Math.random() * cases.length)];
    return conceptQuiz({ level: 3, topic: '법·제도 판단',
      q: pick[0],
      options: [[pick[1], '정답입니다. ' + pick[2]]].concat(cases.filter(c => c[1] !== pick[1]).map(c => [c[1], '"' + c[1] + '"은(는) ' + c[2]])),
      steps: '법은 정책의 도구 상자와 한계를 정합니다. 강한 권한은 효과가 크지만 신뢰·인권 비용이 들고, 법이 약하면 쓸 수 있는 수단과 효과가 제한됩니다.' });
  } },
  { id: 'delay', level: 3, gen() {
    return conceptQuiz({ level: 3, topic: '효과의 지연',
      q: '정책을 시작한 뒤 1~2주가 지나서야 감염자 곡선에 변화가 보이는 가장 주된 이유는?',
      options: [['잠복기(E1·E2)와 확진·보고의 시차로, 이미 감염된 사람들이 뒤늦게 증상과 확진으로 나타나기 때문', '정답입니다. 오늘 감염을 줄여도 이미 잠복 중인 사람들이 1~2주 뒤 환자로 나타납니다.'],
        ['병상이 부족해서 환자가 등록되지 않기 때문', '병상 부족은 사망 확률에 영향을 주지만 곡선의 지연과는 직접 관계가 없습니다.'],
        ['협조도가 낮아 정책이 시작 직후에는 작동하지 않기 때문', '협조도는 효과의 크기를 바꾸지만 시차를 만드는 주된 이유는 아닙니다.'],
        ['감수성자 비율이 갑자기 늘어서', '정책을 쓰면 감수성자 비율이 늘지 않습니다. 시차의 원인과 무관합니다.']],
      steps: '잠복기 때문에 정책의 효과는 곡선에 1~2주 늦게 나타납니다. 그래서 곡선이 오르기 전에 일찍 대응하는 것이 중요합니다.' });
  } },
];
