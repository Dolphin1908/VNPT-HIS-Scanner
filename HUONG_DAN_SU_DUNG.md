# Hướng dẫn sử dụng VNPT HIS Smart Scanner v4.0.1

---

## 1️⃣ Giới thiệu

**VNPT HIS Smart Scanner** là tiện ích mở rộng Chrome được phát triển để hỗ trợ nhân viên y tế tại Bệnh viện Đồng Tháp trong việc:

- ✅ Phát hiện nhanh các đơn thuốc chưa gửi lên hệ thống
- ✅ Xem thông tin buồng/giường bệnh nhân một cách trực quan
- ✅ Thống kê số lượng bệnh nhân theo phòng
- ✅ Tiết kiệm thời gian thao tác với phím tắt

---

## 2️⃣ Cài đặt Extension

### Bước 1: Tải extension
Tải thư mục chứa extension (từ IT hoặc repository nội bộ)

### Bước 2: Mở Chrome Extensions
- Mở trình duyệt Chrome
- Gõ vào thanh địa chỉ: `chrome://extensions/`
- Nhấn Enter

### Bước 3: Bật Developer Mode
- Tìm công tắc **"Developer mode"** ở góc trên bên phải
- Bật công tắc này lên (chuyển sang màu xanh)

### Bước 4: Load Extension
- Click nút **"Load unpacked"** (Tải tiện ích chưa giải nén)
- Chọn thư mục `VNPT_HIS_Scanner_v3`
- Extension sẽ xuất hiện trong danh sách

### Bước 5: Xác nhận
- Kiểm tra icon 💊 xuất hiện trên thanh công cụ Chrome
- Extension đã sẵn sàng sử dụng!

---

## 3️⃣ Sử dụng cơ bản

### 🔑 Truy cập VNPT-HIS
1. Mở trình duyệt Chrome
2. Truy cập: `https://bvdongthap.vncare.vn`
3. Đăng nhập vào hệ thống như bình thường
4. Vào module **Nội trú** → Chọn danh sách bệnh nhân

### ⚡ Menu Tiện ích
Khi vào trang Nội trú, bạn sẽ thấy menu **"⚡ Tiện ích"** trên thanh menu của HIS:

```
[Nội trú] [Ngoại trú] [CLS] ... [⚡ Tiện ích ▼]
```

Click vào menu này để thấy các chức năng:
- 💊 **Quét Thuốc** - Quét đơn thuốc chưa gửi
- 🏥 **Quét Buồng** - Hiển thị tên buồng bệnh
- 🗑️ **Xóa Cache** - Xóa kết quả quét cũ

---

## 4️⃣ Chức năng chi tiết

### 💊 Quét Thuốc (Drug Scanning)

**Mục đích**: Tìm các bệnh nhân có đơn thuốc chưa gửi lên Dược

**Cách sử dụng**:
1. Click **⚡ Tiện ích** → **💊 Quét Thuốc**
2. Hoặc nhấn phím tắt: `Ctrl + Shift + S`

**Kết quả**:
- Các dòng bệnh nhân có đơn thuốc chưa gửi sẽ được đánh dấu
- Icon thuốc 💊 sẽ có viền đỏ cảnh báo
- Thông báo Desktop nếu phát hiện đơn chưa gửi

**Xem tiến độ**: 
- Badge % hiển thị cạnh menu Tiện ích trong lúc quét

---

### 🏥 Quét Buồng (Room Scanning)

**Mục đích**: Hiển thị tên buồng/giường trực tiếp trên danh sách

**Cách sử dụng**:
1. Click **⚡ Tiện ích** → **🏥 Quét Buồng**
2. Hoặc nhấn phím tắt: `Ctrl + Shift + R`

**Kết quả**:
- Tên buồng hiển thị dưới mỗi icon bệnh nhân
- Dữ liệu được lưu cache để không phải quét lại

---

### 📊 Thống kê (Dashboard)

**Mục đích**: Xem biểu đồ và thống kê bệnh nhân

**Cách truy cập**:
- Click nút **📊 Thống kê** trên panel điều khiển

**Thông tin hiển thị**:
- Số lượng bệnh nhân theo từng buồng
- Biểu đồ tròn phân bố
- Tổng số bệnh nhân

---

### ⚙️ Cài đặt

**Truy cập**: Click icon bánh răng trong panel hoặc:
- Chuột phải → Chọn **Options**

**Tùy chọn có sẵn**:

| Tùy chọn | Mô tả |
|----------|-------|
| Dark Mode | Giao diện tối, dễ nhìn ban đêm |
| Tự động quét | Quét thuốc khi load trang |
| Độ trễ quét | Thời gian chờ giữa các dòng |
| Thời gian cache | Bao lâu thì hết hạn cache |
| Debug Mode | Hiển thị log để debug |

---

## 5️⃣ Phím tắt

| Phím tắt | Chức năng |
|----------|-----------|
| `Ctrl + Shift + S` | Quét thuốc (Scan) |
| `Ctrl + Shift + R` | Quét buồng (Room) |
| `Ctrl + Shift + D` | Bật/tắt Dark Mode |
| `Ctrl + Shift + C` | Xóa Cache |
| `Esc` | Thu gọn panel |

**💡 Mẹo**: Dùng phím tắt để thao tác nhanh hơn!

---

## 6️⃣ Xuất dữ liệu

