/**
 * CÁC ĐỊA ĐIỂM LÀM VIỆC
 *
 * Thêm một địa điểm mới: chỉ cần id và name, ví dụ
 *     { id: 'da-nang', name: 'Đà Nẵng', aliases: ['danang'], searchIds: { topcv: 8 } },
 * rồi chạy `npm run check`. Các nguồn tin đều tìm trên cả nước nên không phải khai báo gì thêm.
 *
 *   id         Mã viết thường, nối bằng gạch ngang. Dùng làm địa chỉ trang: /tai/<id>/
 *   name       Tên hiển thị.
 *   aliases    (tuỳ chọn) Cách viết khác của tên tỉnh, thành phố.
 *   note       (tuỳ chọn) Dòng giải thích hiện trên trang riêng của địa điểm.
 *   within     (tuỳ chọn) Địa điểm này nay nằm trong một tỉnh, thành phố khác. Khi tin chỉ ghi tên
 *              nơi lớn hơn, chương trình dò các địa danh trong areas để xếp tin về đúng chỗ.
 *   areas      (tuỳ chọn) Tên phường, xã, huyện, khu công nghiệp. Tên dễ trùng với tên đường
 *              hoặc tên tỉnh thì ghi kèm "phường", "xã" hay "KCN" để chỉ khớp khi có đủ chữ đó.
 *   searchIds  (tuỳ chọn) Mã địa điểm trên từng trang tuyển dụng, để tìm kỹ hơn trong tỉnh đó.
 *              Lấy mã bằng cách tìm việc theo tỉnh trên trang rồi nhìn thanh địa chỉ:
 *                topcv       số sau chữ "l" hoặc "kl" ở cuối:   ...-tai-hai-phong-kl9
 *                careerviet  số sau chữ "kl":                   ...-tai-hai-phong-kl31-vi.html
 *                itviec      tên thành phố ở cuối địa chỉ:      .../it-jobs/android/ha-noi
 *
 * So khớp không phân biệt hoa thường và dấu tiếng Việt.
 */
