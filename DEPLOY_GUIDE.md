# Hướng Dẫn Đưa Knockback Mayhem Lên Cloudflare Pages + Render.com (Miễn Phí 100%)

Dự án đã được cấu hình sẵn toàn bộ để chạy:
- **Cloudflare Pages**: Host toàn bộ giao diện game & ~150 MB hình ảnh/âm thanh/cốt truyện (CDN siêu nhanh, băng thông không giới hạn).
- **Render.com (Free)**: Chạy nguyên `server.js` (Node.js WebSocket) cho chế độ **Multiplayer Online & Co-op Campaign** (miễn phí, không cần thẻ Visa).

---

## Bước 1: Đẩy code lên GitHub
1. Tạo 1 repository mới trên [GitHub](https://github.com/new) (đặt tên ví dụ `knockback-mayhem`, chọn **Public** hoặc **Private** đều được).
2. Mở PowerShell trong thư mục game (`C:\Users\Admin\.gemini\antigravity\scratch\knockback-mayhem`) và chạy:
   ```powershell
   git init
   git add .
   git commit -m "Knockback Mayhem v0.8 ready for Cloudflare Pages + Render"
   git branch -M main
   git remote add origin https://github.com/<TEN_GITHUB_CUA_BAN>/knockback-mayhem.git
   git push -u origin main
   ```

## Bước 2: Deploy Server Multiplayer lên Render.com (Miễn phí)
1. Vào [https://dashboard.render.com](https://dashboard.render.com) → Đăng nhập bằng **GitHub**.
2. Chọn **New +** → **Blueprint** (hoặc **Web Service**) → Chọn repo `knockback-mayhem`.
   - File `render.yaml` đã được tạo sẵn nên Render sẽ tự điền:
     - **Build Command**: `npm install`
     - **Start Command**: `npm start`
     - **Health Check Path**: `/health`
     - **Plan**: `Free`
3. Bấm **Apply / Create Web Service** → Chờ ~1–2 phút cho tới khi hiện chữ **Live**.
4. Copy đường link backend mà Render cấp cho bạn, ví dụ:
   `https://knockback-mayhem-server.onrender.com`

## Bước 3: Dán link Render vào `public/config.js`
1. Mở file `public/config.js` và điền link vừa copy vào:
   ```js
   window.KM_CONFIG = {
     BACKEND_URL: 'https://knockback-mayhem-server.onrender.com'
   };
   ```
2. Lưu file và push lại lên GitHub:
   ```powershell
   git add public/config.js
   git commit -m "Set Render multiplayer backend URL"
   git push
   ```

## Bước 4: Deploy Game lên Cloudflare Pages (Miễn phí)
1. Vào [https://dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Chọn repo `knockback-mayhem`, điền đúng 2 dòng cấu hình sau:
   - **Build command**: `npm run build:pages` *(tự đồng bộ `shared/engine.js` sang `public/shared/engine.js`)*
   - **Build output directory**: `public`
3. Bấm **Save and Deploy** → Chờ ~1 phút là bạn có link `https://knockback-mayhem.pages.dev` để gửi bạn bè vào chiến Online ngay!

> **Mẹo nhỏ**: Gói Free của Render sẽ ngủ đông sau 15 phút không có người chơi. Khi người đầu tiên bấm vào **Multiplayer**, game sẽ tự hiện dòng *"Đang kết nối & đánh thức server Online..."* trong khoảng ~15–30 giây rồi vào phòng bình thường.
