// 곡선 그리기: 캔버스에 선 그래프, 면적 채움, 기준선(의료 용량, Rt=1)을 그린다

const CHART_COLORS = {
  current: '#e07a1f',     // 현재 감염자
  cumulative: '#1a6dd9',  // 누적 감염자
  severe: '#c62828',      // 중증 환자
  rt: '#6a4fb3',          // Rt
  beds: '#222222',        // 기준선
  grid: '#e3e8ef',
  text: '#5d6b7c',
};

// series: [{key, label, color, data?, dash?, fill?}], refLine: {value, label, color} (선택)
// opts: {decimals} 눈금의 소수점 자리수
function drawChart(canvas, history, series, refLine, title, opts) {
  const decimals = (opts && opts.decimals) || 0;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  // 납작한 그래프에서는 여백과 눈금을 줄여 곡선이 차지하는 폭을 늘린다
  const compact = h < 200;
  const m = { l: compact ? 40 : 56, r: 10, t: compact ? 20 : 28, b: compact ? 16 : 28 };
  const pw = w - m.l - m.r, ph = h - m.t - m.b;

  let maxY = refLine ? refLine.value * 1.2 : 1;
  for (const s of series) for (const pt of (s.data || history)) maxY = Math.max(maxY, pt[s.key]);
  maxY = niceMax(maxY);
  let maxDay = 28;
  for (const s of series) { const d = s.data || history; maxDay = Math.max(maxDay, d[d.length - 1].day); }
  const X = d => m.l + (d / maxDay) * pw;
  const Y = v => m.t + ph - (v / maxY) * ph;

  ctx.font = (compact ? '11px' : '12px') + ' sans-serif';
  ctx.fillStyle = '#33415a';
  ctx.textAlign = 'left';
  ctx.fillText(title, m.l, compact ? 12 : 16);
  ctx.fillStyle = CHART_COLORS.text;

  // 격자와 축 눈금
  ctx.strokeStyle = CHART_COLORS.grid;
  ctx.lineWidth = 1;
  ctx.textAlign = 'right';
  const ticks = compact ? 3 : 4;
  for (let i = 0; i <= ticks; i++) {
    const v = (maxY * i) / ticks, y = Y(v);
    ctx.beginPath(); ctx.moveTo(m.l, y); ctx.lineTo(w - m.r, y); ctx.stroke();
    ctx.fillText(decimals ? v.toFixed(decimals) : Math.round(v).toLocaleString(), m.l - 5, y + 4);
  }
  ctx.textAlign = 'center';
  for (let d = 0; d <= maxDay; d += 7 * Math.ceil(maxDay / 7 / (compact ? 12 : 8))) {
    ctx.fillText(d / 7 + '주', X(d), h - (compact ? 3 : 8));
  }

  // 기준선 (점선)
  if (refLine) {
    ctx.strokeStyle = refLine.color;
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(m.l, Y(refLine.value)); ctx.lineTo(w - m.r, Y(refLine.value)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = refLine.color;
    ctx.textAlign = 'left';
    ctx.fillText(refLine.label, m.l + 6, Y(refLine.value) - 4);
  }

  // 곡선 (면적 채움 포함)
  ctx.lineWidth = compact ? 2 : 2.5;
  ctx.lineJoin = 'round';
  for (const s of series) {
    const data = s.data || history;
    if (s.fill && data.length > 1) {
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.moveTo(X(data[0].day), Y(0));
      data.forEach(pt => ctx.lineTo(X(pt.day), Y(pt[s.key])));
      ctx.lineTo(X(data[data.length - 1].day), Y(0));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = s.color;
    ctx.setLineDash(s.dash ? [5, 4] : []);
    ctx.beginPath();
    data.forEach((pt, i) => {
      const x = X(pt.day), y = Y(pt[s.key]);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // 범례
  let lx = w - m.r;
  ctx.textAlign = 'right';
  for (const s of [...series].reverse()) {
    ctx.fillStyle = CHART_COLORS.text;
    ctx.fillText(s.label, lx, compact ? 12 : 16);
    const tw = ctx.measureText(s.label).width;
    ctx.fillStyle = s.color;
    ctx.fillRect(lx - tw - 16, compact ? 6 : 8, 11, 3);
    lx -= tw + 26;
  }
}

function niceMax(v) {
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  for (const k of [1, 1.5, 2, 2.5, 5, 10]) if (v <= k * pow) return k * pow;
  return 10 * pow;
}
