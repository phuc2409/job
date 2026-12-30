import { createHash } from 'node:crypto';
import { createSiteFinder } from '../../shared/sources.js';
import { normalize, squish } from '../../shared/text.js';
import { daysBetween, parseRelativeDate } from '../normalize/date.js';
import { parseSalaryText } from '../normalize/salary.js';

const ORIGIN = 'https://serpapi.com';
const OPTIONS = { robots: false, label: 'API SerpApi' };

/** Số trang kết quả đọc cho mỗi loại từ khoá. Mỗi trang tốn một lượt và có nhiều nhất 10 tin. */
const MAX_PAGES = { main: 3, core: 2, related: 1 };
/** Trang có ít tin hơn mức này là trang cuối, hỏi tiếp chỉ tốn lượt. */
const FULL_PAGE = 7;

/** Các trang chỉ đăng lại tin của trang khác. */
const AGGREGATORS = /jooble|careerjet|jobrapido|talent\.com|jobstreet express|trabajo|learn4good|jora|recruit\.net|bebee|123job/i;

/**
 * Chọn link trong các nơi nhận hồ sơ mà Google liệt kê. Có trang quen thuộc, tức là có trong
 * config/sources.js, thì lấy hết các trang đó. Không có thì lấy nơi đầu tiên không phải trang đăng lại tin.
 */
function chooseLinks(job, siteOf) {
  const options = (job.apply_options ?? []).filter(({ link }) => URL.canParse(link)).map(({ title, link }) => ({ url: link, publisher: squish(title) }));
  const originals = options.filter(({ url, publisher }) => !AGGREGATORS.test(`${publisher} ${new URL(url).hostname}`));
  const familiar = new Map();
  for (const option of originals) {
    const site = siteOf(option.url);
    if (site && !familiar.has(site.id)) familiar.set(site.id, option);
  }
  if (familiar.size) return [...familiar.values()];
  return [originals[0] ?? options[0] ?? { url: job.share_link, publisher: squish(String(job.via ?? '').replace(/^(via|qua)\s+/i, '')) }];
}

export function parseJob(job, today, siteOf) {
  const [first, ...links] = chooseLinks(job, siteOf);
  const extras = job.detected_extensions ?? {};
  const title = squish(job.title);
  const company = squish(job.company_name);
  const location = squish(job.location);
  return {
    // Mã do Google cấp thay đổi theo từng lần tìm, nên tự tạo mã ổn định.
    id: createHash('sha1').update(normalize(`${title}|${company}|${location}`)).digest('hex').slice(0, 16),
    ...first,
    links,
    title,
    company,
    places: location ? [{ address: location }] : [],
    description: squish(job.description),
    remote: extras.work_from_home === true,
    salary: parseSalaryText(extras.salary),
    postedAt: parseRelativeDate(extras.posted_at, today),
    detailed: true,
  };
}

/** Chia đều số lượt còn lại cho các ngày còn lại của tháng. Lệnh xem tài khoản này không tốn lượt. */
async function shareQuota(ctx) {
  try {
    const account = await ctx.http.getJson(`${ORIGIN}/account.json?${new URLSearchParams({ api_key: ctx.apiKey })}`, OPTIONS);
    const left = account.total_searches_left;
    const days = Math.max(1, daysBetween(ctx.today, account.plan_renewal_date));
    if (left >= 0 && days <= 31) ctx.allow(left ? Math.max(1, Math.floor(left / days)) : 0);
  } catch {
    // Không xem được thì dùng số lượt ghi trong cấu hình.
  }
}

async function search(ctx, { keyword, location }, token) {
  ctx.spend();
  const params = new URLSearchParams({
    engine: 'google_jobs', q: `${keyword} ${location.name}`, gl: 'vn', hl: 'vi', ...(token ? { next_page_token: token } : {}), api_key: ctx.apiKey,
  });
  const result = await ctx.http.getJson(`${ORIGIN}/search.json?${params}`, OPTIONS);
  // Không có kết quả cũng được báo qua trường error, đó không phải là lỗi.
  if (result.error && !/hasn't returned any results/i.test(result.error)) throw new Error(`SerpApi: ${result.error}`);
  return { jobs: result.jobs_results ?? [], next: result.serpapi_pagination?.next_page_token };
}

export async function collect(ctx) {
  const siteOf = createSiteFinder(ctx.sources);
  await shareQuota(ctx);
  for (const query of ctx.placeQueries()) {
    let token;
    for (let page = 1; page <= MAX_PAGES[query.tier] && ctx.left() > 0; page += 1) {
      const result = await ctx.attempt(() => search(ctx, query, token));
      if (!result) break;
      query.found = (query.found ?? 0) + ctx.addWanted(result.jobs.map((job) => parseJob(job, ctx.today, siteOf)), query.location);
      token = result.next;
      if (!token || result.jobs.length < FULL_PAGE) break;
    }
  }
}
