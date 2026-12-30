import { iconNames } from './icon-names.js';
import { normalize } from './text.js';

const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const isText = (value) => typeof value === 'string' && value.trim() !== '';

function checkIds(items, label, errors) {
  const seen = new Set();
  items.forEach((item, index) => {
    const where = `${label} thứ ${index + 1}${item?.name ? ` (${item.name})` : ''}`;
    if (!isText(item?.id)) errors.push(`${where}: thiếu id.`);
    else if (!ID_PATTERN.test(item.id)) {
      errors.push(`${where}: id "${item.id}" chỉ được gồm chữ thường không dấu, số và dấu gạch ngang.`);
    } else if (seen.has(item.id)) errors.push(`${where}: id "${item.id}" bị trùng.`);
    seen.add(item?.id);
    if (!isText(item?.name)) errors.push(`${where}: thiếu name.`);
  });
}

function checkWords(list, where, errors, { required = false } = {}) {
  if (list === undefined && !required) return;
  if (!Array.isArray(list) || (required && list.length === 0)) {
    errors.push(`${where}: cần là danh sách${required ? ' có ít nhất một từ' : ''}.`);
    return;
  }
  for (const word of list) {
    if (!isText(word) || normalize(word) === '') errors.push(`${where}: có mục trống hoặc không phải chữ.`);
  }
}

/** Trả về danh sách lỗi bằng tiếng Việt. Danh sách rỗng nghĩa là cấu hình hợp lệ. */
export function checkConfig({ categories, locations, sources, quickLinks }) {
  const errors = [];

  if (!categories.length) errors.push('config/categories.js: cần ít nhất một mảng việc làm.');
  if (!locations.length) errors.push('config/locations.js: cần ít nhất một địa điểm.');

  checkIds(categories, 'Mảng', errors);
  checkIds(locations, 'Địa điểm', errors);
  checkIds(sources.flatMap((source) => [source, ...(source.sites ?? [])]), 'Nguồn', errors);
  checkIds(quickLinks, 'Nút tìm tiếp', errors);

  for (const category of categories) {
    const where = `Mảng "${category.name ?? category.id}"`;
    if (!isText(category.shortName)) errors.push(`${where}: thiếu shortName.`);
    if (!iconNames.includes(category.icon)) {
      errors.push(`${where}: icon "${category.icon}" không có. Chọn một trong: ${iconNames.join(', ')}.`);
    }
    checkWords(category.keywords?.core, `${where}, keywords.core`, errors, { required: true });
    checkWords(category.keywords?.related, `${where}, keywords.related`, errors);
    checkWords(category.titles?.core, `${where}, titles.core`, errors, { required: true });
    for (const key of ['related', 'exclude', 'generic', 'demote']) {
      checkWords(category.titles?.[key], `${where}, titles.${key}`, errors);
    }
    if (category.titles?.generic?.length && !category.proofSkills?.length) {
      errors.push(`${where}: có titles.generic thì cần thêm proofSkills.`);
    }
    for (const skill of category.skills ?? []) {
      const valid = isText(skill) || (isText(skill?.name) && Array.isArray(skill?.aliases));
      if (!valid) errors.push(`${where}: mỗi kỹ năng phải là chuỗi hoặc { name, aliases }.`);
    }
    const skillNames = (category.skills ?? []).map((skill) => skill.name ?? skill);
    for (const name of category.proofSkills ?? []) {
      if (!skillNames.includes(name)) errors.push(`${where}: proofSkills "${name}" chưa có trong skills.`);
    }
  }

  const locationIds = new Set(locations.map((location) => location.id));
  for (const location of locations) {
    const where = `Địa điểm "${location.name ?? location.id}"`;
    checkWords(location.aliases, `${where}, aliases`, errors);
    checkWords(location.areas, `${where}, areas`, errors);
    if (location.within !== undefined) {
      if (!locationIds.has(location.within)) {
        errors.push(`${where}: within "${location.within}" không trỏ tới địa điểm nào.`);
      } else if (location.within === location.id) errors.push(`${where}: within không được trỏ vào chính nó.`);
      if (!location.areas?.length) errors.push(`${where}: có within thì cần khai báo areas để tách tin.`);
    }
  }

  for (const source of sources) {
    const where = `Nguồn "${source.name ?? source.id}"`;
    if (!['web', 'api'].includes(source.via)) errors.push(`${where}: via phải là 'web' hoặc 'api'.`);
    if (source.via === 'api' && !isText(source.env)) errors.push(`${where}: nguồn API cần khai báo env.`);
    for (const site of [source, ...(source.sites ?? [])]) {
      const name = `Nguồn "${site.name ?? site.id}"`;
      if (typeof site.enabled !== 'boolean') errors.push(`${name}: enabled phải là true hoặc false.`);
      if (!URL.canParse(site.homepage)) errors.push(`${name}: homepage phải là địa chỉ đầy đủ, ví dụ https://www.topcv.vn.`);
    }
  }

  for (const link of quickLinks) {
    if (typeof link.url !== 'function') errors.push(`Nút "${link.name ?? link.id}": url phải là một hàm.`);
  }

  return errors;
}

export function assertConfig(config) {
  const errors = checkConfig(config);
  if (errors.length) {
    throw new Error(`Cấu hình có ${errors.length} lỗi:\n  - ${errors.join('\n  - ')}`);
  }
}
