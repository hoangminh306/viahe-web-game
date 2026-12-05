# VIAHE Online ☕

Quán cà phê vỉa hè online của VIAHE. Bạn rủ bạn bè vào cùng một phòng, ngồi ghế nhựa trên phố Việt Nam, gọi món theo menu VIAHE, chat, cụng ly, mua đồ của người bán rong. Giờ giấc và thời tiết trong game giống ngoài đời.

## Chạy trên máy

Cần Node.js 20 trở lên.

```bash
npm install
npm run dev
```

- Game: http://localhost:5173
- Máy chủ realtime: http://localhost:2567
- Xem tất cả xe bán rong: http://localhost:5173/dev/vendors.html

Mở 2 tab cùng một link (ví dụ `http://localhost:5173/#ban-test`) để thử 2 người chơi trong cùng phòng.

## Đưa lên mạng (miễn phí)

Game gồm 2 phần, đưa lên 2 nơi:

1. **Máy chủ realtime** (`server/`) lên **Render** (gói Free có hỗ trợ WebSocket):
   - New → Web Service → chọn repo này.
   - Root Directory: `server` · Build Command: `npm install` · Start Command: `npm start`.
   - Sau khi chạy, bạn có địa chỉ dạng `https://viahe-server.onrender.com`.
   - Gói Free sẽ "ngủ" khi không có ai vào, người đầu tiên vào phải chờ khoảng 30–60 giây.
2. **Trang game** (`client/`) lên **Cloudflare Pages** (miễn phí, được dùng cho mục đích kinh doanh, không giới hạn băng thông):
   - Vào dash.cloudflare.com → Workers & Pages → Create → Pages → Connect to Git → chọn repo này.
   - Build command: `npm run build` · Build output directory: `client/dist` · Root directory: để trống.
   - Environment variables: `VITE_SERVER_URL = wss://viahe-server.onrender.com` (đổi `https` của Render thành `wss`) và `NODE_VERSION = 20`.
   - Tên miền miễn phí dạng `viahe.pages.dev`.

   Không dùng gói Hobby (miễn phí) của Vercel: gói đó chỉ cho dự án cá nhân, phi thương mại, còn VIAHE quảng bá quán và nhận ủng hộ.

### Nhạc không bản quyền (tùy chọn)

Radio, báo và lịch bóng đá chạy luôn, không cần khóa. Riêng tab "Nhạc không bản quyền" lấy nhạc Creative Commons từ Jamendo, cần một khóa miễn phí:

1. Vào https://devportal.jamendo.com, đăng ký và tạo một ứng dụng (Create App) để lấy **Client ID**.
2. Trên Render → service máy chủ → Environment → thêm `JAMENDO_CLIENT_ID = <Client ID>` → Save (Render tự khởi động lại).

## Làm tiếp với Claude Code

Mở thư mục này trong Claude Code rồi nói việc muốn làm, ví dụ:

- "Thêm thẻ tích ly: đủ 10 ly thì mở món ẩn"
- "Gắn mã VietQR vào nút Ủng hộ quán"
- "Trang trí quán theo Tết từ 20/1 đến 15/2"
- "Thêm game oẳn tù tì ai trả tiền cho cả bàn"

Claude Code sẽ đọc file `CLAUDE.md` để hiểu dự án.
