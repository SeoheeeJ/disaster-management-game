// 지도 그리기: 주민 점의 상태, 구역 격자와 조치 표시

// 주민 상태 코드
const RC = { S: 0, V: 1, E: 2, I1: 3, I2: 4, R: 5, D: 6 };
const RC_KEYS = ['S', 'V', 'E', 'I1', 'I2', 'R', 'D'];

// 발생 지점에서 가까운 순서로 사망·회복, 중증, 경증, 잠복, 감수성자 순의 고리가 생기도록 주민마다 상태를 정한다
function residentCodes(m, s, N) {
  const codes = new Uint8Array(N);
  const past = Math.round(s.D + s.R), act = Math.round(s.I1 + s.I2), exp = Math.round(s.E1 + s.E2);
  const deadShare = s.D / Math.max(1, s.D + s.R), sevShare = s.I2 / Math.max(1, s.I1 + s.I2);
  const vShare = s.V / Math.max(1, s.S + s.V);
  for (let k = 0; k < N; k++) {
    const i = m.order[k];
    if (k < past) codes[i] = m.u[i] < deadShare ? RC.D : RC.R;
    else if (k < past + act) codes[i] = m.u[i] < sevShare ? RC.I2 : RC.I1;
    else if (k < past + act + exp) codes[i] = RC.E;
    else codes[i] = m.u2[i] < vShare ? RC.V : RC.S;
  }
  return codes;
}

// 구역 격자, 선택한 구역, 진행 중인 조치를 지도 위에 겹쳐 그린다
function drawZoneOverlay(c, g, sel, growth) {
  const zw = MAP_W / ZONE_COLS, zh = MAP_H / ZONE_ROWS;
  c.fillStyle = 'rgba(255,255,255,0.28)';
  for (let i = 1; i < ZONE_COLS; i++) c.fillRect(Math.round(i * zw), 0, 1, MAP_H);
  for (let j = 1; j < ZONE_ROWS; j++) c.fillRect(0, Math.round(j * zh), MAP_W, 1);
  for (const a of g.zoneActions) {
    const x = Math.round((a.zone % ZONE_COLS) * zw), y = Math.round(Math.floor(a.zone / ZONE_COLS) * zh);
    const w = Math.round(zw), h = Math.round(zh), def = ZONE_ACTIONS.find(d => d.id === a.id);
    if (a.id === 'lockdown') {
      c.fillStyle = 'rgba(211,47,47,0.22)';
      for (let k = -h; k < w; k += 6) for (let t = 0; t < h; t++) { const px = x + k + t; if (px >= x && px < x + w) c.fillRect(px, y + t, 1, 1); }
      c.fillStyle = '#d32f2f'; c.fillRect(x, y, w, 1); c.fillRect(x, y + h - 1, w, 1); c.fillRect(x, y, 1, h); c.fillRect(x + w - 1, y, 1, h);
    } else if (a.id === 'facility') {
      c.fillStyle = '#ffffff'; c.fillRect(x + w / 2 - 6, y + h / 2 - 5, 12, 10);
      c.fillStyle = '#6a4fb3'; c.fillRect(x + w / 2 - 1, y + h / 2 - 4, 2, 8); c.fillRect(x + w / 2 - 4, y + h / 2 - 1, 8, 2);
    } else {
      const slot = g.zoneActions.filter(b => b.zone === a.zone && b.id !== 'lockdown' && b.id !== 'facility').indexOf(a);
      c.fillStyle = '#ffffff'; c.fillRect(x + 3 + slot * 10, y + 3, 9, 9);
      c.fillStyle = def.color; c.fillRect(x + 4 + slot * 10, y + 4, 7, 7);
    }
  }
  if (growth) drawGrowth(c, g, zw, zh);
  if (sel !== null && sel !== undefined) {
    const x = Math.round((sel % ZONE_COLS) * zw), y = Math.round(Math.floor(sel / ZONE_COLS) * zh);
    c.fillStyle = 'rgba(255,214,0,0.14)'; c.fillRect(x, y, Math.round(zw), Math.round(zh));
    c.fillStyle = '#ffd600';
    c.fillRect(x, y, Math.round(zw), 2); c.fillRect(x, y + Math.round(zh) - 2, Math.round(zw), 2);
    c.fillRect(x, y, 2, Math.round(zh)); c.fillRect(x + Math.round(zw) - 2, y, 2, Math.round(zh));
  }
}

// 전주 대비 늘어난 구역은 붉은 ▲, 줄어든 구역은 초록 ▼ 표시
function drawGrowth(c, g, zw, zh) {
  const gr = zoneGrowth(g);
  if (!gr) return;
  for (let z = 0; z < gr.length; z++) {
    if (!gr[z].dir) continue;
    const x = Math.round((z % ZONE_COLS) * zw + zw - 11), y = Math.round(Math.floor(z / ZONE_COLS) * zh + zh - 10);
    const up = gr[z].dir > 0;
    for (let r = 0; r < 4; r++) {
      const w = 2 * (up ? r : 3 - r) + 1, off = 4 - (up ? r : 3 - r);
      c.fillStyle = '#ffffff'; c.fillRect(x + off - 1, y + r - 1, w + 2, 3);
    }
    for (let r = 0; r < 4; r++) {
      const w = 2 * (up ? r : 3 - r) + 1, off = 4 - (up ? r : 3 - r);
      c.fillStyle = up ? '#d32f2f' : '#1a8a4a'; c.fillRect(x + off, y + r, w, 1);
    }
  }
}

