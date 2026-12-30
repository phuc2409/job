import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { groupDuplicates } from '../pipeline/dedupe.js';
import { BlockedError, HttpError } from '../pipeline/http.js';
import { buildPublicData } from '../pipeline/publish.js';
import { planPlaceQueries, planQueries } from '../pipeline/queries.js';
import { collectAll } from '../pipeline/run.js';
import { closeRecords, mergeRecords } from '../pipeline/store.js';
import { config, NOW, only, record, storeWith, TODAY } from './helpers.js';

const webOnly = only('careerlink', 'vietnamworks', 'careerviet', 'saramin');

const groupSizes = (records) =>
  groupDuplicates(records.map((item) => ({ record: item, locations: item.at ?? ['ha-noi'] }))).map((group) => group.length).sort();
const publish = (records, settings = config, extra = {}) => buildPublicData({ config: settings, store: storeWith(records, extra), now: NOW });

test('gộp tin trùng giữa các trang dù cách viết khác nhau', () => {
  assert.deepEqual(groupSizes([
    record({ company: 'CÔNG TY CỔ PHẦN VACXIN VIỆT NAM', title: 'UI/UX Designer – Mobile app' }),
    record({ company: 'Công Ty Cổ Phần Vacxin Việt Nam', title: 'UI/UX Designer – Mobile app' }),
  ]), [2]);
  assert.deepEqual(groupSizes([
    record({ company: 'Công ty TNHH Edufit', title: 'Lập trình viên Android' }),
    record({ company: 'Hệ thống Giáo Dục Edufit', title: 'Android Developer' }),
  ]), [2]);
});

test('không gộp các việc khác nhau', () => {
  const same = { company: 'Công ty ABC' };
  assert.deepEqual(groupSizes([record({ ...same, title: 'Senior Android Developer' }), record({ ...same, title: 'Junior Android Developer' })]), [1, 1]);
  assert.deepEqual(groupSizes([record({ ...same, title: 'Android Developer' }), record({ ...same, title: 'UI/UX Designer' })]), [1, 1]);
  assert.deepEqual(groupSizes([record({ ...same, at: ['ha-noi'] }), record({ ...same, at: ['hai-phong'] })]), [1, 1]);
  assert.deepEqual(groupSizes([record({ company: 'Công ty ABC' }), record({ company: 'Công ty XYZ' })]), [1, 1]);
  assert.deepEqual(groupSizes([record({ company: '' }), record({ company: '' })]), [1, 1]);
  for (const [first, second] of [
    ['Lập trình viên iOS (Swift)', 'Lập trình viên Android (Kotlin)'],
    ['Mobile Developer (iOS)', 'Mobile Developer (Android)'],
    ['Thiết kế UI/UX (Game)', 'Thiết kế UI/UX (Web)'],
    ['Front-end Developer (UI/UX)', 'Back-end Developer (UI/UX)'],
  ]) assert.deepEqual(groupSizes([record({ ...same, title: first }), record({ ...same, title: second })]), [1, 1], first);
});

test('tin có tên chung chung không kéo hai việc khác nhau về một nhóm', () => {
  const titles = ['Thiết kế UI/UX Game', 'Thiết kế UI/UX', 'Thiết kế UI/UX Web'];
  for (const order of [[0, 1, 2], [0, 2, 1], [1, 0, 2]]) {
    assert.deepEqual(groupSizes(order.map((index) => record({ company: 'Công ty ABC', title: titles[index] }))), [1, 2], String(order));
  }
});

test('đăng lại sau khi đã đóng lâu thì là đợt tuyển mới', () => {
  const old = record({ company: 'Công ty ABC', firstSeenAt: '2026-08-01T00:00:00.000Z', closedAt: '2026-08-20', postedAt: '2026-08-01' });
  const again = record({ company: 'Công ty ABC', postedAt: '2026-12-27' });
  const [job] = publish([old, again]).jobs.jobs;
  assert.equal(job.id, again.key.replace(':', '-'));
  assert.equal(job.firstSeenAt, again.firstSeenAt);
  // Đóng vài hôm rồi hiện lại thì vẫn là việc cũ.
  assert.equal(publish([{ ...old, closedAt: '2026-12-20' }, again]).jobs.jobs[0].id, old.key.replace(':', '-'));
});

