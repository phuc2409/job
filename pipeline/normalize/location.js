import { hasPhrase, normalize, squish } from '../../shared/text.js';
import { provinces } from './provinces.js';

/**
 * Xếp địa chỉ của một tin về các địa điểm trong config/locations.js.
 *
 * Một nơi làm việc là { ward, address, region }, phần nào không biết thì bỏ trống. Phần khó nhất là
 * địa điểm có `within`: Hải Dương nay thuộc Hải Phòng nên tin thường chỉ ghi "Kẻ Sặt, Hải Phòng".
 */

const PREFIX = /^(p|x|q|h|tt|tx|kcn) /;

/** Đưa các cách viết của đơn vị hành chính về một dạng: "Phường" và "P." → "p", "Khu công nghiệp" → "kcn". */
function normalizeAddress(value) {
  return normalize(value)
    .replace(/\bkhu cong nghiep\b/g, 'kcn')
    .replace(/\bthi tran\b/g, 'tt')
    .replace(/\bthi xa\b/g, 'tx')
    .replace(/\b(thanh pho|city)\b/g, 'tp')
    .replace(/\bphuong\b/g, 'p')
    .replace(/\bxa\b/g, 'x')
    .replace(/\bquan\b/g, 'q')
    .replace(/\bhuyen\b/g, 'h');
}

/**
 * Chuẩn hoá cả địa chỉ nhưng giữ ranh giới giữa các phần, để không ghép nhầm chữ ở hai phần liền nhau:
 * "An Dương, An Phong" không được hiểu là có xã "Đường An".
 */
function normalizeParts(value) {
  return String(value ?? '')
    .split(/[,;:()[\]/|–—-]+/)
    .map(normalizeAddress)
    .filter(Boolean)
    .join(' | ');
}

export function createLocator(locations) {
  const compiled = locations.map((location) => ({
    id: location.id,
    within: location.within,
    names: [location.name, ...(location.aliases ?? [])].map(normalizeAddress),
    areas: (location.areas ?? []).map((area) => {
      const full = normalizeAddress(area);
      return { full, bare: full.replace(PREFIX, '') };
    }),
  }));
  const configuredNames = new Set(compiled.flatMap((location) => location.names));
  const otherProvinces = provinces.filter((name) => !configuredNames.has(name));

  const named = (location, text) => location.names.some((name) => hasPhrase(text, name));
  const hasArea = (location, text) => location.areas.some((area) => hasPhrase(text, area.full));
  const isWard = (location, ward) => location.areas.some((area) => area.bare === ward);

  /** Tin ghi nơi lớn (Hải Phòng): xem có thuộc phần đã tách ra (Hải Dương) không. */
  function refine(parent, { ward, text }) {
    const children = compiled.filter((location) => location.within === parent.id);
    const inside = children.filter(
      (child) => (ward && (isWard(child, ward) || child.names.includes(ward))) || named(child, text) || hasArea(child, text),
    );
    if (!inside.length) return [parent.id];
    const ids = inside.map((child) => child.id);
    // Một tin có thể ghi cả phường ở hai bên, khi đó thuộc cả hai.
    const alsoParent = (ward && isWard(parent, ward)) || hasArea(parent, text);
    return alsoParent ? [...ids, parent.id] : ids;
  }

  const readPlace = (place) => ({
    ward: normalizeAddress(place.ward).replace(PREFIX, ''),
    region: normalizeAddress(place.region),
    text: normalizeParts([place.address, place.ward, place.region].filter(Boolean).join(' , ')),
  });

  function locatePlace(place) {
    const { ward, region, text } = readPlace(place);
    if (!text) return [];

    const byRegion = region ? compiled.filter((location) => named(location, region)) : [];
    if (region && !byRegion.length && otherProvinces.some((name) => hasPhrase(region, name))) return [];

    const candidates = byRegion.length ? byRegion : compiled.filter((location) => named(location, text));
    if (candidates.length) {
      return candidates.flatMap((location) => {
        const parentAlsoNamed = candidates.some((other) => other.id === location.within);
        // "Hải Dương, Hải Phòng" là một địa chỉ kiểu mới: để nơi lớn tự tách, tránh tính hai lần.
        return parentAlsoNamed ? [] : refine(location, { ward, text });
      });
    }

    if (otherProvinces.some((name) => hasPhrase(text, name))) return [];
    return compiled.filter((location) => hasArea(location, text)).map((location) => location.id);
  }

  return {
    /** Trả về danh sách id địa điểm, theo thứ tự trong cấu hình. */
    locate(places, title = '') {
      const ids = new Set((places ?? []).flatMap(locatePlace));
      const titleText = normalizeAddress(title);
      // Tên viết tắt như "HP", "HN" không đủ tin cậy trong tên việc ("bảo hành máy HP").
      const inTitle = compiled.filter((location) =>
        location.names.some((name) => name.length > 2 && hasPhrase(titleText, name)),
      );

      if (!places?.length) {
        for (const location of inTitle) ids.add(location.id);
      } else {
        // Tin chỉ ghi "Hải Phòng" nhưng tên việc nói rõ "tại Hải Dương".
        for (const child of inTitle) {
          if (!child.within || ids.has(child.id) || !ids.has(child.within)) continue;
          if (!inTitle.some((location) => location.id === child.within)) ids.delete(child.within);
          ids.add(child.id);
        }
      }
      return compiled.map((location) => location.id).filter((id) => ids.has(id));
    },
    /**
     * Trong các id vừa xếp được, nơi nào được chọn chỉ vì tin không ghi rõ phường, xã. Ví dụ tin chỉ ghi
     * "Hải Phòng" thì việc đó có thể thật ra nằm ở Hải Dương.
     */
    unsure(places, ids) {
      return compiled
        .filter(({ id }) => {
          const children = compiled.filter((location) => location.within === id);
          return ids.includes(id) && children.length > 0 && !children.some((child) => ids.includes(child.id));
        })
        .filter((parent) => !(places ?? []).some((place) => {
          const { ward, text } = readPlace(place);
          return (ward && isWard(parent, ward)) || hasArea(parent, text);
        }))
        .map(({ id }) => id);
    },
  };
}

/** Tên gọn để hiện trên thẻ tin: "Kẻ Sặt, Hải Phòng". */
export function placeLabel(place) {
  const ward = squish(place.ward);
  const region = squish(place.region);
  if (ward && region) return normalize(ward) === normalize(region) ? region : `${ward}, ${region}`;
  if (region) return region;
  const address = squish(place.address)
    // Google ghi thêm "(+1 vị trí khác)" khi một việc tuyển ở nhiều nơi.
    .replace(/\s*\(\+\d+[^)]*\)/, '')
    .replace(/,\s*(việt nam|viet nam|vietnam|vn)\.?$/i, '');
  return address.length > 60 ? `${address.slice(0, 57).trimEnd()}…` : address;
}
