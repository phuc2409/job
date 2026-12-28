import { squish } from '../../shared/text.js';
import { parseDate } from '../normalize/date.js';
import { cleanSalary, parseSalaryText } from '../normalize/salary.js';

const SEARCH_URL = 'https://ms.vietnamworks.com/job-search/v1.0/search';
const PAGE_SIZE = 50;
const FIELDS = [
  // Thiếu 'alias' thì jobUrl trả về rỗng.
  'jobId', 'jobTitle', 'jobUrl', 'alias', 'companyName', 'salaryMin', 'salaryMax', 'salaryCurrency', 'prettySalary',
  'isSalaryVisible', 'workingLocations', 'skills', 'approvedOn', 'expiredOn', 'yearsOfExperience',
];

export function parseJob(job) {
  const years = Number(job.yearsOfExperience);
  return {
    id: String(job.jobId ?? ''),
    url: job.jobUrl || (job.alias ? `https://www.vietnamworks.com/${job.alias}-${job.jobId}-jv` : ''),
    title: squish(job.jobTitle),
    company: squish(job.companyName),
    places: (job.workingLocations ?? []).map((place) => ({
      region: squish(place.cityNameVI || place.cityName),
      address: squish(place.address),
    })),
    salary: job.isSalaryVisible
      ? (parseSalaryText(job.prettySalary) ??
        cleanSalary({ min: job.salaryMin || null, max: job.salaryMax || null, currency: job.salaryCurrency || 'USD' }))
      : null,
    // -1 nghĩa là tin không ghi yêu cầu kinh nghiệm.
    experience: Number.isFinite(years) && years >= 0 ? { min: years, max: null } : null,
    skills: (job.skills ?? []).map((skill) => skill.skillName).filter(Boolean),
    postedAt: parseDate(job.approvedOn),
    expiresAt: parseDate(job.expiredOn),
    detailed: true,
  };
}

async function search(http, keyword, page) {
  const result = await http.postJson(SEARCH_URL, {
    userId: 0,
    query: keyword,
    filter: [],
    ranges: [],
    order: [],
    hitsPerPage: PAGE_SIZE,
    page,
    retrieveFields: FIELDS,
  });
  if (!Array.isArray(result?.data)) throw new Error('VietnamWorks trả về dữ liệu không đúng dạng');
  return result;
}

export async function collect(ctx) {
  const seen = new Set();
  for (const query of ctx.queries) {
    for (let page = 0; page < 2; page += 1) {
      const result = await ctx.attempt(() => search(ctx.http, query.keyword, page));
      if (!result) break;
      for (const raw of result.data) {
        const job = parseJob(raw);
        if (seen.has(job.id)) continue;
        seen.add(job.id);
        ctx.stats.scanned += 1;
        if (ctx.isWanted(job)) ctx.add(job);
      }
      if ((page + 1) * PAGE_SIZE >= (result.meta?.nbHits ?? 0)) break;
    }
  }
}
