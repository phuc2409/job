import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, parseDate, parseRelativeDate, vnDate, weekStart } from '../pipeline/normalize/date.js';
import { experienceFromTitle, parseExperienceRequirements, parseExperienceText } from '../pipeline/normalize/experience.js';
import { isRemoteJob, isRemoteTitle } from '../pipeline/normalize/remote.js';
import { cleanSalary, parseBaseSalary, parseSalaryText, toVnd } from '../pipeline/normalize/salary.js';
import { hasPhrase, joinVi, normalize, phraseFinder, slugify, toPhrase } from '../shared/text.js';

const vnd = (min, max) => ({ min: min && min * 1e6, max: max && max * 1e6, currency: 'VND' });
const usd = (min, max) => ({ min, max, currency: 'USD' });

test('normalize: bỏ dấu, ký tự ngăn cách và giữ được C++, C#', () => {
  assert.equal(normalize('UI/UX – Thiết kế Đồ hoạ'), 'ui ux thiet ke do hoa');
  assert.equal(normalize('Lập trình C++ / C#'), 'lap trinh cplusplus csharp');
  assert.equal(slugify('Thiết kế đồ họa'), 'thiet-ke-do-hoa');
  assert.equal(hasPhrase(normalize('JavaScript'), normalize('Java')), false);
  assert.equal(joinVi(['A', 'B', 'C']), 'A, B và C');
});

test('dò cụm từ: có dấu thì phải đúng dấu, không dấu thì bỏ qua dấu', () => {
  const found = (text, phrase) => phraseFinder(text)(toPhrase(phrase));
  assert.equal(found('Công nhân may', 'thợ may'), false);
  assert.equal(found('Thợ may công nghiệp', 'thợ may'), true);
  assert.equal(found('Thợ máy tàu thuỷ', 'thợ may'), false);
  assert.equal(found('THO MAY CONG NGHIEP', 'thợ may'), true);
  assert.equal(found('Kế toán kiêm thủ kho', 'kiểm thử'), false);
  assert.equal(found('Sắp xếp hồ sơ', 'SAP'), false);
  assert.equal(found('Thiết kế Đồ hoạ', 'đồ họa'), true, 'hai cách đặt dấu là một');
  assert.equal(found('Khúyên mãi', 'khuyến mãi'), true, 'hai dấu đặt lệch chữ');
  assert.equal(found('Thiết kế Ðồ họa', 'đồ họa'), true, 'chữ Ð gõ nhầm bảng mã');
  assert.equal(found('Lập trình JavaScript', 'java'), false);
  assert.equal(found('Lập trình C++', 'c++'), true);
});

test('lương: các cách viết gặp trên các trang tuyển dụng', () => {
  const cases = [
    ['23 - 28 triệu', vnd(23, 28)],
    ['20 Tr - 30 Tr VND', vnd(20, 30)],
    ['Lên đến 50 Tr VND', vnd(null, 50)],
    ['Trên 10 Tr VND', vnd(10, null)],
    ['Từ 15 đến 20 triệu', vnd(15, 20)],
    ['15.000.000 - 20.000.000 VND', vnd(15, 20)],
    ['7,5 - 9 triệu', vnd(7.5, 9)],
    ['15 Tr–20 Tr ₫ một tháng', vnd(15, 20)],
    ['$ 700-1,200 /tháng', usd(700, 1200)],
    ['Up to 2000 USD', usd(null, 2000)],
    ['1.000 - 2.500 USD', usd(1000, 2500)],
    ['700 - 1 200 USD', usd(700, 1200)],
    ['15 000 000 - 20 500 000 VND', vnd(15, 20.5)],
    ['20.000.000 đ/tháng', vnd(20, null)],
    ['15tr - 20tr', vnd(15, 20)],
    ['15 - 20 triệu Việt Nam Đồng', vnd(15, 20)],
    ['Tối thiểu 15 triệu', vnd(15, null)],
    ['Tối đa 15 triệu', vnd(null, 15)],
    ['Tới 15 triệu', vnd(null, 15)],
  ];
  for (const [text, expected] of cases) assert.deepEqual(parseSalaryText(text), expected, text);
});

test('lương: không công bố hoặc vô lý thì trả về null', () => {
  for (const text of ['Thương lượng', 'Cạnh tranh', 'Thỏa thuận', '', null, '50.000 đồng/giờ', '0 VND', '5 năm kinh nghiệm', '17,600 UAH']) {
    assert.equal(parseSalaryText(text), null, String(text));
  }
  assert.equal(cleanSalary({ min: 1, max: 2, currency: 'VND' }), null);
  assert.equal(cleanSalary({ min: 100, max: 200, currency: 'JPY' }), null);
});

