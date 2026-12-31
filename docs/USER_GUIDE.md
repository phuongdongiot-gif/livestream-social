# HƯỚNG DẪN SỬ DỤNG HỆ THỐNG CUỘC THI LIVESTREAM

Tài liệu hướng dẫn từng bước dành cho **Thí sinh (Đội ngũ Sales)** và **Ban Tổ Chức (Admin)**.

---

## PHẦN A: DÀNH CHO THÍ SINH (SALES)

### 1. Đăng ký & Đăng nhập
1. Mở đường dẫn cuộc thi trên trình duyệt điện thoại hoặc máy tính (`http://localhost:3000` hoặc link tên miền công ty cung cấp).
2. Chọn **Đăng ký** → nhập **Họ và tên**, **Số điện thoại** (10 số bắt đầu bằng `0`), **Mã nhân viên / Team** (không bắt buộc) và **Mật khẩu** (tối thiểu 6 ký tự).
3. Từ các lần sau, đăng nhập bằng **Số điện thoại + Mật khẩu**.

---

### 2. Quy trình nộp bài 2 Bước (Mỗi ngày tối đa 3 Phiên = 6 Phần)
Mỗi phiên LIVE được tính trọn vẹn khi hoàn thành **2 bước** tại mục **Nộp bài (`/submit`)**:

#### Chuẩn bị trước khi lên sóng: Copy nhanh `#Hashtag dự án`
- Ngay tại trang **Nộp bài**, thẻ **Hashtag dự án** hiển thị sẵn danh sách `#hashtag / content` do Ban Tổ Chức quy định.
- Bấm vào từng thẻ để copy hoặc bấm **Copy hết**, sau đó dán vào **tiêu đề phiên LIVE** hoặc **bình luận ghim** — **không cần ghép banner đồ họa**.

#### Bước 1 (B1): Nộp link LIVE khi bắt đầu lên sóng
1. Chọn **Phiên 1** (hoặc Phiên 2, Phiên 3).
2. Chọn nền tảng **TikTok Live** hoặc **Facebook Live**.
3. Dán đường dẫn kênh / phiên LIVE (`https://www.tiktok.com/@...` hoặc `https://www.facebook.com/...`).
4. Bấm **Lưu Bước 1: Nộp link Phiên X**.
   - Tiến độ lập tức tăng `+1` phần (ví dụ `1 / 6 phần`) để Ban Tổ Chức biết bạn đang phát sóng.
   - Nếu lỡ dán nhầm link, bạn có thể bấm **Sửa link** bất cứ lúc nào trước khi nộp ảnh.

#### Bước 2 (B2): Nộp 02 ảnh minh chứng sau khi kết thúc phiên LIVE
*(Thực hiện trong vòng **24 giờ** kể từ lúc kết thúc phiên LIVE; thời lượng phiên đạt tối thiểu **90 phút**.)*
1. Mở lại trang **Nộp bài** (hệ thống tự động chọn sẵn đúng Phiên đang chờ Bước 2).
2. Tải lên **02 ảnh chụp màn hình gốc** (định dạng JPG/PNG/WebP, mỗi ảnh tối đa 5MB):
   - **Ảnh 1 (Đang phát LIVE):** Chụp màn hình lúc đang phát sóng, thấy rõ tiêu đề/content, bình luận ghim hoặc `#hashtag` về dự án.
   - **Ảnh 2 (Báo cáo tổng kết sau LIVE):** Chụp màn hình tổng kết của TikTok LIVE / Facebook Live hiển thị rõ **thời lượng, lượt xem, lượt tương tác** *(không dùng lại ảnh đã nộp trước đó)*.
3. Bấm **Hoàn tất Bước 2: Gửi 02 ảnh Phiên X**.
4. Hệ thống thông báo **Đã tiếp nhận minh chứng — Đang chờ Ban Tổ Chức duyệt!** và cập nhật tiến độ lên `2 / 6 phần`.

### 3. Theo dõi Lịch sử & Bảng xếp hạng
- **Lịch sử (`/my-submissions`):** Lọc bài theo `Tất cả`, `Chờ nộp ảnh`, `Hợp lệ`, `Chờ duyệt`, `Từ chối`. Với bài đang ở trạng thái `Chờ nộp 2 ảnh`, bấm trực tiếp nút **Nộp 2 ảnh (B2)** để hoàn tất.
- **Bảng xếp hạng (`/leaderboard`):** Xem Top 3 Podium & bảng điểm chi tiết theo **Hôm nay / Tuần này / Toàn cuộc thi**, lọc theo **TikTok Live / Facebook Live** hoặc tìm kiếm theo tên/mã NV.

---

## PHẦN B: DÀNH CHO BAN TỔ CHỨC (ADMIN)

- **Tài khoản Admin mặc định (môi trường local/dev):** SĐT `0900000000` / Mật khẩu `Admin@123` *(đổi ngay khi đưa lên Production)*.

