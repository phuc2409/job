import { useState } from 'react';
import { formatNumber } from '../../shared/format.js';

/** Biểu đồ của trang thống kê. Mỗi biểu đồ luôn có bảng số liệu đi kèm. */

const STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000];

/** Các mốc tròn trên trục đứng, tối đa năm mốc. */
function axisTicks(max) {
  const step = STEPS.find((value) => max / value <= 4) ?? Math.ceil(max / 4);
  const count = Math.max(1, Math.ceil(max / step));
  return Array.from({ length: count + 1 }, (_, index) => index * step);
}

/** Cột đang được trỏ tới, bằng chuột, chạm hoặc phím mũi tên. */
function useActive(length) {
  const [active, setActive] = useState(null);
  const move = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
  return {
    active,
    group: {
      tabIndex: 0,
      onFocus: (event) => event.target.matches(':focus-visible') && setActive((index) => index ?? length - 1),
      onBlur: () => setActive(null),
      onKeyDown: (event) => {
        if (event.key === 'Escape') setActive(null);
        if (!move[event.key]) return;
        event.preventDefault();
        setActive((index) => Math.min(length - 1, Math.max(0, (index ?? (move[event.key] > 0 ? -1 : length)) + move[event.key])));
      },
    },
    item: (index) => ({
      onPointerEnter: () => setActive(index),
      onPointerLeave: (event) => event.pointerType !== 'touch' && setActive(null),
    }),
  };
}

function Tooltip({ item, style, className = '' }) {
  return (
    <div className={`tooltip ${className}`} style={style} role="status">
      <strong>{item.valueText}</strong>
      <span>{item.title}</span>
    </div>
  );
}

/** data: [{ key, label, title, value, valueText, muted? }]. label là nhãn dưới trục, để trống thì không ghi. */
export function ColumnChart({ label, data, axisTitle }) {
  const { active, group, item } = useActive(data.length);
  const ticks = axisTicks(Math.max(...data.map((entry) => entry.value)));
  const top = ticks.at(-1);
  const place = active === null ? 0 : ((active + 0.5) / data.length) * 100;

  return (
    <div className="chart" role="group" aria-label={`${label}. Dùng phím mũi tên để xem từng cột.`} {...group}>
      <div className="chart-plot">
        {ticks.map((tick) => (
          <div key={tick} className="chart-grid" style={{ bottom: `${(tick / top) * 100}%` }}>
            <span>{formatNumber(tick)}</span>
          </div>
        ))}
        <div className="chart-columns">
          {data.map((entry, index) => (
            <div key={entry.key} className={active === index ? 'chart-slot is-active' : 'chart-slot'} {...item(index)}>
              <div className={entry.muted ? 'chart-column is-muted' : 'chart-column'} style={{ height: `${(entry.value / top) * 100}%` }} />
            </div>
          ))}
        </div>
        {active !== null && (
          <Tooltip
            item={data[active]}
            className={place < 22 ? 'is-left' : place > 78 ? 'is-right' : ''}
            style={{ '--x': `${place}%`, bottom: `calc(${(data[active].value / top) * 100}% + 8px)` }}
          />
        )}
      </div>
      <div className="chart-axis" aria-hidden="true">
        {data.map((entry) => (
          <span key={entry.key}>{entry.label && <span>{entry.label}</span>}</span>
        ))}
      </div>
      {axisTitle && <p className="chart-axis-title">{axisTitle}</p>}
    </div>
  );
}

/** Thanh ngang xếp hạng. data: [{ key, title, value, valueText }] */
export function BarList({ label, data }) {
  const { active, group, item } = useActive(data.length);
  const max = Math.max(...data.map((entry) => entry.value));
  return (
    <div className="bars" role="group" aria-label={`${label}. Dùng phím mũi tên để xem từng thanh.`} {...group}>
      {data.map((entry, index) => (
        <div key={entry.key} className={active === index ? 'bar-row is-active' : 'bar-row'} {...item(index)}>
          <span className="bar-name">{entry.name}</span>
          <span className="bar-track">
            <span className="bar" style={{ width: `${(entry.value / max) * 100}%` }} />
            <span className="bar-value">{formatNumber(entry.value)}</span>
            {active === index && <Tooltip item={entry} className="is-bar" />}
          </span>
        </div>
      ))}
    </div>
  );
}

export function DataTable({ columns, rows }) {
  return (
    <details className="data-table">
      <summary>Xem bảng số liệu</summary>
      <table>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col">{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([head, ...cells]) => (
            <tr key={head}>
              <th scope="row">{head}</th>
              {cells.map((cell, index) => (
                <td key={columns[index + 1]}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
