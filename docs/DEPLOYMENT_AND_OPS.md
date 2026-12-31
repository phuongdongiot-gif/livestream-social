# HƯỚNG DẪN CÀI ĐẶT, VẬN HÀNH, KIỂM THỬ & TRIỂN KHAI

Tài liệu kỹ thuật dành cho quản trị hệ thống / developer vận hành dự án **Livestream Contest Manager**.

---

## 1. Yêu cầu môi trường
- **Node.js** `>= 20` (khuyến nghị Node 22/24) & **pnpm** `10.x`
- **Docker Desktop** (chạy PostgreSQL 16 & Redis 7)

---

## 2. Cấu hình biến môi trường (`.env`)
Tham khảo `.env.example` ở thư mục gốc, `apps/api/.env.example` và `apps/web/.env.example`:

### `apps/api/.env`
```env
PORT=4000
NODE_ENV=development
TZ=Asia/Ho_Chi_Minh

# Database (Neon PostgreSQL Cloud hoặc Docker Local) & Upstash Redis Cache
DATABASE_URL="postgresql://user:pass@ep-xxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
REDIS_URL="redis://localhost:6379"
UPSTASH_REDIS_REST_URL="https://your-instance.upstash.io"
UPSTASH_REDIS_REST_TOKEN="your-upstash-token"

JWT_SECRET="thay-bang-chuoi-bi-mat-toi-thieu-64-ky-tu"
JWT_EXPIRES_IN="7d"

# AI Vision (Gemini)
MOCK_AI="false"
GEMINI_API_KEY="dien-api-key-cua-ban-tai-day"
GEMINI_MODEL="gemini-3-flash-preview"

# Storage (local | imagekit | s3)
STORAGE_DRIVER="imagekit"
IMAGEKIT_PUBLIC_KEY="public_..."
IMAGEKIT_PRIVATE_KEY="private_..."
IMAGEKIT_BASE_FOLDER="/livestream-contest"
UPLOAD_DIR="./uploads"
```

> **Lưu ý Production:** Bắt buộc đặt `NODE_ENV=production`, `MOCK_AI=false` và `JWT_SECRET` dài ngẫu nhiên (server sẽ chủ động từ chối khởi động nếu dùng secret mặc định hoặc bật `MOCK_AI=true` trên Production).

---

## 3. Khởi chạy phát triển (Local Dev)

```powershell
# 1. Bật PostgreSQL 16 & Redis 7
docker compose up -d

# 2. Cài dependencies & build gói dùng chung
pnpm install
pnpm --filter shared build

# 3. Chạy Prisma Migration & tạo tài khoản Admin mặc định (nếu DB mới)
pnpm --filter api exec prisma migrate deploy
pnpm --filter api exec prisma generate
pnpm db:seed

# 4. Build & chạy Backend API (cổng 4000)
pnpm --filter api build
Set-Location apps/api; node dist/main.js

# 5. Mở terminal khác chạy Frontend Web Next.js Turbopack (cổng 3000)
pnpm --filter web dev
```

### Đường dẫn truy cập Local & Mạng LAN
- **Web (Máy chủ):** `http://localhost:3000`
- **Web (Điện thoại/máy cùng Wi-Fi LAN):** `http://<IP-LAN-cua-may>:3000` *(Next.js tự proxy `/api/*`, `/graphql`, `/uploads/*` sang cổng `4000`, không cần mở thêm cổng `4000` ra LAN)*.
- **API Health:** `http://localhost:4000/api/health`
- **Swagger Docs (Dev):** `http://localhost:4000/api/docs`
- **GraphQL:** `http://localhost:4000/graphql`

---

## 4. Triển khai Frontend lên Vercel & Phương án kết nối Backend

> **Lợi thế kiến trúc hiện tại:** Database đã ở **Neon PostgreSQL**, Cache ở **Upstash Redis**, và Ảnh minh chứng ở **ImageKit CDN** — nên Backend `apps/api` hoàn toàn **stateless** (không lưu dữ liệu cục bộ trên ổ đĩa), có thể deploy lên mọi Cloud PaaS miễn phí/giá rẻ hoặc chạy Hybrid qua Tunnel mà không lo mất dữ liệu.

### A. Triển khai Frontend lên Vercel chạy độc lập 24/7 (KHÔNG cần bật PC Local!)
`apps/web` đã tích hợp sẵn bộ **Vercel Serverless API (`/api/*` & `/graphql`)** kết nối trực tiếp tới **Neon PostgreSQL + ImageKit CDN + Upstash Redis**:
1. Import repo vào **Vercel**, chọn **Root Directory** = `apps/web` *(file `apps/web/vercel.json` tự động build `packages/shared` trước `apps/web`)*.
2. Để trống `NEXT_PUBLIC_API_URL` và thêm các Environment Variables sau trên Vercel Dashboard:
   - `DATABASE_URL` = chuỗi kết nối **Neon PostgreSQL**
   - `JWT_SECRET` = cùng chuỗi 64 ký tự với Backend local
   - `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, `IMAGEKIT_BASE_FOLDER=/livestream-contest`
   - `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (đồng bộ cache với Backend local)
