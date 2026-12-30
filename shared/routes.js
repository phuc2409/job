import { daysOptions, defaultFilters, experienceOptions, salaryOptions, sortOptions } from './filters.js';
import { formatDate, vnToday } from './format.js';
import { listSources } from './sources.js';
import { joinVi } from './text.js';

/**
 * Địa chỉ của từng trang và cách ghi bộ lọc vào địa chỉ.
 *   /viec-lam/<mảng>/   /viec-lam/<mảng>/<địa điểm>/   /tai/<địa điểm>/   /thong-ke/   /da-luu/   /gioi-thieu/
 * Mọi địa chỉ ở đây tính từ gốc của trang, chưa gồm thư mục con khi đặt trên GitHub Pages.
 */

const SIMPLE_PAGES = { 'thong-ke': 'stats', 'da-luu': 'saved', 'gioi-thieu': 'about' };
const MAX_QUERY = 80;

const idsOf = (items) => items.map((item) => item.id);
const pick = (items, ids) => items.filter((item) => ids.includes(item.id));

export function parsePath(path, { categories, locations }) {
  const [first, second, third, ...rest] = path.split('/').filter(Boolean);
  if (!first) return { page: 'jobs', categories: [], locations: [] };
  if (!second && SIMPLE_PAGES[first]) return { page: SIMPLE_PAGES[first] };

  const isCategory = idsOf(categories).includes(second);
  const isLocation = (id) => idsOf(locations).includes(id);
  if (first === 'viec-lam' && isCategory && !rest.length && (!third || isLocation(third))) {
    return { page: 'jobs', categories: [second], locations: third ? [third] : [] };
  }
  if (first === 'tai' && isLocation(second) && !third) return { page: 'jobs', categories: [], locations: [second] };
  return { page: 'not-found' };
}

/** Đọc bộ lọc từ địa chỉ. Giá trị lạ bị bỏ qua, nên link cũ hoặc gõ sai không làm hỏng trang. */
export function readFilters(url, config) {
  const [path, query = ''] = url.split('?');
  const route = parsePath(path, config);
  const params = new URLSearchParams(query);
  const list = (name, allowed) => (params.get(name) ?? '').split(',').filter((value) => allowed.includes(value));
  const one = (name, options, fallback) =>
    options.find((option) => String(option.value) === params.get(name))?.value ?? fallback;

  return {
    q: (params.get('q') ?? '').slice(0, MAX_QUERY),
    categories: route.categories?.length ? route.categories : list('mang', idsOf(config.categories)),
    locations: route.locations?.length ? route.locations : list('noi', idsOf(config.locations)),
    related: params.get('lien-quan') === '1',
    remote: params.get('tu-xa') === '1',
    salary: one('luong', salaryOptions, defaultFilters.salary),
    experience: list('kn', experienceOptions.map((option) => option.value)),
    days: one('ngay', daysOptions, defaultFilters.days),
    sources: list('nguon', idsOf(listSources(config.sources))),
    sort: one('xep', sortOptions, defaultFilters.sort),
  };
}

/** Chọn đủ mọi mục cũng giống như không chọn mục nào, nên quy về một địa chỉ duy nhất. */
function tidyFilters(filters, config) {
  const trim = (selected, items) => (selected.length === items.length ? [] : idsOf(pick(items, selected)));
  return {
    ...filters,
    categories: trim(filters.categories, config.categories),
    locations: trim(filters.locations, config.locations),
  };
}

