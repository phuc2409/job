# Bến Việc

Trang web tự động gom tin tuyển dụng mới nhất theo mảng và địa điểm. Hiện có hai mảng (lập trình Android, thiết kế UI/UX) và ba địa điểm (Hà Nội, Hải Dương, Hải Phòng). Muốn thêm mảng hay địa điểm thì chỉ cần sửa một tệp cấu hình.

Trang chạy miễn phí trên GitHub Pages. Mỗi ngày 5 lần, cron-job.org gọi GitHub Actions lấy tin mới và xuất bản lại, bạn không cần thuê máy chủ hay cơ sở dữ liệu.

- [Chạy trên máy](#chạy-trên-máy)
- [Thêm mảng việc làm](#thêm-mảng-việc-làm)
- [Thêm địa điểm](#thêm-địa-điểm)
- [Đưa lên mạng bằng GitHub Pages](#đưa-lên-mạng-bằng-github-pages)
- [Cập nhật đúng giờ bằng cron-job.org](#cập-nhật-đúng-giờ-bằng-cron-joborg)
- [Nguồn tin và khoá API](#nguồn-tin-và-khoá-api)
- [Báo việc mới qua Telegram](#báo-việc-mới-qua-telegram)
- [Đổi tên, màu, liên hệ](#đổi-tên-màu-liên-hệ)
- [Khi có trục trặc](#khi-có-trục-trặc)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)

## Chạy trên máy

Cần [Node.js](https://nodejs.org) 22.12 trở lên.

```bash
npm install
npm run dev
```

Mở địa chỉ hiện ra trong cửa sổ lệnh, thường là http://localhost:5173. Trang dùng dữ liệu có sẵn trong `data/`.

| Lệnh | Việc |
|---|---|
| `npm run dev` | Xem trang, sửa tới đâu thấy tới đó |
| `npm run update` | Lấy tin mới từ các nguồn, mất vài phút vì phải nghỉ giữa hai lần truy cập |
| `npm run check` | Kiểm tra cấu hình, chỉ ra chỗ sai bằng tiếng Việt |
| `npm test` | Chạy các bài kiểm thử, dùng khi bạn sửa mã nguồn |
| `npm run build` | Dựng bản hoàn chỉnh vào `dist/` |
| `npm run preview` | Xem bản vừa dựng, gồm cả chế độ xem khi mất mạng |

Chỉ muốn lấy tin từ một vài nguồn: `npm run collect -- --only=careerlink,jooble`

## Thêm mảng việc làm

1. Mở `config/categories.js`, chép khối dưới đây vào cuối danh sách rồi sửa lại:

   ```js
   {
     id: 'kiem-thu',
     name: 'Kiểm thử phần mềm',
     shortName: 'Tester',
     icon: 'bug',
     keywords: {
       core: ['tester', 'qa qc'],
       related: ['automation test'],
     },
     titles: {
       core: ['tester', 'kiểm thử', 'qa engineer', 'qc engineer'],
       related: ['test lead'],
       exclude: ['sản xuất', 'may mặc', 'thực phẩm'],
     },
     skills: ['Selenium', 'Postman', 'SQL'],
   },
   ```

2. Chạy `npm run check`. Nếu có lỗi, lệnh này chỉ rõ sai ở mục nào.
3. Chạy `npm run update` để lấy tin cho mảng mới, rồi `npm run dev` để xem.

Nút lọc, trang riêng `/viec-lam/kiem-thu/`, thống kê, tin Telegram và sơ đồ trang đều tự có. Đầu tệp `config/categories.js` giải thích từng mục, tên các biểu tượng nằm trong `shared/icon-names.js`.

**Viết từ khoá có đủ dấu.** Nhờ vậy "thợ may" không lẫn với "thợ máy". Tên việc viết không dấu vẫn được nhận ra.

**Tin bị xếp sai mảng?** Trang xếp loại theo tên việc, nên tránh dùng từ có nhiều nghĩa. Ở mẫu trên không có "qc" đứng một mình, vì nhà máy cũng tuyển rất nhiều "nhân viên QC". Thêm từ gây nhầm vào `titles.exclude` để bỏ hẳn loại tin đó, hoặc vào `titles.demote` để chuyển sang nhóm "Liên quan".

## Thêm địa điểm

1. Mở `config/locations.js`, thêm một dòng vào cuối danh sách:

   ```js
   { id: 'da-nang', name: 'Đà Nẵng' },
   ```

2. Chạy `npm run check`, rồi `npm run update`.

Các mục còn lại (tên viết khác, tên quận huyện, mã trên từng trang tuyển dụng) đều không bắt buộc và có giải thích ở đầu tệp. Địa điểm mới dùng hình minh hoạ phố chung. Muốn có hình riêng thì vẽ thêm trong `src/components/Scene.jsx`.

**Hải Dương và Hải Phòng.** Từ 1/7/2025 Hải Dương thuộc TP. Hải Phòng nên nhiều tin chỉ ghi "Hải Phòng". Trang dò tên phường, xã, khu công nghiệp để tách riêng hai nơi. Tin không ghi rõ chỗ làm thì nằm ở Hải Phòng. Danh sách tên nằm ở mục `areas`, thiếu nơi nào thì bạn thêm vào đó.

## Đưa lên mạng bằng GitHub Pages

1. Tạo một kho mới trên [github.com/new](https://github.com/new), chọn **Public** vì GitHub Pages chỉ miễn phí cho kho công khai. Tên kho sẽ nằm trong địa chỉ trang, ví dụ kho `viec-lam` cho ra `https://ten-ban.github.io/viec-lam/`.

2. Đẩy mã nguồn lên, thay `ten-ban/viec-lam` bằng tên của bạn. Nếu thư mục này đã là một kho git thì bỏ qua lệnh `git init`, nhưng nhánh phải tên là `main`.

   ```bash
   git init -b main
   git add .
   git commit -m "Trang tổng hợp việc làm"
   git remote add origin https://github.com/ten-ban/viec-lam.git
   git push -u origin main
   ```

   Nếu dùng GitHub Desktop thì bỏ qua bước 1 và các lệnh trên: bấm **Commit to main**, rồi **Publish repository** và bỏ dấu chọn **Keep this code private**.

   Kho công khai cho mọi người thấy tên và email ghi trong mỗi commit. Nếu không muốn lộ email, trước khi commit hãy bật **Keep my email addresses private** tại [github.com/settings/emails](https://github.com/settings/emails) và chép địa chỉ `...@users.noreply.github.com` ghi ở đó. Sau đó chạy `git config user.email "<địa chỉ vừa chép>"`, hoặc điền vào **File → Options → Git** của GitHub Desktop.

3. Trên GitHub, vào **Settings → Pages**, mục **Source** chọn **GitHub Actions**.

4. Vào **Actions → Cập nhật tin và xuất bản → Run workflow**. Vài phút sau trang sẽ chạy. Lần chạy tự động ngay khi đẩy mã lên ở bước 2 sẽ báo đỏ vì lúc đó chưa bật Pages, bạn bỏ qua được.

Lúc này trang đã lên mạng nhưng chưa tự lấy tin mới, chỉ lấy khi bạn bấm **Run workflow**. Muốn trang tự cập nhật lúc 6h, 10h, 14h, 18h và 22h mỗi ngày thì làm tiếp phần [Cập nhật đúng giờ bằng cron-job.org](#cập-nhật-đúng-giờ-bằng-cron-joborg).

Mỗi lần lấy tin, GitHub lưu dữ liệu mới vào kho. Vì vậy trước khi sửa gì trên máy, hãy chạy `git pull`.

**Để Google tìm thấy trang:** đăng ký tại [Google Search Console](https://search.google.com/search-console), rồi gửi địa chỉ `sitemap.xml` nằm ở cuối địa chỉ trang của bạn.

## Cập nhật đúng giờ bằng cron-job.org

Lịch chạy của chính GitHub hay trễ vài giờ hoặc bỏ lượt, nên trang không dùng tới. Thay vào đó, [cron-job.org](https://cron-job.org/en/), một dịch vụ hẹn giờ miễn phí, bấm hộ nút **Run workflow** lúc 6h, 10h, 14h, 18h và 22h mỗi ngày.

### Bước 1. Tạo mã truy cập GitHub

1. Mở [trang tạo mã đã điền sẵn](https://github.com/settings/personal-access-tokens/new?name=cron-job.org&expires_in=366&actions=write). Tên mã, hạn dùng một năm và quyền Actions đã có sẵn.
2. Ở **Repository access**, chọn **Only select repositories**, rồi chọn kho của trang này.
3. Xem lại **Permissions**: **Actions** phải là **Read and write**. Có thêm dòng **Metadata: Read-only** là bình thường.
4. Bấm **Generate token** rồi chép mã bắt đầu bằng `github_pat_`. GitHub chỉ hiện mã này một lần.

Mã này chỉ dùng để chạy, dừng hoặc xoá các lượt chạy của đúng kho này, không sửa được mã nguồn. Dù vậy, đừng gửi mã cho ai và đừng lưu vào thư mục dự án.

### Bước 2. Đặt giờ trên cron-job.org

1. [Tạo tài khoản](https://console.cron-job.org/signup), rồi bấm link xác nhận trong email.
2. Đăng nhập, bấm **Create cronjob**, rồi bấm **Import from cURL** ở cuối trang.
3. Dán cả dòng dưới đây, thay `DÁN_MÃ_VÀO_ĐÂY` bằng mã ở bước 1, rồi bấm **Import**:

   ```
   0 6,10,14,18,22 * * * curl -X POST -H "Authorization: Bearer DÁN_MÃ_VÀO_ĐÂY" -H "Content-Type: application/json" -d '{"ref":"main"}' https://api.github.com/repos/phuc2409/job/actions/workflows/cap-nhat.yml/dispatches
   ```

4. Ở thẻ **Common**, đặt **Title**, ví dụ `Cập nhật việc làm`.
5. Ở thẻ **Advanced**, chọn **Time zone** là `Asia/Ho_Chi_Minh`. Sai chỗ này thì giờ chạy sẽ lệch.
6. Ở thẻ **Notifications**, bật **execution of the cronjob fails** để nhận email khi có trục trặc. Đừng bỏ qua bước này, vì đây là lịch duy nhất của trang.
7. Bấm **Test run**, rồi **Start test run**. Kết quả là `200` hoặc `204`, và tab **Actions** trên GitHub có thêm một lượt chạy mới là đúng.
8. Bấm **Create** để lưu.

Nếu không thấy nút **Import from cURL** thì điền tay:

| Thẻ | Mục | Giá trị |
|---|---|---|
| Common | URL | `https://api.github.com/repos/phuc2409/job/actions/workflows/cap-nhat.yml/dispatches` |
| Common | Execution schedule | **Custom**, ô **Crontab expression** điền `0 6,10,14,18,22 * * *` |
| Advanced | Headers | Key `Authorization`, Value `Bearer ` rồi tới mã, có một dấu cách ở giữa |
| Advanced | Headers | Key `Content-Type`, Value `application/json` |
| Advanced | Request method | `POST` |
| Advanced | Request body | `{"ref":"main"}` |

### Về sau

- **Mã hết hạn sau một năm:** tạo mã mới như bước 1, rồi thay vào mục **Headers** của lịch trên cron-job.org.
- **Đổi giờ:** sửa lịch trên cron-job.org. Nếu đổi cả số lần mỗi ngày thì sửa thêm `runsPerDay` trong `config/site.js`.
- **Đổi tên kho:** sửa lại địa chỉ trong lịch trên cron-job.org.
- **cron-job.org ngừng chạy:** trang vẫn mở được nhưng không có tin mới, vì không còn lịch nào khác. Trong lúc sửa, bạn bấm **Run workflow** trên GitHub để lấy tin.

## Nguồn tin và khoá API

| Nguồn | Cách lấy | Cần khoá |
|---|---|---|
| CareerLink, VietnamWorks, CareerViet, Saramin | Đọc trang tuyển dụng công khai | Không |
| 123job | Đọc kênh RSS của họ | Không |
| Himalayas, chỉ có việc làm từ xa | API mở | Không |
| Jooble | API chính thức, 100 lượt mỗi ngày | `JOOBLE_API_KEY` |
| TopCV, Indeed, LinkedIn, ITviec và các trang khác có trên Google Jobs | Dịch vụ SerpApi, 250 lượt mỗi tháng | `SERPAPI_KEY` |

Thiếu khoá nào thì nguồn đó tự bỏ qua và không hiện trên trang, các nguồn khác vẫn chạy. Cả hai khoá đều miễn phí và rất nên có, vì Jooble và Google Jobs gom tin từ nhiều trang khác, gồm cả tin ở các tỉnh.

**Lấy khoá**

- Jooble: điền đơn tại [vn.jooble.org/api/about](https://vn.jooble.org/api/about). Phải đăng ký đúng trang tiếng Việt này, vì khoá của nước nào chỉ xem được tin của nước đó.
- SerpApi: tạo tài khoản tại [serpapi.com](https://serpapi.com), khoá nằm ở [trang quản lý khoá](https://serpapi.com/manage-api-key).

**Đặt khoá**

- Trên GitHub: **Settings → Secrets and variables → Actions → New repository secret**, tên phải viết đúng như trong bảng.
- Trên máy: chép `.env.example` thành `.env` rồi điền vào. Tệp `.env` không được đưa lên GitHub.

**Tắt một nguồn:** đổi `enabled: true` thành `enabled: false` trong `config/sources.js` rồi đẩy lên. Mọi tin của nguồn đó biến mất khỏi trang ở lần xuất bản ngay sau đó. TopCV, Indeed, LinkedIn và ITviec cũng có `enabled` riêng, nằm trong mục `sites` của Google Jobs.

**Riêng TopCV, Indeed, LinkedIn, ITviec:** các trang này chặn đọc trực tiếp, nên ở đây chỉ có phần tin mà họ gửi cho Google Jobs, không phải toàn bộ. ITviec gửi rất ít. Tin được cập nhật mỗi ngày một lần, ở lượt chạy đầu tiên trong ngày. Số lượt miễn phí được chia đều tới cuối tháng, nên bạn không phải canh.

Muốn một trang khác trên Google Jobs cũng hiện thành nguồn riêng trong bộ lọc, thêm một dòng vào mục `sites`:

```js
{ id: 'glints', name: 'Glints', homepage: 'https://glints.com', enabled: true },
```

**Riêng 123job:** trang này chặn chương trình tự động, nhưng mở sẵn kênh RSS. Kênh chỉ có tin đăng trong ba ngày gần nhất, không ghi lương và hạn nộp. Mỗi tin được giữ ba tuần kể từ lần cuối thấy trong kênh, nên có thể gặp tin đã tuyển xong. 123job còn gom cả bài đăng trên mạng xã hội, nên chỉ những tin đứng tên một tổ chức mới được nhận.

**Riêng Himalayas:** đây là trang việc làm từ xa quốc tế, ở đây chỉ lấy việc nhận người ở Việt Nam. Tin viết bằng tiếng Anh và chỉ hiện khi bật công tắc **Làm từ xa**. [Điều khoản API](https://himalayas.app/terms#api) cho phép hiển thị lại nếu giữ nguyên link của họ, ghi rõ nguồn và không chuyển tin cho trang khác, kể cả khai báo tin đó với Google Jobs.

### Về điều khoản của các trang tuyển dụng

VietnamWorks, CareerViet, Saramin và 123job có điều khoản không cho sao chép hoặc thu thập nội dung. CareerLink cấm sao chép nội dung biên tập khi chưa được đồng ý. Trang này chỉ hiện tên việc, công ty, địa điểm, lương, kinh nghiệm, kỹ năng, ngày đăng, hạn nộp và luôn dẫn về tin gốc, không chép mô tả công việc. Dù vậy, họ vẫn có quyền yêu cầu gỡ hoặc chặn truy cập. Khi nhận được yêu cầu, hãy tắt nguồn đó như hướng dẫn ở trên.

Chương trình lấy tin tuân theo `robots.txt`, nghỉ 2 giây giữa hai lần truy cập cùng một trang, tự xưng là chương trình tự động, và dừng lại khi bị chặn. TopCV, Indeed, LinkedIn và ITviec chặn truy cập tự động hoặc cần đăng nhập, nên chương trình không đọc thẳng các trang này. Muốn xem phần tin không có trên Google Jobs thì dùng các nút ở mục **Tìm tiếp trên trang khác**, cuối trang danh sách việc.

## Báo việc mới qua Telegram

1. Trong Telegram, nhắn `/newbot` cho [@BotFather](https://t.me/BotFather) và làm theo hướng dẫn để nhận mã của bot.
2. Tạo một kênh công khai, rồi thêm bot vừa tạo làm quản trị viên có quyền đăng tin.
3. Đặt hai khoá trên GitHub, giống cách đặt khoá API ở trên:
   - `TELEGRAM_BOT_TOKEN`: mã của bot
   - `TELEGRAM_CHAT_ID`: tên kênh, có cả dấu @, ví dụ `@viec_lam_hai_phong`
4. Điền link kênh vào mục `telegram` trong `config/site.js` để trang hiện nút theo dõi.

Sau mỗi lần lấy tin, bot gửi một tin nhắn gồm những việc đúng mảng chưa từng gửi. Lần đầu bot gửi các việc đang có sẵn.

## Đổi tên, màu, liên hệ

- **Tên trang, link liên hệ, kênh Telegram, tỉ giá USD:** `config/site.js`. Nên điền `contact` để người khác biết liên hệ ai khi muốn góp ý hoặc yêu cầu gỡ tin.
- **Màu:** `src/styles/tokens.css`, có riêng cho nền sáng và nền tối.
- **Biểu tượng ứng dụng và ảnh xem trước khi chia sẻ:** `public/icons/`.

## Khi có trục trặc

| Hiện tượng | Cách xử lý |
|---|---|
| Lần chạy trên GitHub báo đỏ ở bước `configure-pages` | Chưa bật Pages. Làm bước 3 ở phần GitHub Pages rồi chạy lại. |
| Trang mất hết màu sắc, chỉ còn chữ | Bạn vừa đổi tên kho hoặc thêm tên miền riêng, nên địa chỉ trang đã khác lúc dựng. Bấm **Run workflow** một lần để dựng lại, rồi tải lại trang bằng Ctrl + F5. |
| Lần chạy báo đỏ ở bước **Kiểm tra cấu hình** | Mở bước đó ra xem, chỗ sai được ghi bằng tiếng Việt. Trong lúc chờ sửa, trang cũ vẫn chạy bình thường. |
| cron-job.org báo lỗi `401` | Mã truy cập sai hoặc đã hết hạn. Tạo mã mới rồi thay vào mục **Headers**, nhớ có chữ `Bearer` và một dấu cách ở trước mã. |
| cron-job.org báo lỗi `403` hoặc `404` | Mã chưa có quyền **Actions: Read and write** cho kho này, hoặc địa chỉ ghi sai tên kho. |
| Trang không còn tự cập nhật | Mở lịch trên cron-job.org, xem **Execution history** và ô **Enable job**. Lịch bị tắt tự động khi lỗi quá nhiều lần liên tiếp, thường là do mã truy cập hết hạn. |
| Một nguồn "Tạm thời không truy cập được" ở trang Giới thiệu | Xem lý do trong tab **Actions**. Thường là nguồn đó chặn máy chủ của GitHub hoặc vừa đổi giao diện. Tin cũ vẫn được giữ trong lúc chờ. |
| Nguồn bị chặn trên GitHub nhưng máy bạn vẫn lấy được | Chạy `git pull`, `npm run update`, rồi commit thư mục `data/` và đẩy lên. |
| Nguồn bị chặn ngay cả trên máy bạn | Có thể bạn vừa lấy tin quá nhiều lần liên tiếp. Chờ vài giờ tới một ngày rồi thử lại. |
| Nhật ký ghi "THIẾU" ở một nguồn | Vài trang của nguồn đó bị lỗi trong lượt này. Những tin đọc được vẫn dùng bình thường, lượt sau sẽ đọc lại phần còn thiếu. |
| Quá ít tin | Đăng ký hai khoá API, thêm từ khoá trong `config/categories.js`, hoặc bật "Việc liên quan" trên trang. |
| Nhật ký ghi "Không đọc được tin nào" hoặc "bỏ tin vì thiếu tên hoặc đường link" | Trang nguồn vừa chặn truy cập hoặc đổi cấu trúc. Nếu hôm sau vẫn vậy thì cần sửa tệp tương ứng trong `pipeline/sources/`. |

## Cấu trúc thư mục

```
config/      Mảng, địa điểm, nguồn tin, thông tin trang. Thường bạn chỉ cần sửa ở đây.
pipeline/    Lấy tin, làm sạch, xếp loại, gộp tin trùng, thống kê, gửi Telegram.
  sources/   Mỗi nguồn một tệp.
shared/      Phần dùng chung cho chương trình lấy tin và trang web.
src/         Giao diện, viết bằng React.
scripts/     Dựng trang và kiểm tra cấu hình.
data/        Kho tin, được cập nhật tự động. Đừng sửa tay.
tests/       Kiểm thử tự động.
```

**Thêm một nguồn mới:** tạo `pipeline/sources/<id>.js` có hàm `collect(ctx)`, rồi khai báo cùng `id` đó trong `config/sources.js`. Xem `pipeline/sources/jooble.js` làm mẫu cho nguồn API và `pipeline/sources/careerlink.js` cho nguồn đọc trang web.
