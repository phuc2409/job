import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildPublicData } from '../pipeline/publish.js';
import { applyFilters, countActive, countWith, defaultFilters, suggestChanges } from '../shared/filters.js';
import {
  describePlaces, formatDeadline, formatExperience, formatFirstSeen, formatPosted, formatSalary, formatSalaryApprox,
} from '../shared/format.js';
import { config, NOW, record, storeWith, TODAY } from './helpers.js';

const at = (region) => [{ ward: '', region, address: '' }];
const vnd = (min, max) => ({ min: min * 1e6, max: max === null ? null : max * 1e6, currency: 'VND' });
const { jobs } = buildPublicData({
  config,
  now: NOW,
  store: storeWith([
    record({ title: 'Android Developer', company: 'Alpha', salary: vnd(15, 20), experience: { min: 2, max: null }, skills: ['Kotlin'] }),
    record({ title: 'Kotlin Developer', company: 'Beta', places: at('Hải Phòng'), postedAt: '2026-12-10', expiresAt: '2026-12-30' }),
    record({ title: 'Flutter Developer', company: 'Gamma', places: at('Hải Dương'), salary: vnd(30, null) }),
    record({ title: 'UI/UX Designer', company: 'Delta', source: 'saramin', experience: { min: 0, max: 0 } }),
    record({ title: 'Android Developer (Remote)', company: 'Epsilon', places: at('Hồ Chí Minh'), remote: true }),
  ]),
}).jobs;
const context = { config, today: TODAY };
const find = (change) => applyFilters(jobs, { ...defaultFilters, ...change }, context).map((job) => job.company);

test('mặc định chỉ hiện việc đúng mảng tại các địa điểm đã chọn', () => {
  assert.deepEqual(find({}).sort(), ['Alpha', 'Beta', 'Delta']);
});

test('công tắc việc liên quan và làm từ xa', () => {
  assert.ok(find({ related: true }).includes('Gamma'));
  assert.ok(!find({ related: true }).includes('Epsilon'));
  assert.ok(find({ remote: true }).includes('Epsilon'));
  assert.deepEqual(find({ remote: true, locations: ['hai-duong'] }), ['Epsilon']);
});

test('lọc theo mảng, địa điểm, lương, kinh nghiệm, ngày đăng, nguồn', () => {
  assert.deepEqual(find({ categories: ['ui-ux'] }), ['Delta']);
  assert.deepEqual(find({ locations: ['hai-phong', 'hai-duong'], related: true }).sort(), ['Beta', 'Gamma']);
  assert.deepEqual(find({ salary: 'any' }), ['Alpha']);
  assert.deepEqual(find({ salary: '20' }), ['Alpha']);
  assert.deepEqual(find({ salary: '30' }), []);
  assert.deepEqual(find({ salary: '30', related: true }), ['Gamma']);
  assert.deepEqual(find({ experience: ['0'] }), ['Delta']);
  assert.deepEqual(find({ experience: ['1-2', 'none'] }).sort(), ['Alpha', 'Beta']);
  assert.deepEqual(find({ days: 7 }).sort(), ['Alpha', 'Delta']);
  assert.deepEqual(find({ sources: ['saramin'] }), ['Delta']);
});

test('tìm kiếm không phân biệt dấu và khớp đầu từ', () => {
  assert.deepEqual(find({ q: 'kot' }).sort(), ['Alpha', 'Beta']);
  assert.deepEqual(find({ q: 'hai phong' }), ['Beta']);
  assert.deepEqual(find({ q: 'Thiết kế' }), ['Delta']);
  assert.deepEqual(find({ q: 'android alpha' }), ['Alpha']);
  assert.deepEqual(find({ q: 'elta' }), []);
});

test('sắp xếp', () => {
  assert.equal(find({ sort: 'newest' }).at(-1), 'Beta');
  assert.equal(find({ sort: 'deadline' })[0], 'Beta');
  assert.equal(find({ sort: 'salary', related: true })[0], 'Gamma');
});

