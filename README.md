# SGU_DACN - Ứng Dụng Chat Thời Gian Thực

Đây là dự án ứng dụng nhắn tin thời gian thực (Real-time Web Chat), hỗ trợ giao tiếp nhanh chóng, kết bạn và gọi video/văn bản.

## 🚀 Tech Stack (Công Nghệ Sử Dụng)

- **Backend**: Node.js, Express.js, Socket.io (xử lý realtime), MongoDB (Mongoose).
- **Frontend**: React.js (Vite), TypeScript, Tailwind CSS, Zustand (quản lý state).

## 🚀 Deploy tự động

- Backend: GitHub Actions → Render Deploy Hook ( chỉ deploy sau khi test + audit pass ).
- Frontend: GitHub Actions → Vercel CLI ( production từ `master`, preview từ `develop` ).
- Cấu hình, secrets cần thiết và checklist thiết lập: xem [`infra/README.md`](./infra/README.md)
  và [`infra/CHECKLIST.md`](./infra/CHECKLIST.md).

## ✨ Chức Năng Tiêu Biểu

- Nhắn tin thời gian thực (1-1 và nhóm).
- Hệ thống bạn bè: Gửi yêu cầu kết bạn, chấp nhận, chặn người dùng.
- Gọi Video / Audio Call trong thời gian thực.
- Quản lý hồ sơ cá nhân và trạng thái hoạt động.

## 🗄️ Cấu Trúc Database (Các Models trong Backend)

Dự án sử dụng cơ sở dữ liệu MongoDB với các Model chính sau:

- **User**: Lưu trữ thông tin tài khoản người dùng (tên, email, mật khẩu hash, avatar,...).
- **Conversation**: Quản lý các cuộc trò chuyện (có thể là chat 1-1 hoặc Group chat).
- **Message**: Lưu trữ nội dung tin nhắn, liên kết với Conversation và User gửi.
- **Participant / CallParticipant**: Quản lý thành viên trong các cuộc trò chuyện hoặc các cuộc gọi.
- **Friend / FriendRequest & Block**: Quản lý mối quan hệ xã hội giữa các người dùng (bạn bè, kiểm soát lời mời, danh sách chặn).
- **Call & Session**: Quản lý các phiên gọi điện và phiên đăng nhập của người dùng.

---

## 🛠️ Hướng Dẫn Cài Đặt (Installation Guide)

### 1. Cài đặt Backend

Di chuyển vào thư mục `Backend`:

```bash
cd Backend
```

**Bước 1: Cấu hình biến môi trường (.env)**
Tạo một file `.env` trong thư mục `Backend` với nội dung như sau (bạn cần điền các giá trị thực tế của mình vào):

```env
PORT=
MONGODB_CONNECTION_STRING=
ACCESS_TOKEN_SECRET=
CLIENT_URL=

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

**Bước 2: Cài đặt thư viện**
Chạy lệnh sau để tải các dependencies (sử dụng flag `--legacy-peer-deps` để tránh lỗi xung đột version):

```bash
npm install --legacy-peer-deps
```

**Bước 3: Khởi chạy Backend**

```bash
npm run dev
```

### 2. Cài đặt Frontend

Di chuyển vào thư mục `Frontend` (từ thư mục gốc):

```bash
cd Frontend
```

**Bước 1: Cấu hình biến môi trường (.env)**
Tạo một file `.env` trong thư mục `Frontend` với nội dung tương tự sau:

```env
VITE_API_URL=
VITE_SOCKET_URL=
# Optional TURN (WebRTC relay) for stricter NAT/firewall networks
VITE_TURN_URL=
VITE_TURN_USERNAME=
VITE_TURN_CREDENTIAL=
```

**Bước 2: Cài đặt thư viện**

```bash
npm install --legacy-peer-deps
```

**Bước 3: Khởi chạy Frontend**

```bash
npm run dev
```
