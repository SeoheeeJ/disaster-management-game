// 도움말: 버튼과 기능 사전, 화면 투어, 처음 한 번 뜨는 안내 말풍선

const HELP_SECTIONS = [
  { title: '위쪽 바', items: [
    ['위기경보 배지', '관심·주의·경계·심각 4단계입니다. Rt와 병상 사용률로 정한 게임용 단순 기준이며, 유행 전에는 "평시/관심"으로 표시됩니다. 마우스를 올리면 설명이 나옵니다.'],
    ['예방 › 대비 › 대응 › 복구', '지금 재난관리의 어느 단계인지 보여 줍니다. 국내에서 바로 발생하면 "대비 생략"으로 표시됩니다.'],
    ['주차와 색 띠', '대응이 몇 주차인지 알려 줍니다(유행 전에는 평시·대비 주차). 색 띠는 주마다의 Rt(붉음 1.5 이상, 주황 1 이상, 청록 1 미만)이고, 흰 점은 사건이 있던 주입니다.'],
    ['재생 버튼', '❚❚ 멈춤, 1×~8× 자동 진행, [결정까지 »]는 사건이나 퀴즈가 나올 때까지 빠르게, [다음 주]는 한 주씩 넘깁니다. 정책을 고른 뒤 누르세요.'],
    ['법·제도', '나라가 가진 법·제도를 보고, 다른 나라의 제도를 예산과 시간을 들여 도입합니다. 법은 정책의 도구 상자와 한계를 정합니다.'],
    ['계산기', '퀴즈나 계산이 필요할 때 씁니다. 키보드(숫자, + - * /, Enter)도 됩니다. 머리글을 끌어 옮길 수 있습니다.'],
    ['소리', '버튼을 누를 때의 딸깍 소리와 감염 발생 때의 사이렌을 켜고 끕니다. 선택은 기억됩니다.'],
    ['처음부터 / 새 조건', '[처음부터]는 같은 조건으로 다시, [새 조건]은 발령 추첨부터 새로 합니다.'],
    ['임기는 언제 끝나나요', '대응은 첫 환자 발생 뒤 최대 24주입니다. 6주 이상 지나고 현재 감염자가 인구의 0.05% 미만이 되면 일찍 끝납니다. 평시·대비 기간은 24주에 포함되지 않습니다. 끝나면 복구 → 결과 → 사후 평가 순서이며, 24주에 끝났는데 감염이 남아 있으면 그 시점의 상태로 평가합니다.'] ] },
  { title: '지도 영역', items: [
    ['지도 보기 도구', '[집중]은 지도를 흐리게 하고 감염자만 크게 보여 줍니다. [점]/[히트맵]/[둘 다]로 레이어를 바꾸고, [증감 ▲▼]는 전주보다 늘거나 준 구역을 표시합니다.'],
    ['지도와 주민 점', '점 하나가 주민 한 명입니다. 감수성자(회색), 잠복(노랑), 경증(주황), 중증(진홍), 회복(청록), 면역(파랑), 사망(검정)입니다. 중심에서 바깥으로 번지는 모습은 연출입니다.'],
    ['구역과 지역 조치', '지도의 구역을 누르면 그 구역의 감염자 수와 전체 비중이 나오고, 경보·캠페인·봉쇄·집중 추적·임시시설을 시작할 수 있습니다. 감염이 몰린 구역일수록 효과가 큽니다.'],
    ['감염 지표 타일', '누적 발생 비율, 유병률, 중증화율, 치명률, 사망자입니다. 서로 다른 개념이니 정의를 구분하세요.'],
    ['R0와 Rt 공식', 'R0 = 접촉 × 전파 확률 × 감염가능기간, Rt = R0 × 감수성자 비율입니다. 정책이 바꾼 항은 파란색으로 표시됩니다. Rt가 1 이상이면 유행이 커집니다.'] ] },
  { title: '곡선 4개', items: [
    ['현재 감염자 · 누적 감염자', '지금 감염 중인 사람과 지금까지 감염된 사람의 수입니다.'],
    ['중증 환자와 의료 용량', '점선이 병상입니다. 곡선이 점선을 넘으면 치료받지 못한 환자의 사망 확률이 올라갑니다.'],
    ['Rt 추이', 'Rt = 1 기준선 위면 확산, 아래면 감소입니다. 마지막 점은 지금 선택대로 갔을 때의 Rt라서 정책을 바꾸면 바로 움직입니다.'] ] },
  { title: '오른쪽 패널', items: [
    ['경제·협조도·예산', '경제는 -50~100이며 0 아래는 경제 위기입니다. 협조도가 낮으면 모든 정책의 효과가 줄어듭니다. 예산은 매주 수입이 들어오고 선택에 씁니다.'],
    ['연구 개발', '병원체 규명 → 백신·치료제. 단계(보통/집중)를 올리면 주당 예산이 들고 더 빨리 끝납니다. 완료까지 시간이 걸리니 그동안 곡선을 눌러 시간을 버세요.'],
    ['방역 정책', '단계 버튼으로 켜고 끕니다. 버튼 아래에 주당 경제·협조도·예산 비용이 나옵니다. 정책마다 바꾸는 항(접촉 수, 전파 확률, 감염기간, 감수성자 비율)이 다릅니다.'],
    ['병상 확충 · 신뢰 회복 · 지원금', '병상 확충은 2주 뒤 병상이 늘고, 신뢰 회복 활동은 협조도를 올립니다(반복하면 효과가 줄어듭니다). 지원금·휴업 보상은 규제로 인한 경제 피해와 협조도 하락을 줄여 줍니다(협조도를 깎지 않습니다).'],
    ['예방·대비 패널', '유행 전(평시·대비)에는 정책 대신 이 패널이 나옵니다. 위생 인프라, 비축, 감시, 훈련, 소통에 투자하고 인근국 정보로 병원체 연구를 시작합니다.'] ] },
  { title: '아래 띠와 팝업', items: [
    ['속보와 깨알상식', '아래 띠에 이번 주 소식이 나오고, 깨알상식은 시대·나라의 방역 제도를 알려 줍니다([다음 »]로 넘김).'],
    ['사건·퀴즈', '사건 카드는 선택에 따라 접촉, 병상, 예산, 협조도가 바뀝니다. 대응 중 3주마다 지표 퀴즈가 나오고 정답이면 예산 +8입니다.'],
    ['결과와 사후 평가', '임기가 끝나면 점수와 단계별 성적표가 나오고, [사후 평가(AAR)]에서 결정을 되짚어 볼 수 있습니다.'] ] },
];

