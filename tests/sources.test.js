import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createClassifier } from '../pipeline/classify.js';
import { BlockedError, HttpError } from '../pipeline/http.js';
import { htmlToText } from '../pipeline/html.js';
import { readJobPosting } from '../pipeline/job-posting.js';
import { safeUrl, toRecord } from '../pipeline/record.js';
import { buildPublicData } from '../pipeline/publish.js';
import { collectAll } from '../pipeline/run.js';
import { isOrganization, parseFeed as job123Feed } from '../pipeline/sources/123job.js';
import { parseList as careerlinkList } from '../pipeline/sources/careerlink.js';
import { parseList as careervietList } from '../pipeline/sources/careerviet.js';
import { parseJob as googleJob } from '../pipeline/sources/google-jobs.js';
import { parseJob as himalayaJob } from '../pipeline/sources/himalayas.js';
import { parseJob as joobleJob } from '../pipeline/sources/jooble.js';
import { parseList as saraminList } from '../pipeline/sources/saramin.js';
import { parseJob as vnwJob } from '../pipeline/sources/vietnamworks.js';
import { createWebSource } from '../pipeline/sources/web.js';
import { createSiteFinder } from '../shared/sources.js';
import { config, NOW, only, record, storeWith, TODAY } from './helpers.js';

const siteOf = createSiteFinder(config.sources);

// Các đoạn HTML dưới đây giữ nguyên cấu trúc của trang thật, còn nội dung là ví dụ.

test('CareerLink: đọc trang kết quả', () => {
  const [job] = careerlinkList(`<ul><li class="x__card" data-job-id="371" data-testid="job-result-row">
    <a data-testid="job-row-new-tab" href="/tim-viec-lam/ui-ux/371" title="Mở trong tab mới"></a>
    <a title="UI/UX Designer &amp; More" data-split-view-job="371" href="/tim-viec-lam/ui-ux/371?source=site"><h2>UI/UX</h2></a>
    <a href="/viec-lam-cua/cong-ty-a/1">Công ty A</a>
    <ul><li class="JobIndex-module__abc__salary">23 - 28 triệu</li>
    <li><span data-testid="job-row-wards">Kẻ Sặt<!-- -->, </span><a href="/tim-viec-lam-tai/hai-phong/HP">Hải Phòng</a></li>
    <li>2 - 5 năm kinh nghiệm</li></ul></li></ul>`);
  assert.deepEqual(job, {
    id: '371',
    url: 'https://www.careerlink.vn/tim-viec-lam/ui-ux/371',
    title: 'UI/UX Designer & More',
    company: 'Công ty A',
    places: [{ ward: 'Kẻ Sặt', region: 'Hải Phòng' }],
    salary: { min: 23e6, max: 28e6, currency: 'VND' },
    experience: { min: 2, max: 5 },
  });
});

test('CareerViet: đọc trang kết quả', () => {
  const [job] = careervietList(`<div class="job-item"><h2><a class="job_link" data-id="35C8" title="Mobile Developer" href="/vi/tim-viec-lam/mobile.35C8.html">Mobile Developer</a></h2>
    <a class="company-name" href="/x">Công ty B</a><div class="job_link"><div class="salary"><p>20 Tr - 30 Tr VND</p></div>
    <div class="location"><ul><li>Hà Nội</li><li>Hải Phòng</li></ul></div><div class="time"><time dateTime="2026-12-23">23-12-2026</time></div></div></div>`);
  assert.equal(job.url, 'https://careerviet.vn/vi/tim-viec-lam/mobile.35C8.html');
  assert.deepEqual(job.places, [{ region: 'Hà Nội' }, { region: 'Hải Phòng' }]);
  assert.deepEqual(job.salary, { min: 20e6, max: 30e6, currency: 'VND' });
  assert.equal(job.postedAt, '2026-12-23');
});

