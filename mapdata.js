// 지도 데이터: 나라별 지형·건축 양식, 시대별 도로·소품
// 모두 분위기를 살리기 위해 단순화한 표현이며 실제 지도나 건축을 정확히 재현한 것은 아니다.

// 건축 양식: roofs 지붕색, shape 지붕 모양, size [최소폭, 최대폭, 최소깊이, 최대깊이], gap 건물 간격,
// fill 땅을 채우는 비율(나머지는 빈 땅), ground 빈 땅의 모습, landmark 중심 광장의 상징 건물
const ARCHES = {
  india:     { roofs: ['#d98a6a', '#e6b35a', '#6fb3b0', '#c96a8a'], shape: 'flat', size: [7, 12, 6, 10], gap: 2, fill: 0.85, ground: 'tree', landmark: 'dome' },
  china:     { roofs: ['#5a5f66', '#6b7078', '#7a3b30'], shape: 'hip', size: [9, 14, 7, 11], gap: 2, fill: 0.85, ground: 'tree', landmark: 'pagoda' },
  usa:       { roofs: ['#7a6a5a', '#5e6a76', '#8a5a4a', '#4f5a52'], shape: 'gable', size: [7, 10, 6, 9], gap: 3, fill: 0.8, ground: 'lawn', landmark: 'tower' },
  anglo:     { roofs: ['#b5523a', '#c4673f', '#9a4a36', '#7a8a96'], shape: 'gable', size: [7, 10, 5, 8], gap: 3, fill: 0.75, ground: 'lawn', landmark: 'tower' },
  sea:       { roofs: ['#a8553a', '#8a7a4a', '#5a7a5a', '#9a6a3a'], shape: 'stilt', size: [5, 8, 5, 8], gap: 3, fill: 0.7, ground: 'paddy', landmark: 'stupa' },
  islamic:   { roofs: ['#d9c4a0', '#cdb68c', '#e3d2b0', '#c8ad82'], shape: 'flat', size: [7, 12, 6, 10], gap: 2, fill: 0.85, ground: 'sand', landmark: 'minaret' },
  africa:    { roofs: ['#b59a5a', '#a38a4a', '#8a7040', '#9aa0a6'], shape: 'round', size: [5, 7, 5, 7], gap: 4, fill: 0.7, ground: 'tree', landmark: 'church' },
  latin:     { roofs: ['#c4573a', '#d98a5a', '#e0b04a', '#5a8aa6'], shape: 'flat', size: [7, 11, 6, 9], gap: 2, fill: 0.9, ground: 'tree', landmark: 'church' },
  russia:    { roofs: ['#8a5a3a', '#6a4a30', '#7a6a50', '#5a6a5a'], shape: 'gable', size: [6, 10, 5, 8], gap: 3, fill: 0.75, ground: 'tree', landmark: 'onion' },
  japan:     { roofs: ['#4a4f58', '#3c414a', '#575d66', '#6a4a42'], shape: 'hip', size: [5, 8, 5, 8], gap: 1, fill: 0.92, ground: 'tree', landmark: 'shrine' },
  korea:     { roofs: ['#3f444c', '#4a4f58', '#5a4a44'], shape: 'hip', size: [6, 9, 5, 8], gap: 2, fill: 0.85, ground: 'tree', landmark: 'palace' },
  euro:      { roofs: ['#b5472f', '#a0402c', '#8a8f98', '#c06a4a'], shape: 'gable', size: [7, 11, 6, 9], gap: 2, fill: 0.88, ground: 'tree', landmark: 'church' },
  uk:        { roofs: ['#8a5a4a', '#7a4a3a', '#6a6f78', '#9a6a52'], shape: 'gable', size: [8, 12, 5, 7], gap: 1, fill: 0.9, ground: 'lawn', landmark: 'church' },
  med:       { roofs: ['#c4673f', '#b85a36', '#d2784a', '#a85030'], shape: 'hip', size: [6, 10, 6, 9], gap: 2, fill: 0.9, ground: 'tree', landmark: 'dome' },
  nordic:    { roofs: ['#c0392b', '#2e6da4', '#e0b04a', '#4a8a5a'], shape: 'gable', size: [5, 8, 5, 7], gap: 3, fill: 0.75, ground: 'sand', landmark: 'church' },
  singapore: { roofs: ['#8a9aa8', '#a0b0bd', '#7e92a2'], shape: 'flat', size: [8, 13, 7, 11], gap: 2, fill: 0.85, ground: 'tree', landmark: 'tower' },
};

