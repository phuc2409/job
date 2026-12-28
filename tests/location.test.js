import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { locations } from '../config/locations.js';
import { createLocator, placeLabel } from '../pipeline/normalize/location.js';

// Kiểm tra danh sách phường, xã thật của ba nơi ban đầu. Nơi bạn thêm sau không ảnh hưởng, nơi đã xoá thì bỏ qua.
const rules = locations.filter(({ id }) => ['ha-noi', 'hai-duong', 'hai-phong'].includes(id));
const { locate, unsure } = createLocator(rules);
const at = (region, extra = {}) => locate([{ region, ...extra }]);

describe('xếp địa điểm theo config/locations.js', { skip: rules.length < 3 && 'không còn đủ ba địa điểm ban đầu' }, () => {
  test('Hải Dương cũ được tách khỏi Hải Phòng theo phường, xã, khu công nghiệp', () => {
    // Các địa chỉ này lấy từ tin thật trên CareerLink và VietnamWorks.
    const haiDuong = [
      { ward: 'Hải Dương', region: 'Hải Phòng' },
      { ward: 'Kẻ Sặt', region: 'Hải Phòng' },
      { ward: 'Bình Giang', region: 'Hải Phòng' },
      { ward: 'Thạch Khôi', region: 'Hải Phòng' },
      { ward: 'Lai Khê', region: 'Hải Phòng' },
      { ward: 'Trần Hưng Đạo', region: 'Hải Phòng' },
      { region: 'Hải Phòng', address: 'KCN Tân Trường, xã Mao Điền, TP. Hải Phòng' },
      { region: 'Hải Phòng', address: 'Nhà máy Hải Dương: La Xá, Tân Kỳ, TP. Hải Phòng' },
      { region: 'Hải Phòng', address: 'Lô đất A19, Khu công nghiệp kỹ thuật cao An Phát, Phường Việt Hòa, Thành phố Hải Phòng, Việt Nam' },
      { region: 'Hải Dương', address: 'Lô XN 01 – Khu công nghiệp Đại An – P. Tứ Minh – TP. Hải Phòng (Hải Dương cũ)' },
      { region: 'Hải Dương', address: 'KCN Đại An mở rộng, Phường Tứ Minh, TP Hải Phòng (Cẩm Giàng, Hải Dương)' },
      { region: 'Hải Dương', address: 'Khu công nghiệp Tân Trường, huyện Cẩm Giàng, tỉnh Hải Dương' },
      { address: 'Hải Dương, Hải Phòng' },
      { address: 'Hai Duong, Vietnam' },
    ];
    for (const place of haiDuong) assert.deepEqual(locate([place]), ['hai-duong'], JSON.stringify(place));
  });

  test('Hải Phòng cũ không bị nhận nhầm thành Hải Dương', () => {
    const haiPhong = [
      { region: 'Hải Phòng' },
      { ward: 'Hồng Bàng', region: 'Hải Phòng' },
      { ward: 'Hưng Đạo', region: 'Hải Phòng' },
      { ward: 'An Dương, An Phong', region: 'Hải Phòng' },
      { region: 'Hải Phòng', address: 'Số 5 Trần Hưng Đạo, Hồng Bàng, Hải Phòng' },
      { region: 'Hải Phòng', address: '12 Trần Phú, Ngô Quyền, TP Hải Phòng' },
      { region: 'Hải Phòng', address: 'Đường Võ Nguyên Giáp, Hải An, Hải Phòng' },
      { region: 'Hải Phòng', address: '88 đường An Đà, Ngô Quyền, Hải Phòng' },
      { address: 'Hai Phong, Vietnam' },
      { address: 'Haiphong' },
    ];
    for (const place of haiPhong) assert.deepEqual(locate([place]), ['hai-phong'], JSON.stringify(place));
  });

  test('tin có nơi làm việc ở cả hai bên thuộc cả hai địa điểm', () => {
    assert.deepEqual(locate([{ region: 'Hải Dương' }, { region: 'Hải Phòng' }]), ['hai-duong', 'hai-phong']);
    assert.deepEqual(at('Hải Phòng', { address: 'KCN Tân Trường và KCN Đình Vũ' }), ['hai-duong', 'hai-phong']);
  });

  test('tên việc giúp phân biệt khi địa chỉ chỉ ghi Hải Phòng', () => {
    const place = [{ region: 'Hải Phòng' }];
    assert.deepEqual(locate(place, 'Kỹ sư sản xuất tại Hải Dương cũ'), ['hai-duong']);
    assert.deepEqual(locate(place, 'Nhân viên thiết kế - Hải Dương, Hải Phòng'), ['hai-duong', 'hai-phong']);
    assert.deepEqual(locate(place, 'Nhân viên bảo hành máy HP'), ['hai-phong']);
  });

  test('biết khi nào chỉ đoán là Hải Phòng vì tin không ghi phường, xã', () => {
    const guessed = (...places) => unsure(places, locate(places));
    assert.deepEqual(guessed({ region: 'Hải Phòng' }), ['hai-phong']);
    assert.deepEqual(guessed({ region: 'Hải Phòng', ward: 'Hồng Bàng' }), []);
    assert.deepEqual(guessed({ region: 'Hải Phòng', address: 'KCN Đình Vũ, Hải Phòng' }), []);
    assert.deepEqual(guessed({ region: 'Hải Phòng', ward: 'Kẻ Sặt' }), []);
    assert.deepEqual(guessed({ region: 'Hà Nội' }), [], 'Hà Nội không tách phần nào ra');
  });

  test('Hà Nội và các tỉnh khác', () => {
    assert.deepEqual(at('Hà Nội', { ward: 'Hà Đông' }), ['ha-noi']);
    assert.deepEqual(locate([{ address: 'Cầu Giấy' }]), ['ha-noi']);
    assert.deepEqual(locate([{ address: 'Hanoi, Vietnam' }]), ['ha-noi']);
    assert.deepEqual(at('Hồ Chí Minh', { ward: 'Trần Phú' }), []);
    assert.deepEqual(at('Hưng Yên', { address: 'KCN Thăng Long II, Hưng Yên' }), []);
    assert.deepEqual(at('Hà Nam'), []);
    assert.deepEqual(locate([{ address: 'Quận 7, Hồ Chí Minh' }]), []);
    assert.deepEqual(locate([]), []);
    assert.deepEqual(locate([], 'Android Developer tại Hà Nội'), ['ha-noi']);
  });
});

test('nhãn địa điểm trên thẻ tin', () => {
  assert.equal(placeLabel({ ward: 'Kẻ Sặt', region: 'Hải Phòng' }), 'Kẻ Sặt, Hải Phòng');
  assert.equal(placeLabel({ ward: 'Hà Nội', region: 'Hà Nội' }), 'Hà Nội');
  assert.equal(placeLabel({ region: 'Hà Nội', address: '54 Liễu Giai' }), 'Hà Nội');
  assert.equal(placeLabel({ address: 'Cầu Giấy, Hà Nội, Việt Nam' }), 'Cầu Giấy, Hà Nội');
  assert.equal(placeLabel({ address: 'Hanoi, Vietnam' }), 'Hanoi');
  assert.equal(placeLabel({ address: 'Hà Nội (+1 vị trí khác)' }), 'Hà Nội');
  assert.equal(placeLabel({ address: 'Cầu Giấy, Hà Nội, Việt Nam (+2 vị trí khác)' }), 'Cầu Giấy, Hà Nội');
  assert.ok(placeLabel({ address: 'x'.repeat(100) }).length <= 60);
});