export const locations = [
  {
    id: 'ha-noi',
    name: 'Hà Nội',
    aliases: ['hanoi', 'hn'],
    searchIds: { topcv: 1, itviec: 'ha-noi', careerviet: 4 },
    areas: [
      'Ba Đình', 'Hoàn Kiếm', 'Hai Bà Trưng', 'Đống Đa', 'Cầu Giấy', 'Thanh Xuân', 'Tây Hồ', 'Hoàng Mai',
      'Long Biên', 'Hà Đông', 'Nam Từ Liêm', 'Bắc Từ Liêm', 'Từ Liêm', 'Gia Lâm', 'Đông Anh', 'Sóc Sơn',
      'Thanh Trì', 'Hoài Đức', 'Đan Phượng', 'Thạch Thất', 'Quốc Oai', 'Chương Mỹ', 'Thanh Oai',
      'Thường Tín', 'Phú Xuyên', 'Ứng Hòa', 'Mỹ Đức', 'Ba Vì', 'Phúc Thọ', 'Sơn Tây', 'Mê Linh',
      'Mỹ Đình', 'Láng Hòa Lạc', 'Hòa Lạc',
    ],
  },
  {
    id: 'hai-duong',
    name: 'Hải Dương',
    aliases: ['haiduong'],
    note: 'Địa bàn tỉnh Hải Dương cũ. Từ 1/7/2025, nơi này thuộc TP. Hải Phòng nên nhiều tin chỉ ghi "Hải Phòng".',
    within: 'hai-phong',
    searchIds: { topcv: 7, careerviet: 320 },
    areas: [
      // 64 phường, xã sau sắp xếp năm 2025
      'phường Lê Thanh Nghị', 'Việt Hòa', 'Thành Đông', 'Nam Đồng', 'Tân Hưng', 'Thạch Khôi', 'Tứ Minh',
      'Ái Quốc', 'phường Chu Văn An', 'Chí Linh', 'phường Trần Hưng Đạo', 'phường Nguyễn Trãi',
      'phường Trần Nhân Tông', 'phường Lê Đại Hành', 'Kinh Môn', 'phường Nguyễn Đại Năng',
      'phường Trần Liễu', 'Bắc An Phụ', 'phường Phạm Sư Mạnh', 'Nhị Chiểu',
      'Nam An Phụ', 'Nam Sách', 'Thái Tân', 'xã Trần Phú', 'Hợp Tiến', 'xã An Phú', 'Thanh Hà',
      'xã Hà Tây', 'xã Hà Bắc', 'xã Hà Nam', 'xã Hà Đông', 'Mao Điền', 'Cẩm Giàng', 'Cẩm Giang',
      'xã Tuệ Tĩnh', 'Kẻ Sặt', 'Bình Giang', 'xã Đường An', 'Thượng Hồng', 'Gia Lộc', 'xã Yết Kiêu',
      'Gia Phúc', 'Trường Tân', 'Tứ Kỳ', 'Tân Kỳ', 'Đại Sơn', 'xã Chí Minh', 'Lạc Phượng',
      'xã Nguyên Giáp', 'Ninh Giang', 'Vĩnh Lại', 'xã Khúc Thừa Dụ', 'xã Tân An', 'Hồng Châu',
      'Thanh Miện', 'Bắc Thanh Miện', 'Hải Hưng', 'xã Nguyễn Lương Bằng', 'Nam Thanh Miện',
      'Phú Thái', 'Lai Khê', 'An Thành', 'Kim Thành',
      // Tên cũ và khu công nghiệp vẫn hay gặp trong tin tuyển dụng
      'Lai Cách', 'Lai Vu', 'Tân Trường', 'Phúc Điền', 'Lương Điền', 'Cẩm Điền', 'Cẩm Thượng',
      'Sao Đỏ', 'Phả Lại', 'Hoàng Tân', 'Cổ Dũng', 'KCN Đại An', 'KCN Cộng Hòa',
      'KCN kỹ thuật cao An Phát', 'KCN An Phát',
    ],
  },
  {
    id: 'hai-phong',
    name: 'Hải Phòng',
    aliases: ['haiphong', 'hp'],
    searchIds: { topcv: 9, careerviet: 31 },
    areas: [
      // 50 phường, xã, đặc khu sau sắp xếp năm 2025
      'Thủy Nguyên', 'Thiên Hương', 'phường Hòa Bình', 'Nam Triệu', 'phường Bạch Đằng', 'Lưu Kiếm',
      'phường Lê Ích Mộc', 'Hồng Bàng', 'Hồng An', 'Ngô Quyền', 'Gia Viên', 'Lê Chân', 'An Biên',
      'Hải An', 'Đông Hải', 'Kiến An', 'Phù Liễn', 'Nam Đồ Sơn', 'Đồ Sơn', 'phường Hưng Đạo',
      'Dương Kinh', 'An Dương', 'An Hải', 'An Phong', 'An Hưng', 'An Thái', 'An Quang', 'An Trường',
      'An Lão', 'Kiến Thụy', 'Kiến Minh', 'Kiến Hải', 'Kiến Hưng', 'Nghi Dương', 'xã Quyết Thắng',
      'Tiên Lãng', 'Tân Minh', 'Tiên Minh', 'Chấn Hưng', 'Hùng Thắng', 'Vĩnh Bảo',
      'xã Nguyễn Bỉnh Khiêm', 'Vĩnh Am', 'Vĩnh Hải', 'xã Vĩnh Hòa', 'Vĩnh Thịnh', 'Vĩnh Thuận',
      'Việt Khê', 'Cát Hải', 'Bạch Long Vĩ',
      // Khu công nghiệp và tên hay gặp
      'Đình Vũ', 'Tràng Duệ', 'Nomura', 'Nam Cầu Kiền', 'Deep C', 'VSIP Hải Phòng', 'Cát Bà',
    ],
  },
];
