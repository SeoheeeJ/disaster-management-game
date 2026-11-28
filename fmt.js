// 숫자 표시: 작은 값이 0.0처럼 보이지 않도록 유효숫자 3자리를 기준으로 소수점 자릿수를 정한다
//  123 → 123, 12.3 → 12.3, 1.23 → 1.23, 0.123 → 0.123, 0.0123 → 0.0123

function decimalsFor(v, extra) {
  const a = Math.abs(v);
  if (a === 0) return 1;
  const d = Math.max(0, 2 - Math.floor(Math.log10(a))) + (extra || 0);
  return Math.min(8, d);
}

function fmtNum(v, extra) {
  if (!isFinite(v)) return '-';
  if (Math.abs(v) < 1e-9) return '0';
  const d = decimalsFor(v, extra);
  const s = v.toFixed(d);
  return Math.abs(v) >= 1000 ? Number(v).toLocaleString(undefined, { maximumFractionDigits: d }) : s;
}

// 비율(0~1)을 %로
function fmtPct(ratio, extra) {
  return fmtNum(ratio * 100, extra) + '%';
}

// 보기 값들이 서로 같은 글자로 보이지 않을 때까지 자릿수를 늘려 표시한다
function fmtDistinct(vals, fmt) {
  const f = fmt || fmtNum;
  let strs = vals.map(v => f(v, 0));
  for (let extra = 1; extra <= 5; extra++) {
    if (new Set(strs).size === strs.length) break;
    strs = vals.map(v => f(v, extra));
  }
  return strs;
}