test('cùng một việc: trang này ghi "Hải Phòng", trang kia ghi rõ ở Hải Dương', () => {
  const at = (ward, source) => record({ source, company: 'Công ty ABC', places: [{ ward, region: 'Hải Phòng', address: '' }] });
  const listed = (...records) => publish(records).jobs.jobs.map((job) => job.locations);
  assert.deepEqual(listed(at('', 'careerlink'), at('Kẻ Sặt', 'careerviet')), [['hai-duong']]);
  assert.deepEqual(listed(at('Hồng Bàng', 'careerlink'), at('Kẻ Sặt', 'careerviet')).flat().sort(), ['hai-duong', 'hai-phong']);
  assert.deepEqual(listed(at('', 'careerlink'), at('Hồng Bàng', 'careerviet')), [['hai-phong']]);
});

test('xuất bản: ghép thông tin của tin trùng, mã tin ổn định', () => {
  const first = record({ company: 'Công ty ABC', firstSeenAt: '2026-12-20T00:00:00.000Z', postedAt: '2026-12-19' });
  const second = record({
    company: 'ABC JSC', source: 'vietnamworks', salary: { min: 1000, max: 2000, currency: 'USD' }, skills: ['Kotlin'], postedAt: '2026-12-25',
  });
  const { jobs } = publish([second, first]).jobs;
  assert.equal(jobs.length, 1);
  const [job] = jobs;
  assert.equal(job.id, first.key.replace(':', '-'));
  assert.equal(job.keys.length, 2);
  assert.equal(job.postedAt, '2026-12-25');
  assert.deepEqual(job.salary, { min: 1000, max: 2000, currency: 'USD', minVnd: 26000000, maxVnd: 52000000 });
  assert.deepEqual(job.links.map((link) => link.source), ['careerlink', 'vietnamworks']);
  assert.ok(!('closed' in job));
});

test('xuất bản: tắt một nguồn thì tin của nguồn đó biến mất ngay', () => {
  const records = [record({ source: 'careerviet' }), record({ source: 'careerlink' })];
  const settings = { ...config, sources: config.sources.map((source) => (source.id === 'careerviet' ? { ...source, enabled: false } : source)) };
  const data = publish(records, settings).jobs;
  assert.deepEqual(data.jobs.map((job) => job.links[0].source), ['careerlink']);
  assert.ok(!data.sources.some((source) => source.id === 'careerviet'));
});

test('xuất bản: tin qua Google Jobs được kể theo trang đăng tin, tắt trang nào thì mất link trang đó', () => {
  const seen = (url, links = [], extra = {}) => record({ source: 'google-jobs', url, publisher: 'Tên trên Google', links, ...extra });
  const records = [
    seen('https://www.topcv.vn/viec-lam/1', [{ url: 'https://jobs.vn.indeed.com/viewjob?jk=2', publisher: 'Indeed' }], { company: 'Một' }),
    seen('https://www.topcv.vn/viec-lam/3', [], { company: 'Hai' }),
    seen('https://tuyendung.cong-ty.vn/4', [], { company: 'Ba' }),
    seen('https://www.vietnamworks.vn/5', [], { company: 'Bốn' }),
    record({ source: 'vietnamworks', url: 'https://www.vietnamworks.vn/5-jv', company: 'Bốn' }),
  ];
  const linksIn = (settings) => Object.fromEntries(publish(records, settings).jobs.jobs.map((job) => [job.company, job.links.map((link) => link.publisher ?? link.source)]));
  assert.deepEqual(linksIn(config), { Một: ['topcv', 'indeed'], Hai: ['topcv'], Ba: ['Tên trên Google'], Bốn: ['vietnamworks'] });

  const without = { ...config, sources: config.sources.map((source) => (source.sites ? { ...source, sites: source.sites.map((site) => ({ ...site, enabled: site.id !== 'topcv' })) } : source)) };
  assert.deepEqual(linksIn(without), { Một: ['indeed'], Ba: ['Tên trên Google'], Bốn: ['vietnamworks'] });

  const off = { ...config, sources: config.sources.map((source) => (source.sites ? { ...source, enabled: false } : source)) };
  assert.deepEqual(linksIn(off), { Bốn: ['vietnamworks'] }, 'tắt Google Jobs thì mất hết tin đi qua đó');
  assert.ok(!publish(records, off).jobs.sources.some((source) => ['topcv', 'indeed', 'google-jobs'].includes(source.id)));

  const checked = { sources: { 'google-jobs': { status: 'ok', lastOkAt: '2026-12-28T00:00:00.000Z' } } };
  const listed = publish(records, only('google-jobs'), checked).jobs.sources;
  assert.deepEqual(listed.map(({ id, name, status, through, jobs }) => [id, name, status, through, jobs]), [
    ['topcv', 'TopCV', 'ok', 'Google Jobs', 2], ['indeed', 'Indeed', 'ok', 'Google Jobs', 1], ['google-jobs', 'Trang khác (Google Jobs)', 'ok', undefined, 2],
  ]);
});

