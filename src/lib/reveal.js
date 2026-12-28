import { useEffect, useRef } from 'react';

const EDGE = 16;

/**
 * Dùng cho hàng nút vuốt ngang. Nếu mọi nút đang chọn đều nằm khuất, ví dụ khi mở thẳng trang của một
 * địa điểm ở cuối hàng, thì cuộn tới nút gần nhất. Gắn ref trả về vào khung cuộn.
 */
export function useReveal(selected) {
  const row = useRef(null);
  const key = selected.join();

  useEffect(() => {
    const frame = row.current.getBoundingClientRect();
    // Số âm: khuất bên trái. Số dương: khuất bên phải. Số 0: nhìn thấy trọn vẹn.
    const offsets = [...row.current.querySelectorAll('[aria-pressed="true"], [aria-current="true"]')].map((button) => {
      const box = button.getBoundingClientRect();
      return Math.round(Math.min(0, box.left - frame.left) || Math.max(0, box.right - frame.right));
    });
    if (!offsets.length || offsets.includes(0)) return;
    const nearest = offsets.reduce((best, offset) => (Math.abs(offset) < Math.abs(best) ? offset : best));
    row.current.scrollLeft += nearest + Math.sign(nearest) * EDGE;
  }, [key]);

  return row;
}
