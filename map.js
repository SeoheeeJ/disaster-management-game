// 감염 지도: 나라와 시대에 따라 지도를 만들고, 그 위에 주민 점으로 감염을 그린다

const MAP_W = 360, MAP_H = 200;
const mapCache = {};

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const ch = s => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f)));
  return 'rgb(' + ch(16) + ',' + ch(8) + ',' + ch(0) + ')';
}

// 지붕 한 채를 위에서 본 모습으로 그린다
function drawRoof(R, disc, shape, x, y, w, h, col) {
  const dark = shade(col, 0.78), light = shade(col, 1.15);
  if (shape === 'gable') {
    R(x, y, w, h, col, 1);
    if (w >= h) { R(x, y + (h >> 1), w, h - (h >> 1), dark); R(x, y + (h >> 1), w, 1, light); }
    else { R(x + (w >> 1), y, w - (w >> 1), h, dark); R(x + (w >> 1), y, 1, h, light); }
  } else if (shape === 'hip') {
    R(x, y, w, h, dark, 1); R(x + 1, y + 1, w - 2, h - 2, col); R(x + 2, y + 2, Math.max(1, w - 4), Math.max(1, h - 4), light);
    R(x, y, 1, 1, light); R(x + w - 1, y, 1, 1, light); R(x, y + h - 1, 1, 1, light); R(x + w - 1, y + h - 1, 1, 1, light);
  } else if (shape === 'round') {
    const r = Math.max(2, Math.min(w, h) >> 1);
    disc(x + (w >> 1), y + (h >> 1), r, dark, 1); disc(x + (w >> 1), y + (h >> 1), r - 1, col); disc(x + (w >> 1), y + (h >> 1), Math.max(1, r - 3), light);
  } else if (shape === 'stilt') {
    R(x, y, w, h, col, 1); R(x, y + h - 1, w, 1, dark); R(x + (w >> 1), y, 1, h, light);
  } else {
    R(x, y, w, h, dark, 1); R(x + 1, y + 1, w - 2, h - 2, col);
  }
}

// 광장 한가운데의 상징 건물
function drawLandmark(kind, R, disc, cx, cy) {
  if (kind === 'dome') {
    disc(cx, cy, 8, '#e8e0cf', 1); disc(cx, cy, 6, '#d9a85a'); disc(cx, cy, 3, '#f0cf86'); R(cx, cy - 11, 1, 3, '#c9a050');
    for (const [dx, dy] of [[-11, -9], [10, -9], [-11, 8], [10, 8]]) R(cx + dx, cy + dy, 2, 2, '#e8e0cf', 1);
  } else if (kind === 'minaret') {
    disc(cx, cy, 6, '#4d86b5', 1); disc(cx, cy, 4, '#79a9d1'); R(cx + 9, cy - 11, 2, 13, '#efe9dc', 1); R(cx - 11, cy - 11, 2, 13, '#efe9dc', 1);
  } else if (kind === 'church') {
    R(cx - 9, cy - 3, 18, 6, '#c9b99b', 1); R(cx - 3, cy - 9, 6, 18, '#c9b99b', 1); R(cx - 2, cy - 2, 4, 4, '#8a5a4a'); R(cx + 10, cy - 3, 5, 5, '#a89878', 1);
  } else if (kind === 'onion') {
    disc(cx, cy, 5, '#2a8a8a', 1); R(cx, cy - 9, 1, 4, '#e6c24a');
    for (const dx of [-8, 8]) { disc(cx + dx, cy + 3, 3, '#e6c24a', 1); }
  } else if (kind === 'pagoda') {
    R(cx - 8, cy - 8, 16, 16, '#a33a2f', 1); R(cx - 6, cy - 6, 12, 12, '#5a5f66'); R(cx - 4, cy - 4, 8, 8, '#a33a2f'); R(cx - 2, cy - 2, 4, 4, '#e0b04a');
  } else if (kind === 'stupa') {
    disc(cx, cy, 6, '#e0b04a', 1); disc(cx, cy, 3, '#f3d77a'); R(cx, cy - 9, 1, 4, '#e0b04a');
  } else if (kind === 'shrine') {
    R(cx - 6, cy - 4, 12, 8, '#6a4f3a', 1); R(cx - 7, cy - 5, 14, 2, '#2f343c');
    R(cx - 4, cy + 6, 1, 6, '#c0392b'); R(cx + 4, cy + 6, 1, 6, '#c0392b'); R(cx - 5, cy + 6, 11, 1, '#c0392b');
  } else if (kind === 'palace') {
    R(cx - 14, cy - 6, 28, 12, '#b9a37a', 1); R(cx - 12, cy - 4, 24, 8, '#3f444c'); R(cx - 3, cy - 5, 6, 10, '#c0392b');
  } else {
    R(cx + 5, cy - 3, 9, 9, 'rgba(0,0,0,0.2)'); R(cx - 5, cy - 5, 10, 10, '#8f9aa5', 1); R(cx - 3, cy - 3, 6, 6, '#bcc8d2');
  }
}

