import { squish } from '../shared/text.js';
import { experienceFromTitle } from './normalize/experience.js';
import { isRemoteJob } from './normalize/remote.js';

/** Chỉ nhận địa chỉ web thông thường, chặn các dạng như "javascript:". */
export function safeUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * Đổi một tin từ bất kỳ nguồn nào về cùng một dạng để lưu lại.
 * Mô tả công việc chỉ dùng để nhận ra kỹ năng và hình thức làm việc, không được lưu.
 */
export function toRecord(source, item, { classifier, nowIso }) {
  const url = safeUrl(item.url);
  const title = squish(item.title);
  if (!url || !title || !item.id) return null;
  const places = (item.places ?? [])
    .map((place) => ({
      ward: squish(place.ward).slice(0, 80),
      region: squish(place.region).slice(0, 80),
      address: squish(place.address).slice(0, 160),
    }))
    .filter((place) => place.ward || place.region || place.address);

  return {
    key: `${source}:${item.id}`,
    source,
    url,
    title,
    company: squish(item.company),
    places,
    remote: item.remote === true || isRemoteJob(item),
    salary: item.salary ?? null,
    experience: item.experience ?? experienceFromTitle(title),
    postedAt: item.postedAt ?? null,
    expiresAt: item.expiresAt ?? null,
    skills: classifier.findSkills(title, item.skills, item.description),
    ...(item.publisher ? { publisher: squish(item.publisher) } : {}),
    // Các nơi khác cũng đăng việc này, ngoài url ở trên.
    ...(item.links ? { links: item.links.map(({ url: link, publisher }) => ({ url: safeUrl(link), publisher: squish(publisher) })).filter((link) => link.url) } : {}),
    detailedAt: item.detailed ? nowIso : null,
    lastSeenAt: nowIso,
  };
}
