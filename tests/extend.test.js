import assert from 'node:assert/strict';
import { test } from 'node:test';
import { quickLinks } from '../config/sources.js';
import { buildPublicData } from '../pipeline/publish.js';
import { planPlaceQueries, planQueries } from '../pipeline/queries.js';
import { checkConfig } from '../shared/config-check.js';
import { applyFilters, buildView, defaultFilters } from '../shared/filters.js';
import { readFilters } from '../shared/routes.js';
import { config, NOW, record, storeWith, TODAY } from './helpers.js';

/** Đúng như những gì README hướng dẫn: chỉ thêm khối cấu hình, không sửa code. */
const extended = {
  ...config,
  categories: [
    ...config.categories,
    {
      id: 'kiem-thu', name: 'Kiểm thử phần mềm', shortName: 'Tester', icon: 'bug',
      keywords: { core: ['tester'] },
      titles: { core: ['tester', 'kiểm thử'] },
    },
  ],
  locations: [...config.locations, { id: 'da-nang', name: 'Đà Nẵng' }],
};

test('thêm mảng và địa điểm chỉ bằng cấu hình', () => {
  assert.deepEqual(checkConfig(extended), []);
  assert.ok(planQueries(extended.categories).some((query) => query.keyword === 'tester'));
  assert.ok(planPlaceQueries({ ...extended, now: NOW }).some((query) => query.keyword === 'tester' && query.location.id === 'da-nang'));

  const { jobs, stats } = buildPublicData({
    config: extended, now: NOW,
    store: storeWith([record({ title: 'Nhân viên kiểm thử phần mềm', places: [{ ward: 'Hải Châu', region: 'Đà Nẵng', address: '' }] })]),
  });
  assert.deepEqual(jobs.jobs[0].categories, [{ id: 'kiem-thu', match: 'core' }]);
  assert.deepEqual(jobs.jobs[0].locations, ['da-nang']);
  assert.equal(stats.groups['kiem-thu'].locations['da-nang'].core, 1);

  const filters = { ...defaultFilters, categories: ['kiem-thu'], locations: ['da-nang'] };
  assert.equal(applyFilters(jobs.jobs, filters, { config: extended, today: TODAY }).length, 1);
});

test('thêm một trang có tin qua Google Jobs chỉ bằng một dòng cấu hình', () => {
  const settings = {
    ...config,
    sources: config.sources.map((source) => (source.sites ? { ...source, sites: [...source.sites, { id: 'glints', name: 'Glints', homepage: 'https://glints.com', enabled: true }] } : source)),
  };
  assert.deepEqual(checkConfig(settings), []);
  const { jobs } = buildPublicData({ config: settings, now: NOW, store: storeWith([record({ source: 'google-jobs', url: 'https://glints.com/vn/1', publisher: 'Glints' })]) });
  assert.ok(jobs.sources.some((source) => source.id === 'glints'));
  const context = { config: settings, today: TODAY };
  assert.equal(applyFilters(jobs.jobs, { ...defaultFilters, sources: ['glints'] }, context).length, 1);
  assert.equal(applyFilters(jobs.jobs, { ...defaultFilters, sources: ['google-jobs'] }, context).length, 0);
  const { counts } = buildView(jobs.jobs, defaultFilters, context);
  assert.deepEqual([counts.sources.glints, counts.sources.topcv, counts.sources['google-jobs']], [1, 0, 0]);
  assert.deepEqual(readFilters('/?nguon=glints,la', settings).sources, ['glints']);
});

test('nút tìm tiếp luôn ra địa chỉ hợp lệ, dù địa điểm chưa khai báo searchIds hoặc không chọn địa điểm', () => {
  const slug = (text) => text.replace(/ /g, '-');
  const known = { id: 'ha-noi', name: 'Hà Nội', searchIds: { topcv: 1, itviec: 'ha-noi' } };
  for (const { id, url } of quickLinks) {
    for (const location of [known, { id: 'da-nang', name: 'Đà Nẵng' }, undefined]) {
      const { href, protocol } = new URL(url({ keyword: 'ui ux', location, slug }));
      assert.equal(protocol, 'https:');
      assert.doesNotMatch(href, /undefined|null|NaN/, id);
    }
  }
  const topcv = quickLinks.find((link) => link.id === 'topcv');
  if (topcv) assert.equal(topcv.url({ keyword: 'android', location: known, slug }), 'https://www.topcv.vn/tim-viec-lam-android-tai-ha-noi-kl1');
});

test('cấu hình sai thì báo lỗi rõ ràng', () => {
  const broken = (change) => checkConfig({ ...config, ...change }).join('\n');
  const [android] = config.categories;
  assert.match(broken({ categories: [android, android] }), /id "android" bị trùng/);
  assert.match(broken({ categories: [{ ...android, id: 'Lập trình' }] }), /chỉ được gồm chữ thường không dấu/);
  assert.match(broken({ categories: [{ ...android, icon: 'khong-co' }] }), /icon "khong-co" không có/);
  assert.match(broken({ categories: [{ ...android, titles: {} }] }), /titles\.core/);
  assert.match(broken({ categories: [{ ...android, proofSkills: ['Lạ'] }] }), /proofSkills "Lạ" chưa có trong skills/);
  assert.match(broken({ locations: [{ id: 'x', name: 'X', within: 'y', areas: ['z'] }] }), /within "y" không trỏ tới/);
  assert.match(broken({ categories: [] }), /ít nhất một mảng/);
  const [careerlink] = config.sources;
  const withSite = (site) => broken({ sources: [careerlink, { ...careerlink, id: 'google-jobs', sites: [{ id: 'topcv', name: 'TopCV', homepage: 'https://www.topcv.vn', enabled: true, ...site }] }] });
  assert.equal(withSite({}), '');
  assert.match(withSite({ id: 'careerlink' }), /id "careerlink" bị trùng/);
  assert.match(withSite({ homepage: 'topcv.vn' }), /"TopCV": homepage phải là địa chỉ đầy đủ/);
  assert.match(withSite({ enabled: undefined }), /"TopCV": enabled phải là true hoặc false/);
});
