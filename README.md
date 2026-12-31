# Hệ thống Quản lý & Chấm điểm Cuộc thi Livestream Facebook & TikTok

Hệ thống Full-stack Monorepo (`pnpm` + `Turborepo`) phục vụ cuộc thi Livestream Facebook & TikTok chuẩn múi giờ **`Asia/Ho_Chi_Minh (UTC+7)`**:
- **Quy trình nộp bài 2 Bước × 3 Phiên = 6 Phần/ngày:** Bước 1 nộp link LIVE khi lên sóng → Bước 2 nộp 02 ảnh minh chứng (`Content / #Hashtag dự án` + Báo cáo tổng kết) kèm nút Copy nhanh `#Hashtag`.
- **AI Vision & Chống gian lận:** **Gemini 3 Flash** (tự nén ảnh `≤ 1280px` tiết kiệm ~40–60% token), chống ảnh trùng bằng **64-bit Perceptual dHash (Hamming ≤ 5)**, kiểm tra magic-byte & xóa EXIF bằng `sharp`.
- **Chế độ Duyệt tay & Kiểm soát chi phí AI:** Chế độ **Chờ duyệt tất cả (`manualReviewAll`)** thân thiện với Sales, **AI Quota Circuit Breaker** tự tạm dừng AI khi chạm ngưỡng và chuyển người kiểm, công cụ **Kiểm tra Link nhanh (oEmbed)** & **Gọi AI đọc số riêng 1 bài** ngay trong `/admin/review`.
- **Thống kê & Vận hành chuyên sâu:** Bảng xếp hạng lọc theo kỳ & nền tảng, **Thống kê Giờ LIVE theo Ngày • Khung giờ (`00h–23h`) • Tuần (`T2–CN`)**, **Top Giải Thời lượng & Giải Số lượng**, xuất **Excel (`.xlsx`) 2 sheet**, và trung tâm **Giám sát API / Log / Test kết nối hệ thống (`/admin/logs`)**.

---

## Bộ Tài liệu Hướng dẫn (`docs/`)

| Tài liệu | Nội dung chính |
| :--- | :--- |
| **[Phân tích Hệ thống (`docs/SYSTEM_ANALYSIS.md`)](./docs/SYSTEM_ANALYSIS.md)** | Kiến trúc Monorepo, sơ đồ luồng nghiệp vụ 2 bước/6 phần, ER Diagram 6 bảng DB, danh mục API REST/GraphQL, bảo mật & chống spam. |
| **[Hướng dẫn Sử dụng (`docs/USER_GUIDE.md`)](./docs/USER_GUIDE.md)** | Hướng dẫn chi tiết cho **Thí sinh (Sales)** (nộp bài B1/B2, copy `#hashtag`) và **Ban Tổ Chức (Admin)** (hậu kiểm, thống kê giờ LIVE, quản lý hạn mức AI & log). |
| **[Cài đặt, Vận hành & Triển khai (`docs/DEPLOYMENT_AND_OPS.md`)](./docs/DEPLOYMENT_AND_OPS.md)** | Cài đặt local, cấu hình `.env`, chia sẻ mạng LAN / tên miền con, lệnh chạy test (29 Unit + 16 E2E), Docker Production & xử lý sự cố. |

---

## Khởi chạy nhanh (Local Development)

```powershell
# 1. Bật PostgreSQL 16 & Redis 7
docker compose up -d

# 2. Cài dependencies & build shared
pnpm install
pnpm --filter shared build

# 3. Migration DB & sinh Prisma Client
pnpm --filter api exec prisma migrate deploy
pnpm --filter api exec prisma generate

# 4. Chạy Backend API (:4000) & Frontend Web (:3000)
pnpm --filter api build
# Terminal 1: Set-Location apps/api; node dist/main.js
# Terminal 2: pnpm --filter web dev
```

- **Web App (Local & LAN):** `http://localhost:3000` (hoặc `http://<IP-LAN>:3000`)
- **API Health:** `http://localhost:4000/api/health` | **GraphQL:** `http://localhost:4000/graphql` | **Swagger (Dev):** `http://localhost:4000/api/docs`
- **Tài khoản Admin mặc định (Dev):** `0900000000` / `Admin@123`
