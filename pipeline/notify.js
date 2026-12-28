import { pathToFileURL } from 'node:url';
import { config } from '../config/index.js';
import { formatDate, formatSalary } from '../shared/format.js';
import { loadEnv, paths, readJson, writeJson } from './files.js';
import { addDays, vnDate } from './normalize/date.js';

/**
 * Gửi việc mới vào kênh Telegram. Cần hai biến môi trường TELEGRAM_BOT_TOKEN và TELEGRAM_CHAT_ID,
 * thiếu một trong hai thì bỏ qua. Chỉ gửi việc đúng mảng, tại các địa điểm đã khai báo.
 */

const MAX_JOBS = 12;
const REMEMBER_DAYS = 120;

const escape = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function pickNewJobs(jobs, sent) {
  return jobs.filter(
    (job) =>
      job.locations.length > 0 &&
      job.categories.some((category) => category.match === 'core') &&
      !job.keys.some((key) => sent[key]),
  );
}

/**
 * Việc đã gửi mà vẫn đang tuyển thì nhớ tiếp, kể cả mã của tin trùng mới xuất hiện ở trang khác. Nhờ vậy
 * không gửi lại khi bạn tắt một nguồn, hay khi một việc tuyển nhiều tháng liền.
 */
export function refreshSent(sent, jobs, today) {
  const oldest = addDays(today, -REMEMBER_DAYS);
  const kept = Object.fromEntries(Object.entries(sent).filter(([, day]) => day >= oldest));
  for (const { keys } of jobs) if (keys.some((key) => sent[key])) for (const key of keys) kept[key] = today;
  return kept;
}

export function buildMessage({ jobs, categories, locations, siteName, siteUrl }) {
  const nameOf = (id) => locations.find((location) => location.id === id)?.name ?? id;
  const shown = jobs.slice(0, MAX_JOBS);
  const lines = [`<b>${jobs.length} việc mới trên ${escape(siteName)}</b>`];

  for (const category of categories) {
    const mine = shown.filter((job) => job.categories.find((item) => item.match === 'core')?.id === category.id);
    if (!mine.length) continue;
    lines.push('', `<b>${escape(category.name)}</b>`);
    for (const job of mine) {
      const facts = [
        job.company,
        job.locations.map(nameOf).join(', '),
        formatSalary(job.salary),
        job.expiresAt ? `hạn ${formatDate(job.expiresAt)}` : null,
      ].filter(Boolean);
      lines.push(`• <a href="${escape(job.links[0].url)}">${escape(job.title)}</a>`, `   ${escape(facts.join(' · '))}`);
    }
  }
  if (jobs.length > shown.length) lines.push('', `Còn ${jobs.length - shown.length} việc khác trên trang.`);
  if (siteUrl) lines.push('', `<a href="${escape(siteUrl)}">Xem tất cả</a>`);
  return lines.join('\n');
}

export async function sendMessage({ token, chatId, text, fetchImpl = fetch }) {
  let response;
  try {
    response = await fetchImpl(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true } }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    // Không in lỗi gốc vì địa chỉ có chứa mã bí mật của bot.
    throw new Error(`Không kết nối được Telegram (${error.name})`);
  }
  const result = await response.json().catch(() => ({}));
  if (!result.ok) throw new Error(`Telegram từ chối: ${result.description ?? `HTTP ${response.status}`}`);
}

async function main() {
  loadEnv();
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chatId, SITE_URL } = process.env;
  if (!token || !chatId) {
    console.log('Bỏ qua Telegram: chưa có TELEGRAM_BOT_TOKEN hoặc TELEGRAM_CHAT_ID.');
    return;
  }

  const { jobs } = await readJson(paths.jobs, { jobs: [] });
  const state = await readJson(paths.state, {});
  const today = vnDate();
  const sent = refreshSent(state.telegram?.sent ?? {}, jobs, today);
  const fresh = pickNewJobs(jobs, sent);

  if (fresh.length) {
    const { site, categories, locations } = config;
    const text = buildMessage({ jobs: fresh, categories, locations, siteName: site.name, siteUrl: SITE_URL || site.url });
    await sendMessage({ token, chatId, text });
    for (const { keys } of fresh) for (const key of keys) sent[key] = today;
  }
  await writeJson(paths.state, { ...state, telegram: { sent } });
  console.log(fresh.length ? `Telegram: đã gửi ${fresh.length} việc mới.` : 'Telegram: không có việc mới để gửi.');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
