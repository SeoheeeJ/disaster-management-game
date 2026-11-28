// 소리: 버튼을 누를 때의 키보드 "딸깍" 소리와, 감염이 발생했을 때의 사이렌(약 1초). 켜고 끌 수 있고 선택은 기억한다.
// 외부 파일 없이 브라우저 오디오로 만든다. 브라우저 정책상 첫 클릭 이후부터 소리가 난다.

const Sound = { ctx: null, on: true, noise: null };

function soundInit() {
  try { Sound.on = localStorage.getItem('epidemic-sound') !== '0'; } catch (e) { /* 저장소를 못 쓰면 기본값(켬) */ }
}

function audioCtx() {
  if (Sound.ctx) return Sound.ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  Sound.ctx = new AC();
  return Sound.ctx;
}

function toggleSound() {
  Sound.on = !Sound.on;
  try { localStorage.setItem('epidemic-sound', Sound.on ? '1' : '0'); } catch (e) { /* 저장 실패는 무시 */ }
  if (Sound.on) playClick();
  return Sound.on;
}

function renderSoundBtn() {
  const b = document.getElementById('sound');
  b.textContent = Sound.on ? '♪ 소리 켬' : '♪ 소리 끔';
  b.className = Sound.on ? 'on' : '';
}

// 딸깍: 키가 닿는 짧은 잡음과 바닥에 닿는 둔한 소리를 겹친다
function playClick() {
  if (!Sound.on) return;
  const c = audioCtx();
  if (!c) return;
  if (c.state === 'suspended') c.resume();
  const t = c.currentTime;
  if (!Sound.noise) {
    const len = Math.floor(c.sampleRate * 0.04), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    Sound.noise = buf;
  }
  const n = c.createBufferSource(), hp = c.createBiquadFilter(), ng = c.createGain();
  n.buffer = Sound.noise;
  hp.type = 'highpass'; hp.frequency.value = 1800;
  ng.gain.setValueAtTime(0.2, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
  n.connect(hp); hp.connect(ng); ng.connect(c.destination);
  n.start(t);
  const o = c.createOscillator(), og = c.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.03);
  og.gain.setValueAtTime(0.14, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
  o.connect(og); og.connect(c.destination);
  o.start(t); o.stop(t + 0.05);
}

// 삐용삐용: 높은 음과 낮은 음을 0.25초씩 번갈아 네 번 (약 1초)
function playSiren() {
  if (!Sound.on) return;
  const c = audioCtx();
  if (!c) return;
  if (c.state === 'suspended') c.resume();
  const t = c.currentTime, o = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
  o.type = 'sawtooth';
  lp.type = 'lowpass'; lp.frequency.value = 2200;
  [880, 660, 880, 660].forEach((f, i) => o.frequency.setValueAtTime(f, t + i * 0.25));
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.1, t + 0.02);
  g.gain.setValueAtTime(0.1, t + 0.93);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
  o.connect(lp); lp.connect(g); g.connect(c.destination);
  o.start(t); o.stop(t + 1.02);
}

// 모든 버튼과 지도 클릭에 딸깍 소리를 붙인다
function bindSound() {
  soundInit();
  renderSoundBtn();
  if (!document.addEventListener) return;
  document.addEventListener('click', e => {
    const t = e.target;
    if (t && t.closest && (t.closest('button') || t.id === 'map')) playClick();
  }, true);
}
