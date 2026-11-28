// 예방·대비·복구 화면: 단계 표시, 브리핑, 투자 패널, 단계 전환 속보, 복구 계획

const PHASES = [['prevent', '예방'], ['prepare', '대비'], ['respond', '대응'], ['recover', '복구']];

function renderPhaseBar(g) {
  const idx = PHASES.findIndex(p => p[0] === g.phase);
  const skipped = g.plan.type === 'domestic' && idx >= 2;
  document.getElementById('phasebar').innerHTML = PHASES.map(([k, name], i) => {
    let cls = 'ph', label = name;
    if (k === 'prepare' && skipped) { cls += ' skip'; label = '대비 생략'; }
    else if (i < idx) cls += ' done';
    else if (i === idx) cls += ' on';
    return '<span class="' + cls + '">' + label + '</span>';
  }).join('<i>›</i>');
}

const PHASE_HELP = {
  prevent: '<b>예방(평시)</b> 단계입니다. 감염병은 언제 어디서 시작될지 모릅니다. 지금은 위험 자체를 줄이는 투자를 할 수 있습니다. 대비 항목(비축·감시·훈련·소통)은 <b>인근국 발생 소식</b>이 들어오면 열립니다. 국내에서 바로 발생하면 대비 단계 없이 곧바로 대응으로 넘어갑니다. 법·제도 도입은 위쪽 <b>[법·제도]</b> 버튼에서 할 수 있습니다. 대응은 첫 환자 발생 뒤 최대 24주이고, 6주 이상 지나 감염이 거의 사라지면(현재 감염자가 인구의 0.05% 미만) 일찍 끝납니다.',
  prepare: '<b>대비</b> 단계입니다. 인근국 발생 보도로 위험이 가까워졌습니다. 국내 첫 환자가 언제 나올지는 알 수 없습니다. 대비에 많이 쓰면 대응 때 쓸 예산이 줄어듭니다. 인근국 정보로 병원체 연구도 미리 시작할 수 있습니다.',
};

function renderBriefing(g) {
  const lines = g.news.slice(-6).reverse().map((n, i) => '<li' + (i === 0 ? ' class="new"' : '') + '>' + n + '</li>').join('');
  document.getElementById('briefing').innerHTML = '<h2>상황 브리핑 · ' + (g.phase === 'prevent' ? '예방(평시)' : '대비') + ' ' + g.prepWeek + '주차</h2>' +
    '<p class="note">' + (PHASE_HELP[g.phase] || '') + '</p>' +
    '<h2>소식</h2><ul class="newslog">' + (lines || '<li>아직 소식이 없습니다. 다음 주로 넘어가 보세요.</li>') + '</ul>' +
    '<div class="note ph-def"><b>재난관리 4단계</b> 예방: 위험을 줄임 · 대비: 대응 능력을 미리 갖춤 · 대응: 발생 후 피해를 줄임 · 복구: 일상과 체계를 되살리고 교훈을 반영</div>';
}

function prepRowHtml(g, it) {
  const st = prepItemState(g, it);
  if (st === 'na') return '';
  const lv = g.prep[it.id];
  const dots = '●'.repeat(lv) + '○'.repeat(it.max - lv);
  let btn;
  if (st === 'locked') btn = '<span class="note">인근국 소식 후 열림</span>';
  else if (st === 'maxed') btn = '<span class="note">최대</span>';
  else btn = '<button data-prep="' + it.id + '"' + (st === 'poor' ? ' disabled' : '') + '>구매 -' + it.cost + '</button>';
  return '<div class="prow' + (st === 'locked' ? ' off' : '') + '" title="' + it.desc + '"><div class="pname"><b>' + it.name + '</b><span class="pterm">' + dots + '</span></div>' +
    '<div class="lv">' + btn + '</div><div class="pcost">' + it.desc + '</div></div>';
}

