# PHÂN TÍCH HỆ THỐNG — CUỘC THI LIVESTREAM FACEBOOK & TIKTOK

Tài liệu phân tích tổng thể kiến trúc, luồng nghiệp vụ, mô hình dữ liệu và các lớp bảo mật của hệ thống **Livestream Contest Manager**.

---

## 1. Kiến trúc tổng thể (Monorepo)

Hệ thống được tổ chức theo mô hình **pnpm workspaces + Turborepo**, tách biệt hoàn toàn giữa lõi nghiệp vụ, tầng API và giao diện người dùng:

```text
livestream-manager/
├── packages/
│   └── shared/             # Zod schemas, DTOs, Enums, Validation limits, hằng số thể lệ dùng chung
├── apps/
│   ├── api/                # NestJS (TypeScript strict) — Clean / Hexagonal + Event-Driven + REST & GraphQL
│   │   ├── prisma/         # PostgreSQL 16 schema, migrations, seed
│   │   └── src/
│   │       ├── domain/         # Pure services (RuleEngine, pHash, Timezone UTC+7, LiveHours), Ports, Events
│   │       ├── application/    # Use-cases: Auth, Submissions, Leaderboard, Admin, Monitoring, LiveHours, LinkVerifier
│   │       ├── infrastructure/ # Prisma repositories, Gemini AI Vision, LocalDisk/S3 Storage, Logging Interceptor
│   │       └── presentation/   # REST Controllers (Swagger /api/docs) & GraphQL Resolvers (/graphql)
│   └── web/                # Next.js 15 App Router (Turbopack) — Dual-Theme UI + TanStack Query + Recharts + Framer Motion
│       └── src/
│           ├── app/            # Contestant Portal (/, /submit, /my-submissions, /leaderboard) & Admin (/admin/*)
│           ├── components/     # Shell bền vững, UI primitives, Bento panels, Skeletons, ProofImage
│           ├── hooks/          # TanStack Query hooks, useBulkSelection, useDebounce, useFilePreview
│           ├── services/       # GraphQL & Axios REST clients (Same-Origin Proxy)
│           └── utils/          # Pure helpers (format, date UTC+7, selection, submission, url)
└── docs/                   # Bộ tài liệu phân tích, hướng dẫn sử dụng & vận hành
```

### Dual-Theme UI/UX
- **Cổng Thí sinh (Sales — Mobile-First):** Phong cách tươi sáng, tương phản cao (`Marigold / Cream / Pop Pink / Aqua`), Bottom Navigation trên di động, tối ưu thao tác 1 tay ngay sau khi chụp màn hình điện thoại.
- **Cổng Quản trị (Admin Dashboard):** Phong cách Airy Pastel-White Bento tối giản, mật độ thông tin cao, thanh điều hướng 5 tab gọn gàng trên cả Desktop & Mobile.

---

## 2. Luồng nghiệp vụ cốt lõi

### 2.1 Quy trình nộp bài 2 Bước × 3 Phiên = 6 Phần / Ngày (UTC+7)
Mỗi thí sinh có tối đa **03 phiên LIVE hợp lệ/ngày** (tính theo `Asia/Ho_Chi_Minh`), mỗi phiên chia làm 2 bước độc lập:

