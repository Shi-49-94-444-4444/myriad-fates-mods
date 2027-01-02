# Bộ Mod Vạn Kiếp Tu Tiên (Myriad Fates)

Bộ 2 mod nhỏ gọn do **Shi** viết cho **Vạn Kiếp Tu Tiên (`0.3.7e`)**, chạy trực tiếp theo dữ liệu runtime của game, tương thích mượt mà với các mod mở rộng cảnh giới, vật phẩm và bản đồ (như **Hồng Trần Tiên**, **Trợ Lý Mèo**...) và **không còn cảnh báo đè hàm**.

Trang tải nhanh: https://shi-49-94-444-4444.github.io/myriad-fates-mods/

## 1. Thiên Đạo Đại Tu (`thien_dao_dai_tu` · `v1.2.0`) — Big Update

Gom toàn bộ tiện ích chơi game vào **1 Hub Overlay thủy mặc thống nhất (12 mục)** kích thước rộng rãi (~70% màn hình), mở bằng **nút tròn Đạo Ấn nổi kéo thả** bên phải màn hình kèm **22 bức tranh thủy mặc riêng** (12 mục + 10 bậc Đạo Ấn tự đổi nền khi chọn lọc) và thanh **Tương thích Patch Health** ngay tiêu đề:

- **Thiên Đạo Ấn Ký & Tùy Chỉnh Đạo Ấn**: 106 dòng Đạo Ấn thuộc 10 bậc (*Linh Ấn → Huyền Văn → Đạo Vận → Thái Cổ → Chí Cao → Thiên Đạo → Hỗn Độn → Hồng Mông → Chung Yên → Đạo Bảo*) kèm điển tích mở rộng, tự đổi tranh nền thủy mặc theo từng bậc khi bấm lọc, tách riêng mục **Tùy chỉnh** cùng nút **gỡ Khắc Ấn an toàn 2 bước** (trả đồ về bản gốc trước khi tắt mod, không mất đồ). Đối thủ & yêu thú mang Khắc Ấn trong trận và rơi đúng ấn địch cầm.
- **Dị Bảo Tiên Lộ (Khai Ấn & Tẩy Luyện)**: Đồng bộ trực tiếp kho Tiên Lộ gốc (0 patch rủi ro), hiển thị icon & chỉ số tiếng Việt đầy đủ, bật/tắt **Mang theo kiếp sau** trực tiếp và cơ chế **Khai Ấn** (35%, +15% bảo hiểm mỗi lần trượt, lần 4 chắc chắn 100%) / **Tẩy Luyện** (chọn giữ ấn cũ hoặc đổi ấn mới).
- **Động Phủ Luân Hồi**: Tách riêng động phủ bản đồ & Tông chủ, đi theo nhân vật mọi nơi, tự nuôi Linh Điền & trừ quỹ Trận Nhãn theo năm khi du hành và giữ nguyên kho đồ, sơn trang, Bản Mệnh Pháp Bảo qua các kiếp luân hồi. Mỗi kiếp hoàn thành tự cộng thêm ô kho theo cảnh giới cao nhất (Trúc Cơ +10, Kim Đan +20 và +1 ô Bản Mệnh, Nguyên Anh +100, Hóa Thần +200, cảnh giới cao hơn ×2 mỗi bậc).
- **Sổ Thương Hội & Gian Thương**: Tra giá (bộ đệm O(1)), tuyến buôn, đổi tiệm nhanh trong thành, 4 chế độ giá bán, dọn kho 1-click và công tắc **Giữ đồ đột phá** khi bán nhanh.
- **Sổ Luân Hồi · Vạn Kiếp Cẩm Nang & Đồ Giám**: Biên niên sử các kiếp tu hành, tính tỉ lệ đột phá, gợi ý đồ theo đúng cảnh giới hiện tại và tra nguồn rơi/bán của mọi vật phẩm (kể cả vật phẩm từ mod ngoài).
- **Thiên Cơ Lựa Chọn & Thiên Đạo Tiện Ích**: Xem trước kết quả lựa chọn sự kiện, tỉ lệ rơi đồ của quái khi rê chuột, cùng chỉnh sửa tốc độ, túi/kho, tiệm, cảnh giới động và quản lý bật/tắt từng mô-đun.
- **Tương thích sạch 0 xung đột với Hồng Trần Tiên**: Chuyển điểm móc sang `yearsClosed` và `buildEnemies`, xóa hoàn toàn cảnh báo *Mod đè nhau* trong game `0.3.7e`.

## 2. Quản Lý & Tích Hợp Mod (`quan_ly_tich_hop_mod` · `v1.1.0`)

> **Lưu ý**: Luôn đặt mod này ở **dưới cùng** danh sách mod.

- **Cập nhật tự động & sắp xếp mod**: Tự cập nhật / nhắc khi có bản mới lúc mở game cho các mod cài từ link và tự sắp xếp thứ tự nạp chuẩn để hạn chế đè nhau.
- **Dark Mode thông minh**: Hỗ trợ Sáng gốc, Dạ Sắc Mực Đêm, Huyền Ngọc Tối và **Dracula** — nâng tương phản chữ/phẩm chất đồ quý và giữ nguyên màu bản đồ Sơn Hà Đồ.
- **Sao lưu `.vkt` & Xuất/Nhập cấu hình `.json`**: Liên kết thư mục gốc game 1 lần để tự xuất `.vkt` (xoay vòng giữ 15 bản gần nhất), kèm nút xuất/nhập toàn bộ cài đặt mod ra 1 tệp `.json` nhẹ.
- **Vá xung đột, 100 Huy hiệu & Tiện ích thao tác**: Giữ giao diện gọn khi dùng chung với QCBH / Đồng Tu / Độc Hành, bộ 100 huy hiệu danh hiệu cho Main & NPC có icon SVG riêng & lưu quang, tùy chọn chuột phải đóng bảng như Esc, tự đóng thẻ vật phẩm khi đổi tab và nhật ký bắt lỗi trực tiếp.

## Tài liệu chi tiết

- Xem đầy đủ ghi chú phát hành Big Update tại tệp Word đính kèm: `Thien_Dao_Dai_Tu_v1.2.0_Big_Update.docx`.

## Cách cài

1. Tải `thien-dao-dai-tu.zip` và `quan-ly-tich-hop-mod.zip` (hoặc cài trực tiếp bằng link trên trang GitHub Pages).
2. Vào mục **Mod** trong game -> nạp 2 file `.zip` -> kéo **Quản Lý & Tích Hợp Mod** xuống dưới cùng -> **Tải lại game**.