function buildMap(sc) {
  if (mapCache[sc.seed]) return mapCache[sc.seed];
  const old = Object.keys(mapCache);
  if (old.length > 2) delete mapCache[old[0]];

  const W = MAP_W, H = MAP_H;
  const rnd = seededRandom(sc.seed * 13 + 5);
  const rr = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const prof = MAP_PROFILES[sc.country.name] || ['euro', 'green', 'none', ''];
  const arch = ARCHES[prof[0]], terr = TERRAINS[prof[1]], water = prof[2], mountain = prof[3] === 'mountain';
  const look = ERA_LOOK[sc.era.name] || ERA_LOOK['2020년대'];
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const blocked = new Uint8Array(W * H), land = new Uint8Array(W * H).fill(1), seaMask = new Uint8Array(W * H);

  // R: 사각형, 마지막 값이 1이면 건물·물처럼 막힌 곳, 'free'면 길처럼 지나다니는 곳
  const R = (x, y, w, h, col, mode) => {
    c.fillStyle = col;
    if (mode === 'free') { // 길은 바다 위에는 놓지 않는다 (강 위는 다리가 된다)
      for (let j = Math.max(0, y); j < Math.min(H, y + h); j++) for (let i = Math.max(0, x); i < Math.min(W, x + w); i++) {
        if (seaMask[j * W + i]) continue;
        c.fillRect(i, j, 1, 1); blocked[j * W + i] = 0;
      }
      return;
    }
    c.fillRect(x, y, w, h);
    if (!mode) return;
    for (let j = Math.max(0, y); j < Math.min(H, y + h); j++) for (let i = Math.max(0, x); i < Math.min(W, x + w); i++) blocked[j * W + i] = 1;
  };
  const disc = (cx, cy, r, col, mode) => { for (let dy = -r; dy <= r; dy++) { const w = Math.floor(Math.sqrt(r * r - dy * dy)); R(cx - w, cy + dy, 2 * w + 1, 1, col, mode); } };
  const noLand = (x, y, w, h) => { for (let j = Math.max(0, y); j < Math.min(H, y + h); j++) for (let i = Math.max(0, x); i < Math.min(W, x + w); i++) land[j * W + i] = 0; };
  const free = (x, y, w, h) => {
    if (x < 0 || y < 0 || x + w > W || y + h > H) return false;
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (blocked[j * W + i] || !land[j * W + i]) return false;
    return true;
  };

  // 땅과 질감
  R(0, 0, W, H, terr.ground);
  for (let i = 0; i < 900; i++) R(rr(0, W - 1), rr(0, H - 1), 1, 1, terr.alt);
  const topLimit = mountain ? 38 : 6;
  if (mountain) {
    for (let x = -10; x < W; x += rr(26, 40)) {
      const pw = rr(30, 50), ph = rr(14, 28);
      for (let j = 0; j < ph; j++) {
        const half = Math.floor(pw / 2 * (j + 1) / ph);
        R(x + pw / 2 - half, 34 - ph + j, half * 2, 1, j < 4 ? '#f2f4f4' : j % 5 === 0 ? '#7e847c' : '#8a8f86', 1);
      }
    }
    noLand(0, 0, W, topLimit - 2);
  }

  // 물: 바다, 강, 섬, 호수
  const sea = '#4f8fc0', sand = '#e5d7a8';
  const ph = rnd() * 6;
  if (water === 'coast') {
    const edge = H - rr(26, 38);
    for (let x = 0; x < W; x++) { const y0 = edge + Math.round(4 * Math.sin(x / 23 + ph)); R(x, y0 - 2, 1, 2, sand); R(x, y0, 1, H - y0, sea, 1); noLand(x, y0 - 2, 1, H); for (let j = y0; j < H; j++) seaMask[j * W + x] = 1; }
    for (let k = 0; k < 3; k++) R(rr(20, W - 40), edge + 2, 12, 2, '#8a6a4a'); // 부두
  } else if (water === 'river') {
    const base = H * 0.5 + rr(-10, 14);
    for (let x = 0; x < W; x++) { const y0 = Math.round(base + 22 * Math.sin(x / 58 + ph)); R(x, y0 - 5, 1, 10, '#5a9ac6', 1); noLand(x, y0 - 5, 1, 10); }
  } else if (water === 'island') {
    R(0, 0, W, H, sea, 1); noLand(0, 0, W, H); seaMask.fill(1);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (x - W / 2) / (W * 0.42), dy = (y - H / 2) / (H * 0.4);
      if (dx * dx + dy * dy < 1 + 0.08 * Math.sin(x / 9 + y / 7)) { seaMask[y * W + x] = 0; R(x, y, 1, 1, terr.ground, 'free'); land[y * W + x] = 1; }
    }
  } else if (water === 'lake') {
    const lx = rr(70, 130), ly = rr(120, 150);
    for (let y = -22; y <= 22; y++) { const w = Math.floor(48 * Math.sqrt(1 - (y * y) / 484)); R(lx - w, ly + y, w * 2, 1, '#5a9ac6', 1); noLand(lx - w, ly + y, w * 2, 1); }
  }

  // 14세기의 성벽
  if (look.wall) {
    for (let x = 14; x < W - 14; x++) for (const y of [topLimit + 6, H - 18]) if (land[y * W + x]) R(x, y, 1, 2, '#7a6f60', 1);
    for (let y = topLimit + 6; y < H - 16; y++) for (const x of [14, W - 16]) if (land[y * W + x]) R(x, y, 2, 1, '#7a6f60', 1);
  }

  // 도로망: 시대가 오래될수록 듬성하고 흙길이다
  const xs = [], ys = [];
  for (let x = rr(12, 24); x < W - 8; x += rr(look.gapX[0], look.gapX[1])) xs.push(x);
  for (let y = topLimit + rr(8, 14); y < H - 8; y += rr(look.gapY[0], look.gapY[1])) ys.push(y);
  xs.forEach((x, i) => { const w = i % 3 === 1 ? look.roadW + 1 : look.roadW; R(x, topLimit, w, H - topLimit, look.road, 'free'); if (look.roadW > 2 && i % 3 === 1) for (let y = topLimit; y < H; y += 7) R(x + 1, y, 1, 3, '#e8e4d0', 'free'); });
  ys.forEach((y, i) => { const w = i % 2 === 0 ? look.roadW + 1 : look.roadW; R(0, y, W, w, look.road, 'free'); if (look.roadW > 2 && i % 2 === 0) for (let x = 0; x < W; x += 7) R(x, y + 1, 3, 1, '#e8e4d0', 'free'); });

  // 중심 광장과 상징 건물
  const px = Math.round(W * 0.46), py = Math.round((H + topLimit) * 0.47);
  R(px - 20, py - 14, 40, 28, shade(look.road, 1.18), 'free');
  drawLandmark(arch.landmark, R, disc, px, py);
  if (sc.era.level === 0 && sc.era.name === '14세기') disc(px - 16, py + 10, 2, '#4f8fc0', 1); // 우물

  // 집들: 도로 사이 칸마다 채운다
  const pal = arch.roofs;
  const cols = [0].concat(xs), rowsY = [topLimit].concat(ys);
  for (let a = 0; a < cols.length; a++) for (let b = 0; b < rowsY.length; b++) {
    const cx0 = cols[a] + (a ? look.roadW + 1 : 0) + 1, cx1 = a + 1 < cols.length ? cols[a + 1] - 1 : W - 2;
    const cy0 = rowsY[b] + (b ? look.roadW + 1 : 0) + 1, cy1 = b + 1 < rowsY.length ? rowsY[b + 1] - 1 : H - 2;
    let bx = cx0 + 1;
    while (bx + 4 < cx1) {
      const bw = Math.max(4, Math.round(rr(arch.size[0], arch.size[1]) * look.sizeMult));
      let by = cy0 + 1;
      while (by + 4 < cy1) {
        const bh = Math.max(4, Math.round(rr(arch.size[2], arch.size[3]) * look.sizeMult));
        if (bx + bw <= cx1 && by + bh <= cy1 && free(bx - 1, by - 1, bw + 2, bh + 2)) {
          if (rnd() < arch.fill - look.empty) {
            let col = pal[rr(0, pal.length - 1)];
            R(bx + 1, by + 1, bw, bh, 'rgba(0,0,0,0.22)');
            drawRoof(R, disc, arch.shape, bx, by, bw, bh, col);
            if (look.solar && rnd() < 0.25 && arch.shape !== 'round') { R(bx + 1, by + 1, bw - 2, bh - 2, '#3b6ea5'); R(bx + (bw >> 1), by + 1, 1, bh - 2, '#7fa9d4'); }
            if (look.green && rnd() < 0.4 && arch.shape !== 'round') { R(bx + 1, by + 1, bw - 2, bh - 2, '#5aa05a'); R(bx + 2, by + 2, 1, 1, '#d8f0d0'); }
          } else if (arch.ground === 'tree' && rnd() < 0.7) { disc(bx + 2, by + 2, 2, terr.tree, 1); }
          else if (arch.ground === 'paddy') { R(bx, by, bw, bh, '#8ecb6a'); for (let k = 0; k < bh; k += 2) R(bx, by + k, bw, 1, '#74b556'); }
          else if (arch.ground === 'lawn') { R(bx, by, bw, bh, shade(terr.ground, 1.08)); }
        }
        by += bh + arch.gap;
      }
      bx += bw + arch.gap;
    }
  }

  // 시대의 풍경: 철도, 공장, 고속도로, 모노레일, 중심가 고층
  if (look.rail) {
    const ry = H - 12;
    R(0, ry, W, 1, '#4a4a4a', 'free'); R(0, ry + 3, W, 1, '#4a4a4a', 'free');
    for (let x = 0; x < W; x += 4) R(x, ry - 1, 1, 6, '#7a5a3a', 'free');
    if (free(px + 38, ry - 22, 28, 18)) {
      R(px + 40, ry - 10, 18, 8, '#b5472f', 1); disc(px + 62, ry - 14, 2, '#555', 1);
      for (let k = 0; k < 3; k++) disc(px + 62 + k, ry - 19 - k * 3, 2 + k, 'rgba(200,200,200,0.6)');
    }
  }
  if (look.factory) {
    const fx = W - 70, fy = topLimit + 8;
    if (free(fx - 1, fy - 14, 30, 28)) {
      R(fx, fy, 26, 12, '#8a6a5a', 1); R(fx + 4, fy - 6, 3, 8, '#5a4a40', 1);
      for (let k = 0; k < 3; k++) disc(fx + 5 + k * 2, fy - 9 - k * 3, 2 + k, 'rgba(120,120,120,0.55)');
    }
  }
  if (look.highway) { const hy = ys[ys.length > 2 ? 2 : 0] + 6; R(0, hy, W, 5, '#6a6f78', 'free'); for (let x = 0; x < W; x += 8) R(x, hy + 2, 4, 1, '#f2e6b0', 'free'); }
  if (look.monorail) {
    const my = ys[1] + 4;
    R(0, my, W, 2, '#35c6b4', 'free'); for (let x = 6; x < W; x += 26) R(x, my + 2, 2, 2, '#8a9aa5', 1);
    R(rr(40, 200), my - 1, 14, 4, '#e6f7f4');
  }
  if (look.tall) {
    const n = look.tall === 1 ? 5 : look.tall === 2 ? 9 : 8;
    for (let k = 0; k < n; k++) {
      const tx = px + rr(-62, 62), ty = py + rr(-34, 34);
      if (Math.abs(tx - px) < 24 && Math.abs(ty - py) < 17) continue;
      if (look.tall === 3) { if (free(tx - 6, ty - 6, 13, 13)) { disc(tx + 1, ty + 1, 6, 'rgba(0,0,0,0.2)'); disc(tx, ty, 6, '#7fd6c8', 1); disc(tx, ty, 4, '#c8f2ec'); disc(tx, ty, 1, '#35c6b4'); } }
      else {
        const tw = rr(8, 12), th = rr(8, 13);
        if (free(tx, ty, tw + 2, th + 2)) { R(tx + 3, ty + 3, tw, th, 'rgba(0,0,0,0.25)'); R(tx, ty, tw, th, look.tall === 1 ? '#a9a9a2' : '#8fb4c9', 1); R(tx + 1, ty + 1, tw - 2, th - 2, look.tall === 1 ? '#c6c6be' : '#bcd9e8'); }
      }
    }
  }
  const carCols = look.tall === 3 ? ['#e6f7f4', '#9fe0d6'] : ['#c0392b', '#2f6fb0', '#e8e8e8', '#444', '#e0b04a'];
  for (let k = 0; k < look.cars; k++) { const cx = rr(2, W - 8), cy = ys[rr(0, ys.length - 1)] + 1; if (!seaMask[cy * W + cx]) R(cx, cy, 3, 2, carCols[k % carCols.length]); }

  // 병원
  let hx = Math.round(W * 0.78), hy = topLimit + 10, placed = false;
  for (let t = 0; t < 400 && !placed; t++) {
    const x = rr(W * 0.55, W - 30), y = rr(topLimit + 4, H - 30);
    if (free(x - 1, y - 1, 16, 14)) { hx = x; hy = y; placed = true; }
  }
  R(hx + 1, hy + 1, 14, 10, 'rgba(0,0,0,0.25)'); R(hx, hy, 14, 10, '#f4f4f2', 1); R(hx + 6, hy + 2, 2, 6, '#c0392b'); R(hx + 4, hy + 4, 6, 2, '#c0392b');

  // 주민: 걸어 다닐 수 있는 칸에 무작위로 놓고, 발생 지점에서 가까운 순으로 순번을 매긴다
  const walk = [];
  for (let i = 0; i < W * H; i++) if (!blocked[i] && land[i]) walk.push(i);
  const N = sc.params.N, rx = new Int16Array(N), ry2 = new Int16Array(N), u = new Float32Array(N), u2 = new Float32Array(N);
  for (let i = 0; i < N; i++) { const p = walk[Math.floor(rnd() * walk.length)]; rx[i] = p % W; ry2[i] = Math.floor(p / W); u[i] = rnd(); u2[i] = rnd(); }
  const origins = [];
  for (let t = 0; t < 2; t++) { const p = walk[Math.floor(rnd() * walk.length)]; origins.push([p % W, Math.floor(p / W)]); }
  const key = new Float32Array(N), order = [];
  for (let i = 0; i < N; i++) {
    key[i] = Math.min(...origins.map(o => Math.hypot(o[0] - rx[i], o[1] - ry2[i]))) + (rnd() - 0.5) * 55;
    order.push(i);
  }
  order.sort((a, b) => key[a] - key[b]);

  const zone = new Uint8Array(N);
  for (let i = 0; i < N; i++) zone[i] = zoneOf(rx[i], ry2[i]);
  const map = { base: cv, rx, ry: ry2, u, u2, order, zone, hospital: { x: hx, y: hy } };
  mapCache[sc.seed] = map;
  return map;
}
