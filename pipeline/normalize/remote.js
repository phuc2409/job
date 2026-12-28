import { normalize } from '../../shared/text.js';

/**
 * Nhận ra việc làm từ xa. Cố ý chặt chẽ: "remote 2 buổi mỗi tuần" hay "hỗ trợ khách hàng từ xa"
 * không phải là việc làm từ xa.
 */
const IN_TITLE = /\b(remote|lam viec tu xa|lam tu xa|work from home|wfh|lam viec tai nha|lam tai nha)\b/;
const IN_TEXT =
  /\b(100 remote|remote 100|full remote|fully remote|remote full ?time|remote toan thoi gian|lam viec tu xa 100|100 lam viec tu xa|(lam viec )?hoan toan tu xa|lam viec tu xa toan thoi gian|hinh thuc lam viec (remote|tu xa)|dia diem lam viec (remote|tu xa))\b/;
const NEGATED = /\b(khong|no|not|non) (ho tro |lam |nhan |co )?(remote|tu xa|wfh)\b/;

export function isRemoteTitle(title) {
  const text = normalize(title);
  return IN_TITLE.test(text) && !NEGATED.test(text) && !/\bhybrid\b/.test(text);
}

export function isRemoteJob({ title, description, locationType }) {
  if (/TELECOMMUTE/i.test([locationType].flat().join(' '))) return true;
  if (isRemoteTitle(title)) return true;
  const text = normalize(description);
  return IN_TEXT.test(text) && !NEGATED.test(text);
}