const TERRAINS = {
  green:    { ground: '#9bb97a', alt: '#8aa96b', tree: '#4f8a50' },
  warm:     { ground: '#bdb872', alt: '#aeab68', tree: '#6f8a4a' },
  arid:     { ground: '#dcc78f', alt: '#cdb57c', tree: '#7a8a4a' },
  tropical: { ground: '#78b565', alt: '#67a455', tree: '#2f7a3f' },
  cold:     { ground: '#e6eef0', alt: '#d6e0e4', tree: '#4a6f5a' },
  forest:   { ground: '#5e9657', alt: '#4f8a50', tree: '#2a6a3a' },
};

// 나라 → [건축 양식, 지형, 물, 특징]  물: coast 바다, river 강, island 섬, lake 호수, none 없음
const MAP_PROFILES = {
  '인도': ['india', 'warm', 'river', ''], '중국': ['china', 'green', 'river', ''],
  '미국': ['usa', 'green', 'lake', ''], '인도네시아': ['sea', 'tropical', 'coast', ''],
  '파키스탄': ['islamic', 'arid', 'river', ''], '나이지리아': ['africa', 'tropical', 'river', ''],
  '브라질': ['latin', 'tropical', 'coast', ''], '방글라데시': ['sea', 'tropical', 'river', ''],
  '러시아': ['russia', 'cold', 'river', ''], '멕시코': ['latin', 'arid', 'none', 'mountain'],
  '에티오피아': ['africa', 'warm', 'none', 'mountain'], '일본': ['japan', 'green', 'coast', 'mountain'],
  '이집트': ['islamic', 'arid', 'river', ''], '필리핀': ['sea', 'tropical', 'island', ''],
  '콩고민주공화국': ['africa', 'forest', 'river', ''], '베트남': ['sea', 'tropical', 'coast', ''],
  '이란': ['islamic', 'arid', 'none', 'mountain'], '튀르키예': ['islamic', 'warm', 'coast', ''],
  '독일': ['euro', 'green', 'river', ''], '태국': ['sea', 'tropical', 'river', ''],
  '영국': ['uk', 'green', 'river', ''], '프랑스': ['euro', 'green', 'river', ''],
  '탄자니아': ['africa', 'warm', 'coast', ''], '남아프리카공화국': ['africa', 'warm', 'coast', 'mountain'],
  '이탈리아': ['med', 'warm', 'coast', ''], '케냐': ['africa', 'warm', 'none', ''],
  '콜롬비아': ['latin', 'tropical', 'none', 'mountain'], '한국': ['korea', 'green', 'river', 'mountain'],
  '아르헨티나': ['latin', 'green', 'river', ''], '캐나다': ['usa', 'cold', 'lake', ''],
  '사우디아라비아': ['islamic', 'arid', 'none', ''], '페루': ['latin', 'warm', 'none', 'mountain'],
  '호주': ['anglo', 'arid', 'coast', ''], '싱가포르': ['singapore', 'tropical', 'island', ''],
  '아이슬란드': ['nordic', 'cold', 'coast', 'mountain'],
};

// 시대별 모습: road 도로색, gapX/gapY 도로 간격, sizeMult 건물 크기, tall 중심가 고층(0 없음, 1 고층 블록, 2 유리 고층, 3 곡선 타워)
const ERA_LOOK = {
  '14세기':      { road: '#b89a6a', roadW: 2, gapX: [34, 52], gapY: [30, 44], sizeMult: 0.8, empty: 0.18, tall: 0, wall: true, cars: 0 },
  '1900년대 초': { road: '#9a9488', roadW: 2, gapX: [38, 54], gapY: [30, 42], sizeMult: 0.9, empty: 0.12, tall: 0, rail: true, cars: 0 },
  '1950년대':    { road: '#6f747a', roadW: 3, gapX: [40, 56], gapY: [32, 44], sizeMult: 1.0, empty: 0.1, tall: 0, factory: true, cars: 14 },
  '1980년대':    { road: '#5f646a', roadW: 3, gapX: [42, 58], gapY: [32, 44], sizeMult: 1.1, empty: 0.08, tall: 1, highway: true, cars: 26 },
  '2020년대':    { road: '#565b62', roadW: 3, gapX: [44, 60], gapY: [34, 46], sizeMult: 1.15, empty: 0.1, tall: 2, highway: true, solar: true, cars: 30 },
  '2040년대':    { road: '#4d5860', roadW: 3, gapX: [44, 60], gapY: [34, 46], sizeMult: 1.15, empty: 0.14, tall: 3, monorail: true, green: true, cars: 24 },
};

const STATUS_COLORS = { S: '#c9d3cf', E: '#e8b04a', I1: '#d9622b', I2: '#8b1c3f', R: '#2a8f86', V: '#7aa7d9', D: '#2b2f3a' };
