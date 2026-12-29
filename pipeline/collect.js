import { config } from '../config/index.js';
import { assertConfig } from '../shared/config-check.js';
import { loadEnv, paths, readJson, writeJson } from './files.js';
import { createHttp } from './http.js';
import { vnDate } from './normalize/date.js';
import { collectAll } from './run.js';
import { isOlderThan, loadStore, saveStore } from './store.js';

/**
 * Lấy tin từ các nguồn và cập nhật data/store.json.
 *   npm run collect                              chạy mọi nguồn đang bật
 *   npm run collect -- --only=careerlink,jooble  chỉ chạy một vài nguồn
 *   npm run collect -- --if-older-than=4         bỏ qua nếu dữ liệu vừa được cập nhật chưa tới 4 giờ
 */

const LABELS = {
  ok: 'xong',
  partial: 'THIẾU',
  skipped: 'bỏ qua',
  blocked: 'BỊ CHẶN',
  disallowed: 'KHÔNG ĐƯỢC PHÉP',
  error: 'LỖI',
  'missing-key': 'thiếu khoá',
};

loadEnv();
assertConfig(config);

const option = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);

const only = option('only')?.split(',');
const unknown = only?.filter((id) => !config.sources.some((source) => source.id === id)) ?? [];
if (unknown.length) {
  console.error(`Không có nguồn: ${unknown.join(', ')}. Các nguồn hiện có: ${config.sources.map((source) => source.id).join(', ')}`);
  process.exit(1);
}

const today = vnDate();
const saved = await loadStore(today);
const hours = Number(option('if-older-than') ?? 0);
if (!isOlderThan(saved.updatedAt, hours)) {
  console.log(`Dữ liệu vừa được cập nhật chưa tới ${hours} giờ, lượt này không lấy lại.`);
  process.exit(0);
}

const http = createHttp({ botName: config.site.botName, delayMs: config.collecting.delayMs });

const { store, state, report } = await collectAll({
  config,
  store: saved,
  state: await readJson(paths.state, {}),
  env: process.env,
  http,
  only,
});

await saveStore(store);
await writeJson(paths.state, state);

for (const { source, status, message, stats, records, seconds } of report.results) {
  const summary = `đọc ${stats.scanned} tin, giữ ${records.length}, ${seconds.toFixed(0)} giây`;
  const detail = [status === 'ok' || records.length ? summary : '', message].filter(Boolean).join('. ');
  console.log(`  ${source.name.padEnd(13)} ${LABELS[status].padEnd(11)} ${detail}`);
  if (stats.dropped) console.warn(`    Cảnh báo: bỏ ${stats.dropped} tin của ${source.name} vì thiếu tên hoặc đường link. Có thể trang nguồn vừa đổi cấu trúc.`);
  if (process.env.GITHUB_ACTIONS && ['partial', 'blocked', 'disallowed', 'error'].includes(status)) {
    console.log(`::warning title=Nguồn ${source.name}::${message}`);
  }
}
const open = store.records.filter((record) => !record.closedAt).length;
console.log(`Kho tin: ${open} tin đang mở, ${report.added} tin mới, ${store.records.length - open} tin đã đóng.`);

if (!report.succeeded) {
  console.error('Không lấy được tin từ nguồn nào. Dữ liệu cũ được giữ nguyên.');
  process.exitCode = 1;
}