test('Saramin: đọc cả tin nổi bật và tin trong danh sách', () => {
  const jobs = saraminList(`<div><a href="/viec-lam/tester-20261222-00016"><h3 data-truncate-tip="App Tester">App Tester</h3><p>CÔNG TY C</p>
    <span><img src="/_next/image?url=%2Flocation-icon.png"><span>Hồ Chí Minh</span></span></a></div>
    <ul><li><a data-an-target="COMPANY" href="/cong-ty/d">CÔNG TY D</a><a data-an-target="BODY" data-truncate-tip="Graphic Designer" href="/viec-lam/designer-20261214-00129">Graphic…</a>
    <ul><li><img src="/x?url=location-icon.png"><span>Hà Nội</span></li><li><span>Từ 2 năm kinh nghiệm</span></li></ul></li></ul>
    <a href="/viec-lam/dia-diem">Theo khu vực</a>`);
  assert.deepEqual(jobs.map((job) => [job.id, job.title, job.company, job.places[0].region]), [
    ['20261222-00016', 'App Tester', 'CÔNG TY C', 'Hồ Chí Minh'],
    ['20261214-00129', 'Graphic Designer', 'CÔNG TY D', 'Hà Nội'],
  ]);
  assert.deepEqual(jobs[1].experience, { min: 2, max: null });
});

test('VietnamWorks: đọc dữ liệu tìm kiếm, kể cả khi thiếu jobUrl', () => {
  const raw = {
    jobId: 21, jobTitle: 'UI/UX Designer', jobUrl: '', alias: 'ui-ux-designer-179', companyName: 'Công ty E', isSalaryVisible: true,
    prettySalary: '$ 700-1,200 /tháng', yearsOfExperience: -1, approvedOn: '2026-12-14T10:30:28+07:00', expiredOn: '2027-01-13T23:59:59+07:00',
    skills: [{ skillName: 'Figma' }], workingLocations: [{ cityNameVI: 'Hải Phòng', address: 'KCN Tân Trường' }],
  };
  const job = vnwJob(raw);
  assert.equal(job.url, 'https://www.vietnamworks.com/ui-ux-designer-179-21-jv');
  assert.deepEqual(job.salary, { min: 700, max: 1200, currency: 'USD' });
  assert.equal(job.experience, null);
  assert.equal(job.expiresAt, '2027-01-13');
  assert.equal(vnwJob({ ...raw, isSalaryVisible: false }).salary, null);
});

const item123 = ({ id, title = 'Android Developer', company = 'Công Ty A', places = ['Hà-Nội'], time = NOW, about = '' }) => {
  const link = (path) => `&amp;lt;a href=&amp;#039;https://123job.vn/việc-làm-${path}&amp;#039;&amp;gt;xem&amp;lt;/a&amp;gt; &amp;amp;nbsp;`;
  return `<item><title>${title} - ${company}</title><link>https://123job.vn/viec-lamhong-${id}</link><source>${company}</source>
    <guid isPermaLink="false">https://123job.vn:jobs:${id}</guid><pubDate>${new Date(time).toUTCString()}</pubDate>
    <description>Dùng Figma mỗi ngày... xem thêm ${about && link(about)}${places.map((place) => link(`tại-${place}`)).join('')}</description></item>`;
};
const feed123 = (items) => `<?xml version="1.0" encoding="UTF-8" ?><rss version="2.0"><channel><title>Việc làm</title>${items.map(item123).join('')}</channel></rss>`;