```mermaid
flowchart TD
    A["Thí sinh mở /submit (Tiến độ X / 6 phần)"] --> B["Bước 1: Chọn nền tảng & Dán link LIVE"]
    B --> C["Lưu phiên trạng thái LINK_SUBMITTED (+1/6 phần)"]
    C --> D["Sau khi kết thúc LIVE (<= 24h, >= 90p)"]
    D --> E["Bước 2: Tải lên 02 ảnh (Ảnh đang LIVE + Ảnh tổng kết)"]
    E --> F["Kiểm tra chống spam (<= 10 lượt/ngày) & Magic-byte/EXIF (sharp)"]
    F --> G["Tính pHash 64-bit & kiểm tra trùng lặp"]
    G --> H{"Trùng pHash hoặc vượt 3/ngày?"}
    H -- "Có" --> I["Bỏ qua gọi Gemini (0 token) -> RuleEngine"]
    H -- "Không" --> J{"AI Circuit Breaker đang bật tạm dừng?"}
    J -- "Có (Tạm dừng / Quá hạn mức)" --> K["Bỏ qua Gemini (0₫) -> Chờ duyệt (NEEDS_REVIEW)"]
    J -- "Không" --> L["Nén ảnh <= 1280px & gọi Gemini 3 Flash Vision"]
    L --> M["Ghi AiUsageLog (token, chi phí, độ trễ) -> RuleEngine"]
    M --> N{"Chế độ manualReviewAll = true?"}
    N -- "Có (Mặc định)" --> O["Chờ duyệt (NEEDS_REVIEW) + Gợi ý nội bộ cho Admin"]
    N -- "Không" --> P["Chấm tự động: APPROVED / NEEDS_REVIEW / REJECTED"]
    O --> Q["Admin hậu kiểm tại /admin/review -> Cập nhật Bảng xếp hạng"]
    K --> Q
```

### 2.2 Quy tắc chấm điểm & Chống gian lận (Pure `RuleEngine`)
1. **Chống trùng ảnh (`pHash` 64-bit dHash):** Khoảng cách Hamming `<= 5` so với bất kỳ ảnh tổng kết nào đã nộp trước đó.
2. **Dấu hiệu chỉnh sửa / độ tin cậy AI:** `tampering_suspicion_score > 0.6` hoặc `confidence_score < 0.8` → đẩy hậu kiểm.
3. **Nhận diện nội dung dự án (`Content / #Hashtag`):** Kiểm tra ảnh đang LIVE có chứa tiêu đề/content, bình luận ghim hoặc `#hashtag` dự án (không bắt buộc ghép banner đồ họa).
4. **Thời lượng tối thiểu:** `>= 90 phút` (có thể tùy chỉnh trong `/admin/settings`).
5. **Hạn nộp bài:** Nộp trong vòng `24 giờ` sau khi kết thúc phiên LIVE (`liveEndedAt` không được ở tương lai).
6. **Chế độ Duyệt tay toàn bộ (`manualReviewAll`, mặc định `true`):** Mọi bài nộp hợp lệ bước đầu đều hiển thị trạng thái **`Chờ duyệt`** êm dịu với thí sinh (tránh tâm lý hoang mang khi bị báo đỏ tức thì), trong khi AI vẫn chấm ngầm và gửi **Gợi ý kiểm duyệt nội bộ** cho Admin.

---

## 3. Thiết kế Cơ sở dữ liệu (PostgreSQL 16 + Prisma)

```mermaid
erDiagram
    User ||--o{ LiveSubmission : "submits"
    User ||--o{ LiveSubmission : "reviews"
    User ||--o{ AuditLog : "acts"
    LiveSubmission ||--o{ AuditLog : "tracks"

    User {
        string id PK
        string phone UK
        string fullName
        string employeeCode
        enum role "CONTESTANT | ADMIN"
        string passwordHash
    }

    LiveSubmission {
        string id PK
        string userId FK
        enum platform "FACEBOOK | TIKTOK"
        string channelUrl
        int sessionSlot "1..3"
        datetime linkSubmittedAt
        datetime proofSubmittedAt
        string inLiveImageUrl
        string summaryImageUrl
        string summaryImagePhash
        json aiExtractedData
        float aiConfidence
        float tamperingScore
        boolean hasProjectBranding
        int durationMinutes
        int viewsCount
        int interactionsCount
        datetime liveEndedAt
        enum status "LINK_SUBMITTED | PENDING_AI | NEEDS_REVIEW | APPROVED | REJECTED"
    }

    AuditLog {
        string id PK
        string submissionId FK
        string actorId FK
        string action
        enum oldStatus
        enum newStatus
        json changes
        string note
    }

    ContestConfig {
        string id PK
        int maxSessionsPerDay
        int minDurationMinutes
        int submitWindowHours
        string[] projectKeywords
        boolean manualReviewAll
        boolean aiPaused
        int aiDailyCallLimit
        int aiDailyTokenLimit
        float aiMonthlyCostLimitUsd
    }

    AiUsageLog {
        string id PK
        string model
        boolean isMock
        boolean success
        int promptTokens
        int completionTokens
        int totalTokens
        float estimatedCostUsd
        int latencyMs
    }

    ApiRequestLog {
        string id PK
        string method
        string path
        string operation
        int statusCode
        int durationMs
        string userPhone
        string ip
    }
```

