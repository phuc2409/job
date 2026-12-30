import { pathToFileURL } from 'node:url';
import { config } from '../config/index.js';
import { assertConfig } from '../shared/config-check.js';
import { createSiteFinder, listSources } from '../shared/sources.js';
import { normalize } from '../shared/text.js';
import { createClassifier } from './classify.js';
import { groupDuplicates } from './dedupe.js';
import { paths, writeJson } from './files.js';
import { vnDate } from './normalize/date.js';
import { createLocator, placeLabel } from './normalize/location.js';
import { toVnd } from './normalize/salary.js';
import { buildStats } from './stats.js';
import { loadStore } from './store.js';

const unique = (items) => [...new Set(items)];
const latest = (values) => values.filter(Boolean).sort().at(-1) ?? null;

/** "Quận Cầu Giấy, Hà Nội" và "Cầu Giấy, Hà Nội" là một nơi, chỉ hiện một lần. */
function uniquePlaces(records) {
  const labels = new Map();
  for (const label of records.flatMap((record) => record.places.map(placeLabel)).filter(Boolean)) {
    const key = normalize(label).replace(/^(quan|phuong|xa|huyen|thanh pho|tp) (?!\d)/, '');
    if (!labels.has(key)) labels.set(key, label);
  }
  return [...labels.values()].slice(0, 4);
}

/**
 * Trả về hàm đọc các link của một tin, mỗi link ghi rõ thuộc nguồn nào. Tin đến qua API có thể nằm ở nhiều
 * trang: link TopCV lấy qua Google Jobs thuộc nguồn TopCV, nơi không có trong cấu hình thì giữ tên của nó, và
 * link của nguồn đang tắt bị bỏ.
 */
function createLinkReader(sources) {
  const siteOf = createSiteFinder(sources);
  const direct = new Set(sources.filter((source) => source.via === 'web').map((source) => source.id));
  return ({ source, url, publisher, links = [] }) => {
    if (direct.has(source)) return [{ source, url }];
    return [{ url, publisher }, ...links].flatMap((link) => {
      const site = siteOf(link.url);
      if (site && !site.enabled) return [];
      if (site && site.id !== source) return [{ source: site.id, url: link.url }];
      return [{ source, url: link.url, ...(link.publisher ? { publisher: link.publisher } : {}) }];
    });
  };
}

/** Ghép các tin trùng thành một việc duy nhất để hiển thị. */
function toJob(group, { order, usdToVnd }) {
  const members = [...group].sort(
    (a, b) =>
      Number(Boolean(a.record.closedAt)) - Number(Boolean(b.record.closedAt)) ||
      Number(Boolean(b.record.salary)) - Number(Boolean(a.record.salary)) ||
      order(a.record.source) - order(b.record.source),
  );
  const records = members.map((member) => member.record);
  const open = records.filter((record) => !record.closedAt);
  const shown = open.length ? open : records;
  const [main] = members;

  const categories = new Map();
  for (const { categories: matches } of members) {
    for (const { id, match } of matches) if (categories.get(id) !== 'core') categories.set(id, match);
  }

  // Mã của tin thấy đầu tiên không đổi khi có thêm nguồn khác, nhờ vậy tin đã lưu không bị mất.
  const oldest = [...records].sort((a, b) => (a.firstSeenAt + a.key < b.firstSeenAt + b.key ? -1 : 1))[0];
  const salary = shown.find((record) => record.salary)?.salary ?? null;
  const vnd = toVnd(salary, usdToVnd);

  // Có tin ghi rõ Hải Dương thì bỏ chữ "Hải Phòng" của tin kia, vì đó chỉ là cách ghi chung chung.
  const sure = new Set(members.flatMap((member) => member.locations.filter((id) => !member.unsure.includes(id))));
  const parents = new Set(members.flatMap((member) => member.parents));
  const locations = unique(members.flatMap((member) => member.locations)).filter((id) => sure.has(id) || !parents.has(id));

  // Mỗi nơi đăng chỉ hiện một link, dù tin đến bằng nhiều đường.
  const links = new Map();
  for (const link of shown.flatMap((record) => record.links).sort((a, b) => order(a.source) - order(b.source))) {
    const id = `${link.source}|${link.publisher ?? ''}`;
    if (!links.has(id)) links.set(id, link);
  }

  return {
    id: oldest.key.replace(':', '-'),
    keys: records.map((record) => record.key.replace(':', '-')).sort(),
    title: main.record.title,
    company: main.record.company,
    categories: [...categories].map(([id, match]) => ({ id, match })),
    locations,
    places: uniquePlaces(shown),
    remote: shown.some((record) => record.remote),
    salary: salary ? { ...salary, minVnd: vnd.min, maxVnd: vnd.max } : null,
    experience: shown.find((record) => record.experience)?.experience ?? null,
    skills: unique(shown.flatMap((record) => record.skills)),
    postedAt: latest(shown.map((record) => record.postedAt)),
    expiresAt: latest(shown.map((record) => record.expiresAt)),
    firstSeenAt: records.map((record) => record.firstSeenAt).sort()[0],
    links: [...links.values()],
    closed: open.length === 0,
    ...(open.length ? {} : { closedAt: latest(records.map((record) => record.closedAt)) }),
  };
}