test('123job: đọc kênh RSS, dựng lại link và nơi làm việc', () => {
  const [first, person, linked] = job123Feed(feed123([
    { id: 'g9d1Qy6brk', title: 'UI/UX Designer (Mobile &amp; Web)', company: 'Công Ty Tnhh A&amp;B', places: ['Hà-Nội', 'Quận-Ba-Đình,Hà-Nội', 'Hồ-Chí-Minh'] },
    { id: 'x1', title: 'Nhân Viên Thiết Kế Đồ Họa', company: 'Nguyễn Huyền' },
    { id: 'x2', company: 'Shinhan Ds', about: 'shinhan-ds' },
  ]));
  assert.deepEqual(first, {
    id: 'g9d1Qy6brk',
    // Đúng như link thật: 123job bỏ hẳn dấu "/" chứ không đổi thành gạch ngang.
    url: 'https://123job.vn/viec-lam/uiux-designer-mobile-web-g9d1Qy6brk',
    title: 'UI/UX Designer (Mobile & Web)',
    company: 'Công Ty TNHH A&B',
    places: [{ ward: 'Quận Ba Đình', region: 'Hà Nội' }, { ward: '', region: 'Hồ Chí Minh' }],
    description: 'Dùng Figma mỗi ngày... ',
    postedAt: TODAY,
    time: NOW,
    trusted: true,
  });
  assert.equal(person.url, 'https://123job.vn/viec-lam/nhan-vien-thiet-ke-do-hoa-x1');
  assert.deepEqual([person.trusted, linked.trusted], [false, true], 'không rõ là tổ chức thì phải có link trang công ty');
  assert.deepEqual(job123Feed(''), []);
});

test('123job: chỉ nhận tin đứng tên tổ chức', () => {
  for (const name of ['Công Ty Cổ Phần Techlead', 'Geleximco Group', 'Hệ Thống Giáo Dục Edufit', 'Ngân Hàng TMCP Sài Gòn', 'Vpbank']) assert.ok(isOrganization(name), name);
  for (const name of ['Nguyễn Huyền', 'Trương Văn Trường', 'Tuyển Dụng News', 'Designer', 'Nhà Tuyển Dụng', '']) assert.ok(!isOrganization(name), name);
});

test('123job: kênh chung đã gom hết tin mới thì thôi, chưa hết mới hỏi theo từng từ khoá', async () => {
  const HOUR = 3_600_000;
  const crowd = (oldest, place) => Array.from({ length: 100 }, (_, index) => ({ id: `${place}${index}`, title: 'Kế toán', places: [place], time: NOW - (oldest * HOUR * index) / 99 }));
  const run = async (lastOkAt) => {
    const asked = [];
    const { store, report } = await collectAll({
      config: { ...config, categories: [config.categories[0]], sources: [{ id: '123job', name: '123job', via: 'web', enabled: true }] },
      store: storeWith([], { sources: { '123job': { status: 'ok', lastOkAt } } }), state: {}, now: NOW,
      http: {
        async getText(url) {
          const query = new URL(url).searchParams.get('q').replace('việc-làm-', '');
          asked.push(query);
          if (query === 'tại-Hà-Nội') return feed123([...crowd(3, 'Hà-Nội')]);
          if (query === 'tại-Hải-Phòng') return feed123([...crowd(27, 'Hải-Phòng')]);
          if (query === 'tại-Hải-Dương') return feed123([{ id: 'hd', places: ['Hải-Dương'] }]);
          if (query === 'android-tại-Hà-Nội') return feed123([{ id: 'hn' }, { id: 'rieng', company: 'Minh Ngoc' }]);
          throw new HttpError(404, url);
        },
      },
    });
    return { asked, keys: store.records.map((item) => item.key).sort(), status: report.results[0].status };
  };
  const words = ['android', 'kotlin', 'mobile-developer', 'flutter', 'ios'];
  const usual = await run(new Date(NOW - 4 * HOUR).toISOString());
  assert.deepEqual(usual.asked, ['tại-Hà-Nội', ...words.map((word) => `${word}-tại-Hà-Nội`), 'tại-Hải-Dương', 'tại-Hải-Phòng']);
  assert.deepEqual(usual.keys, ['123job:hd', '123job:hn']);
  assert.equal(usual.status, 'ok', 'từ khoá không có tin nào không phải là lỗi');
  // Lần đầu, hoặc sau khi nghỉ lâu, thì Hải Phòng cũng phải hỏi theo từ khoá.
  assert.equal((await run(null)).asked.length, 3 + 2 * words.length);
  assert.equal((await run(new Date(NOW - 40 * HOUR).toISOString())).asked.length, 3 + 2 * words.length);
});