test('xuất bản: nguồn đọc thẳng luôn giữ link của chính nó, dù một nguồn đang tắt dùng cùng tên miền', () => {
  const [careerlink, vietnamworks] = config.sources;
  const settings = { ...config, sources: [{ ...careerlink, enabled: false }, { ...vietnamworks, homepage: careerlink.homepage }] };
  const { jobs } = publish([record({ source: 'vietnamworks', url: `${careerlink.homepage}/1` })], settings).jobs;
  assert.deepEqual(jobs.map((job) => job.links.map((link) => link.source)), [['vietnamworks']]);
});

test('xuất bản: nguồn chưa có khoá API thì không kể ra với người xem', () => {
  const lastOkAt = '2026-12-27T00:00:00.000Z';
  const sources = {
    careerlink: { status: 'blocked', lastOkAt },
    jooble: { status: 'missing-key', lastOkAt: null },
    'google-jobs': { status: 'missing-key', lastOkAt },
  };
  const listed = publish([], only('careerlink', 'saramin', 'jooble', 'google-jobs'), { sources }).jobs.sources;
  assert.deepEqual(listed.map(({ id, status }) => [id, status]), [
    ['careerlink', 'blocked'], ['saramin', 'pending'], ['topcv', 'missing-key'], ['indeed', 'missing-key'], ['google-jobs', 'missing-key'],
  ]);
  assert.deepEqual(publish([], only('careerlink', 'google-jobs')).jobs.sources.length, 4);
  const never = { sources: { 'google-jobs': { status: 'missing-key', lastOkAt: null } } };
  assert.deepEqual(publish([], only('careerlink', 'google-jobs'), never).jobs.sources.map(({ id }) => id), ['careerlink']);
});

test('xuất bản: bỏ tin hết hạn, tin ngoài vùng, giữ tin làm từ xa', () => {
  const far = [{ ward: '', region: 'Hồ Chí Minh', address: '' }];
  const { jobs } = publish([
    record({ expiresAt: '2026-12-27' }),
    record({ expiresAt: TODAY }),
    record({ places: far }),
    record({ places: far, remote: true }),
  ]).jobs;
  assert.deepEqual(jobs.map((job) => [job.expiresAt, job.remote]).sort(), [[TODAY, false], ['2027-01-20', true]].sort());
});

test('kho tin: giữ ngày thấy lần đầu, không để tin sơ sài ghi đè tin chi tiết', () => {
  const old = record({ key: 'careerlink:x', salary: { min: 1e7, max: 2e7, currency: 'VND' }, firstSeenAt: '2026-12-01T00:00:00.000Z', closedAt: '2026-12-20' });
  const shallow = { ...record(), key: 'careerlink:x', salary: null, detailedAt: null, lastSeenAt: '2026-12-28T05:00:00.000Z' };
  const { records, added } = mergeRecords([old], [shallow, record({ key: 'careerlink:y' })], '2026-12-28T05:00:00.000Z');
  assert.equal(added, 1);
  const merged = records.find((item) => item.key === 'careerlink:x');
  assert.deepEqual(merged.salary, old.salary);
  assert.equal(merged.firstSeenAt, old.firstSeenAt);
  assert.equal(merged.lastSeenAt, shallow.lastSeenAt);
  assert.ok(!('closedAt' in merged));
});

