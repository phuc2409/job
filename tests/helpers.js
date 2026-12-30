export const NOW = Date.parse('2026-12-28T05:00:00Z');
export const TODAY = '2026-12-28';

const web = (id, name) => ({ id, name, homepage: `https://www.${id}.vn`, via: 'web', enabled: true });

/**
 * Cấu hình riêng của các bài thử, cố ý không lấy từ config/. Nhờ vậy bạn thêm mảng, tắt nguồn hay đổi tỉ
 * giá thì bài thử vẫn đúng. Chỉ classify.test.js và location.test.js kiểm tra quy tắc thật trong config/.
 */
export const config = {
  site: { name: 'Bến Việc', tagline: 'Việc làm mới nhất', url: '', usdToVnd: 26000, pageSize: 20 },
  collecting: {
    delayMs: 0,
    maxDetailsPerSource: 45,
    refreshDetailAfterDays: 7,
    closeAfterMissingDays: 4,
    closeAfterDays: 60,
    keepClosedDays: 180,
    runsPerDay: 4,
  },
  categories: [
    {
      id: 'android',
      name: 'Lập trình Android',
      shortName: 'Android',
      icon: 'smartphone',
      keywords: { core: ['android', 'kotlin'], related: ['mobile developer', 'flutter', 'ios'] },
      titles: { core: ['android', 'kotlin'], related: ['mobile', 'flutter', 'ios'], exclude: ['designer'] },
      skills: ['Kotlin', 'Java', 'Flutter'],
    },
    {
      id: 'ui-ux',
      name: 'Thiết kế UI/UX',
      shortName: 'UI/UX',
      icon: 'pen-tool',
      keywords: { core: ['ui ux', 'ux designer'], related: ['web designer', 'graphic designer'] },
      titles: { core: ['ui', 'ux'], related: ['web designer', 'graphic designer'] },
      skills: ['Figma', 'Photoshop'],
    },
  ],
  locations: [
    { id: 'ha-noi', name: 'Hà Nội', aliases: ['hanoi', 'hn'], areas: ['Cầu Giấy'] },
    { id: 'hai-duong', name: 'Hải Dương', within: 'hai-phong', areas: ['Kẻ Sặt'] },
    { id: 'hai-phong', name: 'Hải Phòng', aliases: ['haiphong'], areas: ['Hồng Bàng'] },
  ],
  sources: [
    web('careerlink', 'CareerLink'),
    web('vietnamworks', 'VietnamWorks'),
    web('careerviet', 'CareerViet'),
    web('saramin', 'Saramin'),
    { ...web('jooble', 'Jooble'), via: 'api', env: 'JOOBLE_API_KEY', requestsPerDay: 96 },
    {
      ...web('google-jobs', 'Google Jobs'), via: 'api', env: 'SERPAPI_KEY', requestsPerDay: 8, oncePerDay: true, closeAfterMissingDays: 16,
      sites: [
        { id: 'topcv', name: 'TopCV', homepage: 'https://www.topcv.vn', enabled: true },
        { id: 'indeed', name: 'Indeed', homepage: 'https://vn.indeed.com', enabled: true },
      ],
    },
  ],
  quickLinks: [{ id: 'thu', name: 'Thử', url: ({ keyword }) => `https://a.vn/tim?q=${keyword}` }],
};

let counter = 0;

/** Một tin trong kho, chỉ cần khai báo phần muốn khác. */
export function record(overrides = {}) {
  counter += 1;
  const source = overrides.source ?? 'careerlink';
  return {
    key: `${source}:${counter}`,
    source,
    url: `https://a.vn/${counter}`,
    title: 'Android Developer',
    company: `Công ty Số ${counter}`,
    places: [{ ward: '', region: 'Hà Nội', address: '' }],
    remote: false,
    salary: null,
    experience: null,
    postedAt: '2026-12-26',
    expiresAt: '2027-01-20',
    skills: [],
    detailedAt: '2026-12-28T00:00:00.000Z',
    firstSeenAt: '2026-12-28T00:00:00.000Z',
    lastSeenAt: '2026-12-28T00:00:00.000Z',
    ...overrides,
  };
}

export const storeWith = (records, extra = {}) => ({
  schema: 1, trackingSince: TODAY, updatedAt: '2026-12-28T00:00:00.000Z', sources: {}, records, ...extra,
});

export const only = (...ids) => ({ ...config, sources: config.sources.filter((source) => ids.includes(source.id)) });