const himalayan = (slug, extra = {}) => ({
  title: 'Android Developer', companyName: 'ELSA', guid: `https://himalayas.app/companies/elsa/jobs/${slug}`,
  applicationLink: `https://himalayas.app/companies/elsa/jobs/${slug}?utm_source=api`, description: '<p>Dùng <b>Kotlin</b></p>',
  minSalary: null, maxSalary: null, currency: null, salaryPeriod: 'annual', pubDate: NOW / 1000, expiryDate: NOW / 1000 + 30 * 86_400, ...extra,
});

test('Himalayas: đọc tin, giữ nguyên link ứng tuyển, lương quy về tháng', () => {
  const pay = (minSalary, maxSalary, currency, salaryPeriod) => himalayaJob(himalayan('a', { minSalary, maxSalary, currency, salaryPeriod })).salary;
  const job = himalayaJob(himalayan('android-developer'));
  assert.equal(job.id, 'elsa.android-developer');
  assert.equal(job.url, 'https://himalayas.app/companies/elsa/jobs/android-developer?utm_source=api');
  assert.equal(job.remote, true);
  assert.deepEqual([job.postedAt, job.expiresAt, job.salary], [TODAY, '2027-01-27', null]);
  assert.deepEqual(pay(48000, 60000, 'USD', 'annual'), { min: 4000, max: 5000, currency: 'USD' });
  assert.deepEqual(pay(1800, 2300, 'USD', 'monthly'), { min: 1800, max: 2300, currency: 'USD' });
  assert.equal(pay(1000, 1500, 'USD', 'annual'), null, 'chọn nhầm kỳ lương');
  assert.equal(pay(400, 500, 'USD', 'weekly'), null, 'không quy đổi được chắc chắn');
  assert.equal(pay(1000, 2000, 'GBP', 'monthly'), null);
});

test('Himalayas: hỏi bằng từ khoá tiếng Anh, đọc tới khi hết trang, tin hiện ở mục làm từ xa', async () => {
  const asked = [];
  const [android] = config.categories;
  const categories = [{ ...android, keywords: { core: ['android', 'kotlin', 'lập trình android'], related: ['flutter'] } }];
  const settings = { ...config, categories, sources: [{ id: 'himalayas', name: 'Himalayas', homepage: 'https://himalayas.app', via: 'web', enabled: true }] };
  const pages = { android: [['a', 'b'], ['b', 'c'], ['d'], ['e']], kotlin: [], flutter: [['f'], ['g']] };
  const { store, report } = await collectAll({
    config: settings, store: storeWith([]), state: {}, now: NOW,
    http: {
      async getJson(url) {
        const { searchParams } = new URL(url);
        const [q, page] = [searchParams.get('q'), Number(searchParams.get('page'))];
        asked.push(`${q} ${page}`);
        assert.deepEqual([searchParams.get('country'), searchParams.get('ai_training')], ['VN', 'hide']);
        return { jobs: (pages[q][page - 1] ?? []).map((slug) => himalayan(slug, slug === 'd' ? { title: 'Accountant' } : { companyName: slug })) };
      },
    },
  });
  assert.deepEqual(asked, ['android 1', 'android 2', 'android 3', 'kotlin 1', 'flutter 1']);
  assert.equal(report.results[0].status, 'ok');
  assert.deepEqual(store.records.map((item) => item.key).sort(), ['a', 'b', 'c', 'f'].map((slug) => `himalayas:elsa.${slug}`));
  const { jobs } = buildPublicData({ config: settings, store, now: NOW }).jobs;
  assert.ok(jobs.every((job) => job.remote && !job.locations.length && job.links[0].source === 'himalayas'));
});