// 히트맵: 작은 칸마다 감염자(잠복·경증·중증) 수를 세어 붉게 칠한다
function drawHeat(c, m, codes) {
  const cell = 12, cols = Math.ceil(MAP_W / cell), rows = Math.ceil(MAP_H / cell);
  const cnt = new Array(cols * rows).fill(0);
  for (let i = 0; i < codes.length; i++) {
    if (codes[i] >= RC.E && codes[i] <= RC.I2) cnt[Math.floor(m.ry[i] / cell) * cols + Math.floor(m.rx[i] / cell)]++;
  }
  const mx = Math.max(6, ...cnt);
  for (let k = 0; k < cnt.length; k++) {
    if (!cnt[k]) continue;
    c.fillStyle = 'rgba(211,47,47,' + (0.14 + 0.6 * cnt[k] / mx).toFixed(2) + ')';
    c.fillRect((k % cols) * cell, Math.floor(k / cols) * cell, cell, cell);
  }
}

// 주민 점. 집중 보기에서는 건강한 사람을 숨기고 감염자를 크게(3칸 + 흰 테두리) 그린다
function drawDots(c, m, codes, focus) {
  const buckets = [[], [], [], [], [], [], []];
  for (let i = 0; i < codes.length; i++) buckets[codes[i]].push(i);
  if (focus) {
    c.fillStyle = 'rgba(42,143,134,0.4)';
    for (const i of buckets[RC.R]) c.fillRect(m.rx[i], m.ry[i], 1, 1);
    c.fillStyle = STATUS_COLORS.D;
    for (const i of buckets[RC.D]) c.fillRect(m.rx[i], m.ry[i], 2, 2);
    c.fillStyle = STATUS_COLORS.E;
    for (const i of buckets[RC.E]) c.fillRect(m.rx[i], m.ry[i], 2, 2);
    c.fillStyle = 'rgba(255,255,255,0.9)';
    for (const key of [RC.I1, RC.I2]) for (const i of buckets[key]) c.fillRect(m.rx[i] - 1, m.ry[i] - 1, 5, 5);
    c.fillStyle = STATUS_COLORS.I1;
    for (const i of buckets[RC.I1]) c.fillRect(m.rx[i], m.ry[i], 3, 3);
    c.fillStyle = STATUS_COLORS.I2;
    for (const i of buckets[RC.I2]) c.fillRect(m.rx[i], m.ry[i], 3, 3);
    return;
  }
  for (const key of ['S', 'V', 'R', 'D', 'E', 'I1', 'I2']) {
    c.fillStyle = key === 'R' ? 'rgba(42,143,134,0.7)' : key === 'S' ? 'rgba(205,214,210,0.75)' : STATUS_COLORS[key];
    const size = key === 'S' || key === 'V' || key === 'R' ? 1 : 2;
    for (const i of buckets[RC[key]]) c.fillRect(m.rx[i], m.ry[i], size, size);
  }
}

// 현재 상태를 지도 위에 그린다. view: {focus, layer: 'dots'|'heat'|'both', growth}
function drawMap(canvas, g, sel, view) {
  const v = view || { focus: true, layer: 'dots', growth: true };
  const m = buildMap(g.scenario), s = g.model.state, N = g.base.N;
  canvas.width = MAP_W; canvas.height = MAP_H;
  const c = canvas.getContext('2d');
  c.drawImage(m.base, 0, 0);
  if (v.focus) { c.fillStyle = 'rgba(238,242,246,0.62)'; c.fillRect(0, 0, MAP_W, MAP_H); } // 바탕을 연하게 해 감염자가 눈에 띄게 한다
  const codes = residentCodes(m, s, N);
  if (v.layer !== 'dots') drawHeat(c, m, codes);
  if (v.layer !== 'heat') drawDots(c, m, codes, v.focus);
  // 병원 창: 중증 환자 수(병상 사용률)
  const used = Math.min(1.3, s.I2 / g.base.beds);
  for (let i = 0; i < 8; i++) {
    c.fillStyle = i / 8 < used ? (used > 1 ? '#c0392b' : '#f3b84a') : '#9aa5ab';
    c.fillRect(m.hospital.x + i * 2, m.hospital.y + 12, 1, 2);
  }
  if (!v.focus) {
    const dark = Math.min(0.3, indicators(g.model).prevalence * 1.2);
    c.fillStyle = 'rgba(20,20,40,' + dark + ')';
    c.fillRect(0, 0, MAP_W, MAP_H);
  }
  drawZoneOverlay(c, g, sel, v.growth);
}
