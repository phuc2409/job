import { Link } from '../lib/router.jsx';

export function NotFoundPage() {
  return (
    <div className="wrap page is-text">
      <h1>Không tìm thấy trang</h1>
      <p className="lead">Địa chỉ này không tồn tại hoặc đã đổi. Danh sách việc đang tuyển vẫn ở trang chính.</p>
      <Link to="/" className="button is-primary">
        Về danh sách việc
      </Link>
    </div>
  );
}