### Xuất CSV
1. Mở **Cài đặt** (Settings)
2. Click **📊 Xuất CSV**
3. File sẽ được tải về tự động

### Xuất JSON
1. Mở **Cài đặt** (Settings)
2. Click **📋 Xuất JSON**
3. File JSON chứa tất cả dữ liệu chi tiết

---

## 7️⃣ Xử lý sự cố

### ❌ Menu "Tiện ích" không hiển thị

**Nguyên nhân**:
- Chưa ở đúng trang Nội trú
- Extension chưa được cài đúng

**Giải pháp**:
1. Đảm bảo đang ở domain `bvdongthap.vncare.vn`
2. Refresh trang bằng `F5`
3. Chờ 2-3 giây để extension load
4. Kiểm tra extension đã được bật trong `chrome://extensions/`

---

### ❌ Quét không tìm thấy dữ liệu

**Nguyên nhân**:
- Cache cũ chưa xóa
- Kết nối mạng chậm
- API VNPT-HIS bị lỗi

**Giải pháp**:
1. Nhấn `Ctrl + Shift + C` để xóa cache
2. Kiểm tra kết nối internet
3. Thử refresh trang và quét lại

---

### ❌ Kết quả quét không chính xác

**Nguyên nhân**:
- Dữ liệu trên HIS chưa cập nhật
- Đã có thay đổi từ phiên làm việc khác

**Giải pháp**:
1. Click refresh danh sách bệnh nhân trên HIS
2. Xóa cache và quét lại

---

### ❌ Extension bị disable/lỗi

**Giải pháp**:
1. Vào `chrome://extensions/`
2. Tìm VNPT HIS Smart Scanner
3. Click **Reload** (nút reload bên dưới tên extension)
4. Nếu vẫn lỗi, xóa và cài lại extension

---

## 8️⃣ Câu hỏi thường gặp (FAQ)

**Q: Extension có ảnh hưởng đến dữ liệu trên HIS không?**
> A: Không. Extension chỉ ĐỌC dữ liệu, không thay đổi bất kỳ thông tin nào trên hệ thống HIS.

**Q: Cài extension có cần quyền admin không?**
> A: Không cần. Chỉ cần Developer mode bật trong Chrome.

**Q: Extension có hoạt động trên Firefox/Edge không?**
> A: Hiện tại chỉ hỗ trợ Chrome. Có thể sẽ hỗ trợ Edge trong tương lai.

**Q: Dữ liệu quét được lưu ở đâu?**
> A: Dữ liệu lưu tạm trong localStorage của trình duyệt, tự động xóa sau 24h (có thể tùy chỉnh).

**Q: Có ảnh hưởng tốc độ HIS không?**
> A: Không đáng kể. Extension sử dụng API tối ưu và các kỹ thuật caching.

---

## 9️⃣ Liên hệ hỗ trợ

Nếu gặp vấn đề không giải quyết được, vui lòng liên hệ:

- **Phòng CNTT**: [Số điện thoại nội bộ]
- **Email**: [email CNTT bệnh viện]

Khi báo lỗi, vui lòng cung cấp:
1. Ảnh chụp màn hình lỗi
2. Mô tả các bước thực hiện trước khi lỗi xảy ra
3. Thông tin lỗi trong Console (nhấn F12 → Tab Console)

---

## 🔟 Phiên bản

### [3.1.3] - 03/2026
- **Thiết kế Glassmorphism**: Biểu đồ hover mới với hiệu ứng kính mờ cao cấp.
- **Vị trí thông minh**: Tự động cân chỉnh vị trí hiển thị, không bị tràn khỏi màn hình.
- **Lead Room Indicator**: Thêm biểu tượng 👑 cho buồng có nhiều bệnh nhân nhất.

### [3.1.2] - 03/2026
- **Biểu đồ Hover**: Hiển thị biểu đồ mật độ buồng khi di chuột vào nút "Quét Buồng".
- **Cải tiến đồ họa**: Biểu đồ trực quan hơn với màu sắc phân biệt phòng đông bệnh nhân.

### [3.1.1] - 03/2026
- **Modular hóa**: Tái cấu trúc mã nguồn thành các module nhỏ hơn, dễ bảo trì và mở rộng.
- **Message Bridge**: Cải thiện giao tiếp giữa các thành phần của extension.
- **Tự điền phiếu DD-03**: Tự động điền thông tin vào phiếu DD-03, tiết kiệm thời gian nhập liệu.

### [3.0.0] - 01/2026
- **Quét API nhanh**: Tối ưu hóa tốc độ quét dữ liệu thông qua API.
- **Dashboard thống kê**: Thêm giao diện thống kê trực quan về bệnh nhân và buồng.

### [2.2.0] - 12/2025
- **Phím tắt**: Bổ sung các phím tắt để thao tác nhanh hơn.
- **Export CSV/JSON**: Cho phép xuất dữ liệu quét ra định dạng CSV và JSON.

### [2.0.0] - 11/2025
- **Kiến trúc modular**: Chuyển sang kiến trúc modular để dễ phát triển và quản lý.
- **Settings panel**: Thêm bảng điều khiển cài đặt để tùy chỉnh các chức năng.

---

**💡 Chúc bạn sử dụng hiệu quả!**

*VNPT HIS Smart Scanner - Tiết kiệm thời gian, nâng cao hiệu suất*
