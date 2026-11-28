// 위기경보 단계: 재생산수(Rt)와 병상 사용률로 단계를 정한다
// 실제 위기경보(관심·주의·경계·심각)의 기준이 아니라 게임용으로 단순화한 값이다.

const ALERT_LEVELS = [
  { name: '관심', cls: 'a0', desc: '유행이 통제되고 있어요' },
  { name: '주의', cls: 'a1', desc: '확산 조짐이 있어요' },
  { name: '경계', cls: 'a2', desc: '의료 용량에 부담이 커지고 있어요' },
  { name: '심각', cls: 'a3', desc: '병상이 부족해 사망 위험이 커졌어요' },
];

function computeAlert(g) {
  const s = g.model.state, eff = effectiveParams(g);
  const rt = basicR0(eff) * s.S / eff.N;
  const use = s.I2 / g.base.beds;
  const prev = indicators(g.model).prevalence;
  let level = 0;
  if (rt >= 1 && prev >= 0.005) level = 1;
  if (use >= 0.4) level = Math.max(level, 1);
  if (use >= 0.7 || (rt >= 1.5 && prev >= 0.02)) level = Math.max(level, 2);
  if (use > 1) level = 3;
  return {
    level, rt, use,
    why: 'Rt ' + rt.toFixed(2) + ' · 병상 사용 ' + Math.round(use * 100) + '%',
  };
}

function renderAlert(g) {
  const el0 = document.getElementById('alert');
  if (g.phase === 'prevent' || g.phase === 'prepare') { // 유행 전의 경보 표시
    el0.className = 'alert a0';
    el0.title = '유행 전입니다 (게임용 단순 기준)';
    document.getElementById('alert-name').textContent = g.phase === 'prevent' ? '평시' : '관심';
    document.getElementById('alert-why').textContent = g.phase === 'prevent' ? '특이 동향 없음' : '인근국 발생 보도';
    return;
  }
  const a = computeAlert(g), lv = ALERT_LEVELS[a.level];
  const el = document.getElementById('alert');
  el.className = 'alert ' + lv.cls;
  el.title = lv.desc + ' (게임용 단순 기준)';
  document.getElementById('alert-name').textContent = lv.name;
  document.getElementById('alert-why').textContent = a.why;
}
