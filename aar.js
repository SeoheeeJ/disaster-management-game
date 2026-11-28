// 사후 평가(AAR): 내가 한 결정과 결과를 데이터로 돌아보고, 같은 조건의 이전 시도와 비교한다

// 주별 타임라인 한 줄: 경보 단계, Rt, 감염자, 병상 사용, 경제, 협조도, 그 주의 결정과 사건
function aarRows(g) {
  return g.log.map(l => {
    const dec = g.decisions.filter(d => d.phase === 'respond' && d.week === l.week).map(d => d.text);
    const ev = g.eventLog.filter(e => e.week + 1 === l.week).map(e => '사건 「' + e.title + '」 → ' + e.choice);
    return { week: l.week, alert: l.alert || 0, rt: l.rt, cur: l.cur || 0, use: l.use || 0, econ: l.econ, comp: l.comp, pol: l.pol || '', items: dec.concat(ev) };
  });
}

// 대응 전(예방·대비) 단계의 결정
function aarPrepLines(g) {
  const lines = g.decisions.filter(d => d.phase === 'prep').map(d => (g.plan.type === 'neighbor' || d.week <= g.plan.outbreakWeek ? '평시·대비 ' : '') + d.week + '주차: ' + d.text);
  return lines;
}

// 돌아볼 질문: 내 기록에서 찾은 사실 + 생각해 볼 질문
function aarFindings(g, sm) {
  const out = [], log = g.log;
  const round = Math.round;
  if (!log.length) return out;

  // 1. 대응 시점
  const fp = g.firstPolicyWeek, rtBelow = log.find(l => l.rt < 1);
  out.push({ title: '대응 시점',
    data: fp === null ? '이번 판에서는 정책을 쓰지 않았습니다.' :
      '정책과 사건이 없었다면(가상의 비교값) 현재 감염자는 약 ' + sm.basePeakWeek + '주차에 정점을 찍었을 것입니다. 이번 첫 대응은 ' + fp + '주차에 시작했고, ' +
      (rtBelow ? 'Rt가 처음 1 아래로 내려간 것은 ' + rtBelow.week + '주차였습니다.' : '끝까지 Rt가 1 아래로 내려가지 않았습니다.'),
    ask: '정점이 오기 몇 주 전에 대응을 시작해야 의료 용량을 지킬 수 있었을까요? 시작이 늦어졌다면 이유는 무엇이었나요(정보 부족, 예산, 우선순위)?' });

  // 2. 의료 용량
  const w70 = log.find(l => l.use >= 0.7), w100 = log.find(l => l.use > 1);
  const bedActs = g.decisions.filter(d => d.phase === 'respond' && /병상 확충|임시시설/.test(d.text));
  const stock = g.prep.stock;
  out.push({ title: '의료 용량',
    data: (w100 ? '병상 사용률이 ' + w100.week + '주차에 100%를 넘었습니다. ' : w70 ? '병상 사용률이 ' + w70.week + '주차에 70%까지 올랐지만 병상 안에서 버텼습니다. ' : '병상 사용률은 70%를 넘지 않았습니다. ') +
      (bedActs.length ? '병상 확충·임시시설은 ' + bedActs.map(d => d.week + '주차').join(', ') + '에 했습니다.' : '대응 중 병상 확충이나 임시시설은 쓰지 않았습니다.') +
      (stock ? ' 대비 단계에서 병상을 ' + stock + '단계 비축했습니다.' : ''),
    ask: (w100 || w70) ? '병상 사용률이 70%를 넘기 전에 병상을 늘렸다면 결과가 달라졌을까요? 병상 확충은 2주가 걸린다는 점을 생각해 보세요.' : '병상 여유가 있었다면 다른 곳(연구, 소통, 경제 보전)에 예산을 더 쓸 수 있지 않았을까요?' });

  // 3. 경제와 방역의 상충
  const minE = log.reduce((a, l) => (l.econ < a.econ ? l : a), log[0]);
  out.push({ title: '경제와 방역의 상충',
    data: '경제가 가장 낮았던 때는 ' + minE.week + '주차(' + round(minE.econ) + ')이고, 그때 유지한 정책은 ' + (minE.pol || '없음') + '이었습니다. ' +
      (minE.econ < 0 ? '경제가 위기선 아래로 내려갔습니다.' : ''),
    ask: '같은 방역 효과를 더 적은 경제 비용으로 얻을 방법은 없었을까요? (지역 조치로 좁히기, 지원금·휴업 보상, 단계 조정)' });

  // 4. 규제를 푸는 시점(출구 전략)
  const heavy = log.filter(l => l.rt < 1 && l.dist >= 2).length;
  if (heavy >= 1) {
    out.push({ title: '출구 전략',
      data: 'Rt가 1 아래로 내려간 뒤에도 거리두기 2단계 이상을 ' + heavy + '주 더 유지했습니다.',
      ask: 'Rt가 1보다 낮은데 규제를 유지한 이유는 무엇인가요? 너무 일찍 풀면 재유행하고 너무 늦게 풀면 경제와 협조도가 무너집니다. 적절한 시점은 어떻게 판단할 수 있을까요?' });
  }

  // 5. 지역 조치
  const acts = g.zoneLog.filter(z => z.id !== 'facility');
  const hist = g.zoneHist[1] || g.zoneHist[0];
  let top = 0;
  if (hist) { const tot = hist.reduce((a, b) => a + b, 0); top = tot ? Math.max(...hist) / tot : 0; }
  out.push({ title: '지도와 지역 조치',
    data: acts.length ? '지역 조치를 ' + acts.length + '번 썼고, 조치 당시 그 구역의 감염자 비중은 평균 ' + round(acts.reduce((a, z) => a + z.share, 0) / acts.length * 100) + '%였습니다.' :
      '지역 조치를 쓰지 않았습니다. 초기(2주차 무렵) 전체 감염자의 ' + round(top * 100) + '%가 가장 감염이 많은 한 구역에 있었습니다.',
    ask: '감염이 몰린 구역을 일찍 찾아 조치했다면 전국 규제 없이도 유행을 눌렀을까요? 구역 조치의 효과가 감염자 비중에 비례한다는 점을 떠올려 보세요.' });

  // 6. 예방·대비
  out.push({ title: '예방·대비',
    data: (g.plan.type === 'neighbor' ? '이번에는 인근국 발생 보도가 먼저 나왔고(평시 ' + g.plan.newsWeek + '주 뒤), 대비 단계는 ' + (g.plan.outbreakWeek - g.plan.newsWeek) + '주였습니다. ' :
      '이번에는 국내에서 바로 발생해 대비 단계가 없었습니다. ') + '준비 점수는 ' + sm.prep + '점, 대응 시작 때의 감염자는 ' + g.seedCases + '명이었습니다.',
    ask: g.plan.type === 'neighbor' ? '대비 기간에 예산을 어디에 쓰고 어디에 아꼈나요? 쓰지 않은 예산은 대응 때 도움이 되었나요?' : '평시에는 위협이 보이지 않습니다. 그럼에도 예방에 투자해야 하는 이유를 어떻게 설명할 수 있을까요?' });

  // 7. 협조도
  const minC = log.reduce((a, l) => (l.comp < a.comp ? l : a), log[0]);
  if (minC.comp < 50) {
    out.push({ title: '신뢰와 협조도',
      data: '협조도가 가장 낮았던 때는 ' + minC.week + '주차(' + round(minC.comp) + ')입니다. 협조도가 낮으면 정책 효과가 최대 60%까지 줄어듭니다.',
      ask: '협조도를 지키기 위해 쓸 수 있었던 수단(신뢰 회복 활동, 보상, 훈련, 규제 완화)은 무엇이었나요?' });
  }
  return out;
}

