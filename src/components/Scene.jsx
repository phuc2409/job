/**
 * Hình vẽ nhỏ cho từng địa điểm trên tuyến đường. Địa điểm mới chưa có hình riêng thì dùng hình phố chung,
 * muốn vẽ riêng thì thêm một mục có tên trùng với id trong config/locations.js.
 */

const truss = [40, 30, 22, 12, 22, 30, 36, 30, 22, 12, 22, 30, 40];

const scenes = {
  // Cầu Long Biên
  'ha-noi': (
    <>
      <path d={`M0 ${truss[0]}${truss.slice(1).map((y, i) => `L${(i + 1) * 14} ${y}`).join('')}`} />
      <path d={truss.map((y, i) => `M${i * 14} ${y}V46`).join('')} />
      <path d={truss.slice(1).map((y, i) => (truss[i] > y ? `M${i * 14} 46L${(i + 1) * 14} ${y}` : `M${i * 14} ${truss[i]}L${(i + 1) * 14} 46`)).join('')} />
      <path d="M0 46H168M36 46l3 14h6l3-14M120 46l3 14h6l3-14" />
    </>
  ),
  // Tam quan đền Kiếp Bạc
  'hai-duong': (
    <>
      <path d="M52 60V29h64v31M41 60V21h5v39M122 60V21h5v39M41 21l2.5-6 2.5 6M122 21l2.5-6 2.5 6" />
      <path d="M46 29q12-2 15-9h46q3 7 15 9ZM69 20v-7h30v7M62 13q8-2 11-8h22q3 6 11 8Z" />
      <path d="M76 60V45a8 8 0 0 1 16 0v15M57 60V50a5 5 0 0 1 10 0v10M101 60V50a5 5 0 0 1 10 0v10" />
    </>
  ),
  // Cần cẩu và tàu hàng ở cảng
  'hai-phong': (
    <>
      <path d="M28 60V20M52 60V4M28 40h24M28 40l24 20M52 40 28 60M8 20h104M8 16h104M8 16v4M112 16v4M52 4 14 16M52 4l52 12" />
      <path d="M86 20v9M80 29h12v7H80Z" className="scene-cargo" />
      <path d="M72 48h92l-9 12H81ZM84 48v-7h13v7M97 48v-7h13v7M110 48v-7h13v7M97 41v-6h13v6M138 48V33h14v15M142 38h6M156 48v-9" />
    </>
  ),
};

const town = <path d="M34 60V34h18v26M56 60V20h22v40M82 60V28h16v32M102 60V40h26v20M62 27h4M70 27h3M62 35h4M70 35h3M62 43h4M70 43h3M40 41h6M40 49h6M108 47h5M117 47h5M20 60h128" />;

export function Scene({ id }) {
  return (
    <svg className="scene" viewBox="0 0 168 61" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
      {scenes[id] ?? town}
    </svg>
  );
}
