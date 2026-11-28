// 팝업: 사건 카드, 퀴즈, 결과 화면

function openModal(html) {
  document.getElementById('modal-box').innerHTML = html;
  document.getElementById('modal').className = '';
}

function closeModal() {
  document.getElementById('modal').className = 'hidden';
}

function showEvent(g, done) {
  const ev = g.pendingEvent;
  let html = '<h2>' + g.week + '주차 사건: ' + ev.title + '</h2><p>' + ev.text + '</p>';
  ev.choices.forEach((ch, i) => {
    html += '<button class="choice" data-choice="' + i + '"><b>' + ch.label + '</b><span>' + ch.desc + '</span></button>';
  });
  openModal(html);
  document.getElementById('modal-box').onclick = e => {
    const b = e.target.closest('[data-choice]');
    if (!b) return;
    resolveEvent(g, Number(b.dataset.choice));
    closeModal();
    done();
  };
}

function quizTableHtml(table) {
  if (!table || !table.length) return '';
  return '<table class="qtable">' + table.map(r => '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>').join('') + '</table>';
}

function showQuiz(g, done) {
  g.quiz = g.quiz || { n: 0, right: 0, used: [] };
  g.quiz.used = g.quiz.used || [];
  const qz = makeQuiz(g);
  if (!qz) { done(); return; }
  g.quiz.n += 1;
  let html = '<h2>지표 읽기 퀴즈 <span class="lvtag lv' + qz.level + '">' + LEVEL_NAMES[qz.level] + '</span> <span class="note">' + qz.topic + '</span></h2>' +
    '<p>' + qz.q + '</p>' + quizTableHtml(qz.table) +
    '<div class="note">보기는 서로 헷갈리기 쉬운 개념의 값입니다. 정의를 떠올려 계산해 보세요. <button id="open-calc" class="sm">계산기 열기</button></div>';
  qz.options.forEach((o, i) => { html += '<button class="choice" data-opt="' + i + '"><b>' + o.text + '</b></button>'; });
  html += '<div class="note">정답이면 예산 +' + QUIZ_BONUS + '</div>';
  openModal(html);
  if (qz.calc) toggleCalc(true);
  document.getElementById('modal-box').onclick = e => {
    if (e.target.id === 'open-calc') { toggleCalc(); return; }
    const b = e.target.closest('[data-opt]');
    if (!b) return;
    const pick = Number(b.dataset.opt), ok = qz.options[pick].ok;
    if (ok) { g.quiz.right += 1; g.budget += QUIZ_BONUS; }
    openModal('<h2>' + (ok ? '정답입니다! 예산 +' + QUIZ_BONUS : '아쉽습니다') + '</h2>' +
      (qz.steps ? '<p class="steps">' + qz.steps + '</p>' : '') + '<h3>보기 해설: 헷갈리기 쉬운 개념</h3><ul class="why">' +
      qz.options.map((o, i) => '<li class="' + (o.ok ? 'ok' : '') + (i === pick ? ' picked' : '') + '"><b>' + (o.ok ? '✔ ' : '✘ ') + o.text + '</b>' +
        (i === pick ? ' <span class="mine">내 선택</span>' : '') + '<div class="note">' + o.why + '</div></li>').join('') +
      '</ul><button id="quiz-next" class="primary">계속</button>');
    document.getElementById('modal-box').onclick = e2 => {
      if (e2.target.id !== 'quiz-next') return;
      closeModal();
      done();
    };
  };
}

function scoreRow(label, value, weight) {
  return '<tr><td>' + label + '</td><td>' + Math.round(value) + '점</td><td>비중 ' + Math.round(weight * 100) + '%</td></tr>';
}

