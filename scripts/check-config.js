import { config } from '../config/index.js';
import { checkConfig } from '../shared/config-check.js';

const errors = checkConfig(config);

if (errors.length) {
  console.error(`Cấu hình có ${errors.length} lỗi:`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

const names = (items) => items.map((item) => item.name).join(', ');
console.log('Cấu hình hợp lệ.');
console.log(`  ${config.categories.length} mảng: ${names(config.categories)}`);
console.log(`  ${config.locations.length} địa điểm: ${names(config.locations)}`);
console.log(`  ${config.sources.length} nguồn, đang bật: ${names(config.sources.filter((source) => source.enabled))}`);
if (!config.site.contact) {
  console.log('Nhắc: config/site.js chưa có contact, người khác sẽ không biết liên hệ ai để góp ý hay yêu cầu gỡ tin.');
}
