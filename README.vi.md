# 🔗 linkstead

Link và QR cố định dưới tên miền của chính tổ chức bạn, mà **đích có thể đổi sau khi đã in**. Một
tấm poster, một tờ rơi hay một thẻ hội nghị in ra hôm nay vẫn dẫn đúng nơi khi trang đích chuyển chỗ
vào năm sau.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/holedev/linkstead)
[![CI](https://github.com/holedev/linkstead/actions/workflows/ci.yml/badge.svg)](https://github.com/holedev/linkstead/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[English](README.md) · **Tiếng Việt**

<p align="center">
  <img src="docs/images/vi/hero.svg" width="620" alt="Một link in trên poster được mở trên điện thoại, và dẫn tới đích mới của nó">
</p>

## ✨ Tính năng

### Đổi đích có kiểm soát

<img src="docs/images/vi/target-change.svg" width="420" align="right" alt="Đổi đích: đích cũ bị gạch, đích mới được xác nhận, và người đổi được ghi lại bên dưới">

- **Link cố định**: Mỗi link có một Mã link (`/hoi-thao-2027`) không bao giờ đổi. Link đã xóa vẫn
  giữ mã, nên QR đã in không bao giờ vô tình dẫn tới nơi khác; chỉ Quản trị hệ thống mới giải phóng
  được một mã, bằng cách xóa hẳn link đã xóa.
- **Đổi đích có kiểm soát**: Đổi đích phải qua bước xác nhận hiện đích cũ và đích mới. Mọi thay đổi
  được ghi vào lịch sử cùng người đổi.
- **Kiểu chuyển hướng**: Mỗi link chuyển hướng bằng 302 (mặc định), 307, 301 hoặc 308. Không kiểu
  nào bị trình duyệt lưu lại, nên đổi đích luôn có tác dụng.
- **Chuyển tiếp phần đuôi**: Link có thể chuyển tiếp phần đứng sau mã của nó: `gh` trỏ tới
  `https://github.com/holedev` thì `/gh/x` dẫn tới `https://github.com/holedev/x`. Tắt trừ khi được bật
  cho từng link, và không bao giờ vượt lên trên đường dẫn của đích.

<br clear="right">

### QR có logo

<img src="docs/images/vi/qr.svg" width="420" align="right" alt="Cùng một QR vẽ bằng ô vuông và bằng chấm tròn, mỗi cái có logo ở giữa">

- QR chứa địa chỉ link, không chứa đích, nên in được trước khi đích chốt xong.
- Logo ở giữa đặt được theo tổ chức, theo đơn vị hoặc cho riêng từng link. Hệ thống tự quyết kích
  thước và nâng mức sửa lỗi, nên QR nào cũng quét được.
- Ô vuông hoặc chấm tròn, tải SVG hoặc PNG.

<br clear="right">

### Của đơn vị, không của cá nhân

<img src="docs/images/vi/units.svg" width="420" align="right" alt="Một đơn vị sở hữu các link và khóa API của mình, còn người thì đến rồi đi">

- **Đơn vị**: Link thuộc về đơn vị (phòng ban, tạp chí, văn phòng), nên vẫn còn khi người tạo rời
  đi. Đơn vị xếp link vào các nhóm.
- **REST API & MCP**: Đơn vị cấp khóa API để phần mềm của mình - hoặc trợ lý AI hỗ trợ Model
  Context Protocol (MCP) - tạo link và đổi đích. Khóa chỉ tác động lên link của đơn vị mình. Có tài
  liệu OpenAPI, Swagger UI và endpoint MCP tại `/api/mcp`.

<br clear="right">

### Đếm lượt mở, không theo dõi người xem

<img src="docs/images/vi/visits.svg" width="420" align="right" alt="Lượt mở theo ngày, quốc gia và thiết bị, kèm dấu hiệu không nhận diện người mở">

- Lượt mở được đếm theo link, theo ngày, quốc gia, nguồn giới thiệu, thiết bị và trình duyệt.
- Đây là màn hình đầu tiên sau khi đăng nhập: mỗi kỳ đặt cạnh kỳ trước, và các ngày được chia theo
  link, nhóm hoặc nguồn để thấy cái nào thay đổi.
- Không lưu gì nhận ra được người mở: không địa chỉ IP, không user agent. Bỏ qua lượt mở do app chat
  tạo bản xem trước.

<br clear="right">

### Kiểm tra an toàn

<img src="docs/images/vi/safety.svg" width="420" align="right" alt="Chiếc khiên được kiểm tra lại mỗi ngày, và trang cảnh báo của một đích bị liệt kê">

- Từ chối đích bị Google Safe Browsing xếp vào lừa đảo hay mã độc, và kiểm tra lại mọi đích hằng
  ngày.
- Link có đích bị liệt kê sẽ cảnh báo người mở thay vì chuyển họ đi.

<br clear="right">

### Và còn nữa

- **Mật khẩu và hạn dùng**: Link có thể hỏi mật khẩu trước khi chuyển người mở đi, và có thể hết hạn
  vào thời điểm đã đặt. Link hết hạn vẫn giữ mã.
- **Tạo hàng loạt**: Nhập file CSV, xem lại từng dòng, rồi tải QR của tất cả trong một file zip.
- **Dữ liệu là của bạn**: Đơn vị tải dữ liệu ra CSV. Quản trị hệ thống xuất toàn bộ ra một file mà
  bản cài đặt khác nhập vào được.
- **Mang dấu ấn tổ chức**: Tên, màu, logo, tên miền email, ngôn ngữ (tiếng Anh hoặc tiếng Việt) và
  múi giờ đặt trên giao diện. Các trang khách gặp - trang giới thiệu ở `/`, trang thông báo, trang
  mật khẩu - mang màu của tổ chức và nói ngôn ngữ của người xem: ngôn ngữ trình duyệt của họ yêu cầu,
  nếu không thì ngôn ngữ của tổ chức, kèm nút chuyển sang ngôn ngữ kia.

## ⚖️ So sánh

linkstead hẹp hơn phần lớn các shortener mã nguồn mở: một tổ chức, một tên miền, và link để in. Đây
là cách nó so với năm dự án quen thuộc, theo đúng README và tài liệu của chính các dự án đó.

| | linkstead | [Sink](https://github.com/miantiao-me/Sink) | [Dub](https://github.com/dubinc/dub) | [Shlink](https://github.com/shlinkio/shlink) | [YOURLS](https://github.com/YOURLS/YOURLS) | [Kutt](https://github.com/thedevs-network/kutt) |
| --- | --- | --- | --- | --- | --- | --- |
| Chạy trên | Cloudflare Workers, D1 | Cloudflare Workers, D1, KV | Next.js, MySQL, Redis, Tinybird | PHP; MySQL, MariaDB, PostgreSQL, SQL Server hoặc SQLite | PHP, MySQL hoặc MariaDB | Node.js; SQLite, PostgreSQL hoặc MySQL |
| Giấy phép | MIT | AGPL-3.0 | AGPL-3.0, một phần thương mại | MIT | MIT | MIT |
| Đổi được đích | ✅ | ✅ | ✅ | ✅ | — | ✅ |
| Xác nhận đích cũ → mới, lịch sử ai đổi | ✅ | — | — | — | — | — |
| Mã đã xóa không vô tình bị cấp lại | ✅ | — | — | — | — | — |
| Link thuộc nhóm, không thuộc cá nhân | ✅ đơn vị | chỉ có ở S.EE, dịch vụ trả phí | ✅ workspace | — | — | — |
| QR có logo | ✅ tổ chức, đơn vị hoặc link | — | ✅ | QR không logo, không còn khuyến dùng | — | — |
| Mật khẩu / hết hạn | ✅ / ✅ | ✅ / ✅ | ✅ / ✅ | — / ✅ | — | ✅ / ✅ |
| Kiểm tra đích độc hại | ✅ Google Safe Browsing, hằng ngày | ✅ kiểm tra DNS | — | — | — | — |
| Địa chỉ IP người mở | không bao giờ lưu | — | — | ẩn danh mặc định | — | — |
| Nhiều tên miền | ❌ một cho mỗi bản cài | — | ✅ | ✅ | — | tên miền riêng |
| Chuyển hướng theo thiết bị, quốc gia | ❌ | ✅ | ✅ | ✅ theo luật thiết bị | — | — |
| Khóa API giới hạn trong | link của đơn vị mình | — | — | link do nó tạo, hoặc một tên miền | — | — |
| Giao diện tiếng Việt | ✅ | ✅ | — | — | — | — |
| Plugin | ❌ | — | — | — | ✅ | — |

✅ có · ❌ không, có chủ ý · — README và tài liệu của dự án không nhắc tới (có thể vẫn có, ví dụ
dưới dạng plugin). Đối chiếu tháng 11/2026 với README trên GitHub và tài liệu của từng dự án
([Sink](https://docs.sink.cool), [Dub](https://dub.co/help), [Shlink](https://shlink.io/documentation/),
[YOURLS](https://yourls.org/docs/)). Rất mong được góp ý nếu có chỗ sai.

**Khi nào nên chọn dự án khác**

- **Sink**: bạn muốn một shortener nhẹ cũng chạy trên Cloudflare, có chuyển hướng theo quốc gia hay
  thiết bị, AI đặt mã và quả địa cầu lượt mở theo thời gian thực.
- **Dub**: bạn làm link marketing trên nhiều tên miền, cần theo dõi chuyển đổi, nhắm theo vị trí và
  thiết bị, và muốn có bản dịch vụ sẵn.
- **Shlink**: bạn thích PHP và cơ sở dữ liệu của riêng mình, cần nhiều tên miền hay chuyển hướng theo
  luật, và điều khiển qua API và CLI.
- **YOURLS**: bạn muốn cài PHP đơn giản nhất trên hosting thông thường, với kho plugin lớn.
- **Kutt**: bạn muốn một shortener Node.js cho công chúng, có tên miền riêng, đăng nhập OIDC và tiện
  ích trình duyệt.

Chọn linkstead khi link được in ra, thuộc về các đơn vị của một tổ chức chứ không thuộc về cá nhân,
và phải dùng được - và đáng tin - trong nhiều năm.

## 🛠 Công nghệ

| Phần | Công nghệ |
| --- | --- |
| Nền tảng | [Cloudflare Workers](https://workers.cloudflare.com) (một Worker phục vụ tất cả) |
| API và chuyển hướng | [Hono](https://hono.dev) |
| Giao diện quản trị (`/app`) | React 19, Vite, Tailwind CSS 4, [shadcn/ui](https://ui.shadcn.com) |
| Cơ sở dữ liệu | Cloudflare D1 (SQLite) qua [Drizzle ORM](https://orm.drizzle.team) |
| Lưu file | Cloudflare R2 (logo) |
| Thống kê (tùy chọn) | Workers Analytics Engine |
| Công cụ | TypeScript, Vitest, [Biome](https://biomejs.dev) qua [Ultracite](https://www.ultracite.ai), Husky, commitlint |

## 🚦 Bắt đầu

### Yêu cầu

- Một [tài khoản Cloudflare](https://dash.cloudflare.com/sign-up). Gói Workers Free là đủ.
- Một tên miền trên Cloudflare cho link. **Chọn tên miền trước khi in bất cứ thứ gì**: QR mang tên
  miền nó được tạo ra.
- Nếu deploy bằng tay hoặc phát triển: Node.js 22 và pnpm 11.20.0 (ghi trong `mise.toml`).

### Cách 1: Deploy to Cloudflare (khuyên dùng)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/holedev/linkstead)

Nút này chép repo vào tài khoản GitHub của bạn, tạo database D1 và bucket R2, chạy migration rồi
deploy. Nó hỏi một secret, `BOOTSTRAP_TOKEN` ([xem bên dưới](#-biến-môi-trường)). Sau đó mở `/app`
và [tạo Quản trị hệ thống đầu tiên](#tạo-quản-trị-hệ-thống-đầu-tiên).

### Cách 2: Deploy bằng tay

```bash
git clone https://github.com/holedev/linkstead.git
cd linkstead

# dùng đúng phiên bản công cụ (không bắt buộc)
mise install

pnpm install
pnpm exec wrangler login

# tạo database, một lần (chọn "No" khi được hỏi có thêm vào wrangler.jsonc không)
pnpm exec wrangler d1 create linkstead

# build giao diện, chạy migration và deploy
pnpm run deploy

# đặt mã thiết lập
pnpm exec wrangler secret put BOOTSTRAP_TOKEN
```

Database phải có trước lần deploy đầu, vì `pnpm run deploy` chạy migration trước rồi mới deploy.
Binding `DB` đã có sẵn trong `wrangler.jsonc` và wrangler tìm database theo tên, nên không cần thêm
id. Bucket thì tự tạo ở lần deploy đầu. Hãy gõ `pnpm run deploy`: `pnpm deploy` là một lệnh khác có
sẵn của pnpm.

### Chạy trên máy

```bash
pnpm install

# tạo file secret cho máy, rồi điền BOOTSTRAP_TOKEN
cp .dev.vars.example .dev.vars

pnpm db:migrate:local
pnpm build:ui
pnpm dev
```

Worker chạy ở `http://localhost:8787`, giao diện ở `http://localhost:8787/app`. Muốn tự tải lại khi
sửa giao diện, chạy thêm `pnpm dev:ui` ở một terminal khác.

## 🔐 Biến môi trường

Đây là những giá trị **bạn phải tự tạo**. Trên production, đặt secret bằng
`pnpm exec wrangler secret put <TÊN>` hoặc trên dashboard Cloudflare (**Workers & Pages → Worker của
bạn → Settings → Variables and Secrets**). Biến thường đặt ở mục `vars` trong `wrangler.jsonc` hoặc
ở cùng trang dashboard đó. Khi chạy trên máy, đặt cả hai trong `.dev.vars`.

| Tên | Loại | Bắt buộc | Mô tả |
| --- | --- | --- | --- |
| `BOOTSTRAP_TOKEN` | Secret | **Có**, cho tới khi có Quản trị hệ thống đầu tiên | Mã thiết lập mà màn hình thiết lập hỏi. Nó ngăn người lạ mở bản cài đặt mới trước bạn mà chiếm quyền. Sau đó chỉ còn dùng để import bản export. |
| `SAFE_BROWSING_KEY` | Secret | Không | Khóa API Google Safe Browsing. Có nó thì đích được kiểm tra khi đặt và kiểm tra lại hằng ngày. Xem [kiểm tra đích](#bật-kiểm-tra-đích). |
| `CF_ACCOUNT_ID` | Biến | Khi dùng Analytics Engine | ID tài khoản Cloudflare chứa dataset Analytics Engine. |
| `CF_API_TOKEN` | Secret | Khi dùng Analytics Engine | API token Cloudflare có quyền **Account → Account Analytics → Read**, để đọc lại lượt mở. |
| `VISIT_DATASET` | Biến | Không | Tên dataset Analytics Engine, nếu không phải `linkstead_visits`. |

Tạo một `BOOTSTRAP_TOKEN` đủ mạnh:

```bash
openssl rand -base64 32
```

File `.dev.vars` trên máy trông như sau:

```bash
BOOTSTRAP_TOKEN=ma-thiet-lap-ngau-nhien-va-dai
# SAFE_BROWSING_KEY=
# CF_ACCOUNT_ID=
# CF_API_TOKEN=
```

**Binding** khai báo trong `wrangler.jsonc`. Bạn không phải tự tạo giá trị cho chúng:

| Binding | Loại | Mô tả |
| --- | --- | --- |
| `DB` | Database D1 | Mọi dữ liệu của hệ thống. Nút Deploy tự tạo; deploy bằng tay thì tạo bằng `wrangler d1 create linkstead`. |
| `LOGOS` | Bucket R2 | File logo cho QR và giao diện. Tự tạo ở lần deploy đầu. Thiếu nó hệ thống vẫn chạy, chỉ không có logo. |
| `ASSETS` | Static assets | Giao diện quản trị đã build, phục vụ ở `/app`. |
| `VISIT_EVENTS` | Dataset Analytics Engine | Tùy chọn. Mặc định đang được comment; xem [Analytics Engine](#bật-analytics-engine-tùy-chọn). |

> [!NOTE]
> Thông tin của tổ chức (tên, ngôn ngữ, múi giờ, màu, tên miền email) **không** phải biến môi
> trường. Chúng được đặt trên giao diện và lưu trong database. Lịch chạy định kỳ nằm ở
> `triggers.crons` trong `wrangler.jsonc`.

## ⚙️ Thiết lập

### Tạo Quản trị hệ thống đầu tiên

Hệ thống không cho tự đăng ký và không gửi email. Khi bản cài đặt chưa có Quản trị hệ thống, `/app`
hiện **màn hình thiết lập** thay cho trang đăng nhập. Nhập:

- mã thiết lập (`BOOTSTRAP_TOKEN`);
- email và mật khẩu của bạn (ít nhất 12 ký tự);
- tên, ngôn ngữ và múi giờ của tổ chức, và nếu muốn, các tên miền email mà tài khoản phải dùng;
- tên đơn vị đầu tiên, do bạn quản lý.

Xong là đăng nhập luôn và tạo link được ngay. Những người sau do người đã ở bên trong thêm vào.

Sau khi vào được, bạn có thể xóa mã thiết lập bằng
`pnpm exec wrangler secret delete BOOTSTRAP_TOKEN`, trừ khi còn định import một bản export.

Muốn tạo bằng script thì gọi `POST /api/bootstrap`; xem
[README.md](README.md#create-the-first-administrator).

Sau đó, thành viên, khóa API và logo QR của đơn vị nằm ở thanh bên. Mọi thứ của toàn hệ thống nằm ở
mục **Quản trị hệ thống**, trong menu khi bấm vào tên bạn ở góc dưới bên trái: tổ chức, ngôn ngữ,
các đơn vị, link của mọi đơn vị, quản trị viên, mã dành riêng và xuất dữ liệu.

### Bật kiểm tra đích

Đích được kiểm tra bằng Google Safe Browsing, miễn phí nhưng cần khóa API.

1. Trong [Google Cloud Console](https://console.cloud.google.com/), tạo hoặc chọn một project và bật
   **Safe Browsing API**.
2. Tạo khóa API ở **APIs & Services → Credentials**.
3. Đưa khóa cho Worker:

   ```bash
   pnpm exec wrangler secret put SAFE_BROWSING_KEY
   ```

Không có khóa thì hệ thống vẫn chạy, chỉ là không kiểm tra gì.

Để xem đã cài những gì, mở **Quản trị hệ thống → Tích hợp**. Trang này cho biết Safe Browsing,
Analytics Engine và kho logo đã được cài và có hoạt động hay không, lần gần nhất mỗi tác vụ định kỳ
chạy, và các bước cài những dịch vụ còn thiếu. Ở đó Quản trị hệ thống cũng có thể tắt kiểm tra an
toàn cho toàn bộ tổ chức, và miễn trừ cho link có đích bị Google liệt kê nhầm.

### Bật Analytics Engine (tùy chọn)

Lượt mở có thể đi qua [Workers Analytics Engine](https://developers.cloudflare.com/analytics/analytics-engine/)
thay vì ghi vào D1 từng lượt một. Cách này hợp với link được quét hàng nghìn lần mỗi ngày, và cho
xem lượt mở theo giờ trong ba tháng gần nhất. Không lưu thêm gì về người mở: không IP, không user
agent.

1. Bỏ comment binding trong `wrangler.jsonc`:

   ```jsonc
   "analytics_engine_datasets": [{ "binding": "VISIT_EVENTS", "dataset": "linkstead_visits" }],
   ```

2. Đặt `CF_ACCOUNT_ID` là biến và `CF_API_TOKEN` là secret:

   ```bash
   pnpm exec wrangler secret put CF_API_TOKEN
   ```

3. Deploy. Thiếu một trong ba thứ trên thì lượt mở vẫn ghi thẳng vào D1.

## 🔌 API & MCP

Tài liệu dùng thử ngay trên trình duyệt ở **`/app/api-docs`** (Swagger UI, không cần đăng nhập), kèm
địa chỉ và cấu hình mẫu cho **máy chủ MCP** tại **`/api/mcp`** dùng chung chính Khóa API đó
(`Authorization: Bearer <khóa>`). Danh sách đầy đủ các route, công cụ MCP và ví dụ: xem
[README.md](README.md#-api).

## 📚 Tài liệu

- [CONTEXT.md](CONTEXT.md): từ vựng của dự án (thuật ngữ tiếng Anh, kèm tên tiếng Việt).
- [AGENTS.md](AGENTS.md): cho người đóng góp mã: quy tắc thiết kế, danh sách route, cấu trúc mã.
- [docs/export-and-import.md](docs/export-and-import.md): chuyển sang bản cài đặt khác.

## 📝 Giấy phép

MIT. Xem [LICENSE](LICENSE) và [NOTICE](NOTICE).

## 👨‍💻 Tác giả

[@holedev](https://github.com/holedev)