function showResult(g) {
  // 결과는 한 번만 계산·저장하고, 사후 평가에서 돌아올 때는 그대로 다시 보여 준다
  if (!g._result) { const b0 = runBaseline(g.scenario), s0 = computeSummary(g, b0); g._result = { base: b0, sm: s0, rec: saveRecord(g, s0) }; }
  const base = g._result.base, sm = g._result.sm, rec = g._result.rec;
  const w = SCORE_WEIGHTS, sc = g.scenario;
  const stars = '★'.repeat(sm.stars) + '☆'.repeat(3 - sm.stars);
  let recMsg = '첫 기록입니다.';
  if (rec.broke) recMsg = '이 조건의 이전 최고 ' + rec.prevBest + '점을 넘었습니다! 기록 경신!';
  else if (!rec.first) recMsg = '이 조건의 최고 기록은 ' + rec.prevBest + '점입니다.';
  const tops = topRecords(3).map(r => '<li>' + r.score + '점 · ' + r.title + ' (시드 ' + r.seed + ')</li>').join('');
  const quiz = g.quiz ? ' · 퀴즈 ' + g.quiz.right + '/' + g.quiz.n + ' 정답' : '';
  const p = sc.params;

  let html = '<div class="rec-band"><span>방역 상황 보고서</span><span>No. ' + String(sc.seed).padStart(5, '0') + '</span></div>' +
    '<div class="note">' + sc.era.name + '</div>' +
    '<div class="app-name">' + sc.country.name + '</div>' +
    '<div class="app-line">' + sc.pathogen.name + ' 병원체 · 난이도 ' + starText(sm.diffStars) + '</div>' +
    '<div class="rec-score">' + sm.score + '점 <span class="stars">' + stars + '</span></div>' +
    '<div class="note">기본 ' + sm.raw + '점 × 난이도 보정 ' + sm.diffMult.toFixed(2) + ' · ' + recMsg + quiz + '</div>' +
    '<table class="score">' + scoreRow('인명 (무대응 대비 사망 감소)', sm.lives, w.lives) +
    scoreRow('의료 (병상 안에서 버팀)', sm.med, w.med) + scoreRow('경제 (위기선 0 아래도 반영)', sm.eco, w.eco) + '</table><div class="note">경제 점수는 최종 경제 수준(-50~100)을 0~100으로 환산한 값입니다. 경제 수준 0은 약 33점입니다.</div>' +
    '<h3>단계별 성적표</h3><table class="score">' +
    [['예방·대비', sm.prep, '준비 점수 (비중 7.5%)'], ['대응', sm.resp, '인명·의료·경제 (비중 85%)'], ['복구', sm.rec, '경제·협조도·다음 유행 준비도 (비중 7.5%)']]
      .map(r => '<tr><td>' + r[0] + '</td><td><b>' + gradeOf(r[1]) + '</b> ' + Math.round(r[1]) + '점</td><td class="note">' + r[2] + '</td></tr>').join('') + '</table>' +
    '<p class="note">사망 ' + Math.round(sm.deaths) + '명 (무대응이면 ' + Math.round(sm.baseDeaths) + '명). 무대응은 정책과 사건 없이 24주를 돌려 본 가상의 비교값입니다.</p>' +
    '<h3>숨겨져 있던 병원체</h3><div class="note">' + sc.pathogen.name + ': ' + sc.pathogen.note + ' (R0 ' + sc.difficulty.r0.toFixed(2) +
    ', 잠복 E1 ' + p.e1Days + '일, 증상 전 전파 E2 ' + p.e2Days + '일, 중증 비율 ' + Math.round(p.severeRatio * 100) + '%)</div>' +
    '<canvas id="res-a"></canvas><canvas id="res-b"></canvas><h3>해설</h3><ul>';
  for (const c of makeComments(g, sm)) html += '<li>' + c + '</li>';
  html += '</ul><h3>내 사건 선택</h3><ul>';
  for (const e of g.eventLog) html += '<li>' + e.week + '주차 ' + e.title + ' → ' + e.choice + '</li>';
  if (!g.eventLog.length) html += '<li>사건이 없었습니다.</li>';
  html += '</ul><h3>한마디 남기기</h3><textarea id="rec-note" maxlength="120" placeholder="예) 병상을 늘릴 시기를 놓쳤다. 다음에는 더 일찍 움직이자."></textarea>' +
    '<button id="save-note" class="sec">남기기</button><span class="note" id="note-msg"></span>' +
    '<h3>기록 카드</h3><div id="share-box"></div><button id="save-img" class="sec">이미지 저장</button>' +
    '<h3>최고 기록</h3><ul>' + tops + '</ul>' +
    '<button id="open-aar" class="primary">사후 평가(AAR) 보기</button><button id="again" class="sec">같은 조건으로 다시</button><button id="another" class="sec">새 조건 뽑기</button>';
  openModal(html);

  const mineLabel = '내 곡선', baseLabel = '무대응';
  drawChart(document.getElementById('res-a'), g.model.history, [
    { key: 'current', label: baseLabel, color: '#999999', data: base.history, dash: true },
    { key: 'current', label: mineLabel, color: CHART_COLORS.current },
  ], null, '현재 감염자: 평탄화 비교');
  drawChart(document.getElementById('res-b'), g.model.history, [
    { key: 'severe', label: baseLabel, color: '#999999', data: base.history, dash: true },
    { key: 'severe', label: mineLabel, color: CHART_COLORS.severe },
  ], { value: g.base.beds, label: '의료 용량(병상)', color: CHART_COLORS.beds }, '중증 환자와 의료 용량');
  const card = makeShareCanvas(g, sm, base);
  document.getElementById('share-box').appendChild(card);
  document.getElementById('modal-box').onclick = e => {
    if (e.target.id === 'open-aar') { showAAR(g); return; }
    if (e.target.id === 'again') { closeModal(); startScenario(g.scenario.seed, true); }
    if (e.target.id === 'another') { closeModal(); startScenario(randomSeed()); }
    if (e.target.id === 'save-img') downloadCanvas(card, 'record-' + sc.seed + '.png');
    if (e.target.id === 'save-note') {
      saveNote(rec.rec, document.getElementById('rec-note').value);
      document.getElementById('note-msg').textContent = ' 기록에 남겼습니다.';
    }
  };
}
