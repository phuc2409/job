/** Các hàm xử lý chữ dùng chung cho phần lấy tin và giao diện. */

const MARKS = /[\u0300-\u036f]/g;

export function stripMarks(value) {
  // "ð" và "Ð" là hai ký tự khác nhưng trông giống hệt "đ" và "Đ", có bộ gõ dùng nhầm.
  return String(value ?? '')
    .normalize('NFD')
    .replace(MARKS, '')
    .replace(/[đð]/g, 'd')
    .replace(/[ĐÐ]/g, 'D');
}

const spellOut = (text) => text.replace(/c\+\+/g, ' cplusplus ').replace(/c#/g, ' csharp ');

/** Bỏ dấu, viết thường, đổi mọi ký tự ngăn cách thành một dấu cách: "UI/UX – Thiết kế" → "ui ux thiet ke". */
export function normalize(value) {
  return spellOut(stripMarks(value).toLowerCase()).replace(/[^a-z0-9]+/g, ' ').trim();
}

/**
 * Như normalize() nhưng giữ dấu. Dấu được gom về cuối mỗi chữ theo thứ tự cố định, nên hai cách đặt dấu
 * "hoạ" và "họa" cho cùng một kết quả.
 */
function normalizeMarked(value) {
  return spellOut(String(value ?? '').normalize('NFD').toLowerCase().replace(/[đð]/g, 'd\u0335'))
    .replace(/[^a-z0-9\u0300-\u036f]+/g, ' ')
    .trim()
    .replace(/[^ ]+/g, (word) => word.replace(MARKS, '') + (word.match(MARKS) ?? []).sort().join(''));
}

/** Kiểm tra trọn từ. Cả hai tham số phải được normalize() trước. */
export function hasPhrase(text, phrase) {
  return phrase !== '' && ` ${text} `.includes(` ${phrase} `);
}

/** Chuẩn bị sẵn một cụm từ để dò bằng phraseFinder(). */
export const toPhrase = (value) => ({ plain: normalize(value), marked: normalizeMarked(value) });

/**
 * Trả về hàm cho biết một cụm từ có trong đoạn chữ này không, luôn khớp trọn từ. Đoạn chữ có dấu thì phải
 * đúng cả dấu, vì "thợ may" khác "thợ máy". Đoạn chữ viết không dấu thì bỏ qua dấu.
 */
export function phraseFinder(value) {
  const text = toPhrase(value);
  const form = text.plain === text.marked ? 'plain' : 'marked';
  return (phrase) => hasPhrase(text[form], phrase[form]);
}

export function slugify(value) {
  return normalize(value).replace(/ /g, '-');
}

/** Gộp khoảng trắng thừa, kể cả xuống dòng và dấu cách không ngắt. */
export function squish(value) {
  return String(value ?? '')
    .replace(/[\s\u00a0\u200b\ufeff]+/g, ' ')
    .trim();
}

/** ['A', 'B', 'C'] → "A, B và C" */
export function joinVi(items, word = 'và') {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${word} ${items.at(-1)}`;
}
