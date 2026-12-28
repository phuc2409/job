import { normalize } from '../shared/text.js';
import { addDays, vnDate } from './normalize/date.js';

/**
 * Gộp các tin cùng một việc đăng ở nhiều trang, hoặc đăng lại nhiều lần trên một trang.
 * Hai tin là một khi cùng công ty, cùng cấp bậc và nền tảng, tên việc gần như nhau, có chung nơi làm việc.
 */

const COMPANY_NOISE = new Set(
  ('cong ty tnhh mtv mot thanh vien trach nhiem huu han co phan cp ctcp tap doan tong chi nhanh he thong trung tam ngan hang tmcp ' +
    'thuong mai dich vu san xuat dau tu phat trien xay dung va giai phap cong nghe quoc te ' +
    'corporation corp company co ltd limited jsc joint stock group holdings holding inc llc the and of viet nam vietnam vn').split(' '),
);

const TITLE_NOISE = new Set(
  ('tuyen dung gap can hot new moi nhan vien chuyen ky su vi tri tai o di lam ngay luong upto up to den tu thu nhap thuong hap dan ' +
    'full time part fulltime parttime toan ban thoi gian va hoac trieu tr m vnd usd k hn hcm sg ha noi hai duong phong ho chi minh da nang for in at the and or a').split(' '),
);

const SYNONYMS = [
  [/\b(lap trinh vien|lap trinh|developer|engineer|programmer|dev)\b/g, 'dev'],
  [/\b(designer|design|thiet ke)\b/g, 'design'],
  [/\b(do hoa|graphic)\b/g, 'graphic'],
  [/\b(ux ui|uiux|uxui)\b/g, 'ui ux'],
  [/\b(giao dien)\b/g, 'ui'],
  [/\b(thuc tap sinh|thuc tap|internship|tts)\b/g, 'intern'],
  [/\b(truong nhom|team leader|leader|team lead)\b/g, 'lead'],
  [/\b(chuyen vien cao cap)\b/g, 'senior'],
  [/\b(front|back) end\b/g, '$1end'],
  [/\bfull stack\b/g, 'fullstack'],
];
/** Các từ khiến hai tên việc chắc chắn là hai việc khác nhau, dù phần còn lại giống hệt. */
const LEVELS = new Set(['intern', 'fresher', 'junior', 'middle', 'senior', 'lead', 'manager', 'principal']);
const PLATFORMS = new Set(['android', 'ios', 'flutter', 'native', 'frontend', 'backend', 'fullstack']);

/** Tin đã đóng quá số ngày này rồi mới đăng lại thì tính là một đợt tuyển mới. */
const NEW_ROUND_DAYS = 30;

function companyWords(name) {
  const words = normalize(name).split(' ').filter(Boolean);
  const main = words.filter((word) => !COMPANY_NOISE.has(word));
  return new Set(main.length ? main : words);
}

function titleParts(title) {
  let text = normalize(title);
  for (const [pattern, replacement] of SYNONYMS) text = text.replace(pattern, replacement);
  const words = new Set(text.split(' ').filter((word) => word && !TITLE_NOISE.has(word) && !/^\d+$/.test(word)));
  return {
    kind: [...words].filter((word) => LEVELS.has(word) || PLATFORMS.has(word)).sort().join(' '),
    words: new Set([...words].filter((word) => !LEVELS.has(word))),
  };
}

const sharedCount = (a, b) => [...a].filter((word) => b.has(word)).length;

function sameCompany(a, b) {
  if (!a.size || !b.size) return false;
  const [short, long] = a.size <= b.size ? [a, b] : [b, a];
  if (sharedCount(short, long) !== short.size) return false;
  return short.size === long.size || short.size >= 2 || [...short][0].length >= 4;
}

/** Tên này phải nằm trọn trong tên kia. "Thiết kế (Game)" và "Thiết kế (Web)" giống nhau nhiều nhưng là hai việc. */
function sameTitle(a, b) {
  if (a.kind !== b.kind || !a.words.size || !b.words.size) return false;
  const shared = sharedCount(a.words, b.words);
  return shared === Math.min(a.words.size, b.words.size) && shared / Math.max(a.words.size, b.words.size) >= 0.6;
}

function samePlace(a, b) {
  if (!a.locations.length || !b.locations.length) {
    const regions = (item) => new Set(item.record.places.map((place) => normalize(place.region || place.address)));
    const [first, second] = [regions(a), regions(b)];
    return !first.size || !second.size || sharedCount(first, second) > 0;
  }
  if (a.locations.some((id) => b.locations.includes(id))) return true;
  // Một bên chỉ ghi "Hải Phòng", bên kia ghi rõ là ở Hải Dương, nay nằm trong Hải Phòng.
  return a.unsure.some((id) => b.parents.includes(id)) || b.unsure.some((id) => a.parents.includes(id));
}

const isNewRound = (old, record) => Boolean(old.closedAt) && vnDate(record.firstSeenAt) > addDays(old.closedAt, NEW_ROUND_DAYS);

const sameJob = (a, b) =>
  sameCompany(a.company, b.company) &&
  sameTitle(a.title, b.title) &&
  samePlace(a, b) &&
  !isNewRound(a.record, b.record) &&
  !isNewRound(b.record, a.record);

/**
 * items → mảng các nhóm, mỗi nhóm là một việc. Mỗi item gồm:
 *   record     Tin trong kho.
 *   locations  Các địa điểm của tin.
 *   unsure     (tuỳ chọn) Địa điểm được chọn chỉ vì tin không ghi rõ phường, xã.
 *   parents    (tuỳ chọn) Nơi lớn hơn chứa các địa điểm đó.
 */
export function groupDuplicates(items) {
  const parsed = items.map((item) => ({
    unsure: [],
    parents: [],
    ...item,
    company: companyWords(item.record.company),
    title: titleParts(item.record.title),
  }));
  const groupOf = parsed.map((_, index) => [index]);

  // Chỉ so các tin có chung ít nhất một từ trong tên công ty, để vẫn nhanh khi có hàng nghìn tin.
  const byWord = new Map();
  parsed.forEach((item, index) => {
    for (const word of item.company) {
      const bucket = byWord.get(word) ?? [];
      for (const other of bucket) {
        const [mine, theirs] = [groupOf[index], groupOf[other]];
        // Phải giống mọi tin trong nhóm. Nếu không, một tin tên chung chung sẽ kéo hai việc khác nhau về một nhóm.
        if (mine === theirs || !mine.every((i) => theirs.every((j) => sameJob(parsed[i], parsed[j])))) continue;
        const merged = [...theirs, ...mine];
        for (const member of merged) groupOf[member] = merged;
      }
      bucket.push(index);
      byWord.set(word, bucket);
    }
  });

  return [...new Set(groupOf)].map((group) => group.map((index) => items[index]));
}
