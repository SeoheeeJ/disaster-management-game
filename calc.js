// 화면 계산기: 퀴즈를 풀다가 바로 쓸 수 있는 떠 있는 계산기 (+ - × ÷ ( ) %, 소수점, 키보드)

const CALC_KEYS = ['C', '(', ')', '⌫', '7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '%', '+'];

// 수식을 계산한다 (eval을 쓰지 않고 직접 해석). 계산할 수 없으면 null.
function calcEval(src) {
  const t = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/\s+/g, '');
  let i = 0;
  const peek = () => t[i];
  function number() {
    const m = /^\d*\.?\d+|^\d+\.?/.exec(t.slice(i));
    if (!m) return null;
    i += m[0].length;
    let v = parseFloat(m[0]);
    while (peek() === '%') { v /= 100; i++; }
    return v;
  }
  function primary() {
    if (peek() === '-') { i++; const v = primary(); return v === null ? null : -v; }
    if (peek() === '(') {
      i++;
      const v = expr();
      if (peek() !== ')') return null;
      i++;
      let r = v;
      while (peek() === '%') { r = r === null ? null : r / 100; i++; }
      return r;
    }
    return number();
  }
  function term() {
    let v = primary();
    while (v !== null && (peek() === '*' || peek() === '/')) {
      const op = t[i++], r = primary();
      if (r === null) return null;
      if (op === '/' && r === 0) return null;
      v = op === '*' ? v * r : v / r;
    }
    return v;
  }
  function expr() {
    let v = term();
    while (v !== null && (peek() === '+' || peek() === '-')) {
      const op = t[i++], r = term();
      if (r === null) return null;
      v = op === '+' ? v + r : v - r;
    }
    return v;
  }
  if (!t) return null;
  const v = expr();
  return v !== null && i === t.length && isFinite(v) ? v : null;
}

const calcState = { expr: '', done: false };

function calcShow() {
  const e = document.getElementById('calc-expr'), r = document.getElementById('calc-res');
  if (!e || !r) return;
  e.textContent = calcState.expr || '0';
  const v = calcEval(calcState.expr);
  r.textContent = v === null ? (calcState.expr ? '…' : '0') : String(Number(v.toPrecision(10)));
}

function calcPress(k) {
  const isOp = ['+', '−', '×', '÷'].includes(k);
  if (k === 'C') { calcState.expr = ''; calcState.done = false; }
  else if (k === '⌫') calcState.expr = calcState.expr.slice(0, -1);
  else if (k === '=') {
    const v = calcEval(calcState.expr);
    if (v !== null) { calcState.expr = String(Number(v.toPrecision(10))); calcState.done = true; }
  } else {
    if (calcState.done && !isOp && k !== '%') calcState.expr = ''; // 계산이 끝난 뒤 숫자를 누르면 새로 시작
    calcState.done = false;
    calcState.expr += k;
  }
  calcShow();
}

function toggleCalc(force) {
  const el = document.getElementById('calc');
  if (!el) return;
  const open = force === undefined ? el.className.includes('hidden') : force;
  el.className = open ? 'calc' : 'calc hidden';
  if (open) calcShow();
}

function initCalc() {
  const el = document.getElementById('calc');
  el.innerHTML = '<div class="calc-head" id="calc-head"><b>계산기</b><button id="calc-close">×</button></div>' +
    '<div id="calc-expr">0</div><div id="calc-res">0</div><div class="calc-keys">' +
    CALC_KEYS.map(k => '<button data-k="' + k + '"' + (['÷', '×', '−', '+'].includes(k) ? ' class="op"' : '') + '>' + k + '</button>').join('') +
    '<button data-k="=" class="eq">=</button></div><div class="note">키보드: 숫자 + - * / ( ) % · Enter(=) · Backspace · Esc</div>';
  el.addEventListener('click', e => {
    if (e.target.id === 'calc-close') { toggleCalc(false); return; }
    const b = e.target.closest('[data-k]');
    if (b) calcPress(b.dataset.k);
  });
  // 머리글을 끌어서 옮길 수 있다
  let drag = null;
  const head = document.getElementById('calc-head');
  head.addEventListener('mousedown', e => { const r = el.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top }; });
  if (document.addEventListener) {
    document.addEventListener('mousemove', e => {
      if (!drag) return;
      el.style.left = Math.max(0, e.clientX - drag.dx) + 'px';
      el.style.top = Math.max(0, e.clientY - drag.dy) + 'px';
      el.style.right = 'auto'; el.style.bottom = 'auto';
    });
    document.addEventListener('mouseup', () => { drag = null; });
    document.addEventListener('keydown', e => {
      if (el.className.includes('hidden')) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT') return;
      const map = { '*': '×', '/': '÷', '-': '−' };
      if (/^[0-9.()+%]$/.test(e.key)) calcPress(e.key);
      else if (map[e.key]) { calcPress(map[e.key]); e.preventDefault(); }
      else if (e.key === 'Enter' || e.key === '=') { calcPress('='); e.preventDefault(); }
      else if (e.key === 'Backspace') calcPress('⌫');
      else if (e.key === 'Escape') toggleCalc(false);
    });
  }
}