test('Jooble và Google Jobs: đọc kết quả API', () => {
  const jooble = joobleJob({
    id: 123, title: '<b>Android</b> Developer', location: 'Hải Phòng', snippet: 'Kotlin &amp; <b>Compose</b>', salary: '15 - 20 triệu',
    source: 'www.topcv.vn', link: 'https://vn.jooble.org/desc/123', company: 'Công ty F', updated: '2026-12-20T00:00:00.0000000',
  });
  assert.equal(jooble.title, 'Android Developer');
  assert.equal(jooble.description, 'Kotlin & Compose');
  assert.equal(jooble.publisher, 'topcv.vn');

  const google = googleJob({
    title: 'Android Developer', company_name: 'Công ty F', location: 'Hải Phòng', via: 'qua TopCV', share_link: 'https://google.com/x',
    detected_extensions: { posted_at: '3 ngày trước', salary: '15 Tr–20 Tr ₫ một tháng', work_from_home: true },
    apply_options: [{ title: 'Jooble', link: 'https://vn.jooble.org/1' }, { title: 'TopCV', link: 'https://www.topcv.vn/1' }],
  }, '2026-12-28', siteOf);
  assert.equal(google.url, 'https://www.topcv.vn/1');
  assert.equal(google.publisher, 'TopCV');
  assert.equal(google.postedAt, '2026-12-25');
  assert.equal(google.remote, true);
});

test('Google Jobs: giữ link của mọi trang quen thuộc, không có thì lấy nơi đăng gốc', () => {
  const linksOf = (...options) => {
    const { url, publisher, links } = googleJob({
      title: 'Android Developer', company_name: 'A', location: 'Hà Nội', via: 'qua Google', share_link: 'https://google.com/x',
      apply_options: options.map(([title, link]) => ({ title, link })),
    }, TODAY, siteOf);
    return [{ url, publisher }, ...links].map((link) => link.publisher);
  };
  const [indeed, topcv, other, repost] = [
    ['Indeed', 'https://vn.indeed.com/viewjob?jk=1'], ['TopCV', 'https://www.topcv.vn/1'], ['Tuyển dụng ABC', 'https://abc.vn/viec/1'], ['BeBee', 'https://bebee.com/1'],
  ];
  assert.deepEqual(linksOf(repost, other, indeed, topcv, indeed), ['Indeed', 'TopCV']);
  assert.deepEqual(linksOf(repost, other), ['Tuyển dụng ABC']);
  assert.deepEqual(linksOf(repost), ['BeBee']);
  assert.deepEqual(linksOf(['Hỏng', 'không phải link']), ['Google']);
});

/** Chạy nguồn Google Jobs thật với SerpApi giả. answers là { 'câu hỏi': [số tin ở từng trang kết quả] }. */
async function runGoogle({ answers = {}, account, state = {}, now = NOW }) {
  const asked = [];
  const http = {
    async getJson(url) {
      const { pathname, searchParams } = new URL(url);
      if (pathname === '/account.json') {
        if (!account) throw new HttpError(500, 'API SerpApi');
        return account;
      }
      const page = Number(searchParams.get('next_page_token') ?? 0);
      const query = searchParams.get('q');
      asked.push(page ? `${query}, trang ${page + 1}` : query);
      const count = answers[query]?.[page];
      if (!count) return { error: "Google hasn't returned any results for this query." };
      return {
        jobs_results: Array.from({ length: count }, (_, index) => ({
          title: 'Android Developer', company_name: `${query} ${page} ${index}`,
          // Hỏi việc ở Hải Dương thì Google hay trả về việc ở Hà Nội.
          location: query.includes('Hải Phòng') ? 'Hải Phòng' : 'Hà Nội',
          apply_options: [{ title: 'TopCV', link: 'https://www.topcv.vn/1' }],
        })),
        serpapi_pagination: { next_page_token: String(page + 1) },
      };
    },
  };
  const result = await collectAll({ config: only('google-jobs'), store: storeWith([]), state, env: { SERPAPI_KEY: 'x' }, http, now });
  return { asked, ...result, status: result.report.results[0].status };
}

