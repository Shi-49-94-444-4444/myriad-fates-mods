# Bộ Mod Vạn Kiếp Tu Tiên

## Trạng thái current 2027-01-01

- `Thiên Đạo Đại Tu` current source: `1.0.18`, `game_version: 0.3.7a`.
- `Quản Lý & Tích Hợp Mod` current source: `1.0.13`, `game_version: 0.3.7a`.
- Current test repo commit/push: `bd4197d`.
- Current actual AppData folders đã deploy current source.
- Kinh Mạch / custom auto combat / battle formation đã bỏ khỏi flagship.
- Cẩm nang own static guide đã remove; official Cẩm nang 1.1.0 live runtime search được dùng làm guide.
- Thiên Cơ native `previewChoice` + runtime registry; Cat 5.6.6 current source vẫn dùng hover/reveal behavior.
- QLTH current options chỉ giữ dark/map/prestige.
- QLTH tooltip current: Dracula palette + native tooltip scoped.
- Item detail current: 2-column heading/value grid + wrap.
- Log current: per-session JSON; desktop shell direct write `D:\myriad-fates-path-to-immortality-windows\log`; browser web fallback download.
- Current exact desktop 0.3.7a app.asar path chưa resolve.
- Current exact browser IndexedDB mod database path chưa resolve.
- Current actual runtime source chưa xác nhận 100%.

Bộ mod hợp nhất cho *Vạn Kiếp Tu Tiên* bản `0.3.5n` (tác giả: `Shi`).

Trang lấy link cài trực tiếp trong game: https://shi-49-94-444-4444.github.io/myriad-fates-mods/

## Cấu trúc mới (chỉ cần cài 2 mod chính)

Thay vì cài rời 12 gói dễ chồng lặp vòng quan sát DOM gây nặng máy, toàn bộ tính năng nay gom gọn thành 2 gói chạy trên 1 lõi sự kiện chung:

1. `Thiên Đạo Đại Tu` (`thien-dao-dai-tu.zip`): gộp toàn bộ 11 mod chức năng trước đây (có thẻ Mô-đun để bật hoặc tắt riêng từng phần bên trong) kèm các tính năng mới cho bản `0.3.5n`:
   - Mở `Sổ Thương Hội` đè thẳng lên màn Tiệm không cần thoát Tiệm, thêm thanh đổi nhanh các tiệm đang có trong cùng thành và hàng chọn số lượng `-10`, `+10`, `+100` hoặc gõ số chính xác.
   - Bốn chế độ Gian Thương can thiệp đúng giá bán tại Tiệm (Mặc định, Khóa giá không tụt, Khóa giá kèm định mức mỗi tiệm, Trễ hạ giá sau N món) và nút Dọn kho 1-Click bán từ xa theo giá đỉnh.
   - Động Phủ Luân Hồi (giai đoạn 1): tồn tại qua mọi kiếp với Cấm chế đầu kiếp (cần Trúc Cơ và linh thạch để mở lại), cất đồ kèm nguyên dòng Khắc Ấn Linh Vận và lưu/triệu hồi Bản Mệnh Pháp Bảo, mở rộng không giới hạn ô kho, thêm luống linh điền, ao cá, chuồng chim và Nội các cửa tiệm bán pháp trận cùng khôi lỗi tự tưới, tự thu hoạch.
   - Đồ Giám Vạn Kiếp gộp dữ liệu trực tiếp của game với 34+ kỳ vật theo kiếp từ cả `WikiVanKiep` lẫn `Vạn Kiếp Cẩm Nang`, kèm bảng Gợi ý đúng cảnh giới hiện tại (đan đột phá, trang bị đầu bảng, bố trí động phủ) có nút `Tìm`.
   - Hộp Tin Sự Kiện Bản Đồ có chấm đỏ tin chưa đọc trên thanh chính (báo cơ duyên sắp hết hạn, Thế cục, Vô Tự Bia, Cao nhân, kinh mạch tổn, linh thú đủ đồ tiến hóa, kẻ thù ở gần).
   - Trợ Lý 1-Click cho Động phủ / Sơn trang và Nghị sự / bổ nhiệm Tông môn, Gia tộc.
   - Tự đọc động danh sách cảnh giới và phẩm chất của game, hỗ trợ thẳng các cảnh giới mở rộng của `Hồng Trần Tiên` và tự nhường cảnh giới của `Thái Hư Đăng Tiên` khi cài chung.

2. `Quản Lý & Tích Hợp Mod` (`quan-ly-tich-hop-mod.zip`, luôn đặt DƯỚI CÙNG, 100% chỉ đọc):
   - Giữ các mod ngoài chạy song song để chúng vẫn tự cập nhật từ tác giả gốc, đồng thời xử lý xung đột ở lớp dưới cùng.
   - Dark Mode thông minh (`Dạ Sắc Mực Đêm` và `Huyền Ngọc Tối`) phủ đồng bộ cả game gốc, `Thiên Đạo Đại Tu` lẫn mod ngoài, đồng thời khóa `#map > canvas` giữ nguyên 100% màu bản đồ `Sơn Hà Đồ` (gỡ bộ lọc `#da-sac-map` của `Đồng Tu`).
   - Vá `Quỷ Cốc Dị Dung` (giữ khung nền đẹp, tự căn giữa khi thiếu ảnh đại diện và bỏ lớp mờ `backdrop-filter: blur(5px)` gây giật), chặn đổi bản đồ Nam Việt và nút trợ lý trùng của `Đồng Tu`, ổn định tầng hiển thị của `Độc Hành` (giữ Sáng Tạo Công Pháp).
   - Huy hiệu cảnh giới và danh hiệu lưu quang cho cả Nhân vật chính (ngay đầu màn Nhân vật) lẫn thẻ NPC, tự thích ứng mọi cảnh giới mở rộng.
   - Thanh `Kiểm tất cả`, `Cập nhật tất cả`, `Tự cập nhật`, `Gán link` ngay trong màn hình `Cấu hình -> Mods`, kèm kiểm tra thứ tự nạp mod, nhật ký bắt lỗi trực tiếp, sao lưu / khôi phục Save (`.json`) và đồng bộ Save sau khi cập nhật mod.

## Thứ tự xếp chuẩn khi dùng chung mod ngoài

Trên bản `0.3.5n`, mod nằm phía dưới nạp sau nên ghi đè phần trùng của mod nằm trên. Chi tiết link tải và xử lý xung đột của từng mod ngoài xem thêm tại [external-mods/README.md](external-mods/README.md).

1. Quỷ Cốc Dị Dung · Guigu Visuals
2. Vạn Kiếp Họa Đồ Giám
3. Chân Dung NPC Ngẫu Nhiên
4. Đồng Tu · Nam Việt
5. Sơn Hà Đồ
6. Trợ Lý Mèo · Cat Assistant
7. Độc Hành
8. Hồng Trần Tiên
9. Thiên Đạo Đại Tu
10. Quản Lý & Tích Hợp Mod (luôn ở dưới cùng)

Các gói lẻ cũ (`thai-hu-dang-tien.zip`, `so-thuong-hoi.zip`...) vẫn được giữ nguyên trong `docs/latest/` cho những ai chưa chuyển sang bộ 2 mod hợp nhất, hoặc cần cài riêng `thai-hu-dang-tien.zip` khi không dùng `Hồng Trần Tiên`.
