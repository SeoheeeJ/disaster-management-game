// 퀴즈 진행: 주차가 갈수록 기초 → 응용 → 종합으로 어려워진다

const QUIZ_BONUS = 8; // 정답이면 받는 예산
const LEVEL_NAMES = { 1: '기초', 2: '응용', 3: '종합' };

function quizLevelFor(g) {
  return g.week < 6 ? 1 : g.week < 9 ? 2 : 3;
}

// 이번에 낼 문제를 고른다. 이미 낸 문제는 피하고, 만들 수 없으면(숫자가 아직 없는 경우 등) 다른 문제로 넘어간다.
function makeQuiz(g) {
  const used = g.quiz.used;
  const level = quizLevelFor(g);
  const order = [level, level - 1, level + 1, level - 2, level + 2].filter(l => l >= 1 && l <= 3);
  for (const pass of [0, 1]) {
    if (pass === 1) used.length = 0; // 모두 냈으면 처음부터 다시
    for (const l of order) {
      for (const item of shuffled(QUIZ_BANK.filter(b => b.level === l && !used.includes(b.id)))) {
        const qz = item.gen(g);
        if (qz) { used.push(item.id); return qz; }
      }
    }
  }
  return null;
}
