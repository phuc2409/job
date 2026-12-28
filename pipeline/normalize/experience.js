import { squish, stripMarks } from '../../shared/text.js';

/** Đọc yêu cầu kinh nghiệm về dạng { min, max } tính bằng năm. max là null khi không có giới hạn trên. */

const range = (min, max = null) => ({ min, max });

export function parseExperienceText(value) {
  const text = stripMarks(squish(value)).toLowerCase();
  if (!text) return null;
  if (/(khong (yeu cau|can)|chua (co|can)|no) (kinh nghiem|experience)|khong yeu cau|moi tot nghiep|no requirements?/.test(text)) {
    return range(0, 0);
  }

  const scale = /thang|month/.test(text) && !/\bnam\b|year/.test(text) ? 1 / 12 : 1;
  const numbers = [...text.matchAll(/\d+(?:[.,]\d+)?/g)]
    .map((match) => Number(match[0].replace(',', '.')) * scale)
    .filter((number) => number <= 30);
  if (!numbers.length) return null;

  const [first, second] = numbers.map((number) => Math.round(number * 10) / 10);
  if (second !== undefined && second >= first) return range(first, second);
  if (/duoi|less than|under|</.test(text)) return range(0, first);
  return range(first);
}

/** Đọc experienceRequirements theo chuẩn schema.org/JobPosting. */
export function parseExperienceRequirements(value) {
  if (!value) return null;
  if (typeof value === 'string') return parseExperienceText(value);
  const months = Number(value.monthsOfExperience);
  if (Number.isFinite(months) && months >= 0) return range(Math.round((months / 12) * 10) / 10);
  return parseExperienceText(value.description);
}

/** Suy ra từ tên việc khi tin không ghi rõ: thực tập và fresher không đòi hỏi kinh nghiệm. */
export function experienceFromTitle(title) {
  const text = stripMarks(title).toLowerCase();
  return /\b(intern|internship|thuc tap|thuc tap sinh|tts|fresher)\b/.test(text) ? range(0, 0) : null;
}
