import { addDays, daysBetween, vnDate, weekStart } from './normalize/date.js';

/** Các khoảng lương tính bằng triệu đồng mỗi tháng. to là null khi không có giới hạn trên. */
const SALARY_BANDS = [[0, 10], [10, 15], [15, 20], [20, 30], [30, 45], [45, null]];
const WINDOW_DAYS = 90;
/** Ít hơn số tin này thì không tính lương giữa và không vẽ biểu đồ lương, vì dễ gây hiểu sai. */
const MIN_SAMPLE = 5;
const MAX_WEEKS = 26;

const postedOn = (job) => job.postedAt ?? vnDate(job.firstSeenAt);

function midpoint(salary) {
  const { minVnd: min, maxVnd: max } = salary;
  return (min !== null && max !== null ? (min + max) / 2 : (min ?? max)) / 1_000_000;
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function summarize(jobs, { matchOf, skillNames, locations, today, trackingSince }) {
  const core = jobs.filter((job) => matchOf(job) === 'core' && job.locations.length);
  const open = core.filter((job) => !job.closed);
  const recent = core.filter((job) => !job.closed || job.closedAt >= addDays(today, -WINDOW_DAYS));

  const firstWeek = [weekStart(trackingSince), addDays(weekStart(today), -7 * (MAX_WEEKS - 1))].sort().at(-1);
  const weekly = [];
  for (let week = firstWeek; week <= today; week = addDays(week, 7)) weekly.push({ week, count: 0 });
  for (const job of core) {
    const slot = weekly.find((item) => item.week === weekStart(postedOn(job)));
    if (slot) slot.count += 1;
  }

  const salaries = recent.filter((job) => job.salary).map((job) => midpoint(job.salary));
  const skills = skillNames
    .map((name) => ({ name, count: recent.filter((job) => job.skills.includes(name)).length }))
    .filter((skill) => skill.count > 0)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 10);

  return {
    open: open.length,
    newThisWeek: open.filter((job) => daysBetween(postedOn(job), today) < 7).length,
    withSalary: open.filter((job) => job.salary).length,
    weekly,
    salary: {
      total: recent.length,
      disclosed: salaries.length,
      median: salaries.length >= MIN_SAMPLE ? Math.round(median(salaries) * 10) / 10 : null,
      bands: SALARY_BANDS.map(([from, to]) => ({
        from,
        to,
        count: salaries.filter((value) => value >= from && (to === null || value < to)).length,
      })),
    },
    skills,
    skillsFrom: recent.filter((job) => job.skills.length).length,
    locations: Object.fromEntries(
      locations.map(({ id }) => {
        const here = jobs.filter((job) => !job.closed && job.locations.includes(id));
        const count = (match) => here.filter((job) => matchOf(job) === match).length;
        return [id, { core: count('core'), related: count('related') }];
      }),
    ),
  };
}

/** Thống kê cho từng mảng và cho tất cả (khoá "all"). jobs gồm cả tin đang mở và đã đóng. */
export function buildStats({ jobs, categories, locations, trackingSince, today, generatedAt }) {
  const shared = { locations, today, trackingSince };
  const skillsOf = (category) => (category.skills ?? []).map((skill) => skill.name ?? skill);
  const matchIn = (job, id) => job.categories.find((category) => category.id === id)?.match;
  const best = (job) => (job.categories.some((category) => category.match === 'core') ? 'core' : 'related');

  return {
    generatedAt,
    trackingSince,
    windowDays: WINDOW_DAYS,
    minSample: MIN_SAMPLE,
    groups: {
      all: summarize(jobs, {
        ...shared,
        matchOf: best,
        skillNames: [...new Set(categories.flatMap(skillsOf))],
      }),
      ...Object.fromEntries(
        categories.map((category) => [
          category.id,
          summarize(
            jobs.filter((job) => matchIn(job, category.id)),
            { ...shared, matchOf: (job) => matchIn(job, category.id), skillNames: skillsOf(category) },
          ),
        ]),
      ),
    },
  };
}