// 같은 조건(시드)의 바로 이전 시도와 비교. dir: true 클수록 좋음, false 작을수록 좋음, null 좋고 나쁨 없음
function aarCompare(g, sm, recObj) {
  const prev = loadRecords().filter(r => r.seed === g.scenario.seed && r.t < recObj.rec.t).pop();
  if (!prev) return null;
  const cur = recordMetrics(g, sm);
  const defs = [['종합 점수', 'score', true], ['사망자(명)', 'deaths', false], ['현재 감염자 최고점(명)', 'peak', false], ['경제 점수', 'eco', true],
    ['첫 대응 주차', 'fp', false], ['병상 최대 사용률(%)', 'worst', false], ['최저 경제', 'minEcon', true], ['최저 협조도', 'minComp', true],
    ['지역 조치 횟수', 'zones', null], ['도입한 법·제도 수', 'lawsAdded', null]];
  const rows = defs.filter(d => prev[d[1]] !== undefined && prev[d[1]] !== null && cur[d[1]] !== undefined && cur[d[1]] !== null)
    .map(d => [d[0], prev[d[1]], cur[d[1]], d[2]]);
  return { prev, rows };
}

function esc(s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function cmpChange(r) {
  const d = r[2] - r[1];
  if (d === 0) return '변화 없음';
  return (d > 0 ? '+' : '') + d + (r[3] === null ? '' : (r[3] ? d > 0 : d < 0) ? ' (좋아짐)' : ' (나빠짐)');
}

// PDF 보고서(인쇄용) HTML: 결과 요약, 이전 시도와 비교, 곡선, 타임라인, 질문과 나의 답, 한줄평
function aarReportHtml(g, sm, recObj, answers, note, imgs) {
  const sc = g.scenario, cmp = aarCompare(g, sm, recObj), finds = aarFindings(g, sm), rows = aarRows(g), prep = aarPrepLines(g);
  const date = new Date().toLocaleDateString('ko-KR');
  let h = '<div class="rp-head"><div class="rp-kicker">AFTER ACTION REVIEW · 사후 평가 보고서</div><h1>과제 코드명 「' + codename(sc.seed) + '」</h1>' +
    '<table class="rp-meta"><tr><th>발령지</th><td>' + esc(sc.era.name + ' · ' + sc.country.name) + '</td><th>병원체</th><td>' + esc(sc.pathogen.name) + '</td></tr>' +
    '<tr><th>난이도</th><td>' + starText(sc.difficulty.stars) + '</td><th>시드</th><td>' + sc.seed + '</td></tr>' +
    '<tr><th>작성일</th><td colspan="3">' + date + '</td></tr></table></div>';
  h += '<h2>1. 결과 요약</h2><table class="rp-table"><tr><th>종합 점수</th><th>예방·대비</th><th>대응</th><th>복구</th><th>인명</th><th>의료</th><th>경제</th></tr>' +
    '<tr><td><b>' + sm.score + '</b> (' + '★'.repeat(sm.stars) + ')</td><td>' + gradeOf(sm.prep) + ' ' + sm.prep + '</td><td>' + gradeOf(sm.resp) + ' ' + sm.resp + '</td><td>' + gradeOf(sm.rec) + ' ' + sm.rec +
    '</td><td>' + Math.round(sm.lives) + '</td><td>' + Math.round(sm.med) + '</td><td>' + Math.round(sm.eco) + '</td></tr></table>' +
    '<p class="rp-small">사망 ' + Math.round(sm.deaths) + '명 (정책 없이 돌렸다면 ' + Math.round(sm.baseDeaths) + '명) · 현재 감염자 최고점 ' + Math.round(sm.peakCurrent).toLocaleString() + '명 · 법·제도: ' +
    esc(g.laws.adopted.map(id => lawById(id).name).join(', ')) + '</p>';
  h += '<h2>2. 이전 시도와의 비교</h2>';
  if (!cmp) h += '<p class="rp-small">같은 조건의 이전 기록이 없습니다.</p>';
  else {
    h += '<table class="rp-table"><tr><th>항목</th><th>이전</th><th>이번</th><th>변화</th></tr>' +
      cmp.rows.map(r => '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td><td>' + cmpChange(r) + '</td></tr>').join('') + '</table>';
    if (cmp.prev.note) h += '<p class="rp-small">지난 시도의 한줄평: “' + esc(cmp.prev.note) + '”</p>';
  }
  if (imgs && imgs.length) h += '<h2>3. 곡선</h2>' + imgs.map(u => '<img class="rp-img" src="' + u + '" alt="곡선">').join('');
  h += '<h2>4. 주별 타임라인</h2>';
  if (prep.length) h += '<p class="rp-small"><b>예방·대비 단계의 결정</b><br>' + prep.map(esc).join('<br>') + '</p>';
  h += '<table class="rp-table rp-tl"><thead><tr><th>주</th><th>경보</th><th>Rt</th><th>감염자</th><th>병상</th><th>경제</th><th>협조</th><th>결정·사건</th></tr></thead><tbody>' +
    rows.map(r => '<tr><td>' + r.week + '</td><td>' + ALERT_LEVELS[r.alert].name + '</td><td>' + fmtNum(r.rt) + '</td><td>' + Math.round(r.cur).toLocaleString() + '</td><td>' + Math.round(r.use * 100) + '%</td><td>' +
      Math.round(r.econ) + '</td><td>' + Math.round(r.comp) + '</td><td>' + (r.items.length ? r.items.map(esc).join('<br>') : (r.pol ? '유지: ' + esc(r.pol) : '-')) + '</td></tr>').join('') + '</tbody></table>';
  h += '<h2>5. 돌아볼 질문과 나의 답</h2>' + finds.map((f, i) => '<div class="rp-q"><b>' + (i + 1) + '. ' + esc(f.title) + '</b><p>' + esc(f.data) + '</p><p class="rp-ask">▶ ' + esc(f.ask) + '</p>' +
    '<div class="rp-ans">' + (answers[i] && answers[i].trim() ? esc(answers[i]).replace(/\n/g, '<br>') : '<span class="rp-small">(작성하지 않음)</span>') + '</div></div>').join('');
  h += '<h2>6. 한줄평</h2><div class="rp-ans">' + (note && note.trim() ? esc(note) : '<span class="rp-small">(작성하지 않음)</span>') + '</div>' +
    '<p class="rp-foot">재난관리 훈련원 · 감염병 대응 시뮬레이션. 나라·시대·병원체 수치는 학습용으로 단순화한 값이며 실제 통계가 아닙니다.</p>';
  return h;
}
