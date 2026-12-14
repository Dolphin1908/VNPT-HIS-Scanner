# 🚀 VNPT HIS Smart Scanner v4.0.1

[![Version](https://img.shields.io/badge/version-4.0.0-blue.svg)](https://github.com/your-repo)
[![Chrome Extension](https://img.shields.io/badge/platform-Chrome%20Extension-green.svg)](https://developer.chrome.com/docs/extensions/)

**Trợ lý Y tế thông minh, nhanh chóng và chính xác tuyệt đối dành riêng cho hệ thống VNPT-HIS (Bệnh viện Đa Khoa Sa Đéc).**

VNPT HIS Smart Scanner v4.0.1 mang đến một bước nhảy vọt về công nghệ tự động hóa. Công cụ giúp nhân viên y tế loại bỏ hoàn toàn các thao tác thủ công nhàm chán, tiết kiệm hàng giờ đồng hồ mỗi ngày bằng cách tự động quét dữ liệu chuyên sâu và điền các biểu mẫu nội trú phức tạp (Bệnh án, Phiếu dinh dưỡng DD-03). Trải nghiệm trơn tru, không có độ trễ, và hoàn toàn trong suốt với người dùng.

---

## ✨ Tính năng Nổi bật

### 1. 📊 Smart Dashboard (Bảng điều khiển thông minh)
- **Vitals Tooltips**: Tự động quét và hiển thị ngay lập tức các chỉ số sinh hiệu (Mạch, HA, Nhiệt độ, Cân nặng, Chiều cao, BMI) bằng giao diện Hover bóng bẩy ngay trên danh sách bệnh nhân.
- **Room & Bed Info**: Suy luận thông minh và gán nhãn Phòng/Giường chính xác tuyệt đối nhờ truy xuất siêu dữ liệu ẩn của vòng đời điều trị.
- **Micro-animations**: Giao diện được tối ưu với các hiệu ứng chuyển động mượt mà, thân thiện và không gây rối mắt.

### 2. 📝 Hệ thống Auto-fill (Tự động điền biểu mẫu)
- **Phiếu DD-03 (Dinh dưỡng)**: 
    - Truy xuất thông minh chiều cao/cân nặng từ lịch sử đo gần nhất.
    - So khớp tự động các danh mục thức ăn và tính toán năng lượng chuẩn xác.
- **Biểu mẫu Bệnh án Toàn diện**:
    - **Tab A (Hỏi bệnh)**: Trích xuất Quá trình bệnh lý, tiền sử cá nhân, gia đình thần tốc.
    - **Tab B (Tổng kết)**: 🚀 **Core v4.0.1**: Ứng dụng công nghệ đồng bộ gói tin mạng (REST API `NT.024.DSPHIEU`) cho phép trích xuất hàng loạt diễn biến bệnh với tốc độ tính bằng mili-giây, bỏ qua hoàn toàn sự chậm chạp của giao diện cũ.

### 3. 🔍 Nhận diện Trường Dữ liệu Cơ động (Label-based Fallback)
- Hệ thống thông minh không phụ thuộc hoàn toàn vào ID vật lý mã nguồn của viện, mà có khả năng "đọc" và "hiểu" vị trí cần điền thông qua Text Label nền (`Tình trạng ra viện`, `Diễn biến lâm sàng`,...), đảm bảo Extension vẫn sống sót 100% kể cả khi HIS có bảo trì thay đổi cấu trúc trang.
- Hỗ trợ phím tắt: Nhấn `Meta + Shift + L` (Mac) hoặc `Ctrl + Shift + L` (Win) để mở trình quản lý bản đồ ánh xạ (Mapping) tại chỗ.

---

## 🛠 Tài liệu Kỹ thuật Lõi (Core Technical Documentation)

Phần này đặc biệt lưu giữ các thông số mạng và phương thức tiếp cận DOM cốt lõi để team phát triển dễ dàng bảo trì hoặc phục hồi chức năng sửa lỗi nhanh trong tương lai.

### 🌐 Phân tích REST API (Service Providers)
Dự án bypass giao diện chậm chạp bằng cách gọi trực tiếp các hàm ngầm `ajaxCALL_SP_O` và `ajaxExecuteQueryPaging` của hệ thống HIS.

| Tên Hàm Lõi / API | Tham số (Params) | Tình trạng | Mục đích & Chi tiết Output |
|:---|:---|:---|:---|
| `NT.024.DSPHIEU` | `KHAMBENHID, BNID, 4, -1` | ✅ Ổn định | Trả về danh sách JSON nguyên thủy của tờ điều trị (`DIENBIENBENH`, `YLENH`). Lõi trích xuất chuỗi thời gian cho quá trình điều trị. |
| `NT.006.HSBA.HIS` | `HOSOBENHANID` | ✅ Ổn định | JSON chứa thông tin khởi tạo Bệnh án (Bệnh sử, Lý do vào viện). |
| `NT.005` | `KHAMBENHID` | ✅ Ổn định | Endpoint duy nhất trả về vị trí Buồng/Giường chính xác nội trú. |
| `NT.024.2.DETAIL`| `MAUBENHPHAMID` | ✅ Ổn định | Endpoint truy xuất các xét nghiệm CLS chi tiết theo ID phiếu. |

*(Lưu ý: `NT.007` và `NGT02K015.YLENH` không sử dụng được do Backend Sa Đéc chặn/lỗi).*

### 📋 Cấu trúc Base DOM & Iframe Mapping IDs
- Khối Datagrid Danh sách Bệnh nhân: `#grdBenhNhan`
- Khối Datagrid Tờ điều trị: `#tcDieuTrigrdDieuTri`
- **Các ID lõi trong Iframe Hồ Sơ Bệnh Án** (Rất dễ đổi ID):
    - Diễn biến quá trình bệnh lý: `txtQTBENHLYDIENBIENLS` (Thường thấy ở form Tổng kết).
    - Xét nghiệm CLS: `txtKETQUAXNCLS`
    - Phương pháp và thuốc: `txtPHUONGPHAPDIEUTRI`
    - Trạng thái xuất viện: `txtTTNGUOIBENHRAVIEN`

### ⚙️ Logic xác định Tab (Auto-switch Form Context)
Hệ thống sử dụng cờ `isSummaryTab` trong `history.js` để linh hoạt thay đổi Dictionary map cho phù hợp với Tab BS đang bật (Hỏi bệnh vs Tóm tắt BA).
```javascript
// Phát hiện ngữ cảnh bằng cách quét Text nội dung của Tab đang select Active. 
// Hoặc Fallback bằng việc quét Document ID có tồn tại form Điền tóm tắt đặc thù hay không.
```

---

## 📜 Hướng dẫn Tích hợp (Cài đặt nội bộ)

1. Tải bản phát hành (Release) `VNPT_HIS_Scanner_v4.0.1.zip` và giải nén.
2. Mở trình duyệt Chrome, điều hướng đến `chrome://extensions/`.
3. Bật **Developer mode / Chế độ dành cho nhà phát triển** (Góc trên bên phải).
4. Chọn **Load unpacked / Tải tiện ích đã giải nén** và phân luồng thư mục mã nguồn v4.
5. F5 lại bảng điều khiển HIS và sẵn sàng tận hưởng sự mượt mà.

---
*Phát triển bởi Đội ngũ Công nghệ VNPT HIS Helper - Core v4 (2026)*