// 화면 투어: 하이라이트할 요소와 설명. only가 있으면 그 단계에서만 쓴다.
const TOUR_ALL = [
  { t: ['alert'], title: '위기경보 배지', text: 'Rt와 병상 사용률로 정한 게임용 단순 경보입니다(관심·주의·경계·심각).' },
  { t: ['phasebar'], title: '재난관리 단계', text: '예방 › 대비 › 대응 › 복구 중 지금 어느 단계인지 보여 줍니다.' },
  { t: ['weekmap'], title: '임기 색 띠', text: '주마다 한 칸입니다. 색은 그 주의 Rt이고, 흰 점은 사건이 있던 주입니다.' },
  { t: ['sp-btns', 'ff', 'next'], title: '재생 버튼', text: '자동 진행(1×~8×)과 [다음 주]입니다. 정책을 고른 뒤 시간을 보내세요.' },
  { t: ['laws-btn'], title: '법·제도', text: '나라의 법·제도를 보고 다른 나라 제도를 도입합니다.' },
  { t: ['calc-btn', 'sound'], title: '계산기와 소리', text: '퀴즈용 계산기, 그리고 딸깍·사이렌 소리 켜고 끄기입니다.' },
  { t: ['map-tools', 'map'], title: '지도', text: '점 하나가 주민 한 명입니다. 위쪽 도구로 집중 보기와 히트맵을 바꾸고, 구역을 눌러 지역 조치를 시작합니다.', only: 'resp' },
  { t: ['zone-bar'], title: '지역 조치 막대', text: '구역을 선택하면 감염자 비중과 조치 버튼이 나옵니다. 비용과 예상 효과를 확인하세요.', only: 'resp' },
  { t: ['kpis', 'formula'], title: '지표와 재생산수', text: '감염 지표 5개와 R0·Rt 공식입니다. 정책이 바꾼 항은 파란색으로 바뀝니다.', only: 'resp' },
  { t: ['col-charts'], title: '곡선 4개', text: '현재·누적 감염자, 중증 환자와 병상(점선), Rt 추이입니다.', only: 'resp' },
  { t: ['status'], title: '경제·협조도·예산', text: '경제는 0 아래가 위기, 협조도는 정책 효과를 좌우, 예산은 매주 수입이 들어옵니다.' },
  { t: ['research'], title: '연구 개발', text: '병원체 규명 → 백신·치료제. 투자 단계를 올리면 빨라지지만 예산이 듭니다.', only: 'resp' },
  { t: ['policies'], title: '방역 정책', text: '켜고 끌 수 있는 정책들입니다. 비용(경제·협조도·예산)과 바꾸는 항을 확인하세요.', only: 'resp' },
  { t: ['briefing'], title: '상황 브리핑', text: '유행 전의 소식과 단계 설명입니다. 재난은 언제 올지 모릅니다.', only: 'prep' },
  { t: ['prep'], title: '예방·대비 투자', text: '평시에는 예방 투자를, 인근국 소식 뒤에는 대비 투자를 할 수 있습니다.', only: 'prep' },
  { t: ['bottombar'], title: '속보와 깨알상식', text: '이번 주 소식과, 시대·나라의 방역 제도 상식이 나옵니다.' },
];

