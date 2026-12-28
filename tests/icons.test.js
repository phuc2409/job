import assert from 'node:assert/strict';
import { test } from 'node:test';
import { iconNames } from '../shared/icon-names.js';
import { categoryIcons } from '../src/lib/icons.js';

test('mọi tên biểu tượng cho phép dùng đều có hình', () => {
  assert.deepEqual(Object.keys(categoryIcons).sort(), [...iconNames].sort());
  for (const name of iconNames) assert.ok(categoryIcons[name], name);
});
