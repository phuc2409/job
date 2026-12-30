import { daysBetween, vnToday } from './format.js';
import { listSources } from './sources.js';
import { joinVi, normalize } from './text.js';

/** Bộ lọc của trang danh sách việc. Mọi hàm ở đây chỉ tính toán, không đụng tới giao diện. */

export const defaultFilters = {
  q: '',
  categories: [],
  locations: [],
  related: false,
  remote: false,
  salary: '',
  experience: [],
  days: 0,
  sources: [],
  sort: 'newest',
};

/** 'any' là có ghi lương; số là mức tối thiểu tính bằng triệu đồng. */
export const salaryOptions = [
  { value: '', label: 'Tất cả' },
  { value: 'any', label: 'Có ghi lương' },
  { value: '10', label: 'Từ 10 triệu' },
  { value: '15', label: 'Từ 15 triệu' },
  { value: '20', label: 'Từ 20 triệu' },
  { value: '30', label: 'Từ 30 triệu' },
  { value: '50', label: 'Từ 50 triệu' },
];

export const experienceOptions = [
  { value: '0', label: 'Dưới 1 năm', test: (min) => min < 1 },
  { value: '1-2', label: '1 – 2 năm', test: (min) => min >= 1 && min < 3 },
  { value: '3-4', label: '3 – 4 năm', test: (min) => min >= 3 && min < 5 },
  { value: '5', label: 'Từ 5 năm', test: (min) => min >= 5 },
  { value: 'none', label: 'Không ghi rõ', test: () => false },
];

export const daysOptions = [
  { value: 0, label: 'Tất cả' },
  { value: 1, label: 'Hôm nay và hôm qua' },
  { value: 3, label: '3 ngày qua' },
  { value: 7, label: '7 ngày qua' },
  { value: 14, label: '14 ngày qua' },
  { value: 30, label: '30 ngày qua' },
];

export const sortOptions = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'salary', label: 'Lương cao nhất' },
  { value: 'deadline', label: 'Sắp hết hạn' },
];

export const postedOn = (job) => job.postedAt ?? vnToday(Date.parse(job.firstSeenAt));

const searchTexts = new WeakMap();

/** Chữ dùng để tìm kiếm, tính một lần cho mỗi tin vì mỗi lần lọc phải dò lại nhiều lượt. */
function searchText(job, config) {
  if (searchTexts.has(job)) return searchTexts.get(job);
  const names = (list, ids) => list.filter((item) => ids.includes(item.id)).map((item) => item.name);
  const text = ` ${normalize(
    [
      job.title,
      job.company,
      ...job.places,
      ...job.skills,
      ...names(config.categories, job.categories.map((category) => category.id)),
      ...names(config.locations, job.locations),
      job.remote ? 'làm từ xa remote' : '',
    ].join(' '),
  )}`;
  searchTexts.set(job, text);
  return text;
}

/** Mỗi điều kiện là một hàm riêng, để có thể đếm lại kết quả khi bỏ đúng một điều kiện. */
function buildTests(filters, { config, today }) {
  const words = normalize(filters.q).split(' ').filter(Boolean);
  const wantedCategories = filters.categories.length ? filters.categories : config.categories.map((item) => item.id);
  const wantedLocations = filters.locations.length ? filters.locations : config.locations.map((item) => item.id);

  return {
    // Khớp đầu từ: gõ "kot" ra "Kotlin", nhưng gõ "ui" không ra "suit".
    q: (job) => {
      if (!words.length) return true;
      const text = searchText(job, config);
      return words.every((word) => text.includes(` ${word}`));
    },
    match: (job) =>
      job.categories.some(
        (category) => wantedCategories.includes(category.id) && (category.match === 'core' || filters.related),
      ),
    place: (job) => job.locations.some((id) => wantedLocations.includes(id)) || (filters.remote && job.remote),
    salary: (job) => {
      if (!filters.salary) return true;
      if (!job.salary) return false;
      if (filters.salary === 'any') return true;
      return (job.salary.maxVnd ?? job.salary.minVnd) >= Number(filters.salary) * 1_000_000;
    },
    experience: (job) => {
      if (!filters.experience.length) return true;
      if (!job.experience) return filters.experience.includes('none');
      return experienceOptions.some((option) => filters.experience.includes(option.value) && option.test(job.experience.min));
    },
    days: (job) => !filters.days || daysBetween(postedOn(job), today) <= filters.days,
    sources: (job) => !filters.sources.length || job.links.some((link) => filters.sources.includes(link.source)),
  };
}