test('Google Jobs: đọc sâu từ khoá chính, dừng ở trang ít tin, chia đều lượt còn lại trong tháng', async () => {
  const answers = { 'android Hà Nội': [10, 8, 9, 9], 'ui ux Hà Nội': [10, 3], 'android Hải Dương': [1], 'android Hải Phòng': [2] };
  const account = { total_searches_left: 21, plan_renewal_date: '2026-12-30' };
  const { asked, store, state, status } = await runGoogle({ answers, account });
  assert.deepEqual(asked, [
    'android Hà Nội', 'android Hà Nội, trang 2', 'android Hà Nội, trang 3', 'ui ux Hà Nội', 'ui ux Hà Nội, trang 2',
    'android Hải Dương', 'ui ux Hải Dương', 'android Hải Phòng', 'ui ux Hải Phòng', 'kotlin Hà Nội',
  ]);
  assert.equal(status, 'ok');
  assert.equal(store.records.length, 43);
  const { used, history } = state.quota['google-jobs'];
  assert.equal(used, 10);
  assert.deepEqual([history['android@ha-noi'].found, history['android@hai-duong'].found, history['android@hai-phong'].found], [27, 0, 2]);
});

test('Google Jobs: không xem được tài khoản thì dùng số lượt trong cấu hình, hết lượt thì bỏ qua', async () => {
  assert.equal((await runGoogle({})).asked.length, 8);
  const empty = await runGoogle({ account: { total_searches_left: 0, plan_renewal_date: '2027-01-20' } });
  assert.deepEqual([empty.asked.length, empty.status], [0, 'skipped']);
  assert.equal((await runGoogle({ account: { total_searches_left: 3, plan_renewal_date: '2027-01-20' } })).asked.length, 1);
});

test('Google Jobs: qua nhiều ngày thì câu nào cũng tới lượt, câu ra nhiều tin được hỏi nhiều nhất', async () => {
  const answers = { 'android Hà Nội': [10, 8, 4], 'ui ux Hà Nội': [10, 9, 6] };
  const times = {};
  let state = {};
  for (let day = 0; day < 28; day += 1) {
    const now = NOW + day * 86_400_000;
    const result = await runGoogle({ answers, state, now, account: { total_searches_left: 70, plan_renewal_date: new Date(now + 10 * 86_400_000).toISOString().slice(0, 10) } });
    assert.equal(result.asked.length, 7);
    state = result.state;
    for (const query of result.asked) times[query] = (times[query] ?? 0) + 1;
  }
  assert.ok(times['android Hà Nội'] >= 9, 'từ khoá chính ít nhất ba ngày một lần');
  assert.ok(times['android Hà Nội'] > times['android Hải Phòng']);
  assert.ok(times['android Hải Phòng'] >= 2 * times['flutter Hải Phòng'], 'cùng không ra tin thì từ khoá chính vẫn được hỏi nhiều hơn');
  assert.equal(Object.keys(times).filter((query) => !query.includes(', trang')).length, 27);
});

test('trang chi tiết: đọc JobPosting, bỏ qua thẻ hỏng', () => {
  const posting = {
    '@context': 'https://schema.org',
    '@graph': [{ '@type': 'WebPage' }, {
      '@type': 'JobPosting', title: 'Android &amp; iOS', description: '&lt;p&gt;Dùng Kotlin&lt;/p&gt;&lt;p&gt;Compose&lt;/p&gt;',
      datePosted: '2026-12-22T04:46:29.338Z', validThrough: '2027-01-21T04:46:29Z', hiringOrganization: { name: 'Công ty G' },
      experienceRequirements: { monthsOfExperience: 24 }, jobLocationType: 'TELECOMMUTE',
      jobLocation: [{ address: { addressLocality: 'Cầu Giấy', addressRegion: 'Hà Nội', streetAddress: '1 Duy Tân' } }],
    }],
  };
  const detail = readJobPosting(`<script type="application/ld+json">{"JobPosting": hỏng</script><script type="application/ld+json">${JSON.stringify(posting)}</script>`);
  assert.equal(detail.title, 'Android & iOS');
  assert.equal(detail.description, 'Dùng Kotlin . Compose .');
  assert.deepEqual(detail.places, [{ ward: 'Cầu Giấy', region: 'Hà Nội', address: '1 Duy Tân' }]);
  assert.equal(detail.postedAt, '2026-12-22');
  assert.equal(readJobPosting('<p>không có gì</p>'), null);
  assert.equal(htmlToText('<ul><li>A</li><li>B</li></ul>'), 'A . B .');
});