---

## 4. Kiến trúc Bảo mật, Chống Spam & Kiểm soát Chi phí AI

| Lớp bảo vệ | Cơ chế triển khai thực tế |
| :--- | :--- |
| **Xác thực & Phân quyền** | JWT Bearer Token + `bcrypt` password hash + `JwtAuthGuard` + `RolesGuard` (`@Roles(UserRole.ADMIN)`). Chặn `403 Forbidden` trên cả REST & GraphQL. |
| **Chống IDOR** | Mọi thao tác Bước 2 (`POST /api/submissions/:id/proof`) xác minh `submission.userId === currentUser.id`. |
| **Chống Spam & Brute-force** | `@nestjs/throttler` (REST & `GqlThrottlerGuard`): `register` `10/phút`, `login` `15/phút`, `submit/link/proof` `15/phút`, Admin AI/Test `10/phút`. Giới hạn cứng `10 lượt nộp ảnh/người/ngày` + per-user mutex lock. |
| **An toàn File & URL** | `sharp` kiểm tra magic-byte thật (chặn file HTML/JS giả `.jpg`), xóa toàn bộ EXIF metadata, khóa path traversal trên `LocalDiskStorage`; URL chỉ nhận `http://` hoặc `https://` (chặn `javascript:` / `data:`). |
| **Chống SSRF** | `LinkVerifierService` chỉ cho phép gọi HTTP tới allowlist tên miền TikTok & Facebook chính thức; chặn hoàn toàn `127.0.0.1`, `localhost`, `169.254.169.254`, mạng LAN nội bộ. |
| **OWASP Headers & Same-Origin** | Helmet (`nosniff`, `SAMEORIGIN/DENY`, `HSTS`, `COOP`, ẩn `X-Powered-By`), Next.js `rewrites` proxy giúp truy cập mượt qua mạng LAN & tên miền con không lỗi CORS. |
| **Kiểm soát chi phí Gemini AI** | Tự nén ảnh `<= 1280px` (giảm ~40–60% token), bỏ qua AI khi trùng `pHash`/quá hạn mức, **AI Circuit Breaker** tự ngắt AI khi chạm ngưỡng lượt/ngày, token/ngày hoặc chi phí/tháng và chuyển thẳng bài nộp sang người kiểm. |

---

## 5. Danh mục API chính

- **Public & Auth:** `GET /api/health`, `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `GET /api/leaderboard`
- **Thí sinh (JWT):** `POST /api/submissions/link` (B1), `POST /api/submissions/:id/proof` (B2), `POST /api/submissions` (1-shot), `GET /api/submissions/me`
- **Admin (`ADMIN`):**
  - `GET /api/admin/overview` & `GET /api/admin/analytics/live-hours` (Ngày / Khung giờ 00h–23h / Tuần T2–CN)
  - `GET /api/admin/submissions`, `GET /api/admin/submissions/:id`, `PATCH /api/admin/submissions/:id/review`, `POST /api/admin/submissions/bulk-delete`, `GET /api/admin/submissions/export?format=xlsx|csv`
  - `GET /api/admin/submissions/:id/verify-link` (oEmbed/HTTP check) & `POST /api/admin/submissions/:id/analyze-ai` (chạy AI riêng 1 bài ngay cả khi AI đang tạm dừng)
  - `GET /api/admin/config`, `PATCH /api/admin/config`
  - `GET /api/admin/monitoring/overview`, `GET /api/admin/monitoring/ai-logs`, `GET /api/admin/monitoring/api-logs`, `PATCH /api/admin/monitoring/ai-limits`, `POST /api/admin/monitoring/prune`, `POST /api/admin/monitoring/test-connections`
- **GraphQL (`/graphql`) & Swagger (`/api/docs`):** Đầy đủ query/mutation cho Auth, Submissions (`registerLiveLink`, `mySubmissions`), Leaderboard và Admin.
