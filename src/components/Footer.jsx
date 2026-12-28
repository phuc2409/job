import { config } from '../../config/index.js';
import { inSentence } from '../../shared/routes.js';
import { Link } from '../lib/router.jsx';

const { site, categories, locations } = config;

export function Footer() {
  return (
    <footer className="foot">
      <div className="wrap foot-grid">
        {categories.map((category) => (
          <nav key={category.id} aria-label={`Việc ${inSentence(category.name)} theo địa điểm`}>
            <p className="foot-title">
              <Link to={`/viec-lam/${category.id}/`}>Việc {inSentence(category.name)}</Link>
            </p>
            <ul>
              {locations.map((location) => (
                <li key={location.id}>
                  <Link to={`/viec-lam/${category.id}/${location.id}/`}>
                    {category.shortName} tại {location.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <nav aria-label="Việc theo địa điểm">
          <p className="foot-title">Theo địa điểm</p>
          <ul>
            {locations.map((location) => (
              <li key={location.id}>
                <Link to={`/tai/${location.id}/`}>Việc làm tại {location.name}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="foot-about">
          <p className="foot-title">{site.name}</p>
          <p>
            Trang chỉ tổng hợp và dẫn về tin gốc. Nội dung tin thuộc về nơi đăng tuyển, hãy xem kỹ tin gốc trước khi ứng tuyển.
          </p>
          <p>
            <Link to="/gioi-thieu/">Tin lấy từ đâu</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
