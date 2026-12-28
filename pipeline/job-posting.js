import { textContent } from 'domutils';
import { squish } from '../shared/text.js';
import { findAll, htmlToText, parseHtml } from './html.js';
import { parseDate } from './normalize/date.js';
import { parseExperienceRequirements } from './normalize/experience.js';
import { parseBaseSalary } from './normalize/salary.js';

/** Đọc dữ liệu schema.org/JobPosting mà các trang tuyển dụng gắn sẵn trong trang chi tiết. */

function findPosting(node) {
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findPosting(item);
      if (found) return found;
    }
    return null;
  }
  if (!node || typeof node !== 'object') return null;
  if ([node['@type']].flat().includes('JobPosting')) return node;
  return findPosting(node['@graph']);
}

function readPlaces(posting) {
  return [posting.jobLocation ?? []].flat().flatMap((place) => {
    const address = place?.address ?? place;
    if (!address) return [];
    if (typeof address === 'string') return [{ address: squish(address) }];
    const result = {
      ward: squish(address.addressLocality),
      region: squish(address.addressRegion),
      address: squish(address.streetAddress),
    };
    return result.ward || result.region || result.address ? [result] : [];
  });
}

export function readJobPosting(html) {
  let posting = null;
  for (const script of findAll(parseHtml(html), 'script[type="application/ld+json"]')) {
    const raw = textContent(script);
    if (posting || !raw.includes('JobPosting')) continue;
    try {
      posting = findPosting(JSON.parse(raw));
    } catch {
      // Dữ liệu hỏng ở một thẻ không ảnh hưởng tới các thẻ khác.
    }
  }
  if (!posting) return null;

  return {
    title: squish(htmlToText(posting.title)),
    company: squish(htmlToText(posting.hiringOrganization?.name)),
    description: htmlToText(
      [posting.description, posting.skills, posting.qualifications, posting.responsibilities]
        .flat()
        .filter((part) => typeof part === 'string')
        .join(' . '),
    ),
    places: readPlaces(posting),
    locationType: posting.jobLocationType,
    salary: parseBaseSalary(posting.baseSalary),
    experience: parseExperienceRequirements(posting.experienceRequirements),
    postedAt: parseDate(posting.datePosted),
    expiresAt: parseDate(posting.validThrough),
  };
}
