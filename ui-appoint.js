// 임명장 화면: 뽑힌 나라와 확률, 난이도를 보여 준다

function fmtProb(p) {
  const v = p * 100;
  return (v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v.toFixed(2)) + '%';
}

function starText(n) { return '★'.repeat(n) + '☆'.repeat(5 - n); }

function gridCell(label, value) {
  return '<div class="cell"><span>' + label + '</span><b>' + value + '</b></div>';
}

function probRow(label, name, p, hidden) {
  return '<tr><td>' + label + '</td><td>' + (hidden ? '아직 알 수 없음' : name) + '</td><td>' +
    (hidden ? '???' : fmtProb(p)) + '</td></tr>';
}

function renderAppoint(sc) {
  const c = sc.country, st = sc.start, pr = sc.probs;
  document.getElementById('ap-no').textContent = 'No. ' + String(sc.seed).padStart(5, '0');
  document.getElementById('ap-sub').textContent = '발령지 · 과제 코드명 「' + codename(sc.seed) + '」';
  document.getElementById('ap-country').textContent = c.name;
  document.getElementById('ap-line').textContent = sc.era.name + ' · 미확인 병원체 발생';
  const rar = document.getElementById('ap-rarity');
  rar.textContent = sc.rarity.name + ' (' + fmtProb(pr.country) + ')';
  rar.className = 'rarity ' + sc.rarity.cls;
  document.getElementById('ap-stars').textContent = starText(sc.difficulty.stars);
  document.getElementById('ap-note').textContent = countryNote(c) + '. ' + sc.era.tools + ' 임기는 평시(예방)에서 시작하며, 감염병이 언제 어디서 올지 알 수 없습니다. ' +
    (newLaws(sc).own.length ? '이 나라가 처음부터 가진 법·제도: ' + newLaws(sc).own.map(id => lawById(id).name).join(', ') + '.' :
      '이 게임에서 이 나라에 지정된 제도가 없어 권고 중심 체계로 시작합니다(다른 나라의 제도를 도입할 수 있습니다).');

  document.getElementById('ap-traits').innerHTML = sc.traits.length
    ? sc.traits.map(t => '<span class="chip" title="' + t.desc + '">' + t.name + ' · ' + t.desc + '</span>').join('')
    : '<span class="chip plain">특성 카드 없음</span>';
  document.getElementById('ap-grid').innerHTML =
    gridCell('인구', sc.params.N.toLocaleString() + '명') + gridCell('하루 접촉 수', sc.params.contacts) +
    gridCell('중증 병상', sc.params.beds + '개') + gridCell('시작 협조도', Math.round(st.comp)) +
    gridCell('시작 예산', st.budget) + gridCell('주당 예산 수입', '약 ' + Math.round(12 * st.incomeMult));

  const oneIn = Math.round(1 / pr.combo).toLocaleString();
  document.getElementById('ap-prob').innerHTML =
    '<tr><th>카드</th><th>뽑힌 것</th><th>뽑힐 확률</th></tr>' +
    probRow('나라', c.name, pr.country) + probRow('시대', sc.era.name, pr.era) +
    probRow('병원체', '', 0, true) +
    '<tr class="total"><td colspan="2">이 조합 전체(병원체 포함)</td><td>약 ' + oneIn + '분의 1</td></tr>';
}

function showAppoint() {
  document.getElementById('appoint').className = '';
  document.getElementById('game').className = 'hidden';
  document.getElementById('seed').value = scenario.seed;
  renderAppoint(scenario);
  renderHistory();
  window.scrollTo(0, 0);
}

function showGame() {
  document.getElementById('appoint').className = 'hidden';
  document.getElementById('game').className = '';
}
