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

function rotate(list, offset) {
  if (!list.length) return list;
  const start = offset % list.length;
  return [...list.slice(start), ...list.slice(0, start)];
}

/**
 * Lượt tìm theo từng địa điểm cho các nguồn API có hạn mức. Từ khoá chính của mỗi mảng luôn được
 * chạy, phần còn lại thay phiên nhau qua các lần chạy để không vượt hạn mức.
 */
export function planPlaceQueries({ categories, locations, budget, turn }) {
  if (budget <= 0) return [];
  const main = [];
  const rest = [];
  for (const category of categories) {
    const [first, ...others] = [...category.keywords.core, ...(category.keywords.related ?? [])];
    for (const location of locations) main.push({ keyword: first, location });
    for (const keyword of others) for (const location of locations) rest.push({ keyword, location });
  }
  if (main.length > budget) return rotate(main, turn * budget).slice(0, budget);
  const spare = budget - main.length;
  return [...main, ...rotate(rest, turn * spare).slice(0, spare)];
}
