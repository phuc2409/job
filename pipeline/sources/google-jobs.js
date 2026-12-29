import { createHash } from 'node:crypto';
import { normalize, squish } from '../../shared/text.js';
import { parseRelativeDate } from '../normalize/date.js';
import { parseSalaryText } from '../normalize/salary.js';

const ENDPOINT = 'https://serpapi.com/search.json';

/** Bỏ các trang chỉ đăng lại tin, ưu tiên nơi đăng gốc. */
const AGGREGATORS = /jooble|careerjet|jobrapido|talent\.com|jobstreet express|trabajo|learn4good|jora|recruit\.net|bebee|123job/i;

export function parseJob(job, today) {
  const options = job.apply_options ?? [];
  const best = options.find((option) => !AGGREGATORS.test(`${option.title} ${option.link}`)) ?? options[0];
  const extras = job.detected_extensions ?? {};
  const title = squish(job.title);
  const company = squish(job.company_name);
  const location = squish(job.location);
  return {
    // Mã do Google cấp thay đổi theo từng lần tìm, nên tự tạo mã ổn định.
    id: createHash('sha1').update(normalize(`${title}|${company}|${location}`)).digest('hex').slice(0, 16),
    url: best?.link ?? job.share_link,
    title,
    company,
    places: location ? [{ address: location }] : [],
    description: squish(job.description),
    remote: extras.work_from_home === true,
    salary: parseSalaryText(extras.salary),
    postedAt: parseRelativeDate(extras.posted_at, today),
    publisher: squish(best?.title ?? String(job.via ?? '').replace(/^(via|qua)\s+/i, '')),
    detailed: true,
  };
}

async function search(ctx, { keyword, location }) {
  ctx.spend();
  const params = new URLSearchParams({ engine: 'google_jobs', q: `${keyword} ${location.name}`, gl: 'vn', hl: 'vi', api_key: ctx.apiKey });
  const result = await ctx.http.getJson(`${ENDPOINT}?${params}`, { robots: false, label: 'API SerpApi' });
  // Không có kết quả cũng được báo qua trường error, đó không phải là lỗi.
  if (result.error && !/hasn't returned any results/i.test(result.error)) throw new Error(`SerpApi: ${result.error}`);
  return result;
}

export async function collect(ctx) {
  for (const query of ctx.placeQueries()) {
    const result = await ctx.attempt(() => search(ctx, query));
    for (const raw of result?.jobs_results ?? []) {
      const job = parseJob(raw, ctx.today);
      ctx.stats.scanned += 1;
      if (ctx.isWanted(job)) ctx.add(job);
    }
  }
}