test('kho tin: khi nào thì đóng tin', () => {
  const close = (item, status = 'ok') =>
    closeRecords([item], { today: TODAY, sources: config.sources, statuses: { careerlink: status, 'google-jobs': status }, collecting: config.collecting })[0];
  const seen = (day) => `2026-12-${day}T05:00:00.000Z`;
  assert.equal(close(record()).closedAt, undefined);
  assert.equal(close(record({ expiresAt: '2026-12-27' })).closedAt, TODAY);
  assert.equal(close(record({ lastSeenAt: seen('20') })).closedAt, TODAY, 'nguồn chạy tốt mà không thấy tin nữa');
  assert.equal(close(record({ lastSeenAt: seen('20') }), 'blocked').closedAt, undefined, 'nguồn đang lỗi thì chưa đóng');
  assert.equal(close(record({ source: 'google-jobs', lastSeenAt: seen('20') })).closedAt, undefined, 'nguồn chạy luân phiên thì chờ lâu hơn');
  assert.equal(close(record({ postedAt: '2026-10-07' })).closedAt, undefined, 'đăng lâu nhưng còn hạn nộp');
  assert.equal(close(record({ postedAt: '2026-10-07', expiresAt: null })).closedAt, TODAY);
  assert.equal(close(record({ closedAt: '2026-01-01' })), undefined, 'đóng quá lâu thì xoá hẳn');
});

test('từ khoá: đúng mảng đi trước, không lặp', () => {
  const queries = planQueries(config.categories);
  assert.equal(new Set(queries.map((query) => query.keyword)).size, queries.length);
  assert.equal(queries.findIndex((query) => query.tier === 'related') > queries.findLastIndex((query) => query.tier === 'core'), true);

});

test('câu hỏi theo địa điểm: chưa hỏi lâu và từ khoá chính đi trước, câu không ra tin hỏi thưa hơn', () => {
  const daysAgo = (days, found = 3) => ({ at: new Date(NOW - days * 86_400_000).toISOString(), found });
  const plan = (history) => planPlaceQueries({ ...config, history, now: NOW }).map((query) => query.key);
  const all = plan({});
  assert.deepEqual(all.slice(0, 3), ['android@ha-noi', 'ui ux@ha-noi', 'android@hai-duong']);
  assert.equal(all.length, 27, 'mỗi từ khoá ở mỗi nơi đúng một lần');
  assert.equal(new Set(all).size, 27);

  assert.notEqual(plan({ 'android@ha-noi': daysAgo(0) })[0], 'android@ha-noi', 'vừa hỏi xong thì nhường câu khác');
  const place = (history, key) => plan(history).indexOf(key);
  const same = Object.fromEntries(all.map((key) => [key, daysAgo(2)]));
  assert.ok(place({ ...same, 'android@ha-noi': daysAgo(2, 0) }, 'android@ha-noi') > place(same, 'android@ha-noi'));
  assert.equal(plan({ ...same, 'flutter@hai-phong': daysAgo(30) })[0], 'flutter@hai-phong', 'câu phụ chờ lâu thì cũng tới lượt');
  assert.ok(!plan({ 'từ khoá đã xoá@ha-noi': daysAgo(9) }).includes('từ khoá đã xoá@ha-noi'));
});

const http = {};
const sourceThat = (behaviour) => async (id) => ({ collect: behaviour[id] ?? (async () => {}) });
const item = (id) => ({ id, url: `https://a.vn/${id}`, title: 'Android Developer', places: [{ region: 'Hà Nội' }] });

test('một nguồn bị chặn không ảnh hưởng nguồn khác, tin đã lấy trước đó vẫn được giữ', async () => {
  const { store, report } = await collectAll({
    config: webOnly, store: storeWith([]), state: {}, http, now: NOW,
    load: sourceThat({
      careerlink: async (ctx) => ctx.add(item('a')),
      careerviet: async (ctx) => {
        ctx.add(item('b'));
        throw new BlockedError('chặn');
      },
      saramin: async () => { throw new Error('hỏng'); },
    }),
  });
  assert.deepEqual(store.records.map((entry) => entry.key).sort(), ['careerlink:a', 'careerviet:b']);
  assert.equal(store.sources.careerviet.status, 'blocked');
  assert.equal(store.sources.saramin.status, 'error');
  assert.equal(store.sources.careerlink.status, 'ok');
  assert.equal(report.succeeded, true);
});