test('lương: dữ liệu schema.org và quy đổi USD', () => {
  assert.deepEqual(parseBaseSalary({ currency: 'VND', value: { value: 20000000, unitText: 'MONTH' } }), vnd(20, null));
  assert.deepEqual(parseBaseSalary({ currency: 'VND', value: { minValue: 240000000, maxValue: 360000000, unitText: 'YEAR' } }), vnd(20, 30));
  assert.equal(parseBaseSalary({ currency: 'VND', value: { value: 50000, unitText: 'HOUR' } }), null);
  assert.equal(parseBaseSalary(undefined), null);
  assert.deepEqual(toVnd(usd(1000, null), 26000), { min: 26000000, max: null });
});

test('kinh nghiệm', () => {
  assert.deepEqual(parseExperienceText('2 - 5 năm kinh nghiệm'), { min: 2, max: 5 });
  assert.deepEqual(parseExperienceText('Từ 3 năm KN'), { min: 3, max: null });
  assert.deepEqual(parseExperienceText('Dưới 1 năm'), { min: 0, max: 1 });
  assert.deepEqual(parseExperienceText('Không yêu cầu kinh nghiệm'), { min: 0, max: 0 });
  assert.deepEqual(parseExperienceText('6 tháng kinh nghiệm'), { min: 0.5, max: null });
  assert.equal(parseExperienceText(undefined), null);
  assert.deepEqual(parseExperienceRequirements({ monthsOfExperience: 24 }), { min: 2, max: null });
  assert.deepEqual(experienceFromTitle('Thực Tập Sinh Thiết Kế'), { min: 0, max: 0 });
  assert.equal(experienceFromTitle('Senior Android Developer'), null);
});

test('ngày tháng tính theo giờ Việt Nam', () => {
  assert.equal(vnDate('2026-12-28T18:30:00Z'), '2026-12-29');
  assert.equal(parseDate('2027-01-20T23:59:59+07:00'), '2027-01-20');
  assert.equal(parseDate('2026-12-20T23:30:00.0000000'), '2026-12-20', 'không ghi múi giờ thì hiểu là giờ Việt Nam');
  assert.equal(parseDate('2026-12-20 00:30:00'), '2026-12-20');
  assert.equal(parseDate('23/12/2026'), '2026-12-23');
  assert.equal(parseDate('không rõ'), null);
  assert.equal(parseRelativeDate('3 ngày trước', '2026-12-28'), '2026-12-25');
  assert.equal(parseRelativeDate('2 weeks ago', '2026-12-28'), '2026-12-14');
  assert.equal(parseRelativeDate('5 giờ trước', '2026-12-28'), '2026-12-28');
  assert.equal(parseRelativeDate('hôm qua', '2026-12-28'), '2026-12-27');
  assert.equal(parseRelativeDate('', '2026-12-28'), null);
  // Tuần và tháng chỉ là ước chừng nên giữ ngày đã lưu nếu còn hợp lý. Ngày và giờ thì chính xác, luôn lấy ngày mới.
  assert.equal(parseRelativeDate('1 tháng trước', '2026-12-28', '2026-11-10'), '2026-11-10');
  assert.equal(parseRelativeDate('1 tuần trước', '2026-12-28', '2026-11-10'), '2026-12-21');
  assert.equal(parseRelativeDate('2 ngày trước', '2026-12-28', '2026-12-25'), '2026-12-26');
  assert.equal(weekStart('2026-12-27'), '2026-12-21');
  assert.equal(weekStart('2026-12-28'), '2026-12-28');
  assert.equal(addDays('2026-12-28', 5), '2027-01-02');
});

test('làm từ xa: nhận đúng và không nhận nhầm', () => {
  assert.equal(isRemoteTitle('Android Developer (Remote)'), true);
  assert.equal(isRemoteTitle('UI/UX Designer - Làm việc từ xa'), true);
  assert.equal(isRemoteTitle('Android Developer (Hybrid/Remote)'), false);
  assert.equal(isRemoteTitle('Lập trình viên (không remote)'), false);
  assert.equal(isRemoteJob({ title: 'Dev', locationType: 'TELECOMMUTE' }), true);
  assert.equal(isRemoteJob({ title: 'Dev', description: 'Hình thức làm việc: Remote' }), true);
  assert.equal(isRemoteJob({ title: 'Dev', description: 'Hỗ trợ khách hàng từ xa qua điện thoại' }), false);
  assert.equal(isRemoteJob({ title: 'Dev', description: 'Được remote 2 buổi mỗi tuần' }), false);
});
