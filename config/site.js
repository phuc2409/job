/**
 * THÔNG TIN CHUNG CỦA TRANG
 * Đổi tên trang, liên hệ, tỉ giá... ở đây. Mô tả trang được tự ghép từ danh sách mảng và địa điểm.
 */
export const site = {
  name: 'Bến Việc',
  tagline: 'Việc làm mới nhất, gom về một bến',

  // Địa chỉ trang trên mạng, ví dụ 'https://ten-ban.github.io/viec-lam'.
  // Khi chạy bằng GitHub Actions thì để trống, địa chỉ sẽ được tự điền.
  url: '',

  // Link hoặc email để người khác góp ý và yêu cầu gỡ tin. Để trống thì trang không hiện mục này.
  contact: '',

  // Link kênh Telegram công khai, ví dụ 'https://t.me/ten_kenh'. Để trống thì trang không hiện nút.
  telegram: '',

  // Tên mà chương trình lấy tin tự xưng khi truy cập các trang tuyển dụng. Đây là tên chung, không
  // gắn với bạn hay với trang này; tệp robots.txt của họ có thể dùng tên này để cho phép hoặc cấm.
  botName: 'JobListBot',

  // Tỉ giá gần đúng, chỉ dùng để so sánh và lọc các tin trả lương bằng USD.
  usdToVnd: 26000,

  // Số tin hiện ra mỗi lần bấm "Xem thêm".
  pageSize: 20,
};

/** Quy tắc lấy tin và giữ tin. */
export const collecting = {
  // Khoảng nghỉ giữa hai lần truy cập cùng một trang, để không làm phiền máy chủ của họ. Giảm số này
  // thì lấy tin nhanh hơn nhưng dễ bị trang nguồn chặn hơn.
  delayMs: 2000,
  // Số trang chi tiết tối đa mở ở mỗi nguồn trong một lần chạy. Tin còn lại được bổ sung ở lần sau.
  maxDetailsPerSource: 45,
  // Mở lại trang chi tiết của một tin sau số ngày này để cập nhật thay đổi.
  refreshDetailAfterDays: 7,
  // Tin không còn xuất hiện trên nguồn sau số ngày này thì coi như đã đóng.
  closeAfterMissingDays: 4,
  // Tin không ghi hạn nộp thì coi như đã đóng sau số ngày này.
  closeAfterDays: 60,
  // Tin đã đóng được giữ lại để làm thống kê trong số ngày này.
  keepClosedDays: 180,
  // Số lần lấy tin mỗi ngày, phải khớp với lịch trên cron-job.org. Dùng để chia đều lượt gọi API miễn phí.
  runsPerDay: 5,
};