test('mọi nguồn đều hỏng thì giữ nguyên dữ liệu cũ và báo thất bại', async () => {
  const old = record({ lastSeenAt: '2026-12-22T00:00:00.000Z' });
  const fail = async () => { throw new Error('mất mạng'); };
  const { store, report } = await collectAll({
    config: webOnly, store: storeWith([old]), state: {}, http, now: NOW,
    load: sourceThat({ careerlink: fail, careerviet: fail, saramin: fail, vietnamworks: fail }),
  });
  assert.equal(report.succeeded, false);
  assert.equal(store.records.length, 1);
  assert.equal(store.records[0].closedAt, undefined);
  assert.equal(store.updatedAt, '2026-12-28T00:00:00.000Z');
});

test('đọc được một phần: báo thiếu, vẫn nhận tin mới, không đóng oan tin cũ', async () => {
  const old = record({ lastSeenAt: '2026-12-20T00:00:00.000Z' });
  const { store, report } = await collectAll({
    config: only('careerlink'), store: storeWith([old]), state: {}, http, now: NOW,
    load: sourceThat({
      careerlink: async (ctx) => {
        ctx.add(item('a'));
        await ctx.attempt(async () => { throw new HttpError(500, 'x'); });
        assert.equal(await ctx.attempt(async () => 'được'), 'được', 'một lỗi lẻ thì đi tiếp');
      },
    }),
  });
  assert.equal(store.sources.careerlink.status, 'partial');
  assert.equal(store.sources.careerlink.lastOkAt, store.updatedAt);
  assert.equal(report.succeeded, true);
  assert.deepEqual(store.records.map((entry) => entry.closedAt), [undefined, undefined]);
});

test('nguồn quá chậm thì dừng, giữ những gì đã đọc', async () => {
  mock.timers.enable({ apis: ['Date'], now: NOW });
  try {
    let calls = 0;
    const { store, report } = await collectAll({
      config: only('careerlink'), store: storeWith([]), state: {}, http, now: NOW,
      load: sourceThat({
        careerlink: async (ctx) => {
          ctx.add(item('a'));
          for (let index = 0; index < 100; index += 1) await ctx.attempt(async () => { calls += 1; mock.timers.tick(60_000); });
        },
      }),
    });
    assert.ok(calls > 10 && calls < 30, `đã gọi ${calls} lần`);
    assert.equal(report.results[0].status, 'partial');
    assert.match(report.results[0].message, /phút/);
    assert.equal(store.records.length, 1);
  } finally {
    mock.timers.reset();
  }
});

test('trang web không đọc được tin nào thì coi là lỗi, không đóng oan tin cũ', async () => {
  const old = record({ lastSeenAt: '2026-12-20T00:00:00.000Z' });
  const run = (scanned) =>
    collectAll({
      config: only('careerlink'),
      store: storeWith([old]), state: {}, http, now: NOW,
      load: sourceThat({ careerlink: async (ctx) => { ctx.stats.scanned += scanned; } }),
    });
  const empty = await run(0);
  assert.equal(empty.store.sources.careerlink.status, 'error');
  assert.equal(empty.store.records[0].closedAt, undefined);
  // Đọc được trang mà không còn thấy tin này nữa thì tin đã đóng thật.
  const normal = await run(40);
  assert.equal(normal.store.sources.careerlink.status, 'ok');
  assert.equal(normal.store.records[0].closedAt, TODAY);
});

