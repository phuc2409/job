import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildMessage, pickNewJobs, refreshSent, sendMessage } from '../pipeline/notify.js';
import { buildPublicData } from '../pipeline/publish.js';
import { config, NOW, record, storeWith, TODAY } from './helpers.js';

const { jobs } = buildPublicData({
  config, now: NOW,
  store: storeWith([
    record({ key: 'careerlink:n1', title: 'Android <Dev> & Kotlin', company: 'Alpha', salary: { min: 15e6, max: 20e6, currency: 'VND' } }),
    record({ key: 'careerlink:n2', title: 'UI/UX Designer', company: 'Beta' }),
    record({ key: 'careerlink:n3', title: 'Flutter Developer', company: 'Gamma' }),
  ]),
}).jobs;
const message = (list) => buildMessage({ ...config, jobs: list, siteName: 'Bến Việc', siteUrl: 'https://a.vn/?x=1&y=2' });

test('chỉ gửi việc đúng mảng và chưa gửi', () => {
  assert.deepEqual(pickNewJobs(jobs, {}).map((job) => job.company).sort(), ['Alpha', 'Beta']);
  assert.deepEqual(pickNewJobs(jobs, { 'careerlink-n1': '2026-12-27' }).map((job) => job.company), ['Beta']);
});

test('không gửi lại việc đã gửi, dù tắt nguồn cũ hay việc tuyển nhiều tháng', () => {
  const job = (...keys) => ({ ...pickNewJobs(jobs, {})[0], keys });
  // Hôm nay việc này xuất hiện thêm ở nguồn thứ hai, hôm sau nguồn đầu bị tắt.
  const sent = refreshSent({ 'careerlink-1': '2026-12-01' }, [job('careerlink-1', 'saramin-9')], TODAY);
  assert.deepEqual(sent, { 'careerlink-1': TODAY, 'saramin-9': TODAY });
  assert.deepEqual(pickNewJobs([job('saramin-9')], sent), []);
  // Đã gửi từ rất lâu mà vẫn đang tuyển thì nhớ tiếp, không còn tuyển thì quên đi cho nhẹ.
  assert.deepEqual(refreshSent({ a: '2026-05-01', b: '2026-05-01', c: '2026-12-20' }, [job('a')], TODAY), { a: TODAY, c: '2026-12-20' });
  assert.deepEqual(refreshSent({}, [job('moi')], TODAY), {});
});

test('tin nhắn được mã hoá an toàn và chia theo mảng', () => {
  const text = message(pickNewJobs(jobs, {}));
  assert.match(text, /^<b>2 việc mới trên Bến Việc<\/b>/);
  assert.match(text, /Android &lt;Dev&gt; &amp; Kotlin/);
  assert.match(text, /Alpha · Hà Nội · 15 – 20 triệu · hạn 20\/01/);
  assert.match(text, /href="https:\/\/a\.vn\/\?x=1&amp;y=2"/);
  assert.ok(text.indexOf('Lập trình Android') < text.indexOf('Thiết kế UI/UX'));
});

test('nhiều việc thì rút gọn để vừa một tin nhắn', () => {
  const many = Array.from({ length: 40 }, () => ({ ...pickNewJobs(jobs, {})[0], title: 'Lập trình viên Android '.repeat(5) }));
  const text = message(many);
  assert.ok(text.length < 4096);
  assert.match(text, /Còn 28 việc khác trên trang/);
});

test('lỗi Telegram không làm lộ mã bí mật của bot', async () => {
  const token = '123:MA-BI-MAT';
  const send = (fetchImpl) => sendMessage({ token, chatId: '@a', text: 'x', fetchImpl });
  await assert.rejects(send(async () => { throw new TypeError(`fetch failed ${token}`); }), (error) => !error.message.includes(token));
  await assert.rejects(send(async () => Response.json({ ok: false, description: 'chat not found' }, { status: 400 })), /chat not found/);
  await send(async () => Response.json({ ok: true }));
});
