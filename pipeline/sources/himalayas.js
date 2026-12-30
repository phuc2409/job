import { normalize } from '../../shared/text.js';
import { htmlToText } from '../html.js';
import { vnDate } from '../normalize/date.js';
import { parseBaseSalary } from '../normalize/salary.js';

/**
 * Việc làm từ xa nhận người ở Việt Nam, lấy qua API mở của Himalayas. Điều khoản của họ (himalayas.app/terms#api)
 * cho phép hiển thị lại với điều kiện: giữ nguyên applicationLink, ghi rõ nguồn, gỡ tin khi hết hạn, và không chuyển
 * tin cho trang khác, kể cả qua dữ liệu JobPosting dành cho Google.
 */

const SEARCH = 'https://himalayas.app/jobs/api/search';
/** Số trang kết quả đọc cho mỗi từ khoá. Mỗi trang có nhiều nhất 20 tin, tin khớp nhất đứng trước. */
const MAX_PAGES = { core: 3, related: 1 };
const PERIODS = { monthly: 'MONTH', annual: 'YEAR' };
/** Thấp hơn mức này mỗi tháng thì gần như chắc chắn là nhà tuyển dụng đã chọn nhầm kỳ trả lương. */
const MIN_USD = 300;

const dateOf = (seconds) => (seconds ? vnDate(seconds * 1000) : null);

/** Lương tính theo giờ hoặc tuần không quy đổi được chắc chắn nên bỏ qua. */
function readSalary({ currency, minSalary: minValue, maxSalary: maxValue, salaryPeriod }) {
  const salary = parseBaseSalary({ currency, value: { minValue, maxValue, unitText: PERIODS[salaryPeriod] ?? 'OTHER' } });
  return salary && (salary.max ?? salary.min) >= MIN_USD ? salary : null;
}

export function parseJob(job) {
  const [, company, , slug] = new URL(job.guid).pathname.split('/').filter(Boolean);
  return {
    id: `${company}.${slug}`,
    url: job.applicationLink,
    title: job.title,
    company: job.companyName,
    remote: true,
    description: htmlToText(job.description),
    salary: readSalary(job),
    postedAt: dateOf(job.pubDate),
    expiresAt: dateOf(job.expiryDate),
    detailed: true,
  };
}

export async function collect(ctx) {
  const jobs = new Map();
  // Trang này chỉ có tin tiếng Anh nên bỏ qua từ khoá tiếng Việt.
  for (const { keyword, tier } of ctx.queries.filter((query) => normalize(query.keyword) === query.keyword.toLowerCase())) {
    for (let page = 1; page <= MAX_PAGES[tier]; page += 1) {
      const params = new URLSearchParams({ q: keyword, country: 'VN', ai_training: 'hide', sort: 'relevant', page });
      const found = (await ctx.attempt(() => ctx.http.getJson(`${SEARCH}?${params}`)))?.jobs ?? [];
      for (const job of found) jobs.set(job.guid, job);
      if (!found.length) break;
    }
  }
  ctx.stats.scanned += jobs.size;
  for (const job of [...jobs.values()].map(parseJob)) if (ctx.isWanted(job)) ctx.add(job);
}