const tour = { active: false, i: 0, steps: [], hl: [] };

function setTourHl(ids) {
  for (const id of tour.hl) { const el = document.getElementById(id); if (el) el.className = el.className.replace(/ ?coach-hl/g, ''); }
  tour.hl = [];
  for (const id of ids || []) {
    const el = document.getElementById(id);
    if (el && !el.className.includes('coach-hl')) { el.className += ' coach-hl'; tour.hl.push(id); }
  }
}

function inGame() { return typeof game !== 'undefined' && game && !document.getElementById('game').className.includes('hidden'); }

// 첫 문장만 한 줄 요약으로 쓰고, 나머지는 펼쳐서 읽게 한다
function helpShort(desc) {
  const m = /^[^.!?]*[.!?]/.exec(desc);
  return m ? m[0] : desc;
}

function showHelp(tab) {
  tab = tab || 0;
  const sec = HELP_SECTIONS[tab];
  let html = '<h2>도움말</h2>';
  if (inGame()) html += '<div class="help-top"><button id="help-tour" class="primary">화면 투어 시작 ▸</button><span class="note">화면을 하이라이트하며 하나씩 안내합니다.</span></div>';
  html += '<div class="help-tabs">' + HELP_SECTIONS.map((x, i) => '<button data-ht="' + i + '"' + (i === tab ? ' class="on"' : '') + '>' + x.title + '</button>').join('') + '</div>';
  html += '<div class="help-list">' + sec.items.map(it => {
    const sh = helpShort(it[1]), rest = it[1].slice(sh.length).trim();
    return rest ? '<details class="helpitem"><summary><b>' + it[0] + '</b><span>' + sh + '</span></summary><p>' + rest + '</p></details>'
      : '<div class="helpitem one"><b>' + it[0] + '</b><span>' + sh + '</span></div>';
  }).join('') + '</div>';
  html += '<div class="note">항목을 누르면 자세한 설명이 펼쳐집니다.</div><button id="help-close" class="sec">닫기</button>';
  openModal(html);
  document.getElementById('modal-box').onclick = e => {
    if (e.target.id === 'help-close') closeModal();
    if (e.target.id === 'help-tour') startTour();
    const t = e.target.closest && e.target.closest('[data-ht]');
    if (t) showHelp(Number(t.dataset.ht));
  };
}

function startTour() {
  closeModal();
  const prep = game.phase === 'prevent' || game.phase === 'prepare';
  tour.steps = TOUR_ALL.filter(s => !s.only || (s.only === 'prep') === prep);
  tour.i = 0;
  tour.active = true;
  renderTour();
}

function renderTour() {
  const s = tour.steps[tour.i], box = document.getElementById('tour');
  document.getElementById('tour-title').textContent = s.title;
  document.getElementById('tour-text').textContent = s.text;
  document.getElementById('tour-count').textContent = (tour.i + 1) + ' / ' + tour.steps.length;
  document.getElementById('tour-prev').style.display = tour.i > 0 ? '' : 'none';
  document.getElementById('tour-next').textContent = tour.i < tour.steps.length - 1 ? '다음 ▸' : '마치기';
  setTourHl(s.t);
  box.className = 'tourbox';
}

function endTour() {
  tour.active = false;
  setTourHl([]);
  document.getElementById('tour').className = 'tourbox hidden';
}

// 처음 임기를 시작해 법·제도 창을 닫으면, 도움말 버튼 옆에 한 번만 안내한다
function showHelpHint() {
  try { if (localStorage.getItem('epidemic-help-seen') === '1') return; localStorage.setItem('epidemic-help-seen', '1'); } catch (e) { /* 저장 실패는 무시 */ }
  const hint = document.getElementById('help-hint'), btn = document.getElementById('help-btn');
  const r = btn.getBoundingClientRect ? btn.getBoundingClientRect() : { left: 0, right: 200, bottom: 40 };
  hint.style.top = Math.round(r.bottom + 8) + 'px';
  hint.style.left = Math.max(8, Math.round(r.right - 240)) + 'px';
  hint.className = 'helphint';
  setTimeout(() => { hint.className = 'helphint hidden'; }, 9000);
}

function bindHelp() {
  const open = () => { document.getElementById('help-hint').className = 'helphint hidden'; showHelp(); };
  for (const id of ['help-btn', 'ap-help']) document.getElementById(id).addEventListener('click', open);
  document.getElementById('help-hint').addEventListener('click', open);
  document.getElementById('tour-next').addEventListener('click', () => {
    if (tour.i < tour.steps.length - 1) { tour.i += 1; renderTour(); } else endTour();
  });
  document.getElementById('tour-prev').addEventListener('click', () => { if (tour.i > 0) { tour.i -= 1; renderTour(); } });
  document.getElementById('tour-end').addEventListener('click', endTour);
}
