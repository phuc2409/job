/**
 * NGUỒN TIN
 *
 * Tắt một nguồn: đổi enabled thành false rồi đưa lên GitHub. Tin của nguồn đó biến mất khỏi trang
 * ngay ở lần xuất bản kế tiếp, không cần chờ lần lấy tin sau.
 *
 *   id       Trùng với tên tệp trong pipeline/sources/.
 *   via      'web': đọc trang công khai, kênh RSS hoặc API mở.   'api': API cần khoá, đặt trong biến môi trường env.
 *   sites    (tuỳ chọn) Các trang có tin đi qua nguồn này. Mỗi trang hiện thành một nguồn riêng trong bộ
 *            lọc và có công tắc enabled riêng. Thêm trang mới chỉ cần thêm một dòng.
 *   terms    Ghi chú về điều khoản của nguồn, để bạn cân nhắc khi bật hoặc tắt.
 */
export const sources = [
  {
    id: 'careerlink',
    name: 'CareerLink',
    homepage: 'https://www.careerlink.vn',
    via: 'web',
    enabled: true,
    terms: 'Cấm sao chép giao diện và nội dung biên tập khi chưa được đồng ý bằng văn bản.',
  },
  {
    id: 'vietnamworks',
    name: 'VietnamWorks',
    homepage: 'https://www.vietnamworks.com',
    via: 'web',
    enabled: true,
    terms: 'Điều khoản cấm sao chép, phân phối, hiển thị lại nội dung. Bật theo lựa chọn của chủ trang.',
  },
  {
    id: 'careerviet',
    name: 'CareerViet',
    homepage: 'https://careerviet.vn',
    via: 'web',
    enabled: true,
    terms: 'Điều khoản cấm dùng công cụ thu thập dữ liệu. Bật theo lựa chọn của chủ trang.',
  },
  {
    id: 'saramin',
    name: 'Saramin',
    homepage: 'https://saramin.vn',
    via: 'web',
    enabled: true,
    terms: 'Điều khoản cấm sao chép, phân phối, hiển thị lại nội dung. Bật theo lựa chọn của chủ trang.',
  },
  {
    id: 'jooble',
    name: 'Jooble',
    homepage: 'https://vn.jooble.org',
    via: 'api',
    env: 'JOOBLE_API_KEY',
    enabled: true,
    // Gói miễn phí cho 100 lượt gọi mỗi ngày.
    requestsPerDay: 96,
    terms: 'API chính thức, miễn phí, cần đăng ký khoá tại vn.jooble.org/api/about.',
  },
  {
    id: 'google-jobs',
    name: 'Google Jobs',
    homepage: 'https://www.google.com/search?q=vi%E1%BB%87c+l%C3%A0m&udm=8',
    via: 'api',
    env: 'SERPAPI_KEY',
    enabled: true,
    // Gói miễn phí của SerpApi cho 250 lượt mỗi tháng, nên chỉ chạy một lần mỗi ngày. Số lượt mỗi ngày được
    // tự chia đều theo số lượt còn lại, con số này chỉ dùng khi không hỏi được SerpApi.
    requestsPerDay: 8,
    oncePerDay: true,
    // Từ khoá phụ chạy luân phiên qua nhiều ngày nên phải chờ lâu hơn mới coi là tin đã đóng.
    closeAfterMissingDays: 16,
    terms: 'Lấy qua dịch vụ SerpApi, cần đăng ký khoá tại serpapi.com.',
    // Các trang này chặn đọc trực tiếp nhưng có gửi một phần tin cho Google.
    sites: [
      { id: 'topcv', name: 'TopCV', homepage: 'https://www.topcv.vn', enabled: true },
      { id: 'indeed', name: 'Indeed', homepage: 'https://vn.indeed.com', enabled: true },
      { id: 'linkedin', name: 'LinkedIn', homepage: 'https://www.linkedin.com/jobs', enabled: true },
      { id: 'itviec', name: 'ITviec', homepage: 'https://itviec.com', enabled: true },
    ],
  },
  {
    id: '123job',
    name: '123job',
    homepage: 'https://123job.vn',
    via: 'web',
    enabled: true,
    // Đọc qua kênh RSS, chỉ có tin đăng trong ba ngày gần nhất. Không thấy nữa chưa phải là đã đóng, nên giữ ba tuần.
    closeAfterMissingDays: 21,
    terms: 'Cấm sao chép, phân phối khi chưa có văn bản đồng ý. Bật theo lựa chọn của chủ trang.',
  },
  {
    id: 'himalayas',
    name: 'Himalayas',
    homepage: 'https://himalayas.app',
    via: 'web',
    enabled: true,
    terms: 'API mở, việc làm từ xa. Cho phép hiển thị lại nếu giữ nguyên link, ghi rõ nguồn và không chuyển tin cho trang khác.',
  },
];

/**
 * NÚT "TÌM TIẾP TRÊN TRANG KHÁC"
 *
 * Các trang này chặn truy cập tự động hoặc cần đăng nhập, ở đây chỉ lấy được một phần tin qua Google Jobs.
 * Nút mở sẵn kết quả tìm kiếm để người xem tự tìm phần còn lại.
 * url nhận từ khoá, địa điểm (có thể không có) và trả về địa chỉ. slug() bỏ dấu và nối bằng gạch ngang.
 */
export const quickLinks = [
  {
    id: 'topcv',
    name: 'TopCV',
    url: ({ keyword, location, slug }) => {
      const code = location?.searchIds?.topcv;
      const place = code ? `-tai-${location.id}-kl${code}` : '';
      return `https://www.topcv.vn/tim-viec-lam-${slug(keyword)}${place}`;
    },
  },
  {
    id: 'itviec',
    name: 'ITviec',
    url: ({ keyword, location, slug }) => {
      const code = location?.searchIds?.itviec;
      return `https://itviec.com/it-jobs/${slug(keyword)}${code ? `/${code}` : ''}`;
    },
  },
  {
    id: 'indeed',
    name: 'Indeed',
    url: ({ keyword, location }) => `https://vn.indeed.com/jobs?${new URLSearchParams({ q: keyword, l: location?.name ?? '' })}`,
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    url: ({ keyword, location }) =>
      `https://www.linkedin.com/jobs/search/?${new URLSearchParams({
        keywords: keyword,
        location: `${location ? `${location.name}, ` : ''}Vietnam`,
      })}`,
  },
  {
    id: 'google',
    name: 'Google',
    url: ({ keyword, location }) =>
      `https://www.google.com/search?${new URLSearchParams({
        q: `việc làm ${keyword}${location ? ` ${location.name}` : ''}`,
        udm: '8',
      })}`,
  },
];