### 1. Dashboard Tổng quan & Thống kê Giờ LIVE (`/admin`)
- **Tab Tổng quan cuộc thi:** Xem nhanh số phiên hợp lệ, số bài đang chờ duyệt, biểu đồ 7/14 ngày, tỷ lệ nhận diện `content / #hashtag`, nút **Xuất Excel** nhanh.
- **Tab Giờ LIVE (Ngày • Giờ • Tuần):**
  - Lọc linh hoạt theo **Theo Ngày**, **Theo Tuần (T2–CN)** hoặc **Toàn cuộc thi**; chọn ngày mốc, lọc nền tảng, bật/tắt **Tính cả phiên Chờ duyệt**.
  - Theo dõi trực tiếp **Top Giải Thời lượng (Tổng giờ LIVE nhiều nhất)** và **Top Giải Số lượng (Nhiều phiên LIVE nhất)**.
  - Xem biểu đồ phân bổ theo **24 khung giờ (`00h–23h`)** hoặc **Thứ trong tuần (`T2–CN`)** và bảng chi tiết giờ LIVE từng thí sinh.

### 2. Hậu kiểm & Chấm tay tốc độ cao (`/admin/review`)
Giao diện chia đôi màn hình:
- **Cột trái:**
  - Xem song song 02 ảnh minh chứng (bấm vào ảnh hoặc **Phóng to** để mở Lightbox kiểm tra số liệu).
  - Đọc khung **Gợi ý kiểm duyệt (nội bộ)** từ AI Vision & cảnh báo chống trùng `pHash`.
  - Bấm **`Kiểm tra Link nhanh`** để xác minh tên miền TikTok/Facebook, phát hiện lệch nền tảng, xem `@handle` và preview oEmbed miễn phí.
  - Bấm **`Gọi AI đọc số bài này`** để chạy Gemini 3 Flash đọc tự động điền số liệu cho riêng 1 bài *(hoạt động ngay cả khi AI toàn hệ thống đang tắt ở Chế độ 0₫)*.
- **Cột phải:**
  - Chỉnh sửa trực tiếp **Thời lượng (phút)**, **Lượt xem**, **Tương tác** nếu cần.
  - Bấm **Duyệt hợp lệ** (điểm tự động cộng ngay lên Bảng xếp hạng) hoặc chọn nhanh lý do mẫu và bấm **Từ chối**. Mọi thao tác đều lưu lại ở **Lịch sử thao tác (`AuditLog`)**.

### 3. Quản lý Danh sách Bài nộp & Xuất Excel (`/admin/submissions`)
- Lọc đa điều kiện theo trạng thái (gồm cả `Chờ nộp 2 ảnh (B1)` để xem ai đang lên sóng), nền tảng, khoảng ngày, từ khóa tìm kiếm.
- **Xóa hàng loạt:** Tick chọn nhiều dòng → thanh nổi phía dưới hiện nút **Xóa hàng loạt** (tự động xóa file ảnh liên quan và đồng bộ lại Bảng xếp hạng).
- **Xuất Excel (`.xlsx`):** Xuất file Excel chuẩn đẹp 2 sheet (*Sheet 1: Danh sách bài nộp* có KPI + hyperlink mở link LIVE; *Sheet 2: Bảng xếp hạng tổng hợp* có công thức `SUM`).

### 4. Giám sát API, Log & Bảo vệ Hạn mức AI (`/admin/logs`)
- **Test kết nối hệ thống:** 1 bấm kiểm tra trực tiếp tình trạng & độ trễ của **PostgreSQL, Redis, Storage và Gemini AI**.
- **Theo dõi mức dùng API:** Xem số lượt gọi Gemini, Input/Output/Total Tokens, chi phí ước tính (`$USD` ≈ `₫ VND`), lưu lượng Backend API, Top Endpoints và biểu đồ 14 ngày.
- **Giới hạn hạn mức AI (Circuit Breaker) & Gói gợi ý 1-chạm:**
  - Chọn nhanh 1 trong 3 gói: **Siêu tiết kiệm (`≤ 25K ₫/tháng`)**, **Tiêu chuẩn (`~50 Sales`, `150` lượt/ngày • `400K` token • `\$5`/tháng)**, hoặc **Chế độ `0₫` (Tạm dừng AI — người kiểm 100%)**.
  - Khi vượt bất kỳ ngưỡng nào, hệ thống tự động ngắt gọi Gemini và chuyển bài nộp vào hàng đợi để Admin kiểm thủ công, đảm bảo không phát sinh chi phí ngoài ý muốn.
- **Tra cứu & Dọn Log:** Lọc chi tiết `Log gọi Gemini AI` và `Log hệ thống API`; bấm **Dọn log cũ (>30 ngày)** định kỳ để giữ DB nhẹ.

### 5. Cài đặt Thể lệ động (`/admin/settings`)
- Bật/tắt công tắc **Chế độ Chờ duyệt tất cả (Admin chấm tay)** (mặc định đang **BẬT**).
- Thay đổi số phiên tối đa/ngày, thời lượng tối thiểu (phút), hạn nộp bài (giờ) và danh sách **Từ khóa / `#Hashtag` dự án** (tự động cập nhật ngay lên thẻ Copy nhanh ở trang thí sinh).
