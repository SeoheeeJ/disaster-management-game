// 도입부 연출: 재난관리 훈련원 · 최종 과제 (대사, 카드, 현장 판단, 슬라이더 실습, 발령 추첨으로 이어짐)

const Intro = { list: [], i: 0, line: 0, typing: null, gate: false, after: null };
let introFlow = false; // 도입부를 거쳐 왔으면 임기 시작 장면을 보여 준다

const $i = id => document.getElementById(id);
const GATE_AT = { cycle: 1, judge: 0, spread: 1, tools: 0 }; // 이 줄까지 읽은 뒤에는 활동을 마쳐야 다음 줄로 간다

function hideAllScreens() {
  for (const id of ['appoint', 'game', 'roll']) $i(id).className = 'hidden';
  closeModal();
  if (typeof setSpeed === 'function' && typeof game !== 'undefined' && game) setSpeed(0, false);
}

function hideIntro() { $i('intro').className = 'hidden'; }

// 제목 화면: 전체 브리핑 / 요약 / 바로 발령 추첨
function showIntroMenu() {
  hideAllScreens();
  $i('intro').className = '';
  $i('intro-menu').className = '';
  $i('intro-stage').className = 'hidden';
}

function startIntro(mode) {
  Intro.list = mode === 'quick' ? INTRO_QUICK : INTRO_FULL;
  Intro.i = 0;
  Intro.after = null;
  introFlow = true;
  $i('intro-menu').className = 'hidden';
  $i('intro-stage').className = '';
  renderScene();
}

// 임기 시작 장면(평시 첫날): 대사를 읽고 나면 done을 부른다
function showStartScene(done) {
  hideAllScreens();
  Intro.list = ['start'];
  Intro.i = 0;
  Intro.after = done;
  $i('intro').className = '';
  $i('intro-menu').className = 'hidden';
  $i('intro-stage').className = '';
  renderScene();
}

// ---- 아바타(16x16 픽셀): 교관과 전임 관리관 ----
function drawAvatar(canvas, kind) {
  canvas.width = 16; canvas.height = 16;
  const c = canvas.getContext('2d'), R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const coach = kind !== 'senior';
  R(3, 11, 10, 5, coach ? '#14305a' : '#8a7a5a');            // 상의
  R(7, 11, 2, 5, coach ? '#e8edf5' : '#c9b99b');             // 옷깃
  R(5, 4, 6, 7, '#e8c4a0');                                   // 얼굴
  R(4, 2, 8, 3, coach ? '#2b2f3a' : '#b8bcc4');               // 머리
  R(4, 4, 1, 3, coach ? '#2b2f3a' : '#b8bcc4'); R(11, 4, 1, 3, coach ? '#2b2f3a' : '#b8bcc4');
  R(5, 6, 2, 2, '#ffffff'); R(9, 6, 2, 2, '#ffffff');         // 안경 알
  R(6, 7, 1, 1, '#2b2f3a'); R(10, 7, 1, 1, '#2b2f3a');
  R(7, 6, 2, 1, '#2b2f3a');                                   // 안경 다리
  R(7, 9, 2, 1, '#a0604a');                                   // 입
  if (coach) R(11, 12, 2, 2, '#ffd600');                      // 배지
}

// ---- 타자기 효과 ----
function typeLine(text) {
  const el = $i('intro-line');
  clearInterval(Intro.typing);
  Intro.typing = null;
  if (window.__noAnim) { el.textContent = text; return; }
  let n = 0;
  el.textContent = '';
  Intro.typing = setInterval(() => {
    n += 1;
    el.textContent = text.slice(0, n);
    if (n >= text.length) { clearInterval(Intro.typing); Intro.typing = null; }
  }, 24);
  Intro.full = text;
}

function finishTyping() {
  clearInterval(Intro.typing);
  Intro.typing = null;
  $i('intro-line').textContent = Intro.full || $i('intro-line').textContent;
}

function curScene() { return INTRO_SCENES[Intro.list[Intro.i]]; }

function sayNow(text) { Intro.full = text; typeLine(text); }

function updateNav() {
  const sc = curScene(), id = Intro.list[Intro.i];
  const hideNext = id === 'practice' || id === 'draw';
  $i('intro-next').style.display = hideNext ? 'none' : '';
  $i('intro-back').style.display = Intro.i > 0 && !Intro.after ? '' : 'none';
  $i('intro-skip').style.display = Intro.after || id === 'draw' ? 'none' : '';
  const gated = Intro.gate && Intro.line >= (GATE_AT[id] === undefined ? 99 : GATE_AT[id]);
  $i('intro-next').textContent = Intro.line < sc.lines.length - 1 ? '다음 ▸' : (Intro.after ? '시작 ▸' : '다음 장면 ▸');
  $i('intro-next').className = gated ? 'primary dim' : 'primary';
}

