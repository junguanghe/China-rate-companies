/**
 * Elo 评分系统实现
 * 用于计算公司间的评分变化
 */

const K_FACTOR = 32; // 标准 K 因子，控制评分变化的幅度

/**
 * 计算期望得分
 * @param {number} ratingA - 公司 A 的当前评分
 * @param {number} ratingB - 公司 B 的当前评分
 * @returns {number} 公司 A 的期望得分（0-1）
 */
function expectedScore(ratingA, ratingB) {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
}

/**
 * 计算新的评分
 * @param {number} currentRating - 当前评分
 * @param {number} expectedScore - 期望得分
 * @param {number} actualScore - 实际得分（1 = 赢, 0 = 输, 0.5 = 平局）
 * @param {number} kFactor - K 因子，默认 32
 * @returns {number} 新评分
 */
function calculateNewRating(currentRating, expectedScore, actualScore, kFactor = K_FACTOR) {
  return Math.round(currentRating + kFactor * (actualScore - expectedScore));
}

/**
 * 处理一次投票结果，计算两个公司的新评分
 * @param {number} ratingA - 公司 A 的当前评分
 * @param {number} ratingB - 公司 B 的当前评分
 * @param {number} winner - 获胜者（1 = A 赢, -1 = B 赢, 0 = 平局）
 * @returns {Object} 包含两个公司新评分的对象
 */
function calculateRatingChange(ratingA, ratingB, winner) {
  const expectedA = expectedScore(ratingA, ratingB);
  const expectedB = expectedScore(ratingB, ratingA);
  
  let actualA, actualB;
  if (winner === 1) {
    // A 获胜
    actualA = 1;
    actualB = 0;
  } else if (winner === -1) {
    // B 获胜
    actualA = 0;
    actualB = 1;
  } else {
    // 平局
    actualA = 0.5;
    actualB = 0.5;
  }
  
  const newRatingA = calculateNewRating(ratingA, expectedA, actualA);
  const newRatingB = calculateNewRating(ratingB, expectedB, actualB);
  
  return {
    newRatingA,
    newRatingB,
    ratingChangeA: newRatingA - ratingA,
    ratingChangeB: newRatingB - ratingB
  };
}

module.exports = {
  calculateRatingChange,
  expectedScore,
  calculateNewRating
};