export function jobsUrl(input, config) {
  const filters = tidyFilters({ ...defaultFilters, ...input }, config);
  const { categories, locations } = filters;
  const params = new URLSearchParams();

  let path = '/';
  if (categories.length === 1 && locations.length <= 1) path = `/viec-lam/${[...categories, ...locations].join('/')}/`;
  else if (!categories.length && locations.length === 1) path = `/tai/${locations[0]}/`;
  else {
    if (categories.length) params.set('mang', categories.join(','));
    if (locations.length) params.set('noi', locations.join(','));
  }

  const q = filters.q.slice(0, MAX_QUERY);
  if (q.trim()) params.set('q', q);
  if (filters.related) params.set('lien-quan', '1');
  if (filters.remote) params.set('tu-xa', '1');
  if (filters.salary) params.set('luong', filters.salary);
  if (filters.experience.length) params.set('kn', filters.experience.join(','));
  if (filters.days) params.set('ngay', filters.days);
  if (filters.sources.length) params.set('nguon', filters.sources.join(','));
  if (filters.sort !== defaultFilters.sort) params.set('xep', filters.sort);

  const query = params.toString().replaceAll('%2C', ',');
  return query ? `${path}?${query}` : path;
}

/** Mọi trang cần dựng sẵn khi xuất bản. */
export function allPaths({ categories, locations }) {
  return [
    '/',
    ...categories.flatMap(({ id }) => [`/viec-lam/${id}/`, ...locations.map((location) => `/viec-lam/${id}/${location.id}/`)]),
    ...locations.map(({ id }) => `/tai/${id}/`),
    ...Object.keys(SIMPLE_PAGES).map((slug) => `/${slug}/`),
  ];
}

/** "Lập trình Android" → "lập trình Android" để đặt giữa câu. "Data Analyst" hay "Android" thì giữ nguyên. */
export function inSentence(name) {
  const [, second] = name.split(' ');
  const isPhrase = second && second[0] !== second[0].toUpperCase();
  return isPhrase ? name[0].toLowerCase() + name.slice(1) : name;
}

/** Tiêu đề lớn của trang danh sách việc, thay đổi theo mảng và địa điểm đang chọn. */
export function jobsHeading(filters, { categories, locations }) {
  const chosen = pick(categories, filters.categories);
  const places = pick(locations, filters.locations);
  let subject = 'mới nhất';
  if (chosen.length) subject = joinVi(chosen.map((category) => (chosen.length > 1 ? category.shortName : inSentence(category.name))));
  else if (categories.length <= 3) subject = joinVi(categories.map((category) => category.shortName));

  const shown = places.length ? places : locations;
  const where = shown.length <= 4 ? joinVi(shown.map((location) => location.name)) : `${shown.length} tỉnh, thành phố`;
  return `Việc làm ${subject} tại ${where}`;
}

/** Tiêu đề, mô tả cho trình duyệt và máy tìm kiếm. sources là các nguồn đang thật sự dùng. */
export function pageMeta(url, { config, sources = [], total = 0, generatedAt }) {
  const { site } = config;
  const route = parsePath(url.split('?')[0], config);
  const names = joinVi(config.categories.map((category) => category.shortName));

  if (route.page === 'jobs') {
    const heading = jobsHeading(route, config);
    const from = sources.length ? ` Tổng hợp từ ${joinVi(sources.map((source) => source.name))}.` : '';
    const count = total && generatedAt ? `${total} việc đang tuyển, cập nhật ${formatDate(vnToday(Date.parse(generatedAt)), { year: true })}.` : heading + '.';
    return {
      title: `${heading} | ${site.name}`,
      description: `${count}${from} Lọc theo lương, kinh nghiệm, ngày đăng và mở thẳng tin gốc.`,
      // Trang chưa có việc nào thì chưa đưa lên máy tìm kiếm, khi có việc sẽ tự đưa lên.
      noindex: total === 0 && url !== '/',
    };
  }
  const pages = {
    stats: {
      title: `Thống kê việc làm ${names} | ${site.name}`,
      description: `Số tin tuyển dụng theo tuần, mức lương và kỹ năng được nhắc nhiều nhất của việc làm ${names}.`,
    },
    saved: { title: `Việc đã lưu | ${site.name}`, description: 'Danh sách việc bạn đã lưu trên trình duyệt này.', noindex: true },
    about: {
      title: `Giới thiệu | ${site.name}`,
      description: `${site.name} lấy tin từ đâu, xếp loại và gộp tin trùng thế nào.`,
    },
    'not-found': { title: `Không tìm thấy trang | ${site.name}`, description: '', noindex: true },
  };
  return pages[route.page];
}
