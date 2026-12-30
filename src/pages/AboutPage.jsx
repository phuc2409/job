import { Download } from 'lucide-react';
import { config } from '../../config/index.js';
import { formatAgo } from '../../shared/format.js';
import { inSentence } from '../../shared/routes.js';
import { joinVi } from '../../shared/text.js';
import { useInstall } from '../lib/browser.js';
import { useApp } from '../lib/context.js';
import { useSources } from '../lib/data.js';

const { site, collecting, categories, locations } = config;

const statusText = {
  ok: 'Đang hoạt động',
  skipped: 'Đang hoạt động',
  partial: 'Đang hoạt động',
  blocked: 'Tạm thời không truy cập được',
  disallowed: 'Nguồn không cho phép đọc tự động',
  error: 'Đang gặp lỗi',
  'missing-key': 'Chưa kết nối',
  pending: 'Chưa chạy lần nào',
};

function Contact() {
  const { contact } = site;
  if (!contact) return null;
  const isLink = /^https?:/.test(contact);
  return (
    <p>
      Nếu bạn là chủ của tin và muốn gỡ, hãy liên hệ{' '}
      <a href={isLink ? contact : `mailto:${contact}`}>{contact.replace(/^https?:\/\//, '')}</a>, tin sẽ được gỡ sớm.
    </p>
  );
}

export function AboutPage() {
  const { now } = useApp();
  const sources = useSources();
  const install = useInstall();
  const daily = config.sources.filter((source) => source.oncePerDay && sources.some(({ id }) => id === source.id));
  const subjects = joinVi(categories.map((category) => inSentence(category.name)));
  const places = joinVi(locations.map((location) => location.name));
  const split = locations.filter((location) => location.within);

  return (
    <div className="wrap page is-text">
      <h1>Giới thiệu</h1>
      <p className="lead">
        {site.name} gom tin tuyển dụng đang mở về mảng {subjects} tại {places} vào một chỗ, để bạn không phải mở từng trang mỗi ngày. Trang miễn phí, không
        quảng cáo và không cần tài khoản.
      </p>

      <h2>Tin lấy từ đâu</h2>
      <p>
        Trang tự cập nhật {collecting.runsPerDay} lần mỗi ngày từ các nguồn dưới đây.
        {daily.length > 0 && ` Riêng tin qua ${joinVi(daily.map((source) => source.name))} cập nhật mỗi ngày một lần.`} Bấm vào một việc sẽ mở tin gốc ở nơi
        đăng tuyển.
      </p>
      <table className="sources-table">
        <thead>
          <tr>
            <th scope="col">Nguồn</th>
            <th scope="col">Tình trạng</th>
            <th scope="col">Lấy tin gần nhất</th>
          </tr>
        </thead>
        <tbody>
          {sources.map((source) => (
            <tr key={source.id}>
              <th scope="row">
                <a href={source.homepage} target="_blank" rel="noopener">{source.name}</a>
                {source.through && <span className="hint"> qua {source.through}</span>}
              </th>
              <td>{statusText[source.status]}</td>
              <td>{source.lastOkAt ? formatAgo(source.lastOkAt, now) : 'Chưa có'}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Cách xếp loại</h2>
      <p>
        Mỗi tin được xếp loại theo tên việc. Trang mặc định chỉ hiện việc <strong>đúng mảng</strong>. Bật “Việc liên quan” trong bộ lọc để xem thêm các nghề
        gần đó, những việc này luôn có nhãn riêng. Máy xếp loại nên đôi khi có sai sót.
      </p>
      <p>Một việc đăng ở nhiều trang được gộp làm một và giữ link của từng trang.</p>
      {split.map((location) => (
        <p key={location.id}>
          <strong>{location.name}:</strong> {location.note} Trang dựa vào tên phường, xã, khu công nghiệp trong tin để tách riêng. Tin không ghi rõ nơi làm việc
          thì nằm ở {locations.find((item) => item.id === location.within).name}.
        </p>
      ))}

      <h2>Dữ liệu của bạn</h2>
      <p>
        Việc bạn lưu, đánh dấu ứng tuyển hay ẩn đi chỉ nằm trong trình duyệt của bạn. Trang không có tài khoản, không dùng công cụ theo dõi và không thu thập
        thông tin cá nhân.
      </p>

      <h2>Bản quyền và gỡ tin</h2>
      <p>
        Trang chỉ hiện thông tin tóm tắt gồm tên việc, công ty, nơi làm, mức lương, kinh nghiệm, kỹ năng, ngày đăng và hạn nộp, kèm link về tin gốc. Nội dung đầy
        đủ thuộc về trang đăng tuyển và nhà tuyển dụng.
      </p>
      <Contact />

      <h2>Cài lên điện thoại</h2>
      <p>
        Cài xong, trang mở như một ứng dụng và vẫn xem lại được danh sách gần nhất khi mất mạng. Trên Android, mở trang bằng Chrome, bấm nút ba chấm rồi chọn
        “Thêm vào màn hình chính”. Trên iPhone, mở bằng Safari, bấm nút Chia sẻ rồi chọn “Thêm vào Màn hình chính”.
      </p>
      {install && (
        <button type="button" className="button is-primary" onClick={install}>
          <Download size={18} aria-hidden="true" />
          Cài ứng dụng
        </button>
      )}
    </div>
  );
}
