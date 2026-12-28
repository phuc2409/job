import { createHash } from 'node:crypto';
import { squish } from '../../shared/text.js';
import { htmlToText } from '../html.js';
import { parseDate } from '../normalize/date.js';
import { parseSalaryText } from '../normalize/salary.js';

const ENDPOINT = 'https://jooble.org/api/';
// Mỗi lượt gọi đều tính vào hạn mức, nên xin nhiều tin nhất có thể trong một lượt.
const PER_PAGE = 50;

export function parseJob(job) {
  const title = squish(htmlToText(job.title));
  const id = String(job.id ?? '') || createHash('sha1').update(`${job.link}`).digest('hex').slice(0, 16);
  return {
    id,
    url: job.link,
    title,
    company: squish(job.company),
    places: job.location ? [{ address: squish(job.location) }] : [],
    description: htmlToText(job.snippet),
    salary: parseSalaryText(job.salary),
    postedAt: parseDate(job.updated),
    publisher: squish(job.source).replace(/^www\./, ''),
    detailed: true,
  };
}

export async function collect(ctx) {
  for (const query of ctx.placeQueries()) {
    const result = await ctx.attempt(() => {
      ctx.spend();
      return ctx.http.postJson(
        `${ENDPOINT}${encodeURIComponent(ctx.apiKey)}`,
        { keywords: query.keyword, location: query.location.name, page: '1', ResultOnPage: PER_PAGE },
        { robots: false, label: 'API Jooble' },
      );
    });
    for (const raw of result?.jobs ?? []) {
      const job = parseJob(raw);
      ctx.stats.scanned += 1;
      if (ctx.isWanted(job)) ctx.add(job);
    }
  }
}
