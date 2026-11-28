// 기록 카드(이미지 저장), 지난 기록 목록, 한마디 남기기

// 공유용 카드를 캔버스에 그린다 (600 x 780)
function makeShareCanvas(g, sm, base) {
  const c = document.createElement('canvas');
  c.width = 600; c.height = 780; c.className = 'share';
  const x = c.getContext('2d');
  x.fillStyle = '#0b2e59'; x.fillRect(0, 0, 600, 780);
  x.fillStyle = '#1a6dd9'; x.fillRect(0, 0, 600, 8);
  x.fillStyle = '#9fb0c4'; x.font = '15px sans-serif';
  x.fillText('방역 상황 보고서 · 감염병 대응 시뮬레이션', 36, 52);
  x.fillStyle = '#ffffff'; x.font = 'bold 54px sans-serif';
  x.fillText(g.scenario.country.name, 36, 128);
  x.fillStyle = '#d6dde6'; x.font = '20px sans-serif';
  x.fillText(g.scenario.era.name + ' · ' + g.scenario.pathogen.name + ' 병원체', 36, 164);
  x.fillStyle = '#e8b04a'; x.font = '28px sans-serif';
  x.fillText('★'.repeat(sm.stars) + '☆'.repeat(3 - sm.stars), 36, 212);
  x.fillStyle = '#ffffff'; x.font = 'bold 96px sans-serif';
  x.fillText(sm.score + '점', 36, 312);
  x.fillStyle = '#9fb0c4'; x.font = '16px sans-serif';
  x.fillText('난이도 ' + starText(sm.diffStars), 36, 342);

  // 곡선 비교: 무대응(점선)과 내 곡선
  const L = 36, T = 380, W = 528, H = 190;
  x.strokeStyle = '#2a3350'; x.lineWidth = 1; x.strokeRect(L, T, W, H);
  const mine = g.model.history, ref = base.history;
  let maxY = 1;
  for (const h of mine.concat(ref)) maxY = Math.max(maxY, h.current);
  const maxD = Math.max(mine[mine.length - 1].day, ref[ref.length - 1].day, 28);
  const line = (data, col, dash) => {
    x.strokeStyle = col; x.lineWidth = 3; x.setLineDash(dash ? [6, 5] : []); x.beginPath();
    data.forEach((h, i) => { const px = L + h.day / maxD * W, py = T + H - h.current / maxY * (H - 8) - 4; if (i) x.lineTo(px, py); else x.moveTo(px, py); });
    x.stroke(); x.setLineDash([]);
  };
  line(ref, '#7d8aa3', true); line(mine, '#f08a4b', false);
  x.fillStyle = '#9fb0c4'; x.font = '13px sans-serif';
  x.fillText('현재 감염자: 점선 = 무대응, 주황 = 내 대응', L, T + H + 22);

  x.fillStyle = '#ffffff'; x.font = '18px sans-serif';
  x.fillText('사망 ' + Math.round(sm.deaths) + '명 (무대응 ' + Math.round(sm.baseDeaths) + '명)', 36, 640);
  x.fillText('인명 ' + Math.round(sm.lives) + ' · 의료 ' + Math.round(sm.med) + ' · 경제 ' + Math.round(sm.eco), 36, 672);
  x.fillStyle = '#6f7d96'; x.font = '14px monospace';
  x.fillText('SEED ' + String(g.scenario.seed).padStart(5, '0') + ' · 이 조합이 뽑힐 확률 약 ' + Math.round(1 / g.scenario.probs.combo).toLocaleString() + '분의 1', 36, 736);
  return c;
}

function downloadCanvas(canvas, name) {
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = name;
  a.click();
}

// 방금 저장한 기록에 한마디를 붙인다
function saveNote(rec, text) {
  const all = loadRecords();
  const r = all.find(x => x.t === rec.t);
  if (!r) return;
  r.note = text.slice(0, 120);
  try { localStorage.setItem(RECORD_KEY, JSON.stringify(all)); } catch (e) { /* 저장 실패는 무시 */ }
}

// 임명장 화면 아래의 최근 기록 10개
function renderHistory() {
  const list = loadRecords().slice(-10).reverse();
  const el = document.getElementById('history');
  if (!list.length) { el.innerHTML = '<h2>지난 임기</h2><div class="note">아직 기록이 없습니다. 첫 임기를 시작해 보세요.</div>'; return; }
  el.innerHTML = '<h2>지난 임기 (최근 10개)</h2><ol>' + list.map(r =>
    '<li><b>' + r.score + '점</b> ' + '★'.repeat(r.stars) + ' · ' + r.title + ' <span class="note">(' +
    '시드 ' + r.seed + ')</span>' +
    (r.note ? '<br><span class="note">“' + r.note.replace(/</g, '&lt;') + '”</span>' : '') + '</li>').join('') + '</ol>';
}