test('nguồn API: thiếu khoá thì bỏ qua, có khoá thì không vượt hạn mức ngày', async () => {
  const run = (state, env, now = NOW) => collectAll({
    config: only('jooble', 'google-jobs'), store: storeWith([]), state, env, http, now,
    load: sourceThat(Object.fromEntries(['jooble', 'google-jobs'].map((id) => [id, async (ctx) => {
      for (const query of ctx.placeQueries()) if (query) ctx.spend();
    }]))),
  });
  const missing = await run({}, {});
  assert.deepEqual(missing.report.results.map((result) => result.status), ['missing-key', 'missing-key']);

  const env = { JOOBLE_API_KEY: 'x', SERPAPI_KEY: 'y' };
  let state = {};
  const used = [];
  for (let index = 0; index < 6; index += 1) {
    const result = await run(state, env);
    state = result.state;
    used.push([state.quota.jooble.used, state.quota['google-jobs'].used]);
  }
  assert.deepEqual(used, [[24, 8], [48, 8], [72, 8], [96, 8], [96, 8], [96, 8]]);
  const tomorrow = await run(state, env, NOW + 86_400_000);
  assert.deepEqual([tomorrow.state.quota.jooble.used, tomorrow.state.quota['google-jobs'].used], [24, 8]);
});

test('nguồn API: khoá sai hoặc hết lượt thì báo bằng lời dễ hiểu', async () => {
  const messageFor = async (status) => {
    const { report } = await collectAll({
      config: only('jooble'), store: storeWith([]), state: {}, env: { JOOBLE_API_KEY: 'x' }, http, now: NOW,
      load: sourceThat({ jooble: async () => { throw new HttpError(status, 'API Jooble'); } }),
    });
    return report.results[0].message;
  };
  assert.match(await messageFor(403), /JOOBLE_API_KEY không đúng/);
  assert.match(await messageFor(429), /hết lượt gọi miễn phí/);
  assert.match(await messageFor(500), /HTTP 500/);
});

test('nguồn API: khoá không lọt vào thông báo được lưu lại', async () => {
  const { store, report } = await collectAll({
    config: only('google-jobs'), store: storeWith([]), state: {}, env: { SERPAPI_KEY: ' KHOA-BI-MAT ' }, http, now: NOW,
    load: sourceThat({ 'google-jobs': async () => { throw new Error('SerpApi: khoá KHOA-BI-MAT không hợp lệ'); } }),
  });
  assert.equal(report.results[0].message, 'SerpApi: khoá *** không hợp lệ');
  assert.ok(!JSON.stringify(store).includes('KHOA-BI-MAT'));
});

test('thống kê: chỉ tính việc đúng mảng, số liệu ít thì không đưa ra trung vị', () => {
  const salary = (min, max) => ({ min: min * 1e6, max: max * 1e6, currency: 'VND' });
  const { stats } = publish([
    record({ salary: salary(10, 14), skills: ['Kotlin', 'Java'] }),
    record({ salary: salary(20, 30), skills: ['Kotlin'] }),
    record({ title: 'Flutter Developer', skills: ['Flutter'] }),
    record({ title: 'UI/UX Designer', postedAt: '2026-11-30' }),
  ]);
  const { android, all } = stats.groups;
  assert.equal(android.open, 2);
  assert.equal(all.open, 3);
  assert.equal(android.newThisWeek, 2);
  assert.deepEqual(android.skills, [{ name: 'Kotlin', count: 2 }, { name: 'Java', count: 1 }]);
  assert.equal(android.salary.median, null);
  assert.deepEqual(android.salary.bands.filter((band) => band.count).map((band) => band.from), [10, 20]);
  assert.deepEqual(android.locations['ha-noi'], { core: 2, related: 1 });
  assert.deepEqual(android.locations['hai-duong'], { core: 0, related: 0 });
});

test('thống kê theo tuần bắt đầu từ ngày theo dõi, tính cả tin đã đóng', () => {
  const { stats } = publish(
    [record({ postedAt: '2026-12-22' }), record({ postedAt: '2026-12-23', closedAt: '2026-12-27' }), record({ postedAt: '2026-11-01' }), record({ postedAt: TODAY })],
    config,
    { trackingSince: '2026-12-16' },
  );
  assert.deepEqual(stats.groups.android.weekly, [
    { week: '2026-12-14', count: 0 }, { week: '2026-12-21', count: 2 }, { week: '2026-12-28', count: 1 },
  ]);
});

test('kho trống vẫn xuất bản được', () => {
  const data = publish([], config, { updatedAt: null });
  assert.equal(data.jobs.generatedAt, null);
  assert.deepEqual(data.jobs.jobs, []);
  assert.equal(data.stats.groups.all.open, 0);
});
