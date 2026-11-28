// 연출: 추첨 룰렛, 속보 띠, 임기 지도(주별 Rt)

let rollTimer = null;

function pickRandom(list) { return list[Math.floor(Math.random() * list.length)]; }

// 한 줄이 돌다가 서서히 느려지며 정답에서 멈춘다
function spinReel(id, names, finalText, steps, probText, probId, next) {
  const el = document.getElementById(id);
  let i = 0;
  (function step() {
    if (i < steps) {
      el.textContent = pickRandom(names);
      el.className = 'reel spin' + (id === 'roll-trait' ? ' small' : '');
      const delay = 30 + Math.pow(i / steps, 2.2) * 240;
      i++;
      rollTimer = setTimeout(step, delay);
    } else {
      el.textContent = finalText;
      el.className = 'reel land' + (id === 'roll-trait' ? ' small' : '');
      if (probId) document.getElementById(probId).textContent = probText;
      rollTimer = setTimeout(next, 380);
    }
  })();
}

// 나라 → 시대 → 특성 카드 순서로 추첨 연출을 보여 준 뒤 onDone을 부른다
function rollReveal(sc, onDone) {
  const box = document.getElementById('roll');
  if (window.__noAnim) { onDone(); return; }
  clearTimeout(rollTimer);
  for (const id of ['roll-country', 'roll-era', 'roll-trait']) { document.getElementById(id).textContent = ''; document.getElementById(id).className = 'reel'; }
  document.getElementById('roll-cp').textContent = '';
  document.getElementById('roll-ep').textContent = '';
  document.getElementById('roll-no').textContent = 'No. ' + String(sc.seed).padStart(5, '0');
  box.className = '';
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    clearTimeout(rollTimer);
    box.className = 'hidden';
    onDone();
  };
  document.getElementById('roll-skip').onclick = finish;
  const traitNames = TRAITS.map(t => t.name).concat(['특성 카드 없음']);
  const traitText = sc.traits.length ? sc.traits.map(t => t.name).join(' + ') : '특성 카드 없음';
  spinReel('roll-country', COUNTRIES.map(c => c.name), sc.country.name, 22,
    '뽑힐 확률 ' + fmtProb(sc.probs.country) + ' · ' + sc.rarity.name, 'roll-cp', () =>
    spinReel('roll-era', ERAS.map(e => e.name), sc.era.name, 11, '뽑힐 확률 ' + fmtProb(sc.probs.era), 'roll-ep', () =>
      spinReel('roll-trait', traitNames, traitText, 8, '', null, () => { rollTimer = setTimeout(finish, 450); })));
}

// 상황에 맞는 속보 한 줄
function headlineOf(g) {
  if (g.phase === 'prevent' || g.phase === 'prepare') {
    return g.news.length ? g.news[g.news.length - 1] : '임기 시작 — 평시입니다. 위험이 언제 올지 알 수 없습니다. 예방 투자를 할 수 있습니다.';
  }
  const beds = g.base.beds, s = g.model.state, last = g.log[g.log.length - 1];
  if (g.week === 0) return '임기 시작 — 병원체의 정체는 아직 알 수 없습니다. 첫 대응을 정하세요.';
  if (s.I2 > beds) return '속보: 중증 환자 ' + Math.round(s.I2) + '명, 병상(' + beds + '개)을 넘었습니다';
  if (g.notes.length) return g.notes[0];
  const cur = Math.round(g.model.history[g.model.history.length - 1].current);
  if (last && last.rt >= 1) return g.week + '주차: 현재 감염자 ' + cur.toLocaleString() + '명, 확산세 (Rt ' + last.rt.toFixed(2) + ')';
  return g.week + '주차: 현재 감염자 ' + cur.toLocaleString() + '명, 감소세로 전환 (Rt ' + (last ? last.rt.toFixed(2) : '-') + ')';
}

// 주마다 한 칸: 색은 그 주의 Rt, 점은 사건이 있었던 주
function weekMapHtml(g) {
  let html = '';
  for (let w = 1; w <= MAX_WEEKS; w++) {
    const l = g.log[w - 1];
    const ev = g.eventLog.some(e => e.week === w - 1 || e.week === w);
    let style = '', title = w + '주';
    if (l) {
      style = ' style="background:' + (l.rt >= 1.5 ? '#8b1c3f' : l.rt >= 1 ? '#d9622b' : '#2a8f86') + '"';
      title += ' · Rt ' + l.rt.toFixed(2);
    }
    html += '<i class="' + (w === g.week + 1 ? 'now' : '') + (ev ? ' ev' : '') + '" title="' + title + '"' + style + '>' + w + '</i>';
  }
  return html;
}

function renderExtras(g) {
  // 이번 주 소식이 여러 개면 이어서 한 줄로 보여 준다
  const el = document.getElementById('ticker-text');
  el.textContent = g.notes.length ? g.notes.join(' · ') : headlineOf(g);
  el.title = el.textContent;
  document.getElementById('weekmap').innerHTML = weekMapHtml(g);
}
