import { squish } from '../../shared/text.js';
import { attrOf, closest, findAll, findOne, nextOf, parseHtml, textOf } from '../html.js';
import { parseExperienceText } from '../normalize/experience.js';
import { createWebSource } from './web.js';

const ORIGIN = 'https://saramin.vn';
const JOB_PATH = /^\/viec-lam\/[^/?#]+-(\d{8}-\d+)(?:[?#]|$)/;

export function parseList(html) {
  const items = new Map();
  for (const link of findAll(parseHtml(html), 'a[href^="/viec-lam/"]')) {
    const href = attrOf(link, 'href');
    const id = href.match(JOB_PATH)?.[1];
    const heading = findOne(link, 'h2, h3, h4');
    const title = squish(attrOf(link, 'data-truncate-tip')) || textOf(heading) || textOf(link);
    if (!id || !title || items.has(id)) continue;

    // Tin thường nằm trong <li>, tin nổi bật thì cả thẻ là một liên kết.
    const row = closest(link, 'li') ?? link;
    const region = textOf(nextOf(findOne(row, 'img[src*="location-icon"]'), 'span'));
    const lines = findAll(row, 'li, span').map(textOf);
    items.set(id, {
      id,
      url: new URL(href.split(/[?#]/)[0], ORIGIN).href,
      title,
      company: textOf(findOne(row, 'a[data-an-target="COMPANY"]')) || textOf(nextOf(heading, 'p')),
      places: region ? [{ region }] : [],
      experience: parseExperienceText(lines.find((line) => /^\S+ \d+ năm|kinh nghiệm|năm KN/i.test(line) && line.length < 40)),
    });
  }
  return [...items.values()];
}

export const collect = createWebSource({
  id: 'saramin',
  listUrl: (keyword, page) =>
    `${ORIGIN}/viec-lam/dia-diem?${new URLSearchParams({ keyword, ...(page > 1 ? { page: String(page) } : {}) })}`,
  parseList,
  pages: { core: 2, related: 2 },
  pageSize: 20,
});