function renderScene() {
  const id = Intro.list[Intro.i], sc = curScene();
  $i('intro-stage').className = 'bg-' + sc.bg;
  $i('intro-chapter').textContent = sc.chapter;
  $i('intro-who').textContent = sc.who;
  drawAvatar($i('intro-avatar'), sc.avatar);
  $i('intro-dots').innerHTML = Intro.list.map((x, k) => '<i class="' + (k < Intro.i ? 'done' : k === Intro.i ? 'on' : '') + '"></i>').join('');
  Intro.line = 0;
  Intro.gate = GATE_AT[id] !== undefined;
  const body = $i('intro-body');
  body.innerHTML = '';
  (SCENE_BODY[sc.kind] || (() => {}))(body, id);
  sayNow(sc.lines[0]);
  updateNav();
}

function unlockGate() {
  Intro.gate = false;
  updateNav();
}

function nextScene() {
  Intro.i += 1;
  if (Intro.i >= Intro.list.length) {
    hideIntro();
    if (Intro.after) { const f = Intro.after; Intro.after = null; f(); }
    return;
  }
  renderScene();
}

function onIntroNext() {
  if (Intro.typing) { finishTyping(); return; }
  const id = Intro.list[Intro.i], sc = curScene();
  if (!sc) return;
  const gateAt = GATE_AT[id] === undefined ? 99 : GATE_AT[id];
  if (Intro.gate && Intro.line >= gateAt) { $i('intro-hint').textContent = '위의 활동을 먼저 해 보세요.'; return; }
  $i('intro-hint').textContent = '';
  if (Intro.line < sc.lines.length - 1) { Intro.line += 1; sayNow(sc.lines[Intro.line]); updateNav(); return; }
  nextScene();
}

// ---- 장면별 몸체 ----
const SCENE_BODY = {
  cycle(el) { openCards(el, CYCLE_CARDS.map(c => ({ front: '<b>' + c.name + '</b><small>' + c.en + '</small><span>눌러서 확인</span>',
    back: '<b>' + c.name + '</b><p>' + c.text + '</p><p class="note">' + c.ex + '</p><p class="gm">이 게임에서: ' + c.game + '</p>' })), true,
    '출처: 재난 및 안전관리 기본법 제3조, 일반적인 재난관리 순환(예방·대비·대응·복구)'); },
  tools(el) { openCards(el, TOOL_CARDS.map(c => ({ front: '<b>' + c.name + '</b><span>눌러서 확인</span>', back: '<b>' + c.name + '</b><p>' + c.text + '</p>' })), false,
    '위기경보 설명 출처: 질병관리청 감염병 위기경보(관심·주의·경계·심각)'); },
  judge(el) {
    const cards = JUDGE_CARDS.slice().sort(() => Math.random() - 0.5).slice(0, 3);
    let done = 0;
    el.innerHTML = '<div class="judge">' + cards.map((c, i) => '<div class="jcard" data-j="' + i + '"><p>' + c.text + '</p><div class="jbtns">' +
      ['예방', '대비', '대응', '복구'].map(n => '<button data-a="' + n + '">' + n + '</button>').join('') + '</div><div class="jres"></div></div>').join('') + '</div>';
    el.onclick = e => {
      const b = e.target.closest('[data-a]');
      if (!b) return;
      const card = b.closest('.jcard');
      if (card.dataset.done) return;
      const c = cards[Number(card.dataset.j)], ok = b.dataset.a === c.answer;
      card.dataset.done = '1';
      card.className = 'jcard ' + (ok ? 'ok' : 'no');
      card.querySelector('.jres').textContent = (ok ? '정답: ' : '정답은 ' + c.answer + '입니다. ') + c.why;
      sayNow(ok ? '정확합니다. ' + c.why : '아쉽습니다. ' + c.why);
      done += 1;
      if (done >= cards.length) unlockGate();
    };
  },
  spread(el) { buildSpread(el); },
  grade(el) {
    el.innerHTML = '<div class="gradebox"><div class="gb"><b>인명</b><span>무대응 대비 사망을 얼마나 줄였나</span></div><div class="gb"><b>의료</b><span>병상 안에서 버텼나</span></div>' +
      '<div class="gb"><b>경제</b><span>경제를 얼마나 지켰나 (위기선 0 아래도 반영)</span></div></div>' +
      '<div class="gradebox two"><div class="gb"><b>단계별 성적표</b><span>예방·대비 / 대응 / 복구를 A~D로</span></div><div class="gb"><b>사후 평가(AAR)</b><span>내 결정을 되짚고 같은 조건으로 다시 도전</span></div></div>';
  },
  practice(el) {
    el.innerHTML = '<div class="choicebox"><button id="pr-start" class="primary">연습 과제 시작 ▸</button><button id="pr-skip">건너뛰기</button></div>';
    el.onclick = e => {
      if (e.target.id === 'pr-start') { hideIntro(); startPractice(() => { $i('intro').className = ''; $i('intro-menu').className = 'hidden'; nextScene(); }); }
      if (e.target.id === 'pr-skip') nextScene();
    };
  },
  memo(el) {
    el.innerHTML = '<div class="memo">' + MEMOS.map((m, i) => '<div class="note-card r' + i + '"><small>메모 ' + (i + 1) + '</small>' + m + '</div>').join('') + '</div>';
  },
  draw(el) {
    el.innerHTML = '<div class="choicebox"><button id="draw-go" class="primary big">인사 발령 추첨 ▸</button></div>';
    el.onclick = e => {
      if (e.target.id !== 'draw-go') return;
      try { localStorage.setItem('epidemic-intro-seen', '1'); } catch (err) { /* 저장 실패는 무시 */ }
      hideIntro();
      startScenario(randomSeed());
    };
  },
};

