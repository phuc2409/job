import { readJobPosting } from '../job-posting.js';
import { vnDate } from '../normalize/date.js';
import { isRemoteTitle } from '../normalize/remote.js';

const DAY = 86_400_000;
const GONE = Symbol('tin đã bị gỡ');

/**
 * Cách lấy tin chung cho các trang công khai: đọc trang kết quả tìm kiếm, lọc theo tên việc,
 * rồi chỉ mở trang chi tiết của những tin thật sự cần.
 *
 *   listUrl   Địa chỉ kết quả tìm trên cả nước.
 *   cityUrl   (tuỳ chọn) Địa chỉ kết quả tìm trong một tỉnh, dùng khi địa điểm có searchIds của nguồn.
 *   pages     Số trang đọc tối đa cho từ khoá đúng mảng (core) và liên quan (related).
 *   pageSize  Số tin trên một trang đầy đủ. Ít hơn nghĩa là đã tới trang cuối.
 */
export function createWebSource({ id, listUrl, cityUrl, parseList, pages, pageSize }) {
  return async function collect(ctx) {
    const found = new Map();

    /** Tải một trang rồi đọc bằng read(). Trang không còn tồn tại thì trả về giá trị missing. */
    async function open(url, read, missing) {
      try {
        return read(await ctx.http.getText(url));
      } catch (error) {
        if ([404, 410].includes(error.status)) return missing;
        throw error;
      }
    }

    /** Đọc một trang kết quả, trả về số tin có trên trang. Có trang báo 404 khi từ khoá không có kết quả. */
    async function readList(url) {
      const items = (await ctx.attempt(() => open(url, parseList, []))) ?? [];
      for (const item of items) if (!found.has(item.id)) found.set(item.id, item);
      return items.length;
    }

    for (const query of ctx.queries) {
      for (let page = 1; page <= pages[query.tier]; page += 1) {
        const before = found.size;
        const count = await readList(listUrl(query.keyword, page));
        if (count < pageSize || found.size === before) break;
      }
      if (!cityUrl) continue;
      for (const location of ctx.locations) {
        const code = location.searchIds?.[id];
        if (code) await readList(cityUrl(query.keyword, location, code));
      }
    }
    ctx.stats.scanned += found.size;

    const wanted = [...found.values()]
      .map((item) => {
        const matches = ctx.classifier.classify(item.title);
        const core = matches.some((match) => match.match === 'core');
        const nearby = ctx.locator.locate(item.places, item.title).length > 0;
        return { item, core, keep: matches.length > 0 && (core || nearby || isRemoteTitle(item.title)) };
      })
      .filter((entry) => entry.keep)
      .sort((a, b) => Number(b.core) - Number(a.core));

    const refreshBefore = Date.parse(ctx.nowIso) - ctx.collecting.refreshDetailAfterDays * DAY;

    /** Chi tiết đã lưu còn dùng được không. Tin quá hạn mà vẫn đang hiện thì xem lại mỗi ngày, vì có thể đã gia hạn. */
    function isFresh(known) {
      const lapsed = known.expiresAt && known.expiresAt < ctx.today;
      return Date.parse(known.detailedAt) > refreshBefore && !(lapsed && vnDate(known.detailedAt) < ctx.today);
    }

    let opened = 0;
    for (const { item } of wanted) {
      const known = ctx.known.get(`${id}:${item.id}`);
      if (known?.detailedAt && (ctx.isStopped() || isFresh(known))) {
        ctx.keep(known);
        continue;
      }
      let detail = null;
      if (opened < ctx.collecting.maxDetailsPerSource) {
        opened += 1;
        detail = await ctx.attempt(() => open(item.url, readJobPosting, GONE), { harmless: true });
      }
      if (detail === GONE) continue;
      ctx.add(detail ? mergeDetail(item, detail) : item);
    }
  };
}

/** Ưu tiên trang chi tiết, riêng lương thì ưu tiên trang kết quả vì thường ghi đủ khoảng "20 – 30 triệu". */
export function mergeDetail(item, detail) {
  const merged = { ...item, detailed: true };
  for (const [key, value] of Object.entries(detail)) {
    const empty = value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length);
    if (!empty) merged[key] = value;
  }
  merged.salary = item.salary ?? detail.salary;
  merged.title = item.title || detail.title;
  return merged;
}
