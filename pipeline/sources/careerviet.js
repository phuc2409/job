import { slugify, squish } from '../../shared/text.js';
import { attrOf, findAll, findOne, parseHtml, textOf } from '../html.js';
import { parseDate } from '../normalize/date.js';
import { parseSalaryText } from '../normalize/salary.js';
import { createWebSource } from './web.js';

const ORIGIN = 'https://careerviet.vn';

export function parseList(html) {
  return findAll(parseHtml(html), '.job-item')
    .map((card) => {
      const link = findOne(card, 'a.job_link[data-id]');
      const href = attrOf(link, 'href');
      if (!href) return null;
      return {
        id: attrOf(link, 'data-id'),
        url: new URL(href.split('?')[0], ORIGIN).href,
        title: squish(attrOf(link, 'title')) || textOf(link),
        company: textOf(findOne(card, '.company-name')),
        places: findAll(card, '.location li').map((place) => ({ region: textOf(place) })),
        salary: parseSalaryText(textOf(findOne(card, '.salary'))),
        postedAt: parseDate(attrOf(findOne(card, '.time time'), 'datetime')),
      };
    })
    .filter((item) => item?.id && item.title);
}

export const collect = createWebSource({
  id: 'careerviet',
  listUrl: (keyword, page) => `${ORIGIN}/viec-lam/${slugify(keyword)}-k${page > 1 ? `-trang-${page}` : ''}-vi.html`,
  // Tìm trên cả nước trả về rất nhiều tin gần đúng, nên tin liên quan chỉ tìm trong từng tỉnh.
  cityUrl: (keyword, location, code) => `${ORIGIN}/viec-lam/${slugify(keyword)}-tai-${location.id}-kl${code}-vi.html`,
  parseList,
  pages: { core: 1, related: 0 },
  pageSize: 50,
});
