// 지도 위 조작: 구역을 누르고, 그 구역에 조치를 시작한다

let selectedZone = null;
const mapView = { focus: true, layer: 'dots', growth: true }; // 지도 보기 방식

function renderMapTools() {
  const b = (attr, val, label, on) => '<button data-' + attr + '="' + val + '"' + (on ? ' class="on"' : '') + '>' + label + '</button>';
  document.getElementById('map-tools').innerHTML = '<span class="mt">보기</span>' + b('mv', 'focus', '집중', mapView.focus) + b('mv', 'normal', '일반', !mapView.focus) +
    '<span class="mt">레이어</span>' + b('ml', 'dots', '점', mapView.layer === 'dots') + b('ml', 'heat', '히트맵', mapView.layer === 'heat') + b('ml', 'both', '둘 다', mapView.layer === 'both') +
    b('mg', 'growth', '증감 표시 ▲▼', mapView.growth);
}

// 화면에서 눌린 위치를 지도 좌표로 바꾼다 (지도는 비율을 유지한 채 가운데에 맞춰 그려진다)
function canvasToMap(canvas, e) {
  const r = canvas.getBoundingClientRect();
  const scale = Math.min(r.width / MAP_W, r.height / MAP_H);
  const x = (e.clientX - r.left - (r.width - MAP_W * scale) / 2) / scale;
  const y = (e.clientY - r.top - (r.height - MAP_H * scale) / 2) / scale;
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return null;
  return { x, y };
}

function onMapClick(e) {
  if (game.phase !== 'respond') return;
  const p = canvasToMap(document.getElementById('map'), e);
  if (!p) return;
  const z = zoneOf(p.x, p.y);
  selectedZone = selectedZone === z ? null : z;
  render();
}

function zoneActionButton(g, z, a) {
  const price = zoneActionCost(g, a);
  const on = zoneActionActive(g, z, a.id), poor = g.budget < price;
  const cost = [];
  if (price) cost.push('예산 -' + price);
  if (a.run) cost.push('주 ' + [a.run.cost && '예산 -' + a.run.cost, a.run.econ && '경제 -' + a.run.econ, a.run.comp && '협조 -' + a.run.comp].filter(Boolean).join(' '));
  cost.push(a.weeks ? a.weeks + '주' : '해제 때까지');
  return '<button class="zbtn" data-za="' + a.id + '"' + (on || poor ? ' disabled' : '') + ' title="' + a.desc + '">' +
    '<i style="background:' + a.color + '"></i><b>' + actionLabel(g, a) + '</b>' +
    '<span>' + (on ? '진행 중' : cost.join(' · ')) + '</span>' +
    '<span class="imp">' + (on ? '' : actionImpact(g, z, a)) + '</span></button>';
}

function growthText(g, z) {
  const gr = zoneGrowth(g);
  if (!gr) return '';
  const d = gr[z].diff;
  return ' · 전주 대비 <b class="' + (d > 0 ? 'up' : d < 0 ? 'down' : '') + '">' + (d > 0 ? '+' : '') + d + '명' + (gr[z].dir > 0 ? ' ▲' : gr[z].dir < 0 ? ' ▼' : '') + '</b>';
}

function renderZoneBar(g) {
  const el = document.getElementById('zone-bar'), zs = zoneStats(g);
  let html;
  if (selectedZone === null) {
    html = '<div class="zb-hint">지도에서 <b>구역을 눌러</b> 지역 조치를 하세요. 주황·붉은 점이 몰린 구역을 노리면 효과가 큽니다.</div>';
  } else {
    const z = selectedZone, pop = zs.pop[z], inf = zs.inf[z], share = zs.total > 0 ? inf / zs.total : 0;
    html = '<div class="zb-head"><b>구역 ' + zoneLabel(z) + '</b> 인구 ' + pop.toLocaleString() + '명 · 감염자 ' + inf.toLocaleString() +
      '명(' + (pop ? Math.round(inf / pop * 100) : 0) + '%) · 중증 ' + zs.sev[z] + '명 · <span class="zb-share">전체 감염자의 ' +
      Math.round(share * 100) + '%</span>' + growthText(g, z) + '<button id="zone-clear">닫기</button></div>' +
      '<div class="zb-actions">' + ZONE_ACTIONS.map(a => zoneActionButton(g, z, a)).join('') + '</div>';
  }
  if (g.zoneActions.length) {
    html += '<div class="zb-active">' + g.zoneActions.map(a => {
      const def = ZONE_ACTIONS.find(d => d.id === a.id);
      return '<span class="zchip" style="border-color:' + def.color + '">' + zoneLabel(a.zone) + ' ' + actionLabel(g, def) + ' · ' +
        (a.weeks === Infinity ? '유지' : a.weeks + '주 남음') + '<button data-rm="' + a.zone + ':' + a.id + '" title="해제">×</button></span>';
    }).join('') + '</div>';
  }
  el.innerHTML = html;
}

function bindZoneBar() {
  document.getElementById('map-tools').addEventListener('click', e => {
    const mv = e.target.closest('[data-mv]'), ml = e.target.closest('[data-ml]'), mg = e.target.closest('[data-mg]');
    if (mv) mapView.focus = mv.dataset.mv === 'focus';
    if (ml) mapView.layer = ml.dataset.ml;
    if (mg) mapView.growth = !mapView.growth;
    render();
  });
  document.getElementById('map').addEventListener('click', onMapClick);
  document.getElementById('zone-bar').addEventListener('click', e => {
    if (game.over || game.pendingEvent) return;
    if (e.target.id === 'zone-clear') selectedZone = null;
    const b = e.target.closest('[data-za]');
    if (b && selectedZone !== null) startZoneAction(game, selectedZone, b.dataset.za);
    const rm = e.target.closest('[data-rm]');
    if (rm) { const [z, id] = rm.dataset.rm.split(':'); removeZoneAction(game, Number(z), id); }
    render();
  });
}
