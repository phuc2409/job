import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BlockedError, createHttp, DisallowedError, HttpError } from '../pipeline/http.js';
import { parseRobots } from '../pipeline/robots.js';

const reply = (body, status = 200, headers = {}) => new Response(body, { status, headers });

/** Máy chủ giả: routes là { 'đường dẫn': [các phản hồi lần lượt] }. */
function setup(routes, options = {}) {
  const calls = [];
  const waits = [];
  const http = createHttp({
    botName: 'JobListBot',
    delayMs: 0,
    sleep: async (ms) => waits.push(ms),
    fetchImpl: async (url, init) => {
      const { pathname, search } = new URL(url);
      calls.push({ path: pathname + search, headers: init.headers });
      const queue = routes[pathname + search] ?? routes[pathname] ?? [];
      const next = queue.length > 1 ? queue.shift() : queue[0];
      if (next instanceof Error) throw next;
      return next ? next.clone() : reply('', 404);
    },
    ...options,
  });
  return { http, calls, waits };
}

test('robots: luật dài nhất thắng, ký tự đại diện và dấu kết thúc', () => {
  const robots = parseRobots(
    'User-agent: *\nDisallow: /api/*\nAllow: /api/keyword\nDisallow: /*_rsc=\nDisallow: /en/jobseeker$\nCrawl-delay: 5',
    'JobListBot',
  );
  assert.equal(robots.allows('/viec-lam/android-k-vi.html'), true);
  assert.equal(robots.allows('/api/jobs'), false);
  assert.equal(robots.allows('/api/keyword'), true);
  assert.equal(robots.allows('/viec-lam?_rsc=1'), false);
  assert.equal(robots.allows('/en/jobseeker'), false);
  assert.equal(robots.allows('/en/jobseeker/search'), true);
  assert.equal(robots.crawlDelayMs, 5000);
});

test('robots: nhóm dành riêng cho bot khác không áp dụng, nhóm trùng tên được gộp', () => {
  const text = 'User-agent: ClaudeBot\nUser-agent: GPTBot\nDisallow: /\n\nUser-Agent: *\nDisallow: /a\nUser-Agent: *\nAllow: /b';
  const robots = parseRobots(text, 'JobListBot');
  assert.equal(robots.allows('/viec-lam'), true);
  assert.equal(robots.allows('/a'), false);
  assert.equal(parseRobots('User-agent: JobListBot\nDisallow: /', 'JobListBot').allows('/x'), false);
  assert.equal(parseRobots('', 'JobListBot').allows('/x'), true);
});

test('http: đọc robots.txt đúng một lần và tự xưng tên', async () => {
  const { http, calls } = setup({ '/robots.txt': [reply('User-agent: *\nDisallow: /cam')], '/ok': [reply('xin chào')] });
  assert.equal(await http.getText('https://a.vn/ok'), 'xin chào');
  await http.getText('https://a.vn/ok');
  assert.deepEqual(calls.map((call) => call.path), ['/robots.txt', '/ok', '/ok']);
  assert.match(calls[0].headers['user-agent'], /JobListBot/);
  await assert.rejects(http.getText('https://a.vn/cam/1'), DisallowedError);
});

test('http: robots.txt lỗi tạm thời thì đọc lại, không đọc được thì không vào trang', async () => {
  const flaky = setup({ '/robots.txt': [reply('', 503), reply('User-agent: *\nDisallow: /cam')], '/ok': [reply('ok')] });
  assert.equal(await flaky.http.getText('https://a.vn/ok'), 'ok');
  await assert.rejects(flaky.http.getText('https://a.vn/cam'), DisallowedError);

  for (const status of [500, 429]) {
    const down = setup({ '/robots.txt': [reply('', status)], '/ok': [reply('ok')] });
    await assert.rejects(down.http.getText('https://a.vn/ok'), (error) => error.status === status);
    assert.ok(!down.calls.some((call) => call.path === '/ok'));
  }
});

test('http: bị Cloudflare chặn thì dừng ngay, không thử lại', async () => {
  for (const response of [reply('<title>Just a moment...</title>', 403), reply('x', 403, { 'cf-mitigated': 'challenge' })]) {
    const { http, calls } = setup({ '/': [response] });
    await assert.rejects(http.getText('https://a.vn/'), BlockedError);
    assert.equal(calls.filter((call) => call.path === '/').length, 1);
  }
});

test('http: nhận ra trang bắt nhập captcha dù trả về mã 200, không nhầm trang có nhúng captcha', async () => {
  const challenge = String.raw`<title>CareerLink</title><script>push("{\"children\":[\"(challenge)\",{\"children\":[\"captcha\"")</script>`;
  const normal = '<title>Việc làm Android</title><script src="/recaptcha/api.js"></script><p>Verify you are human khi đăng nhập</p>';
  const { http } = setup({ '/chan': [reply(challenge)], '/thuong': [reply(normal)] });
  await assert.rejects(http.getText('https://a.vn/chan'), BlockedError);
  assert.equal(await http.getText('https://a.vn/thuong'), normal);
});

test('http: lỗi tạm thời thì thử lại, lỗi 404 thì không', async () => {
  const flaky = setup({ '/x': [reply('', 502), new TypeError('mất mạng'), reply('được rồi')] });
  assert.equal(await flaky.http.getText('https://a.vn/x'), 'được rồi');
  const missing = setup({});
  await assert.rejects(missing.http.getText('https://a.vn/mat'), (error) => error instanceof HttpError && error.status === 404);
  assert.equal(missing.calls.filter((call) => call.path === '/mat').length, 1);
});

test('http: tôn trọng Retry-After và không để lộ khoá API trong lỗi', async () => {
  const busy = setup({ '/x': [reply('', 429, { 'retry-after': '7' }), reply('ok')] });
  await busy.http.getText('https://a.vn/x');
  assert.ok(busy.waits.includes(7000));

  const failing = setup({ '/api/KHOA-BI-MAT': [reply('', 403)] });
  await assert.rejects(
    failing.http.postJson('https://a.vn/api/KHOA-BI-MAT', {}, { robots: false, label: 'API Jooble' }),
    (error) => !error.message.includes('KHOA-BI-MAT') && error.message.includes('API Jooble'),
  );
});

test('http: giữ khoảng nghỉ giữa hai lần truy cập cùng một trang', async () => {
  const { http, waits } = setup({ '/x': [reply('ok')] }, { delayMs: 5000 });
  await Promise.all([http.getText('https://a.vn/x'), http.getText('https://a.vn/x')]);
  assert.equal(waits.filter((ms) => ms > 4000).length, 2);
});