/**
 * Dựng dữ liệu công khai từ kho tin theo cấu hình hiện tại. Vì chạy lại mỗi lần xuất bản nên khi bạn
 * tắt một nguồn hoặc sửa quy tắc xếp loại, trang thay đổi ngay mà không cần lấy tin lại.
 */
export function buildPublicData({ config: settings, store, now = Date.now() }) {
  const { categories, locations, sources, site } = settings;
  const classifier = createClassifier(categories);
  const locator = createLocator(locations);
  const today = vnDate(now);
  const enabled = new Set(sources.filter((source) => source.enabled).map((source) => source.id));
  const listed = listSources(sources);
  const order = (id) => listed.findIndex((source) => source.id === id);
  const linksOf = createLinkReader(sources);

  const items = store.records
    .filter((record) => enabled.has(record.source))
    .map((record) => ({ ...record, links: linksOf(record) }))
    .filter((record) => record.links.length)
    .map((record) => {
      const ids = locator.locate(record.places, record.title);
      return {
        record: record.expiresAt && record.expiresAt < today && !record.closedAt ? { ...record, closedAt: today } : record,
        categories: classifier.classify(record.title, record.skills),
        locations: ids,
        unsure: locator.unsure(record.places, ids),
        parents: locations.filter(({ id, within }) => within && ids.includes(id)).map(({ within }) => within),
      };
    })
    .filter((item) => item.categories.length && (item.locations.length || item.record.remote));

  const jobs = groupDuplicates(items).map((group) => toJob(group, { order, usdToVnd: site.usdToVnd }));
  const sortKey = (job) => `${job.postedAt ?? vnDate(job.firstSeenAt)}|${job.firstSeenAt}|${job.id}`;
  jobs.sort((a, b) => (sortKey(a) < sortKey(b) ? 1 : -1));

  const published = jobs.filter((job) => !job.closed).map(({ closed, ...job }) => job);

  // Là null khi chưa lấy tin lần nào.
  const generatedAt = store.updatedAt;
  return {
    jobs: {
      schema: 1,
      generatedAt,
      sources: listed
        .filter((source) => source.enabled)
        .map(({ id, name, homepage, through, rest }) => ({
          id,
          name,
          homepage,
          ...(through ? { through: sources.find((source) => source.id === through).name } : {}),
          ...(rest ? { rest } : {}),
          status: store.sources[through ?? id]?.status ?? 'pending',
          lastOkAt: store.sources[through ?? id]?.lastOkAt ?? null,
          jobs: published.filter((job) => job.links.some((link) => link.source === id)).length,
        }))
        // Nguồn chưa có khoá API thì chưa lấy được tin nào, không kể ra với người xem.
        .filter(({ status, lastOkAt }) => status !== 'missing-key' || lastOkAt),
      jobs: published,
    },
    stats: buildStats({ jobs, categories, locations, trackingSince: store.trackingSince, today, generatedAt }),
  };
}

export async function publish() {
  assertConfig(config);
  const data = buildPublicData({ config, store: await loadStore(vnDate()) });
  await writeJson(paths.jobs, data.jobs);
  await writeJson(paths.stats, data.stats);
  return data;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { jobs } = await publish();
  const core = jobs.jobs.filter((job) => job.locations.length && job.categories.some((category) => category.match === 'core'));
  console.log(`Đã xuất ${jobs.jobs.length} việc ra public/data, trong đó ${core.length} việc đúng mảng tại các địa điểm đã chọn.`);
}
