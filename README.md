# Kể Bằng Ảnh — Chia sẻ hình ảnh & câu chuyện

Landing page tĩnh lưu giữ và chia sẻ hình ảnh kèm câu chuyện phía sau từng khung hình, deploy trên GitHub Pages và kết nối backend miễn phí vĩnh viễn bằng **Cloudflare Workers + D1 (SQLite)**.

## Cấu trúc
- `index.html`, `styles.css`, `script.js` — Frontend tĩnh trên GitHub Pages
- `worker/` — Backend API trên Cloudflare Workers + D1 (`src/index.js`, `schema.sql`, `wrangler.toml`)

## Hướng dẫn deploy Backend (Cloudflare Workers + D1)

1. Đăng nhập Cloudflare (chỉ làm 1 lần):
   ```bash
   cd /home/songnd/.gemini/antigravity/scratch/github-io-landing/worker
   npm install
   npx wrangler login
   ```
2. Tạo database D1 miễn phí:
   ```bash
   npx wrangler d1 create fl-me-db
   ```
   Copy `database_id` từ kết quả vừa tạo và dán vào `worker/wrangler.toml`.
3. Khởi tạo bảng và dữ liệu mẫu:
   ```bash
   npm run db:init:remote
   ```
4. Deploy Worker:
   ```bash
   npm run deploy
   ```
5. Copy URL Worker vừa deploy (dạng `https://fl-me-api.<subdomain>.workers.dev`) dán vào biến `API_URL` ở dòng 4 trong `script.js`, rồi `git add . && git commit -m "Connect Cloudflare D1 API" && git push`.