test('chỉ nhận link http, không lưu mô tả công việc', () => {
  assert.equal(safeUrl('javascript:alert(1)'), null);
  assert.equal(safeUrl('không phải link'), null);
  const classifier = createClassifier(config.categories);
  const context = { classifier, nowIso: '2026-12-28T00:00:00.000Z' };
  const saved = toRecord('jooble', { id: '1', url: 'https://a.vn/1', title: 'Android Developer', description: 'Bí quyết riêng: Kotlin' }, context);
  assert.deepEqual(saved.skills, ['Kotlin']);
  assert.ok(!JSON.stringify(saved).includes('Bí quyết riêng'));
  assert.equal(toRecord('jooble', { id: '1', url: '', title: 'Android' }, context), null);
});

const LISTED = {
  1: { title: 'Android Developer', places: [{ region: 'Hà Nội' }] },
  2: { title: 'Kotlin Developer', places: [{ region: 'Hồ Chí Minh' }] },
  3: { title: 'Flutter Developer', places: [{ region: 'Hải Phòng' }] },
  4: { title: 'Flutter Developer', places: [{ region: 'Hồ Chí Minh' }] },
  5: { title: 'Kế toán', places: [{ region: 'Hà Nội' }] },
  6: { title: 'Android Engineer', places: [{ region: 'Hà Nội' }] },
  7: { title: 'Flutter Engineer', places: [{ region: 'Hà Nội' }] },
};

/**
 * Chạy một nguồn web giả qua đúng đường chạy thật. pages là { 'đường dẫn': nội dung hoặc lỗi }: trang kết quả
 * là danh sách mã tin, trang chi tiết là /tin/<mã>. Từ khoá theo thứ tự: android, kotlin, flutter.
 */
async function crawl(pages, known = []) {
  const calls = [];
  const collect = createWebSource({
    id: 'thu',
    pages: { core: 2, related: 1 },
    pageSize: 5,
    listUrl: (keyword, page) => `https://a.vn/${keyword}/${page}`,
    parseList: (html) => html.split(',').filter(Boolean).map((id) => ({ id, url: `https://a.vn/tin/${id}`, ...LISTED[id] })),
  });
  const { store, report } = await collectAll({
    config: {
      ...config,
      categories: [{ ...config.categories[0], keywords: { core: ['android', 'kotlin'], related: ['flutter'] } }],
      sources: [{ id: 'thu', name: 'Thử', via: 'web', enabled: true }],
    },
    store: storeWith(known.map((item) => record({ source: 'thu', lastSeenAt: '2026-12-27T00:00:00.000Z', ...item }))),
    state: {},
    now: NOW,
    load: async () => ({ collect }),
    http: {
      async getText(url) {
        const path = new URL(url).pathname.slice(1);
        calls.push(path);
        if (pages[path] instanceof Error) throw pages[path];
        return pages[path] ?? '';
      },
    },
  });
  const seenNow = store.records.filter((item) => item.lastSeenAt === new Date(NOW).toISOString());
  return {
    opened: calls.filter((path) => path.startsWith('tin/')).map((path) => path.slice(4)),
    calls,
    found: seenNow.map((item) => item.key.slice(4)).sort(),
    records: store.records,
    ...report.results[0],
  };
}