3. **Kết quả:** Ngay cả khi máy tính local tắt 100%, thí sinh vẫn vào link Vercel:
   - Đăng ký / Đăng nhập / Đổi mật khẩu
   - **Bước 1:** Gửi link LIVE → lưu trực tiếp vào bảng `LiveSubmission` trên Neon DB
   - **Bước 2:** Upload 02 ảnh minh chứng (trình duyệt tự nén ảnh > 1.5MB về JPEG sắc nét để luôn dưới giới hạn 4.5MB của Vercel) → lưu trực tiếp lên **ImageKit CDN** & cập nhật vào Neon DB trạng thái `Chờ duyệt`
   - Xem Lịch sử, xem Bảng xếp hạng (Tổng điểm / Giải Thời lượng / Giải Số lượng)
   - Admin vẫn có thể đăng nhập duyệt bài, sửa số liệu, đặt lại mật khẩu ngay trên Vercel; khi bật máy local lên, toàn bộ bài nộp từ Vercel đã nằm sẵn trong DB để chạy thêm AI Vision & xuất Excel 3 sheet!

### B. Hoặc trỏ Vercel sang Backend NestJS riêng (nếu muốn chạy AI Vision 24/7)
1. Deploy `apps/api` (`apps/api/Dockerfile`) lên **Render / Koyeb / Railway** hoặc mở **Cloudflare Named Tunnel** (`api.tenmiencuaban.com` → `localhost:4000`).
2. Điền `NEXT_PUBLIC_API_URL=https://<ten-mien-backend>` trên Vercel.
3. Trên Backend (`apps/api/.env`), thêm domain Vercel vào `CORS_ORIGINS` (hỗ trợ wildcard):
   ```env
   CORS_ORIGINS="https://your-app.vercel.app,https://*.vercel.app,http://localhost:3000"
   ```

### C. Cơ chế xử lý an toàn khi mất kết nối Backend (Offline Graceful Recovery)
- **Không bị đá đăng xuất:** `AuthProvider` chỉ xóa JWT khi nhận đúng lỗi `401 Unauthorized`. Nếu Backend ở local tạm tắt hoặc rớt mạng (`status 0 / 502 / 503 / 504`), web giữ nguyên phiên đăng nhập đã cache.
- **Banner thông báo & tự kết nối lại mỗi 15 giây:** Hiển thị thanh cảnh báo rõ ràng (không hiện lỗi kỹ thuật thô `AxiosError`/`Failed to fetch`), có nút **Thử lại ngay**, nút **Đổi địa chỉ Backend** (có nút Test `/api/health` trực tiếp), và tự động tải lại dữ liệu ngay khi Backend bật lại.

### D. Triển khai trọn bộ VPS (Docker Compose + Nginx/Caddy SSL)
```bash
docker compose -f docker-compose.prod.yml up -d --build
```
Cấu hình Reverse Proxy (`live.tenmiencuaban.com`) chuyển tiếp lưu lượng vào cổng `3000` kèm `client_max_body_size 15M;` để hỗ trợ upload 02 ảnh minh chứng.

---

## 5. Bộ lệnh Kiểm thử & Kiểm tra Chất lượng (QC)

```powershell
# Build toàn Monorepo
pnpm build

# Unit Tests Backend (29 test cases: RuleEngine, pHash, LiveHours UTC+7, SSRF/LinkVerifier)
pnpm --filter api test

# Integration & Security E2E Tests Backend (16 suites: REST, GraphQL, RBAC, IDOR, Magic-Byte, XSS, AI Circuit Breaker)
pnpm --filter api test:e2e

# Kiểm tra Lint & TypeScript Frontend
pnpm --filter web lint
pnpm --filter web typecheck
```

---

## 6. Xử lý sự cố nhanh
| Triệu chứng | Nguyên nhân & Cách xử lý |
| :--- | :--- |
| **`prisma generate` báo `EPERM` trên Windows** | Tiến trình `node dist/main.js` đang khóa file DLL Prisma. Tắt API trước rồi chạy lại `pnpm --filter api exec prisma generate`. |
| **Điện thoại trong LAN báo `Failed to fetch`** | Kiểm tra tường lửa Windows đã cho phép cổng `3000` chưa; đảm bảo `apps/web/.env.local` **không** hardcode `NEXT_PUBLIC_API_URL=http://localhost:4000` (để trống để dùng Same-Origin Proxy). |
| **Gemini báo lỗi `429` / hết quota** | Vào `/admin/logs` bấm **Test kết nối hệ thống** để xem thông báo lỗi chi tiết; bật ngay gói **Chế độ 0₫ (Người kiểm 100%)** để thí sinh vẫn nộp bài bình thường không gián đoạn. |
| **DB nặng log sau thời gian dài** | Vào `/admin/logs` bấm **Dọn log cũ (>30 ngày)** để dọn bảng `ApiRequestLog` & `AiUsageLog`. |
