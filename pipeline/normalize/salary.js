import { squish, stripMarks } from '../../shared/text.js';

/**
 * Đọc mức lương về dạng { min, max, currency } theo tháng, min hoặc max có thể là null.
 * Trả về null khi tin không công bố lương hoặc con số không hợp lý.
 */

const LIMITS = { VND: [1_000_000, 1_000_000_000], USD: [50, 100_000] };

function toNumber(text) {
  // "15.000.000" và "1,200" là dấu phân cách hàng nghìn; "7,5" và "7.5" là số lẻ.
  if (/^\d{1,3}([.,]\d{3})+$/.test(text)) return Number(text.replace(/[.,]/g, ''));
  return Number(text.replace(',', '.'));
}

function unitOf(text) {
  if (/^(trieu|tr|million|mil|m)$/.test(text)) return 1_000_000;
  if (/^(nghin|ngan|k)$/.test(text)) return 1_000;
  return null;
}

export function cleanSalary({ min = null, max = null, currency }) {
  const limits = LIMITS[currency];
  if (!limits) return null;
  const valid = (value) => (Number.isFinite(value) && value >= limits[0] && value <= limits[1] ? Math.round(value) : null);
  let low = valid(min);
  let high = valid(max);
  if (low !== null && high !== null && low > high) [low, high] = [high, low];
  if (low === null && high === null) return null;
  return { min: low, max: high, currency };
}

export function parseSalaryText(value) {
  // "15 000 000" cũng là một cách viết hàng nghìn, nối lại trước khi tách số.
  const text = stripMarks(squish(value))
    .toLowerCase()
    .replace(/\b\d{1,3}(?: \d{3})+\b/g, (digits) => digits.replaceAll(' ', ''))
    // Bỏ dấu rồi thì "Việt Nam" lẫn với "năm", "tối thiểu" lẫn với "tới".
    .replace(/\bviet nam\b/g, ' ')
    .replace(/\btoi thieu\b/g, 'tu');
  if (!/\d/.test(text)) return null;
  if (/\b(gio|hour|hourly|ngay|day|daily|buoi|san pham)\b/.test(text)) return null;

  const isUsd = /\$|usd|dollar|do la/.test(text);
  const isVnd = /vnd|₫|trieu|\btr\b|\d\s*(tr|d)\b|dong\b/.test(text);
  if (!isUsd && !isVnd) return null;
  const currency = isUsd ? 'USD' : 'VND';

  const numbers = [...text.matchAll(/(\d+(?:[.,]\d+)*)\s*([a-z]+)?/g)]
    .map((match) => ({ value: toNumber(match[1]), unit: unitOf(match[2] ?? '') }))
    .filter((number) => Number.isFinite(number.value) && number.value > 0)
    .slice(0, 2);
  if (!numbers.length) return null;

  // "15 - 20 triệu": đơn vị chỉ ghi ở số sau nhưng áp dụng cho cả hai.
  const sharedUnit = numbers.find((number) => number.unit)?.unit ?? null;
  const amounts = numbers.map((number) => {
    const unit = number.unit ?? sharedUnit;
    if (unit) return number.value * unit;
    return currency === 'VND' && number.value < 1000 ? number.value * 1_000_000 : number.value;
  });

  const yearly = /\b(year|yearly|annual|annum|nam)\b/.test(text);
  const [first, second] = yearly ? amounts.map((amount) => amount / 12) : amounts;

  if (second !== undefined) return cleanSalary({ min: first, max: second, currency });
  const isUpperBound = /up\s?to|\bden\b|\btoi\b|\bduoi\b|<|\bmax\b/.test(text);
  return cleanSalary(isUpperBound ? { max: first, currency } : { min: first, currency });
}

/** Đọc baseSalary theo chuẩn schema.org/JobPosting. */
export function parseBaseSalary(base) {
  if (!base || typeof base !== 'object') return null;
  const currency = String(base.currency ?? base.value?.currency ?? '').toUpperCase();
  const value = typeof base.value === 'object' && base.value !== null ? base.value : { value: base.value };
  const unit = String(value.unitText ?? base.unitText ?? 'MONTH').toUpperCase();
  if (!['MONTH', 'YEAR'].includes(unit)) return null;
  const scale = unit === 'YEAR' ? 1 / 12 : 1;
  const read = (input) => (input === undefined || input === null || input === '' ? null : Number(input) * scale);
  const min = read(value.minValue);
  const max = read(value.maxValue);
  if (min !== null || max !== null) return cleanSalary({ min, max, currency });
  return cleanSalary({ min: read(value.value), currency });
}

/** Quy đổi gần đúng sang VND để so sánh và lọc. */
export function toVnd(salary, usdToVnd) {
  if (!salary) return null;
  const rate = salary.currency === 'USD' ? usdToVnd : 1;
  const convert = (value) => (value === null ? null : Math.round((value * rate) / 100_000) * 100_000);
  return { min: convert(salary.min), max: convert(salary.max) };
}