test('khi không có kết quả, chỉ gợi ý cách thật sự ra tin', () => {
  const filters = { ...defaultFilters, categories: ['android'], locations: ['hai-duong'] };
  assert.deepEqual(find(filters), []);
  const ideas = Object.fromEntries(suggestChanges(jobs, filters, context).map((idea) => [idea.id, idea.count]));
  assert.deepEqual(ideas, { related: 1, remote: 1, 'at-ha-noi': 1, 'at-hai-phong': 1 });
  for (const idea of suggestChanges(jobs, filters, context)) assert.equal(countWith(jobs, filters, idea.change, context), idea.count);
  const clearing = (change) => suggestChanges(jobs, { ...defaultFilters, ...change }, context).find((idea) => idea.id === 'clear')?.label;
  assert.equal(clearing({ sources: ['jooble'] }), 'Bỏ điều kiện nguồn tin');
  assert.equal(clearing({ salary: '50', days: 1 }), 'Bỏ điều kiện lương và ngày đăng');
  assert.equal(clearing({}), undefined);
  assert.equal(countActive({ ...defaultFilters, related: true, days: 7 }), 2);
});

test('cách hiển thị lương, kinh nghiệm, ngày', () => {
  assert.equal(formatSalary(vnd(7.5, 9)), '7,5 – 9 triệu');
  assert.equal(formatSalary(vnd(20, null)), 'Từ 20 triệu');
  assert.equal(formatSalary({ min: null, max: 2000, currency: 'USD' }), 'Đến 2.000 USD');
  assert.equal(formatSalaryApprox({ min: 700, max: 1200, currency: 'USD', minVnd: 18.2e6, maxVnd: 31.2e6 }), 'khoảng 18 – 31 triệu');
  assert.equal(formatSalary(null), null);
  assert.equal(formatExperience({ min: 2, max: null }), 'Từ 2 năm kinh nghiệm');
  assert.equal(formatExperience({ min: 0, max: 0 }), 'Không cần kinh nghiệm');
  assert.equal(formatPosted('2026-12-27', TODAY), 'Hôm qua');
  assert.equal(formatPosted('2026-10-07', TODAY), '07/10');
  assert.equal(formatFirstSeen(TODAY, TODAY), 'Thấy từ hôm nay');
  assert.equal(formatFirstSeen('2026-12-23', TODAY), 'Thấy từ 5 ngày trước');
  assert.deepEqual(formatDeadline('2026-12-30', TODAY), { text: 'Còn 2 ngày', urgent: true });
  assert.deepEqual(formatDeadline('2027-01-20', TODAY), { text: 'Hạn 20/01', urgent: false });
});

test('nơi làm việc trên thẻ tin: tên địa điểm nổi bật, chi tiết đi kèm', () => {
  const places = (list, locations) => describePlaces({ places: list, locations }, config.locations);
  assert.deepEqual(places(['Quận Cầu Giấy, Hà Nội'], ['ha-noi']), { names: ['Hà Nội'], details: ['Quận Cầu Giấy'], others: [] });
  assert.deepEqual(places(['Kẻ Sặt, Hải Phòng'], ['hai-duong']), { names: ['Hải Dương'], details: ['Kẻ Sặt, Hải Phòng'], others: [] });
  assert.deepEqual(places(['Hà Nội', 'Hồ Chí Minh'], ['ha-noi']), { names: ['Hà Nội'], details: [], others: ['Hồ Chí Minh'] });
  assert.deepEqual(places(['Hải Phòng'], ['hai-duong']), { names: ['Hải Dương'], details: [], others: [] });
  assert.deepEqual(places(['Đà Nẵng'], []), { names: [], details: [], others: ['Đà Nẵng'] });
  const plain = { names: ['Hà Nội'], details: [], others: [] };
  for (const name of ['Hanoi', 'TP. Hà Nội', 'Thành phố Hà Nội', 'HN']) assert.deepEqual(places([name], ['ha-noi']), plain, name);
  assert.deepEqual(places(['Cầu Giấy, TP Hà Nội'], ['ha-noi']), { ...plain, details: ['Cầu Giấy'] });
});
