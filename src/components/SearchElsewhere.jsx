import { ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import { config } from '../../config/index.js';
import { slugify } from '../../shared/text.js';
import { Select } from './Filters.jsx';

const { categories, locations, quickLinks } = config;
const categoryOptions = categories.map(({ id, shortName }) => ({ value: id, label: shortName }));
const locationOptions = locations.map(({ id, name }) => ({ value: id, label: name }));

/** Mở sẵn kết quả tìm kiếm trên các trang mà ở đây không có đủ tin. */
export function SearchElsewhere({ categoryId = categories[0].id, locationId = locations[0].id }) {
  const [chosen, setChosen] = useState({ categoryId, locationId });
  const [keyword] = categories.find((category) => category.id === chosen.categoryId).keywords.core;
  const location = locations.find((item) => item.id === chosen.locationId);

  return (
    <section className="elsewhere" aria-labelledby="elsewhere-title">
      <h2 id="elsewhere-title">Tìm tiếp trên trang khác</h2>
      <p>Danh sách ở trên chưa có hết tin của các trang này. Nút dưới đây mở sẵn kết quả tìm kiếm của họ.</p>
      <div className="elsewhere-row">
        <Select inline label="Việc" value={chosen.categoryId} options={categoryOptions} onChange={(id) => setChosen({ ...chosen, categoryId: id })} />
        <Select inline label="tại" value={chosen.locationId} options={locationOptions} onChange={(id) => setChosen({ ...chosen, locationId: id })} />
      </div>
      <ul className="elsewhere-links">
        {quickLinks.map(({ id, name, url }) => (
          <li key={id}>
            <a className="button" href={url({ keyword, location, slug: slugify })} target="_blank" rel="noopener">
              {name}
              <ArrowUpRight size={16} aria-hidden="true" />
              <span className="visually-hidden"> (mở trong thẻ mới)</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
