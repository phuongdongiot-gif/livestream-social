# Hướng dẫn PA 2: Cloudflare Zero Trust Named Tunnel ($0 — Domain HTTPS cố định)

Tài liệu này hướng dẫn cấu hình **Cloudflare Zero Trust Named Tunnel** trên tài khoản Cloudflare (`cskh.pkddatxanh@gmail.com`) để đưa Backend NestJS (`apps/api`, cổng `4000`) lên tên miền HTTPS cố định (VD: `https://api.tenmiencuaban.com`) và nối thẳng với Frontend Vercel (`https://livestream-social.vercel.app/`).

---

## Kiến trúc vận hành

```
Người dùng / Admin
   │
   ▼
https://livestream-social.vercel.app  (Frontend Next.js trên Vercel)
   │  NEXT_PUBLIC_API_URL = https://api.<tenmiencuaban>
   ▼
Cloudflare Edge (SSL/TLS miễn phí + DDoS + WAF + CF-Connecting-IP)
   │  Zero Trust Named Tunnel (Outbound mã hóa, KHÔNG cần mở port router)
   ▼
PC Local chạy Backend NestJS (http://127.0.0.1:4000)
   ├── Neon PostgreSQL (ap-southeast-1)
   ├── Upstash Redis REST
   ├── ImageKit CDN
   └── Gemini 3 Flash Vision AI + pHash Sharp + ExcelJS (.xlsx)
```

---

## Điều kiện bắt buộc trước khi tạo Named Tunnel

> [!IMPORTANT]
> **Cloudflare Named Tunnel yêu cầu có ít nhất 01 tên miền (Domain) đã gắn Nameserver vào tài khoản Cloudflare (`cskh.pkddatxanh@gmail.com`).**
> - Nếu bạn đã có tên miền công ty (VD: `datxanh...com` hoặc `.vn`) trên `https://dash.cloudflare.com/` ở trạng thái **Active**: chỉ cần tạo subdomain `api.<tenmien>` — **miễn phí $0**.
> - Nếu tài khoản Cloudflare **chưa có tên miền nào**:
>   1. Thêm 1 tên miền sẵn có vào `https://dash.cloudflare.com/` → **Add a domain** → đổi 2 Nameserver ở nhà cung cấp tên miền sang Cloudflare (chờ 5–15 phút).
>   2. Hoặc mua 1 tên miền giá rẻ (~20k–50k/năm như `.id.vn`, `.online`, `.site`) hoặc mua trực tiếp tại Cloudflare Registrar (`dash.cloudflare.com` → **Domain Registration**) với giá gốc.

---

## Bước 1: Tạo Named Tunnel trên Cloudflare Zero Trust (`one.dash.cloudflare.com`)

1. Đăng nhập `https://dash.cloudflare.com/` bằng tài khoản **`cskh.pkddatxanh@gmail.com`**.
2. Ở menu bên trái, chọn **Zero Trust** (sẽ mở `https://one.dash.cloudflare.com/` — nếu lần đầu mở sẽ hỏi chọn gói, chọn **Zero Trust Free — $0/tháng**).
3. Vào **Networks → Tunnels** → bấm **Create a tunnel**.
4. Chọn **Cloudflared** → bấm **Next**.
5. Đặt tên Tunnel: `livestream-social-api` → bấm **Save tunnel**.

---

## Bước 2: Lấy Tunnel Token (KHÔNG chia sẻ công khai)

Ở bước **Install and run a connector**, chọn tab **Windows**:
- Cloudflare sẽ hiển thị lệnh dạng:
  ```bash
  cloudflared.exe service install eyJhIjoi...<CHUOI_TOKEN_DAI>...
  ```
- Copy đoạn **Token** (`eyJhIjoi...`) — hoặc copy nguyên cả dòng lệnh đều được (script của dự án tự tách token chuẩn xác).

---

## Bước 3: Gắn tên miền cố định (Public Hostname)

Bấm **Next** sang tab **Published application routes / Public Hostname** → bấm **Add a public hostname**:

| Mục | Giá trị cần điền |
|---|---|
| **Subdomain** | `api` (hoặc `live-api`) |
| **Domain** | Chọn tên miền đang Active trong tài khoản Cloudflare của bạn |
| **Path** | *(để trống)* |
| **Service Type** | `HTTP` |
| **URL** | `127.0.0.1:4000` |

Bấm **Save hostname**. Cloudflare sẽ **tự động tạo bản ghi DNS CNAME (Proxied)** và **tự động cấp chứng chỉ SSL HTTPS miễn phí**.

---

## Bước 4: Khởi chạy Tunnel trên máy tính Local

Mở Terminal/PowerShell tại thư mục dự án (`c:\Users\catmu\Downloads\livestream-manager`):

### Cách A — Chạy trực tiếp để kiểm tra (khuyên dùng lần đầu)
```powershell
pnpm tunnel:named
```
Script sẽ tự động:
1. Kiểm tra `cloudflared` (đã cài sẵn bản `2026.12.2`).
2. Hỏi bạn dán **Tunnel Token** và lưu an toàn vào `apps/api/.env` (`CLOUDFLARE_TUNNEL_TOKEN`, đã có trong `.gitignore`).
3. Tự kiểm tra & khởi động Backend NestJS trên `http://127.0.0.1:4000/api/health`.
4. Kết nối Named Tunnel lên Cloudflare Edge.

> [!TIP]
> Nếu mạng công ty chặn cổng UDP 7844 (QUIC) khiến Tunnel báo timeout, chạy lại với giao thức HTTP/2:
> ```powershell
> powershell -ExecutionPolicy Bypass -File scripts/start-named-tunnel.ps1 -Protocol http2
> ```
> (Hoặc đặt `CLOUDFLARE_TUNNEL_PROTOCOL="http2"` trong `apps/api/.env`.)

### Cách B — Cài tự khởi động ngầm mỗi khi mở Windows (1 lệnh duy nhất)
```powershell
pnpm tunnel:install
```
Lệnh này đăng ký Windows Scheduled Task `LivestreamManagerNamedTunnel` để **tự khởi động cả Backend NestJS (`:4000`) lẫn Cloudflare Named Tunnel** ở chế độ nền mỗi khi bạn bật máy.
- Gỡ bỏ bất kỳ lúc nào bằng: `pnpm tunnel:uninstall`

---

## Bước 5: Kiểm tra Health & Nối cố định lên Vercel

1. Mở trình duyệt hoặc chạy PowerShell kiểm tra domain cố định mới:
   ```powershell
   Invoke-RestMethod "https://api.<tenmiencuaban>/api/health"
   ```
   Kết quả trả về `{ "status": "ok", ... }` là thành công 100%!
2. Vào **Vercel Dashboard** → Project **`livestream-social`** → **Settings → Environment Variables**:
   - Thêm/cập nhật biến **`NEXT_PUBLIC_API_URL`** = `https://api.<tenmiencuaban>` *(không có dấu `/` ở cuối)*
   - Chọn đủ `Production`, `Preview`, `Development` → **Save**.
3. Vào tab **Deployments** → bấm **Redeploy** bản mới nhất để Frontend nhận cố định địa chỉ API mới.
4. *(Tùy chọn)* Nếu bạn gắn thêm tên miền riêng cho Frontend (VD: `https://live.tenmiencuaban.com`), thêm domain đó vào biến `CORS_ORIGINS` trong `apps/api/.env` rồi khởi động lại Backend.

---

## Bước 6: Tối ưu bảo mật & hiệu năng trên Cloudflare Dashboard (Khuyến nghị)

1. **SSL/TLS → Overview**: đặt chế độ **Full** (hoặc **Full (strict)**).
2. **Caching → Cache Rules**: tạo rule **Bypass Cache** cho Hostname `api.<tenmiencuaban>` để dữ liệu API/GraphQL/Bảng xếp hạng luôn realtime, không bị cache HTML/JSON cũ.
3. **IP thật & Rate Limiting**: Backend NestJS (`GqlThrottlerGuard`, `ApiLoggingInterceptor`, `HttpExceptionFilter`) đã được nâng cấp ưu tiên đọc header **`CF-Connecting-IP`** nên nhật ký CMD, `ApiRequestLog` và chống spam rate-limit luôn nhận đúng IP thật của từng thí sinh.
