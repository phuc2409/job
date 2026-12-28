import { normalize } from './text.js';

/** Cách hiển thị lương, kinh nghiệm, ngày tháng. Dùng chung cho trang web và tin nhắn Telegram. */

const DAY = 86_400_000;
const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });

export const formatNumber = (value) => number.format(value);

function formatRange(min, max, unit) {
  if (min !== null && max !== null) {
    return min === max ? `${number.format(min)} ${unit}` : `${number.format(min)} – ${number.format(max)} ${unit}`;
  }
  return min !== null ? `Từ ${number.format(min)} ${unit}` : `Đến ${number.format(max)} ${unit}`;
}

const inMillions = (value) => (value === null ? null : value / 1_000_000);

/** null nghĩa là tin không công bố lương. */
export function formatSalary(salary) {
  if (!salary) return null;
  if (salary.currency === 'USD') return formatRange(salary.min, salary.max, 'USD');
  return formatRange(inMillions(salary.min), inMillions(salary.max), 'triệu');
}

/** Quy đổi gần đúng ra tiền Việt cho lương bằng USD. */
export function formatSalaryApprox(salary) {
  if (!salary || salary.currency === 'VND') return null;
  const round = (value) => (value === null ? null : Math.round(value / 1_000_000));
  return `khoảng ${formatRange(round(salary.minVnd), round(salary.maxVnd), 'triệu').toLowerCase()}`;
}

export function formatExperience(experience) {
  if (!experience) return null;
  const { min, max } = experience;
  if (min === 0 && max === 0) return 'Không cần kinh nghiệm';
  if (min === 0 && max === null) return 'Không cần kinh nghiệm';
  if (min === 0) return `Dưới ${number.format(max)} năm kinh nghiệm`;
  if (max === null || max === min) return `Từ ${number.format(min)} năm kinh nghiệm`;
  return `${number.format(min)} – ${number.format(max)} năm kinh nghiệm`;
}

export function daysBetween(from, to) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
}

export function formatDate(isoDate, { year = false } = {}) {
  const [y, m, d] = isoDate.split('-');
  return year ? `${d}/${m}/${y}` : `${d}/${m}`;
}

export function formatPosted(isoDate, today) {
  const days = daysBetween(isoDate, today);
  if (days <= 0) return 'Hôm nay';
  if (days === 1) return 'Hôm qua';
  if (days < 30) return `${days} ngày trước`;
  return formatDate(isoDate, { year: isoDate.slice(0, 4) !== today.slice(0, 4) });
}

/** Tin gốc không ghi ngày đăng thì nói rõ đây là ngày trang này thấy tin lần đầu. */
export const formatFirstSeen = (isoDate, today) => `Thấy từ ${formatPosted(isoDate, today).toLowerCase()}`;

/** → { text, urgent } hoặc null khi tin không ghi hạn. */
export function formatDeadline(isoDate, today) {
  if (!isoDate) return null;
  const days = daysBetween(today, isoDate);
  if (days < 0) return { text: 'Đã hết hạn', urgent: false };
  if (days === 0) return { text: 'Hạn cuối hôm nay', urgent: true };
  if (days <= 5) return { text: `Còn ${days} ngày`, urgent: true };
  return { text: `Hạn ${formatDate(isoDate)}`, urgent: false };
}

/** "12 phút trước", "3 giờ trước", "2 ngày trước" */
export function formatAgo(isoTime, now) {
  const minutes = Math.max(0, Math.round((now - Date.parse(isoTime)) / 60_000));
  if (minutes < 1) return 'vừa xong';
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return `${Math.round(hours / 24)} ngày trước`;
}

const dayFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' });

/** Ngày theo giờ Việt Nam, dạng YYYY-MM-DD. */
export const vnToday = (now) => dayFormatter.format(new Date(now));

/**
 * Nơi làm việc để ghi trên thẻ tin.
 *   names    Các địa điểm đã khai báo mà tin này thuộc về: ['Hải Dương']
 *   details  Chi tiết trong các nơi đó: ['Kẻ Sặt, Hải Phòng']
 *   others   Nơi khác cũng được nhắc trong tin: ['Hồ Chí Minh']
 */
export function describePlaces(job, locations) {
  const chosen = locations.filter((location) => job.locations.includes(location.id));
  const parents = locations.filter((location) => chosen.some((item) => item.within === location.id));
  // "Hanoi", "TP. Hà Nội" và "Thành phố Hà Nội" đều là tên của Hà Nội.
  const plain = (text) => normalize(text).replace(/^(thanh pho|tinh|tp) /, '');
  const isNameOf = (list, text) =>
    list.some(({ name, aliases = [] }) => [name, ...aliases].some((known) => plain(known) === plain(text)));

  const details = [];
  const others = [];
  for (const place of job.places) {
    if (isNameOf([...chosen, ...parents], place)) continue;
    const region = place.split(', ').at(-1);
    if (isNameOf(chosen, region)) details.push(place.slice(0, -region.length - 2));
    else if (isNameOf(parents, region)) details.push(place);
    else others.push(place);
  }
  return { names: chosen.map((location) => location.name), details, others };
}
