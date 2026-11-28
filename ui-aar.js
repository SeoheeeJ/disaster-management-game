// 사후 평가(AAR) 화면: 이전 시도와 비교, 주별 타임라인, 질문마다 답 쓰기, 한줄평, 보고서(PDF) 출력
// 저장되는 것은 게임 기록과 한줄평뿐이다. 질문에 쓴 답은 이 화면과 PDF 보고서에만 남고 따로 저장하지 않는다.

function aarCompareHtml(cmp) {
  if (!cmp) return '<div class="note">같은 조건의 이전 기록이 없습니다. "같은 조건으로 다시"로 다른 결정을 해 보고 비교해 보세요.</div>';
  return '<table class="aar-table cmp"><tr><th>항목</th><th>이전</th><th>이번</th><th>변화</th></tr>' + cmp.rows.map(r => {
    const d = r[2] - r[1], cls = d === 0 || r[3] === null ? '' : (r[3] ? d > 0 : d < 0) ? 'good' : 'bad';
    return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td><td class="' + cls + '">' + cmpChange(r) + '</td></tr>';
  }).join('') + '</table>' + (cmp.prev.note ? '<div class="note">지난 시도의 한줄평: “' + esc(cmp.prev.note) + '”</div>' : '');
}

function aarTimelineHtml(g) {
  const prep = aarPrepLines(g);
  let html = prep.length ? '<div class="note">예방·대비 단계의 결정</div><ul class="aar-prep">' + prep.map(l => '<li>' + esc(l) + '</li>').join('') + '</ul>' : '';
  html += '<div class="aar-scroll"><table class="aar-table"><tr><th>주</th><th>경보</th><th>Rt</th><th>감염자</th><th>병상</th><th>경제</th><th>협조</th><th>결정·사건</th></tr>' +
    aarRows(g).map(r => '<tr><td>' + r.week + '</td><td><span class="alchip a' + r.alert + '">' + ALERT_LEVELS[r.alert].name + '</span></td>' +
      '<td class="' + (r.rt >= 1 ? 'bad' : 'good') + '">' + fmtNum(r.rt) + '</td><td>' + Math.round(r.cur).toLocaleString() + '</td><td>' + Math.round(r.use * 100) + '%</td>' +
      '<td class="' + (r.econ < 0 ? 'bad' : '') + '">' + Math.round(r.econ) + '</td><td>' + Math.round(r.comp) + '</td>' +
      '<td class="dec">' + (r.items.length ? r.items.map(esc).join('<br>') : '<span class="note">' + (r.pol ? '유지: ' + esc(r.pol) : '-') + '</span>') + '</td></tr>').join('') +
    '</table></div>';
  return html;
}

// 보고서에 넣을 곡선 그림 (화면 밖 캔버스에 그려 이미지로 만든다)
function reportChart(history, series, ref, title) {
  const c = document.createElement('canvas');
  c.style.cssText = 'position:fixed;left:-9999px;top:0;width:720px;height:210px';
  document.body.appendChild(c);
  try {
    drawChart(c, history, series, ref, title);
    return c.toDataURL('image/png');
  } finally { document.body.removeChild(c); }
}

function reportImages(g, res) {
  try {
    return [
      reportChart(g.model.history, [{ key: 'current', label: '무대응', color: '#999999', data: res.base.history, dash: true },
        { key: 'current', label: '내 곡선', color: CHART_COLORS.current }], null, '현재 감염자: 평탄화 비교'),
      reportChart(g.model.history, [{ key: 'severe', label: '무대응', color: '#999999', data: res.base.history, dash: true },
        { key: 'severe', label: '내 곡선', color: CHART_COLORS.severe }], { value: g.base.beds, label: '의료 용량 ' + g.base.beds + '개', color: CHART_COLORS.beds }, '중증 환자와 의료 용량'),
    ];
  } catch (e) { return []; } // 그림을 못 만들어도 보고서는 만든다
}

// 보고서를 만들어 인쇄 창을 연다. 대상을 "PDF로 저장"으로 고르면 PDF 파일이 된다.
function printReport(g, note) {
  const res = g._result, answers = g._aarAnswers || [];
  document.getElementById('report').innerHTML = aarReportHtml(g, res.sm, res.rec, answers, note, reportImages(g, res));
  const oldTitle = document.title;
  document.title = '사후평가보고서_' + codename(g.scenario.seed);
  const done = () => {
    document.getElementById('report').innerHTML = '';
    document.title = oldTitle;
    if (window.removeEventListener) window.removeEventListener('afterprint', done);
  };
  if (window.addEventListener) window.addEventListener('afterprint', done);
  window.print();
}

function showAAR(g) {
  const res = g._result, sm = res.sm, rec = res.rec;
  g._aarAnswers = g._aarAnswers || [];
  const note = (loadRecords().find(r => r.t === rec.rec.t) || {}).note || '';
  const finds = aarFindings(g, sm);
  let html = '<div class="rec-band"><span>사후 평가 · AFTER ACTION REVIEW</span><span>No. ' + String(g.scenario.seed).padStart(5, '0') + '</span></div>' +
    '<h2>사후 평가(AAR)</h2><p class="note">내가 한 결정과 결과를 되짚어 보는 시간입니다. 질문마다 답을 쓰고 마지막에 보고서(PDF)로 저장하세요.</p>' +
    '<h3>1. 같은 조건의 이전 시도와 비교</h3>' + aarCompareHtml(aarCompare(g, sm, rec)) +
    '<h3>2. 주별 타임라인</h3>' + aarTimelineHtml(g) +
    '<h3>3. 돌아볼 질문 · 질문마다 답을 써 보세요</h3>' + finds.map((f, i) => '<div class="aar-card"><b>' + (i + 1) + '. ' + f.title + '</b><p>' + esc(f.data) + '</p><p class="ask">▶ ' + esc(f.ask) + '</p>' +
      '<textarea class="aar-ans" data-qa="' + i + '" maxlength="600" placeholder="내 생각을 적어 보세요.">' + esc(g._aarAnswers[i] || '') + '</textarea></div>').join('') +
    '<h3>4. 한줄평</h3><input type="text" id="aar-note" maxlength="120" value="' + esc(note) + '" placeholder="이번 임기를 한 줄로 평가해 보세요. (게임 기록에 저장됩니다)">' +
    '<div class="note">[보고서 PDF로 저장]을 누르면 인쇄 창이 열립니다. <b>대상(프린터)을 "PDF로 저장"으로 선택</b>하면 PDF 파일이 만들어집니다. ' +
    '질문에 쓴 답은 보고서에만 담기고 따로 저장되지 않으며, 한줄평은 게임 기록에 저장됩니다.</div>' +
    '<button id="aar-pdf" class="primary">보고서 PDF로 저장</button><button id="aar-back" class="sec">결과로 돌아가기</button> <span class="note" id="aar-msg"></span>';
  openModal(html);
  const box = document.getElementById('modal-box');
  box.oninput = e => {
    const t = e.target;
    if (t && t.dataset && t.dataset.qa !== undefined) g._aarAnswers[Number(t.dataset.qa)] = t.value;
  };
  box.onclick = e => {
    if (e.target.id === 'aar-back') { showResult(g); return; }
    if (e.target.id !== 'aar-pdf') return;
    const text = document.getElementById('aar-note').value;
    saveNote(rec.rec, text);
    document.getElementById('aar-msg').textContent = '한줄평을 게임 기록에 저장했습니다. 인쇄 창에서 "PDF로 저장"을 선택하세요.';
    printReport(g, text);
  };
}
