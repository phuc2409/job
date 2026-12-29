import { normalize, squish } from '../../shared/text.js';
import { attrOf, findAll, findOne, nextOf, parseHtml, textOf } from '../html.js';
import { parseRelativeDate } from '../normalize/date.js';

/**
 * 123job chặn chương trình tự động ở trang chi tiết, nên ở đây chỉ đọc trang kết quả. Vì vậy tin không có
 * lương và hạn nộp.
 */

const ORIGIN = 'https://123job.vn';

/** Trang này gom cả bài đăng trên mạng xã hội, đứng tên cá nhân và không kiểm chứng được. Chỉ nhận tin của tổ chức. */
const ORGANIZATION =
  /\b(cong ty|cty|tap doan|ngan hang|he thong|trung tam|dai hoc|cao dang|hoc vien|benh vien|group|bank|corp|corporation|company|jsc|ltd|llc|inc|holdings?)\b/;
export const isOrganization = (name) => ORGANIZATION.test(normalize(name));

const dashed = (text) => squish(text).replace(/ /g, '-');
const searchUrl = (keyword, location) =>
  `${ORIGIN}/${encodeURIComponent(`việc-làm-${dashed(keyword)}-tại-${dashed(location.name)}`)}`;

/** "Ba Đình, Hà Nội; Quận 1, Hồ Chí Minh" → hai nơi. */
const parsePlaces = (text) =>
  text.split(';').map((part) => {
    const comma = part.lastIndexOf(',');
    return { ward: part.slice(0, Math.max(comma, 0)), region: part.slice(comma + 1) };
  });

/** known: các tin đã lưu, để "3 tuần trước" không làm ngày đăng trôi theo ngày lấy tin. */
export function parseList(html, today, known = new Map()) {
  return findAll(parseHtml(html), '[data-job-id]').map((button) => {
    const card = button.parent;
    const link = findOne(card, 'a');
    const company = findOne(card, 'p');
    const id = attrOf(button, 'data-job-id');
    const posted = findAll(card, 'span').map(textOf).find((text) => text.startsWith('Đăng:'));
    return {
      id,
      url: attrOf(link, 'href'),
      title: textOf(link),
      company: textOf(company).replace(/\b(tnhh|mtv|cp|jsc)\b/gi, (word) => word.toUpperCase()),
      places: parsePlaces(textOf(findAll(nextOf(company, 'div'), 'span').at(-1))),
      postedAt: parseRelativeDate(posted, today, known.get(`123job:${id}`)?.postedAt),
    };
  });
}

export async function collect(ctx) {
  const jobs = new Map();
  // Chỉ tìm bằng từ khoá đúng mảng để giữ số lượt truy cập ít.
  for (const { keyword } of ctx.queries.filter((query) => query.tier === 'core')) {
    for (const location of ctx.locations) {
      const html = await ctx.attempt(() =>
        ctx.http.getText(searchUrl(keyword, location)).catch((error) => {
          if (error.status === 404) return '';
          throw error;
        }),
      );
      for (const job of parseList(html, ctx.today, ctx.known)) jobs.set(job.id, job);
    }
  }
  ctx.stats.scanned += jobs.size;
  for (const job of jobs.values()) if (isOrganization(job.company) && ctx.isWanted(job)) ctx.add(job);
}