function renderPrep(g) {
  let html = '<h2>예방 (평시부터)</h2>';
  html += PREP_ITEMS.filter(it => it.phase === 'prevent').map(it => prepRowHtml(g, it)).join('');
  html += '<h2 class="sp">대비 (인근국 소식 후)</h2>';
  html += PREP_ITEMS.filter(it => it.phase === 'prepare').map(it => prepRowHtml(g, it)).join('');
  html += '<h2 class="sp">정보·연구</h2>';
  html += g.phase === 'prepare' ? researchHtml(g, RESEARCH[0]) : '<div class="note">병원체 연구는 발생 소식이 들어온 뒤에 시작할 수 있습니다.</div>';
  html += '<div class="note">준비 점수 ' + prepScore(g) + ' / 100 · 예산 ' + Math.round(g.budget) + ' (주당 +' + weeklyIncome(g) + ')</div>';
  document.getElementById('prep').innerHTML = html;
}

function bindPrep() {
  document.getElementById('prep').addEventListener('click', e => {
    if (game.over) return;
    const b = e.target.closest('[data-prep]');
    if (b) buyPrepItem(game, b.dataset.prep);
    const r = e.target.closest('[data-res]');
    if (r) setResearch(game, r.dataset.res, Number(r.dataset.lv));
    render();
  });
}

// 단계가 바뀌었다는 속보 (인근국 발생 보도, 국내 첫 환자)
function showPhaseNote(g, done) {
  const n = g.phaseNote;
  if (g.phase === 'respond') playSiren(); // 감염 발생: 삐용삐용
  openModal('<h2>' + n.title + '</h2><p>' + n.text + '</p>' +
    '<p class="note">' + (g.phase === 'prepare' ? '대비 단계: 비축·감시·훈련·소통에 투자해 대응을 준비하세요.' :
      g.plan.type === 'domestic' ? '대비 단계 없이 바로 대응입니다. 평시에 해 둔 예방 투자가 지금의 전부입니다.' : '대응 단계: 정책과 지역 조치로 유행을 관리하세요.') + '</p>' +
    '<button id="phase-next" class="primary">계속</button>');
  g.phaseNote = null;
  document.getElementById('modal-box').onclick = e => {
    if (e.target.id !== 'phase-next') return;
    closeModal();
    done();
  };
}

// 복구 단계: 남은 예산으로 복구 조치를 고른다
function showRecovery(g, done) {
  const chosen = [];
  const draw = () => {
    const cost = chosen.length * 8, left = Math.round(g.budget) - cost;
    const r = computeRecovery(g, chosen);
    let html = '<h2>복구 단계 · 일상과 체계를 되살리기</h2>' +
      '<p class="note">대응이 끝났습니다. 4주 동안 규제를 풀며 경제와 협조도가 자연스럽게 회복됩니다(각 +12). 남은 예산으로 복구 조치를 고르세요. 이번 경험을 다음 유행의 준비에 반영하는 단계입니다.</p>' +
      '<p>남은 예산 <b>' + left + '</b></p>';
    for (const o of RECOVERY_OPTIONS) {
      const on = chosen.includes(o.id), can = on || left >= o.cost;
      html += '<button class="choice' + (on ? ' sel' : '') + '" data-ro="' + o.id + '"' + (can ? '' : ' disabled') + '><b>' + (on ? '✔ ' : '') + o.name + ' (예산 -' + o.cost + ')</b><span>' + o.desc + '</span></button>';
    }
    html += '<table class="score"><tr><td>회복 후 경제</td><td>' + Math.round(r.econ) + '</td><td>협조도</td><td>' + Math.round(r.comp) + '</td></tr>' +
      '<tr><td>다음 유행 준비도</td><td>' + Math.round(r.ready) + '</td><td>복구 점수</td><td><b>' + r.score + '</b></td></tr></table>' +
      '<button id="rec-done" class="primary">복구 완료하고 결과 보기</button>';
    openModal(html);
    document.getElementById('modal-box').onclick = e => {
      if (e.target.id === 'rec-done') { applyRecovery(g, chosen); closeModal(); done(); return; }
      const b = e.target.closest('[data-ro]');
      if (!b) return;
      const id = b.dataset.ro, i = chosen.indexOf(id);
      if (i >= 0) chosen.splice(i, 1); else chosen.push(id);
      draw();
    };
  };
  draw();
}
