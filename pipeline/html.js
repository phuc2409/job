import { is, selectAll, selectOne } from 'css-select';
import { innerText, nextElementSibling, prevElementSibling, textContent } from 'domutils';
import { parseDocument } from 'htmlparser2';
import { squish } from '../shared/text.js';

/**
 * Các thao tác đọc HTML dùng chung cho mọi nguồn. Bộ chọn viết như trong CSS. Thẻ không tồn tại thì
 * nhận về null hoặc chuỗi rỗng, nên có thể viết nối tiếp mà không phải kiểm tra từng bước.
 */

export const parseHtml = (html) => parseDocument(String(html ?? ''));
export const parseXml = (xml) => parseDocument(String(xml ?? ''), { xmlMode: true });

export const findAll = (node, selector) => (node ? selectAll(selector, node) : []);
export const findOne = (node, selector) => (node ? selectOne(selector, node) : null);

export const attrOf = (node, name) => node?.attribs?.[name];
export const textOf = (node) => (node ? squish(textContent(node)) : '');
/** Chữ trong thẻ con của một tệp XML, nơi tên thẻ phân biệt chữ hoa và chữ thường. */
export const childText = (node, name) => textOf(node.children.find((child) => child.name === name));

const matching = (node, selector) => (node && is(node, selector) ? node : null);

/** Thẻ đứng liền sau, liền trước, nếu đúng bộ chọn. */
export const nextOf = (node, selector) => matching(node && nextElementSibling(node), selector);
export const previousOf = (node, selector) => matching(node && prevElementSibling(node), selector);

/** Thẻ gần nhất chứa node, tính cả chính nó. */
export function closest(node, selector) {
  for (let current = node; current?.attribs; current = current.parent) if (is(current, selector)) return current;
  return null;
}

/** Chữ mà người đọc nhìn thấy trong một đoạn HTML. Chỗ xuống dòng được đổi thành dấu chấm để tách câu. */
export function htmlToText(html) {
  if (!html) return '';
  const read = (value) => innerText(parseHtml(value.replace(/<(br|\/p|\/li|\/div|\/h\d)[^>]*>/gi, ' . $&')).children);
  // Một số trang mã hoá HTML hai lần, nên đọc lại lần nữa nếu vẫn còn thẻ.
  const once = read(String(html));
  return squish(/<[a-z][^>]*>/i.test(once) ? read(once) : once);
}