// 카드를 눌러 뒤집어 읽는다. gate가 true이면 모두 읽어야 다음으로 간다.
function openCards(el, items, arrows, src) {
  let seen = 0;
  el.innerHTML = '<div class="cycle-grid">' + items.map((c, i) => '<div class="ccard" data-c="' + i + '"><div class="cfront">' + c.front + '</div><div class="cback">' + c.back + '</div></div>')
    .join(arrows ? '<i class="carrow">›</i>' : '') + '</div><div class="note src">' + src + '</div>';
  el.onclick = e => {
    const card = e.target.closest('.ccard');
    if (!card || card.className.includes('open')) return;
    card.className = 'ccard open';
    seen += 1;
    if (seen >= items.length) unlockGate();
  };
}

// 슬라이더 실습: 접촉 수, 전파 확률, 감염가능기간, 감수성자 비율 → R0, Rt, 작은 곡선
function buildSpread(el) {
  const sl = [['c', '하루 접촉 수', 1, 20, 1, 12], ['p', '접촉당 전파 확률', 0.01, 0.10, 0.005, 0.05], ['d', '감염가능기간 (일)', 2, 10, 1, 6], ['s', '감수성자 비율', 0.2, 1, 0.05, 1]];
  el.innerHTML = '<div class="spread"><div class="sliders">' + sl.map(s => '<label>' + s[1] + ' <b id="sv-' + s[0] + '"></b><input type="range" id="sl-' + s[0] + '" min="' + s[2] + '" max="' + s[3] + '" step="' + s[4] + '" value="' + s[5] + '"></label>').join('') +
    '<div class="sres" id="sres"></div></div><div class="schart"><canvas id="spread-chart"></canvas></div></div>';
  let unlocked = false;
  const update = () => {
    const v = { c: +$i('sl-c').value, p: +$i('sl-p').value, d: +$i('sl-d').value, s: +$i('sl-s').value };
    for (const k of Object.keys(v)) $i('sv-' + k).textContent = k === 's' ? Math.round(v[k] * 100) + '%' : v[k];
    const r0 = v.c * v.p * v.d, rt = r0 * v.s;
    $i('sres').innerHTML = 'R0 = ' + v.c + ' × ' + v.p + ' × ' + v.d + ' = <b>' + fmtNum(r0) + '</b><br>Rt = R0 × ' + Math.round(v.s * 100) + '% = <b class="' + (rt >= 1 ? 'up' : 'down') + '">' + fmtNum(rt) + '</b> ' + (rt >= 1 ? '→ 유행이 커집니다' : '→ 유행이 줄어듭니다');
    const m = createModel({ N: 10000, contacts: v.c, pTrans: v.p, infDays: v.d, immune: 1 - v.s, seed: 20 });
    for (let w = 0; w < 16; w++) stepWeek(m);
    drawChart($i('spread-chart'), m.history, [{ key: 'current', label: '현재 감염자', color: CHART_COLORS.current, fill: true }], null, '16주 동안의 현재 감염자(명)');
    if (!unlocked && rt < 1) { unlocked = true; if (Intro.line >= 1) sayNow('좋습니다. Rt가 1 아래로 내려가면 유행이 스스로 줄어듭니다.'); unlockGate(); }
  };
  el.oninput = update;
  update();
}

function bindIntro() {
  $i('im-full').addEventListener('click', () => startIntro('full'));
  $i('im-quick').addEventListener('click', () => startIntro('quick'));
  $i('im-direct').addEventListener('click', () => { introFlow = false; hideIntro(); startScenario(randomSeed()); });
  $i('intro-next').addEventListener('click', onIntroNext);
  $i('intro-back').addEventListener('click', () => { if (Intro.i > 0) { Intro.i -= 1; renderScene(); } });
  $i('intro-skip').addEventListener('click', () => { Intro.i = Intro.list.length - 2; nextScene(); });
  $i('intro-line').addEventListener('click', () => { if (Intro.typing) finishTyping(); });
}
