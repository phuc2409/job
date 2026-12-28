import { squish } from '../../shared/text.js';
import { attrOf, findAll, findOne, parseHtml, previousOf, textOf } from '../html.js';
import { parseExperienceText } from '../normalize/experience.js';
import { parseSalaryText } from '../normalize/salary.js';
import { createWebSource } from './web.js';

const ORIGIN = 'https://www.careerlink.vn';

export function parseList(html) {
  return findAll(parseHtml(html), 'li[data-job-id]')
    .map((card) => {
      const link = findOne(card, 'a[data-split-view-job]');
      const href = attrOf(link, 'href') ?? attrOf(findOne(card, 'a[href^="/tim-viec-lam/"]'), 'href');
      if (!href) return null;
      return {
        id: attrOf(card, 'data-job-id'),
        url: new URL(href.split('?')[0], ORIGIN).href,
        title: squish(attrOf(link, 'title')) || textOf(link),
        company: textOf(findOne(card, 'a[href^="/viec-lam-cua/"]')),
        places: findAll(card, 'a[href*="/tim-viec-lam-tai/"]').map((region) => ({
          ward: textOf(previousOf(region, '[data-testid="job-row-wards"]')).replace(/,$/, ''),
          region: textOf(region),
        })),
        salary: parseSalaryText(textOf(findOne(card, '[class*="__salary"]'))),
        experience: parseExperienceText(findAll(card, 'ul li').map(textOf).find((chip) => /kinh nghiệm/i.test(chip))),
      };
    })
    .filter((item) => item?.id && item.title);
}

export const collect = createWebSource({
  id: 'careerlink',
  listUrl: (keyword, page) => `${ORIGIN}/viec-lam/k/${encodeURIComponent(keyword)}${page > 1 ? `?page=${page}` : ''}`,
  parseList,
  pages: { core: 3, related: 3 },
  pageSize: 40,
});
