import { paths, readJson, writeText } from './files.js';
import { addDays, daysBetween, vnDate } from './normalize/date.js';

/** Sau số ngày này thì đóng tin dù nguồn đang lỗi, tránh giữ mãi tin cũ. */
const GIVE_UP_DAYS = 21;

function emptyStore(today) {
  return { schema: 1, trackingSince: today, updatedAt: null, sources: {}, records: [] };
}

export async function loadStore(today) {
  return readJson(paths.store, emptyStore(today));
}

/** Dữ liệu đã cũ ít nhất ngần này giờ chưa. Chưa lấy tin lần nào thì coi như đã cũ. */
export const isOlderThan = (updatedAt, hours, now = Date.now()) => !(now - Date.parse(updatedAt) < hours * 3_600_000);

/** Mỗi tin một dòng, để thay đổi trên GitHub dễ đọc và nhẹ. */
export async function saveStore(store) {
  const { records, ...head } = store;
  const sorted = [...records].sort((a, b) => (a.key < b.key ? -1 : 1));
  const headText = JSON.stringify(head, null, 2).slice(0, -2);
  const lines = sorted.map((record) => `    ${JSON.stringify(record)}`).join(',\n');
  await writeText(paths.store, `${headText},\n  "records": [${lines ? `\n${lines}\n  ` : ''}]\n}\n`);
}

/** Đưa các tin vừa lấy vào kho, giữ lại ngày thấy lần đầu và thông tin chi tiết đã có. */
export function mergeRecords(existing, incoming, nowIso) {
  const byKey = new Map(existing.map((record) => [record.key, record]));
  let added = 0;
  for (const record of incoming) {
    const old = byKey.get(record.key);
    if (!old) added += 1;
    const base = old && old.detailedAt && !record.detailedAt ? { ...old, lastSeenAt: record.lastSeenAt } : { ...old, ...record };
    const { closedAt, ...open } = base;
    byKey.set(record.key, { ...open, firstSeenAt: old?.firstSeenAt ?? nowIso });
  }
  return { records: [...byKey.values()], added };
}

/** Đánh dấu tin hết hạn hoặc không còn trên nguồn, và bỏ hẳn tin đã đóng từ lâu. */
export function closeRecords(records, { today, sources, statuses, collecting }) {
  const byId = new Map(sources.map((source) => [source.id, source]));
  return records
    .map((record) => {
      if (record.closedAt) return record;
      const missing = daysBetween(vnDate(record.lastSeenAt), today);
      const patience = byId.get(record.source)?.closeAfterMissingDays ?? collecting.closeAfterMissingDays;
      const expired = record.expiresAt && record.expiresAt < today;
      const age = daysBetween(record.postedAt ?? vnDate(record.firstSeenAt), today);
      const tooOld = !record.expiresAt && age > collecting.closeAfterDays;
      const gone = missing > (statuses[record.source] === 'ok' ? patience : GIVE_UP_DAYS);
      return expired || tooOld || gone ? { ...record, closedAt: today } : record;
    })
    .filter((record) => !record.closedAt || record.closedAt >= addDays(today, -collecting.keepClosedDays));
}
