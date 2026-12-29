import { stripMarks } from '../../shared/text.js';

const TIME_ZONE = 'Asia/Ho_Chi_Minh';
const DAY = 86_400_000;

const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Ngày theo giờ Việt Nam, dạng YYYY-MM-DD. */
export function vnDate(value = Date.now()) {
  return formatter.format(new Date(value));
}

export function addDays(isoDate, days) {
  return new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

/** Số ngày từ a đến b, cả hai dạng YYYY-MM-DD. */
export function daysBetween(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);
}

/** Nhận ngày ISO, mốc thời gian đầy đủ hoặc "dd/mm/yyyy". Không hiểu được thì trả về null. */
export function parseDate(value) {
  if (!value) return null;
  const text = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return Number.isNaN(Date.parse(text)) ? null : text;
  const local = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (local) return parseDate(`${local[3]}-${local[2].padStart(2, '0')}-${local[1].padStart(2, '0')}`);
  // Không ghi múi giờ thì hiểu là giờ Việt Nam, để kết quả giống nhau dù chạy trên máy bạn hay máy của GitHub.
  const noZone = text.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2})?)(?:\.\d+)?$/);
  const time = Date.parse(noZone ? `${noZone[1]}T${noZone[2]}+07:00` : text);
  return Number.isNaN(time) ? null : vnDate(time);
}

const UNITS = [
  [/phut|minute|gio|hour|vua xong|hom nay|today|just/, 0],
  [/hom qua|yesterday/, 1],
  [/tuan|week/, 7],
  [/thang|month/, 30],
  [/ngay|day/, 1],
];

/**
 * "3 ngày trước", "2 weeks ago", "hôm qua" → YYYY-MM-DD, tính từ hôm nay. Tuần và tháng chỉ là ước chừng: nếu
 * ngày đã lưu (known) vẫn nằm trong khoảng đó thì giữ nguyên, không thì mỗi lần đọc lại ngày đăng sẽ bị trôi.
 */
export function parseRelativeDate(value, today, known = null) {
  const text = stripMarks(value).toLowerCase();
  if (!text) return null;
  const unit = UNITS.find(([pattern]) => pattern.test(text));
  if (!unit) return null;
  const count = Number(text.match(/\d+/)?.[0] ?? 1);
  const date = addDays(today, -count * unit[1]);
  return known && known < date && daysBetween(known, date) < unit[1] ? known : date;
}

/** Thứ Hai đầu tuần của một ngày. */
export function weekStart(isoDate) {
  const weekday = (new Date(`${isoDate}T00:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(isoDate, -weekday);
}
