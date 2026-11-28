// 오른쪽 패널: 상태 게이지, 연구 개발, 방역 정책 (한 줄씩 촘촘하게)

const TERM_LABEL = { contacts: '접촉 수 ↓', p: '전파 확률 ↓', days: '감염기간 ↓', s: '감수성자 ↓', support: '경제·신뢰 보전' };

function setBar(id, v) {
  const bar = document.getElementById(id + '-bar');
  // 경제는 -50~100 범위이고 0(위기선)이 눈금으로 표시된다
  const width = id === 'econ' ? (v - ECON_FLOOR) / (100 - ECON_FLOOR) * 100 : v;
  bar.style.width = Math.max(0, Math.min(100, width)) + '%';
  bar.className = (id === 'econ' ? v < 20 : v < 40) ? 'low' : '';
  const num = document.getElementById(id + '-num');
  num.textContent = Math.round(v);
  num.className = id === 'econ' && v < 0 ? 'crisis' : '';
  num.title = id === 'econ' && v < 0 ? '경제 위기: 0 아래로 내려갔습니다' : '';
}

function renderGauges(g) {
  setBar('econ', g.econ);
  setBar('comp', g.comp);
  document.getElementById('budget').textContent = Math.round(g.budget);
  document.getElementById('income').textContent = weeklyIncome(g);
  document.getElementById('eff-factor').textContent = Math.round(complianceFactor(g.comp) * 100) + '%';
}

function costText(lv) {
  const parts = [];
  if (lv.econ) parts.push('경제 -' + lv.econ);
  if (lv.comp) parts.push('협조 -' + lv.comp);
  if (lv.cost) parts.push('예산 -' + lv.cost);
  if (lv.vacc) parts.push('주당 ' + (lv.vacc * 100) + '% 접종');
  if (lv.econMult) parts.push('정책의 경제 피해 ' + Math.round((1 - lv.econMult) * 100) + '% 완화');
  if (lv.compMult) parts.push('협조도 하락 ' + Math.round((1 - lv.compMult) * 100) + '% 완화');
  return parts.length ? parts.join(' · ') + ' /주' : '비용 없음';
}

function policyHtml(g, pol) {
  const cur = g.policies[pol.id], ok = policyAvailable(g, pol);
  let html = '<div class="prow' + (ok ? '' : ' off') + '" title="' + pol.target + '">' +
    '<div class="pname"><b>' + pol.name + '</b><span class="pterm">' + TERM_LABEL[pol.term] + '</span></div>';
  if (g.scenario.era.level < pol.minEra) return html + '<div class="note">이 시대에는 쓸 수 없음</div></div>';
  if (!ok) return html + '<div class="note">' + pol.needsText + '</div></div>';
  html += '<div class="lv">';
  pol.levels.forEach((lv, i) => {
    html += '<button class="lvbtn' + (i === cur ? ' on' : '') + '" data-pol="' + pol.id + '" data-lv="' + i + '">' + lv.label + '</button>';
  });
  const shown = cur > 0 ? pol.levels[cur] : pol.levels[1];
  const unknown = pol.id === 'isolate' && !g.research.identify.done;
  return html + '</div><div class="pcost">' + (cur > 0 ? '' : '켜면 ') + costText(shown) +
    (unknown ? ' · 병원체 미규명으로 효과 절반' : '') + '</div></div>';
}

function bedsHtml(g) {
  const waiting = g.pending.reduce((a, p) => a + p.beds, 0);
  const add = Math.max(BED_PURCHASE.minAdd, Math.round(g.base.beds * BED_PURCHASE.ratio / 10) * 10);
  return '<div class="prow" title="의료 용량을 늘립니다. 감염자 곡선은 그대로입니다."><div class="pname"><b>병상 확충</b><span class="pterm">의료 용량 ↑</span></div>' +
    '<div class="lv"><button id="buy-beds"' + (g.budget < BED_PURCHASE.cost ? ' disabled' : '') + '>+' + add + '개 (예산 -' + BED_PURCHASE.cost +
    ', ' + BED_PURCHASE.delayWeeks + '주 뒤)</button></div>' +
    (waiting ? '<div class="pcost">증설 대기 중 ' + waiting + '개</div>' : '') + '</div>';
}

// 신뢰 회복 활동: 협조도를 올리지만 반복하면 효과가 줄어든다
function trustHtml(g) {
  const gain = trustGain(g), can = g.budget >= TRUST_CAMPAIGN.cost && g.comp < 100;
  return '<div class="prow" title="공개 브리핑과 소통으로 협조도를 올립니다. 3주 안에 반복하면 효과가 절반씩 줄어듭니다(경고 피로)."><div class="pname"><b>신뢰 회복 활동</b><span class="pterm">협조도 ↑</span></div>' +
    '<div class="lv"><button id="trust-btn"' + (can ? '' : ' disabled') + '>협조도 +' + gain + ' (예산 -' + TRUST_CAMPAIGN.cost + ')</button></div>' +
    (gain < TRUST_CAMPAIGN.base ? '<div class="pcost">최근 반복해서 효과가 줄었습니다(경고 피로)</div>' : '') + '</div>';
}

function renderPolicies(g) {
  let html = '<h2>방역 정책</h2>';
  for (const pol of POLICIES) html += policyHtml(g, pol);
  document.getElementById('policies').innerHTML = html + bedsHtml(g) + trustHtml(g) +
    '<div class="note">규제가 가벼운 주에는 경제와 협조도가 더 빨리 회복됩니다(출구 전략).</div>';
}

// 연구 개발: 이름과 투자 단계를 한 줄에, 진행 막대와 예상 시점을 아래에
function researchHtml(g, t) {
  const st = g.research[t.id];
  let html = '<div class="rs" title="' + t.effect + '"><div class="rs-top"><b>' + t.name + '</b>';
  if (!st.supported) return html + '</div><div class="note">이 시대에는 개발할 수 없음</div></div>';
  if (st.done) return html + '<span class="note">완료 (' + st.doneWeek + '주차)</span></div><div class="bar"><i style="width:100%"></i></div></div>';
  if (researchLocked(g, t)) return html + '</div><div class="note">병원체 규명 후 시작할 수 있음</div></div>';
  html += '<div class="lv">';
  RESEARCH_LEVELS.forEach((lv, i) => {
    const label = i === 0 && t.passive ? '자연' : lv.label;
    html += '<button class="lvbtn' + (i === st.level ? ' on' : '') + '" data-res="' + t.id + '" data-lv="' + i + '">' +
      label + (lv.cost ? ' -' + lv.cost : '') + '</button>';
  });
  const est = researchEstimate(g, t);
  return html + '</div></div><div class="bar"><i style="width:' + Math.round(st.progress) + '%"></i></div><div class="note">' +
    Math.round(st.progress) + '% · ' + (est === null ? '투자하지 않으면 진행되지 않음' : '예상 약 ' + est + '주 뒤 (실제는 달라질 수 있음)') + '</div></div>';
}

function renderResearch(g) {
  let html = '<h2>연구 개발 (예산 /주)</h2>';
  for (const t of RESEARCH) html += researchHtml(g, t);
  document.getElementById('research').innerHTML = html;
}
