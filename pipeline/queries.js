/** Danh sách từ khoá cần tìm, bỏ từ trùng giữa các mảng, từ khoá đúng mảng đi trước. */
export function planQueries(categories) {
  const queries = new Map();
  for (const tier of ['core', 'related']) {
    for (const category of categories) {
      for (const keyword of category.keywords[tier] ?? []) {
        if (!queries.has(keyword)) queries.set(keyword, { keyword, tier });
      }
    }
  }
  return [...queries.values()];
}

const DAY = 86_400_000;
/** Từ khoá đầu tiên của mỗi mảng được hỏi thường xuyên nhất, từ khoá của việc liên quan thưa nhất. */
const WEIGHT = { main: 10, core: 4, related: 2 };
/** Câu chưa hỏi bao giờ được coi như đã hỏi cách đây ngần này ngày. */
const FIRST_WAIT_DAYS = 3;

/**
 * Câu hỏi theo từng địa điểm cho các nguồn API có hạn mức, câu đáng hỏi nhất đứng trước. Càng lâu chưa hỏi
 * và từ khoá càng quan trọng thì càng được ưu tiên. Lần trước không ra tin nào thì lần sau hỏi thưa đi một nửa.
 *   history   { 'android@ha-noi': { at: '2026-12-30T05:00:00Z', found: 8 } }
 */
export function planPlaceQueries({ categories, locations, history = {}, now }) {
  const plan = new Map();
  for (const [tier, weight] of Object.entries(WEIGHT)) {
    for (const location of locations) {
      for (const { keywords } of categories) {
        const [first, ...others] = keywords.core;
        for (const keyword of { main: [first], core: others, related: keywords.related ?? [] }[tier]) {
          const key = `${keyword}@${location.id}`;
          if (plan.has(key)) continue;
          const { at = new Date(now - FIRST_WAIT_DAYS * DAY).toISOString(), found = 1 } = history[key] ?? {};
          const score = (now - Date.parse(at)) * weight * (found ? 1 : 0.5);
          plan.set(key, { key, keyword, location, tier, at, found, score });
        }
      }
    }
  }
  return [...plan.values()].sort((a, b) => b.score - a.score);
}
