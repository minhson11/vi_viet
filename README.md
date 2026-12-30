# VỊ VIỆT — HỆ THỐNG QUẢN LÝ VÀ KINH DOANH ĐỒ ĂN TRỰC TUYẾN TÍCH HỢP AI

> **Đề tài:** Xây dựng hệ thống quản lý và kinh doanh đồ ăn trực tuyến tích hợp trí tuệ nhân tạo trong tư vấn và cá nhân hóa trải nghiệm người dùng

---

## 1. Cấu trúc thư mục dự án

```
vi-viet/
├── backend/         # Backend NestJS 12 (Prisma ORM, MySQL / TiDB Cloud, VNPay, Gemini AI, Cloudinary)
├── frontend/        # Frontend Next.js 15 (App Router, React 19, Tailwind CSS 4, Firebase Auth)
├── docs/            # Tài liệu phân tích và thiết kế hệ thống
├── Design/          # Tài liệu giao diện
├── Img/             # Thư viện ảnh nguồn
└── README.md
```

---

## 2. Hướng dẫn khởi chạy Local

### 2.1. Backend NestJS (`backend/`)
```powershell
cd backend
cp .env.example .env
npm ci
npx prisma generate
npm run start:dev
```
- API chạy tại: `http://localhost:7000/api/v1`
- Swagger (chỉ bật ở môi trường non-production hoặc khi `ENABLE_SWAGGER=true`): `http://localhost:7000/api/v1/docs`
- Healthcheck: `GET /api/v1/health/live` và `GET /api/v1/health/ready`

### 2.2. Frontend Next.js (`frontend/`)
```powershell
cd frontend
cp .env.example .env.local
npm ci
npm run dev
```
- Giao diện web chạy tại: `http://localhost:3000`

---

## 3. Kiểm thử & Chất lượng mã nguồn

```powershell
# Backend unit tests, lint và build
cd backend
npm run test:unit
npm run lint
npm run build

# Backend E2E tests (yêu cầu Docker đang chạy)
npm run test:db:up
npm run test:e2e
npm run test:db:down

# Frontend lint và production build
cd ../frontend
npm run lint
npm run build
```

---

## 4. Build & Chạy Docker Backend

```powershell
# Build image tối ưu (multi-stage, non-root, có HEALTHCHECK)
docker build -t viviet-backend:latest ./backend

# Hoặc chạy qua Docker Compose (cần file backend/.env)
docker compose -f backend/docker-compose.yml up -d --build
```
