// 법·제도 화면: 집행 방식과 개별 제도를 보고 도입한다

function lawCardHtml(g, law) {
  const st = lawStatus(g, law), own = g.laws.own.includes(law.id);
  const pend = g.laws.pending.find(p => p.id === law.id);
  const badge = st === 'owned' ? (own ? '내 나라 제도 · 보유' : '도입 완료') :
    st === 'pending' ? '도입 중 · ' + pend.weeks + '주 남음' :
    st === 'era' ? law.year + '년 이후의 제도' : '도입 가능';
  let btn = '';
  if (st === 'ok' || st === 'poor') {
    btn = '<button class="primary sm" data-law="' + law.id + '"' + (st === 'poor' ? ' disabled' : '') + '>도입 (예산 -' + law.cost + ', ' + (law.weeks ? law.weeks + '주' : '즉시') + ')</button>';
  }
  return '<div class="law ' + st + '"><div class="law-head"><b>' + law.name + '</b><span class="lbadge ' + st + '">' + badge + '</span></div>' +
    '<div class="note">' + law.basis + '</div>' +
    '<div class="law-fx"><span class="pro">+ ' + law.pro + '</span><span class="con">− ' + law.con + '</span></div>' + btn + '</div>';
}

function showLaws(g, intro) {
  g.lawsSeen = true;
  const enforce = LAWS.filter(l => l.group === 'enforce'), others = LAWS.filter(l => !l.group);
  openModal('<h2>법·제도 <span class="note">예산 ' + Math.round(g.budget) + '</span></h2>' +
    (intro ? '<div class="intro-note"><b>임기 첫날의 안내</b> 이 나라가 처음부터 가진 제도와, 다른 나라의 제도를 도입할 수 있다는 점을 알려 드립니다. 위쪽 <b>[법·제도]</b> 버튼으로 언제든 다시 열 수 있어요.</div>' : '') +
    '<p class="note">법은 정책의 <b>도구 상자와 한계</b>를 정합니다. 내 나라가 실제로 가진 제도는 처음부터 보유하고, 다른 나라의 제도는 예산과 입법 기간을 들여 도입할 수 있습니다. 효과 수치는 학습용으로 단순화한 값이며, 근거는 실제 법·기관입니다.</p>' +
    '<h3>집행 방식 (한 가지만 적용 · 새로 도입하면 완료 때 바뀝니다)</h3>' + enforce.map(l => lawCardHtml(g, l)).join('') +
    '<h3>개별 제도 (겹쳐 쓸 수 있음)</h3>' + others.map(l => lawCardHtml(g, l)).join('') +
    '<button id="laws-close" class="sec">닫기</button>');
  document.getElementById('modal-box').onclick = e => {
    if (e.target.id === 'laws-close') { closeModal(); if (intro) showHelpHint(); return; }
    const b = e.target.closest('[data-law]');
    if (!b) return;
    adoptLaw(g, b.dataset.law);
    render();
    showLaws(g, intro);
  };
}
