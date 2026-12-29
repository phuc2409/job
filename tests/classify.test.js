import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { categories } from '../config/categories.js';
import { createClassifier } from '../pipeline/classify.js';

// Kiểm tra quy tắc thật của hai mảng ban đầu. Mảng bạn thêm sau không ảnh hưởng, mảng đã xoá thì bỏ qua.
const rules = categories.filter(({ id }) => ['android', 'ui-ux'].includes(id));
const { classify, findSkills } = createClassifier(rules);
const verdict = (title, id, skills = []) => classify(title, skills).find((item) => item.id === id)?.match ?? null;

describe('xếp loại theo config/categories.js', { skip: rules.length < 2 && 'không còn đủ hai mảng ban đầu' }, () => {
  test('Android: đúng mảng', () => {
    for (const title of [
      'Senior Mobile Native Developer (iOS/Android)',
      'Middle Frontend Engineer (Flutter / Android)',
      'LẬP TRÌNH VIÊN ANDROID',
      'Senior Mobile Developer (Swift/Kotlin)',
    ]) assert.equal(verdict(title, 'android'), 'core', title);
  });

  test('Android: tên chung chung thì xét kỹ năng', () => {
    assert.equal(verdict('Mobile Developer (Meey Chat)', 'android', ['Flutter']), 'related');
    assert.equal(verdict('KỸ SƯ IT/ PHÁT TRIỂN ỨNG DỤNG ĐIỆN THOẠI', 'android'), 'related');
    for (const title of [
      'Lập Trình Viên Mobile App',
      'Chuyên viên phát triển ứng dụng Mobile',
      'Lập trình viên ứng dụng di động',
      'Mobile App Engineer',
      'Mobile Team Lead',
    ]) assert.equal(verdict(title, 'android', ['Kotlin']), 'core', title);
  });

  test('Android: Kotlin trong tên việc chưa đủ, vì backend cũng dùng Kotlin', () => {
    // Ba tên đầu là tin thật lấy từ Google Jobs.
    for (const [title, skills] of [
      ['Backend Developer (Java/Kotlin + SpringBoot)', ['Kotlin', 'Java', 'REST API', 'CI/CD', 'Git']],
      ['Principal Java/Kotlin Engineer Banking/SaaS', ['Kotlin', 'Java', 'CI/CD']],
      ['Kỹ Sư Phần Mềm Full-Stack Senior Chuyên Môn Kotlin', ['Kotlin', 'CI/CD', 'React Native']],
      ['Kotlin Developer', ['Kotlin']],
    ]) assert.equal(verdict(title, 'android', skills), 'related', title);
    assert.equal(verdict('Kotlin Developer', 'android', ['Kotlin', 'Jetpack Compose']), 'core');
    assert.equal(verdict('Mobile Developer (Kotlin)', 'android', ['Kotlin']), 'core');
    assert.equal(verdict('Senior/ Principal Android Engineer Kotlin', 'android', ['Kotlin']), 'core');
  });

  test('Android: liên quan, hạ bậc và bỏ qua', () => {
    assert.equal(verdict('Flutter Developer', 'android', ['Kotlin']), 'related');
    assert.equal(verdict('iOS Developer', 'android'), 'related');
    assert.equal(verdict('Giảng viên lập trình Android', 'android'), 'related');
    for (const title of [
      'Nhân viên bán hàng điện thoại Android',
      'QA/Tester (Mobile App Android/iOS)',
      'Quality Engineer (Mobile App Testing)',
      'Android Monetization',
      'UI/UX Designer – Mobile app',
      'Lập trình viên PHP / Laravel',
      'Kỹ thuật viên sửa chữa điện thoại Android',
    ]) assert.equal(verdict(title, 'android'), null, title);
  });

  test('UI/UX: đúng mảng', () => {
    for (const title of [
      'UI/UX Designer – Mobile app',
      'Chuyên Viên UX/UI',
      'UX-UI Designer',
      '[HCM - QUẬN 7] CHUYÊN VIÊN THIẾT KẾ UI/UX',
      'Chuyên gia Nghiên cứu & Thiết kế trải nghiệm khách hàng (UI/UX)',
      'Chuyên viên UX',
      'UX Lead',
      'UI Artist',
    ]) assert.equal(verdict(title, 'ui-ux'), 'core', title);
    assert.equal(verdict('Product Designer', 'ui-ux', ['Figma']), 'core');
  });

  test('UI/UX: liên quan và bỏ qua', () => {
    assert.equal(verdict('Frontend Developer (UI/UX)', 'ui-ux'), 'related');
    assert.equal(verdict('Nhân Viên Thiết Kế Đồ Họa (Graphic Designer)', 'ui-ux'), 'related');
    assert.equal(verdict('Product Designer', 'ui-ux', ['Photoshop']), 'related');
    assert.equal(verdict('Product Owner (UI/UX)', 'ui-ux'), 'related');
    assert.equal(verdict('NHAN VIEN THIET KE DO HOA', 'ui-ux'), 'related', 'viết không dấu');
    for (const title of [
      'Nhân viên là ủi',
      'NHAN VIEN LA UI',
      'QA Engineer (UI/UX)',
      'NHÀ THIẾT KẾ NGOẠI HÌNH SẢN PHẨM (INDUSTRIAL / PRODUCT DESIGNER)',
      '[HN] Product Designer (Footwear & Equipment)',
      'Thiết kế Đồ Họa Game tại Hà Nội - Vị trí 3D Character Model',
      'Nhân Viên Thiết Kế Thời Trang',
      'Senior Frontend Engineer',
    ]) assert.equal(verdict(title, 'ui-ux', ['Prototype']), null, title);
  });

  test('nhận ra kỹ năng, không nhầm từ gần giống', () => {
    assert.deepEqual(findSkills('Kotlin, Jetpack Compose, RESTful API, CI/CD'), ['Kotlin', 'Jetpack Compose', 'REST API', 'CI/CD']);
    assert.deepEqual(findSkills('JavaScript, meeting room, responsive to feedback'), []);
    assert.deepEqual(findSkills(['Figma', 'Design systems'], undefined), ['Figma', 'Design System']);
  });
});
