import { normalize, squish, stripMarks } from '../../shared/text.js';
import { childText, findAll, parseXml } from '../html.js';
import { vnDate } from '../normalize/date.js';

/**
 * 123job chặn chương trình tự động ở các trang web của họ, nhưng mở sẵn kênh RSS cho việc này. Kênh chỉ có tin
 * đăng trong ba ngày gần nhất và nhiều nhất 100 tin, không có lương và hạn nộp.
 */

const ORIGIN = 'https://123job.vn';
const FULL_FEED = 100;

/** Trang này gom cả bài đăng trên mạng xã hội, đứng tên cá nhân và không kiểm chứng được. Chỉ nhận tin của tổ chức. */
const ORGANIZATION =
  /\b(cong ty|cty|tnhh|tap doan|ngan hang|he thong|trung tam|dai hoc|cao dang|hoc vien|benh vien|group|\w*bank|corp|corporation|company|jsc|ltd|llc|inc|holdings?)\b/;
export const isOrganization = (name) => ORGANIZATION.test(normalize(name));

const dashed = (text) => squish(text).replace(/ /g, '-');
const feedUrl = (location, keyword) =>
  `${ORIGIN}/rss/index?q=${encodeURIComponent(`việc-làm-${keyword ? `${dashed(keyword)}-` : ''}tại-${dashed(location.name)}`)}`;

/** Link trong RSS bị thiếu dấu gạch và không mở được, nên dựng lại từ tên việc đúng theo cách của 123job. */
function jobUrl(title, id) {
  const slug = stripMarks(title).toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/[\s-]+/g, '-');
  return `${ORIGIN}/viec-lam/${slug}-${id}`;
}

/** Nơi làm việc nằm trong các link kèm theo: ".../việc-làm-tại-Quận-Ba-Đình,Hà-Nội". */
function parsePlaces(description) {
  const places = [...description.matchAll(/việc-làm-tại-([^&#'"<\s]+)/g)].map(([, name]) => {
    const [region, ...ward] = name.replace(/-/g, ' ').split(',').reverse();
    return { ward: ward.reverse().join(', '), region };
  });
  // Đã có quận thì bỏ mục chỉ ghi tên tỉnh, thành phố đó.
  return places.filter(({ ward, region }) => ward || !places.some((other) => other.ward && other.region === region));
}

export function parseFeed(xml) {
  return findAll(parseXml(xml), 'item').map((item) => {
    const read = (name) => childText(item, name);
    const id = read('guid').split(':').at(-1);
    const company = read('source');
    const title = read('title');
    const name = title.endsWith(` - ${company}`) ? title.slice(0, -company.length - 3).trim() : title;
    const description = read('description');
    const time = Date.parse(read('pubDate'));
    return {
      id,
      url: jobUrl(name, id),
      title: name,
      company: company.replace(/\b(tnhh|mtv|cp|jsc)\b/gi, (word) => word.toUpperCase()),
      places: parsePlaces(description),
      description: description.split('xem thêm')[0],
      postedAt: time ? vnDate(time) : null,
      time,
      // Tin do nhà tuyển dụng tự đăng thì có link tới trang công ty.
      trusted: isOrganization(company) || /việc-làm-(?!tại-)/.test(description),
    };
  });
}

export async function collect(ctx) {
  const jobs = new Map();
  const read = async (location, keyword) => {
    const xml = await ctx.attempt(() =>
      ctx.http.getText(feedUrl(location, keyword)).catch((error) => {
        // Không có tin nào khớp thì trang trả về 404.
        if (error.status === 404) return '';
        throw error;
      }),
    );
    const items = parseFeed(xml);
    for (const job of items) jobs.set(job.id, job);
    return items;
  };
  for (const location of ctx.locations) {
    const items = await read(location);
    // Kênh chung chưa đầy, hoặc nối được với lần đọc trước, thì đã gom hết tin mới ở nơi này.
    const oldest = Math.min(...items.map((job) => job.time));
    if (items.length < FULL_FEED || oldest <= Date.parse(ctx.lastOkAt)) continue;
    for (const { keyword } of ctx.queries) await read(location, keyword);
  }
  ctx.stats.scanned += jobs.size;
  for (const { trusted, time, ...job } of jobs.values()) if (trusted && ctx.isWanted(job)) ctx.add(job);
}
