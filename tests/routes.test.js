import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildView, defaultFilters, groupByAge } from '../shared/filters.js';
import { allPaths, inSentence, jobsHeading, jobsUrl, pageMeta, parsePath, readFilters } from '../shared/routes.js';
import { config, NOW, record, storeWith, TODAY } from './helpers.js';
import { buildPublicData } from '../pipeline/publish.js';

test('mỗi cách chọn mảng và địa điểm có đúng một địa chỉ', () => {
  const url = (filters) => jobsUrl(filters, config);
  assert.equal(url({}), '/');
  assert.equal(url({ categories: ['android'] }), '/viec-lam/android/');
  assert.equal(url({ categories: ['android'], locations: ['ha-noi'] }), '/viec-lam/android/ha-noi/');
  assert.equal(url({ locations: ['hai-duong'] }), '/tai/hai-duong/');
  assert.equal(url({ locations: ['hai-phong', 'hai-duong'] }), '/?noi=hai-duong,hai-phong');
  assert.equal(url({ categories: ['android'], locations: ['ha-noi', 'hai-phong'] }), '/?mang=android&noi=ha-noi,hai-phong');
  assert.equal(url({ categories: ['android', 'ui-ux'] }), '/', 'chọn đủ mọi mảng cũng như không chọn');
});

test('bộ lọc ghi vào địa chỉ rồi đọc lại không mất gì', () => {
  const cases = [
    {},
    { q: 'thiết kế & c++', categories: ['ui-ux'], locations: ['hai-phong'] },
    { categories: ['android'], locations: ['ha-noi', 'hai-duong'], related: true, remote: true, salary: '20', experience: ['0', 'none'], days: 7, sources: ['saramin'], sort: 'deadline' },
    { salary: 'any', sort: 'salary' },
  ];
  for (const change of cases) {
    const filters = { ...defaultFilters, ...change };
    assert.deepEqual(readFilters(jobsUrl(filters, config), config), filters, JSON.stringify(change));
  }
});

test('địa chỉ sai hoặc giá trị lạ không làm hỏng trang', () => {
  assert.deepEqual(readFilters('/?mang=la,android&noi=<script>&luong=999&ngay=abc&kn=9&xep=x&nguon=y', config), {
    ...defaultFilters, categories: ['android'],
  });
  for (const path of ['/viec-lam/', '/viec-lam/la/', '/viec-lam/android/la/', '/viec-lam/android/ha-noi/x/', '/tai/', '/tai/ha-noi/x/', '/la/', '/thong-ke/x/']) {
    assert.equal(parsePath(path, config).page, 'not-found', path);
  }
  assert.equal(parsePath('/thong-ke/', config).page, 'stats');
});

test('mọi trang dựng sẵn đều hợp lệ và có tiêu đề riêng', () => {
  const paths = allPaths(config);
  assert.equal(paths.length, 1 + 2 * 4 + 3 + 3);
  const titles = paths.map((path) => {
    assert.notEqual(parsePath(path, config).page, 'not-found', path);
    return pageMeta(path, { config, total: 5, generatedAt: '2026-12-28T00:00:00Z' }).title;
  });
  assert.equal(new Set(titles).size, titles.length);
});

test('tiêu đề đọc tự nhiên', () => {
  const heading = (change) => jobsHeading({ ...defaultFilters, ...change }, config);
  assert.equal(heading({}), 'Việc làm Android và UI/UX tại Hà Nội, Hải Dương và Hải Phòng');
  assert.equal(heading({ categories: ['android'], locations: ['ha-noi'] }), 'Việc làm lập trình Android tại Hà Nội');
  assert.equal(inSentence('Data Analyst'), 'Data Analyst');
  assert.equal(inSentence('Marketing'), 'Marketing');
  assert.equal(inSentence('Kiểm thử phần mềm'), 'kiểm thử phần mềm');
});

test('trang chưa có việc thì không đưa lên máy tìm kiếm', () => {
  const meta = (path, total) => pageMeta(path, { config, total, generatedAt: '2026-12-28T00:00:00Z' });
  assert.equal(meta('/tai/hai-duong/', 0).noindex, true);
  assert.equal(meta('/tai/hai-duong/', 2).noindex, false);
  assert.equal(meta('/', 0).noindex, false);
  assert.match(meta('/', 7).description, /^7 việc đang tuyển, cập nhật 28\/12\/2026\./);
  assert.match(pageMeta('/', { config, total: 7, generatedAt: '2026-12-28T00:00:00Z', sources: [{ name: 'A' }, { name: 'B' }] }).description, /Tổng hợp từ A và B\. Lọc/);
  assert.doesNotMatch(meta('/', 7).description, /Tổng hợp/, 'chưa rõ nguồn thì không nói gì');
  // Có tin nhưng chưa có lần lấy tin nào thành công trọn vẹn.
  assert.match(pageMeta('/', { config, total: 7, generatedAt: null }).description, /^Việc làm Android và UI\/UX/);
});

test('số lượng cạnh mỗi lựa chọn khớp với kết quả khi bấm vào', () => {
  const { jobs } = buildPublicData({
    config, now: NOW,
    store: storeWith([
      record({ title: 'Android Developer', experience: { min: 2, max: 3 } }),
      record({ title: 'Flutter Developer' }),
      record({ title: 'UI/UX Designer', source: 'saramin', postedAt: '2026-12-10' }),
      record({ title: 'Android Developer', remote: true, places: [{ ward: '', region: 'Đà Nẵng', address: '' }], postedAt: TODAY }),
    ]),
  }).jobs;
  const context = { config, today: TODAY };
  const view = buildView(jobs, defaultFilters, context);
  assert.equal(view.total, 2);
  assert.deepEqual(view.counts.categories, { android: 1, 'ui-ux': 1 });
  assert.deepEqual(view.counts.locations, { 'ha-noi': 2, 'hai-duong': 0, 'hai-phong': 0 });
  assert.equal(view.counts.related, 1);
  assert.equal(view.counts.remote, 1);
  assert.equal(view.counts.experience['1-2'], 1);
  assert.equal(view.counts.sources.saramin, 1);
  assert.equal(buildView(jobs, { ...defaultFilters, related: true }, context).counts.related, 1, 'số cạnh công tắc không đổi khi bật');

  const groups = groupByAge(buildView(jobs, { ...defaultFilters, remote: true }, context).jobs, TODAY);
  assert.deepEqual(groups.map((group) => [group.label, group.jobs.length]), [['Hôm nay', 1], ['7 ngày qua', 1], ['30 ngày qua', 1]]);
});