test('nguồn web: chỉ mở trang chi tiết khi cần, dùng lại tin đã biết, bỏ tin đã gỡ', async () => {
  const known = [{ key: 'thu:6', title: 'Android Engineer', detailedAt: '2026-12-27T00:00:00.000Z' }];
  const { status, opened, found } = await crawl({ 'android/1': '1,2,3,4,5', 'android/2': '6', 'tin/3': new HttpError(404, 'x') }, known);
  assert.equal(status, 'ok');
  assert.deepEqual(opened, ['1', '2', '3']);
  assert.deepEqual(found, ['1', '2', '6']);
});

test('nguồn web: một trang kết quả hỏng thì vẫn đọc các trang khác', async () => {
  const { status, found, message } = await crawl({ 'android/1': '1', 'kotlin/1': new HttpError(500, 'x'), 'flutter/1': '3' });
  assert.equal(status, 'partial');
  assert.match(message, /HTTP 500/);
  assert.deepEqual(found, ['1', '3']);
});

test('nguồn web: bị chặn giữa chừng thì dừng ngay, giữ tin đã đọc và chi tiết đã biết', async () => {
  const salary = { min: 20e6, max: 30e6, currency: 'VND' };
  const known = [{ key: 'thu:6', title: 'Android Engineer', salary, detailedAt: '2026-12-01T00:00:00.000Z' }];
  const { status, calls, found, records } = await crawl({ 'android/1': '1,6', 'kotlin/1': new BlockedError('chặn') }, known);
  assert.equal(status, 'blocked');
  assert.deepEqual(calls, ['android/1', 'kotlin/1']);
  assert.deepEqual(found, ['1', '6']);
  assert.deepEqual(records.find((item) => item.key === 'thu:6').salary, salary);
});

test('nguồn web: trang chi tiết từ chối truy cập cũng là bị chặn, không gọi tiếp', async () => {
  for (const code of [403, 429]) {
    const { status, opened, found } = await crawl({ 'android/1': '1,2,6', 'tin/1': new HttpError(code, 'x') });
    assert.equal(status, 'blocked');
    assert.deepEqual(opened, ['1']);
    assert.deepEqual(found, ['1', '2', '6'], 'vẫn lưu tin với thông tin có ở trang kết quả');
  }
});

test('nguồn web: trang chi tiết lỗi lẻ tẻ thì không sao, lỗi liên tiếp thì dừng', async () => {
  const broken = new HttpError(500, 'x');
  const few = await crawl({ 'android/1': '1,2,6', 'flutter/1': '3,7', 'tin/1': broken, 'tin/6': broken, 'tin/7': broken });
  assert.equal(few.status, 'ok');
  assert.deepEqual(few.opened, ['1', '2', '6', '3', '7']);
  assert.deepEqual(few.found, ['1', '2', '3', '6', '7']);

  const many = await crawl({ 'android/1': '1,2,6', 'flutter/1': '3', 'tin/1': broken, 'tin/2': broken, 'tin/6': broken });
  assert.equal(many.status, 'partial');
  assert.deepEqual(many.opened, ['1', '2', '6']);
  assert.deepEqual(many.found, ['1', '2', '3', '6']);
});

test('nguồn web: tin quá hạn mà vẫn hiện thì mở lại mỗi ngày một lần, phòng khi được gia hạn', async () => {
  const renewed = (day) =>
    `<script type="application/ld+json">${JSON.stringify({ '@type': 'JobPosting', title: 'Android Engineer', validThrough: day })}</script>`;
  const run = (detailedAt) =>
    crawl({ 'android/1': '6', 'tin/6': renewed('2027-01-31') }, [{ key: 'thu:6', title: 'Android Engineer', expiresAt: '2026-12-27', detailedAt }]);

  const yesterday = await run('2026-12-27T02:00:00.000Z');
  assert.deepEqual(yesterday.opened, ['6']);
  assert.equal(yesterday.records[0].expiresAt, '2027-01-31');
  assert.equal(yesterday.records[0].closedAt, undefined);

  const today = await run('2026-12-28T01:00:00.000Z');
  assert.deepEqual(today.opened, []);
});