const compare = {
  newest: () => 0,
  salary: (a, b) => (b.salary?.maxVnd ?? b.salary?.minVnd ?? -1) - (a.salary?.maxVnd ?? a.salary?.minVnd ?? -1),
  deadline: (a, b) => (a.expiresAt ?? '9999').localeCompare(b.expiresAt ?? '9999'),
};

export function applyFilters(jobs, filters, context) {
  const tests = Object.values(buildTests(filters, context));
  const found = jobs.filter((job) => tests.every((test) => test(job)));
  // jobs vốn đã xếp theo mới nhất, và sort giữ nguyên thứ tự khi bằng nhau.
  return filters.sort === 'newest' ? found : found.sort(compare[filters.sort]);
}

/** Số kết quả nếu áp dụng thay đổi này lên bộ lọc hiện tại. */
export function countWith(jobs, filters, change, context) {
  return applyFilters(jobs, { ...filters, ...change, sort: 'newest' }, context).length;
}

/** Kết quả lọc kèm số lượng của từng lựa chọn, đủ để vẽ cả trang danh sách việc. */
export function buildView(jobs, filters, context) {
  const { categories, locations, sources } = context.config;
  const found = applyFilters(jobs, filters, context);
  const count = (change) => countWith(jobs, filters, change, context);
  const each = (values, toChange) => Object.fromEntries(values.map((value) => [value, count(toChange(value))]));
  const ids = (items) => items.map((item) => item.id);

  return {
    jobs: found,
    total: found.length,
    counts: {
      categories: each(ids(categories), (id) => ({ categories: [id] })),
      locations: each(ids(locations), (id) => ({ locations: [id] })),
      experience: each(experienceOptions.map((option) => option.value), (value) => ({ experience: [value] })),
      sources: each(ids(listSources(sources).filter((source) => source.enabled)), (id) => ({ sources: [id] })),
      // Số tin có thêm khi bật công tắc, tính từ lúc công tắc đang tắt.
      related: count({ related: true }) - count({ related: false }),
      remote: count({ remote: true }) - count({ remote: false }),
    },
  };
}

const AGE_GROUPS = [
  { label: 'Hôm nay', until: 0 },
  { label: 'Hôm qua', until: 1 },
  { label: '7 ngày qua', until: 7 },
  { label: '30 ngày qua', until: 30 },
  { label: 'Cũ hơn', until: Infinity },
];

/** Chia danh sách đã xếp theo mới nhất thành từng nhóm thời gian. */
export function groupByAge(jobs, today) {
  return AGE_GROUPS.map(({ label, until }, index) => {
    const from = index ? AGE_GROUPS[index - 1].until : -Infinity;
    return {
      label,
      jobs: jobs.filter((job) => {
        const age = daysBetween(postedOn(job), today);
        return age > from && age <= until;
      }),
    };
  }).filter((group) => group.jobs.length);
}

/** Số điều kiện phụ đang bật, không tính từ khoá, mảng, địa điểm và cách sắp xếp. */
export function countActive(filters) {
  return (
    Number(filters.related) +
    Number(filters.remote) +
    Number(Boolean(filters.salary)) +
    Number(filters.experience.length > 0) +
    Number(filters.days > 0) +
    Number(filters.sources.length > 0)
  );
}

/** Gợi ý nới bộ lọc khi không có kết quả, chỉ gồm những cách thật sự ra tin. */
export function suggestChanges(jobs, filters, context) {
  const { locations } = context.config;
  const changes = [];
  const propose = (id, label, change) => {
    const count = countWith(jobs, filters, change, context);
    if (count > 0) changes.push({ id, label, change, count });
  };

  const extra = [
    filters.salary && 'lương', filters.experience.length && 'kinh nghiệm', filters.days && 'ngày đăng', filters.sources.length && 'nguồn tin',
  ].filter(Boolean);
  if (extra.length) propose('clear', `Bỏ điều kiện ${joinVi(extra)}`, { salary: '', experience: [], days: 0, sources: [] });
  if (!filters.related) propose('related', 'Hiện cả việc liên quan', { related: true });
  if (!filters.remote) propose('remote', 'Hiện cả việc làm từ xa', { remote: true });
  if (filters.locations.length) {
    for (const location of locations) {
      if (!filters.locations.includes(location.id)) propose(`at-${location.id}`, `Xem tại ${location.name}`, { locations: [location.id] });
    }
  }
  if (filters.q) propose('q', `Bỏ từ khoá “${filters.q}”`, { q: '' });
  if (!changes.length && !(filters.related && filters.remote)) {
    propose('widest', 'Hiện việc liên quan và làm từ xa ở mọi nơi', {
      ...defaultFilters, categories: filters.categories, related: true, remote: true,
    });
  }
  return changes;
}
