# Danh sách mod ngoài tương thích (Vạn Kiếp Tu Tiên 0.3.5n)

## Trạng thái current 2027-01-01

- Current game: `0.3.7a`.
- Current official Cẩm nang: `1.1.0`, live runtime search/data.
- Current Cat Assistant source: `5.6.6` zip; current active latest update từ game/mod management.
- Current Hồng Trần Tiên source: `6.11.13`.
- Current QLTH: `1.0.13`, `game_version: 0.3.7a`.
- Current Thiên Đạo Đại Tu: `1.0.18`, `game_version: 0.3.7a`.
- Current exact browser IndexedDB mod database path chưa resolve.
- Current exact desktop 0.3.7a app.asar path chưa resolve.

Thư mục này tổng hợp nguồn gốc, link cài và thứ tự xếp của các mod ngoài để bạn bè kéo về cài trực tiếp từ tác giả gốc. Nhờ cách cài song song này, các mod ngoài vẫn tự nhận bản cập nhật mới từ tác giả gốc, còn mọi xung đột về màu bản đồ, khung nhân vật, chân dung, lớp phủ và hiệu ứng được `Quản Lý & Tích Hợp Mod` xử lý ở lớp dưới cùng.

## Thứ tự xếp chuẩn trong màn hình Mods (từ trên xuống dưới)

Trên bản `0.3.5n`, mod nằm phía dưới nạp sau nên sẽ ghi đè phần trùng của mod nằm phía trên. Xếp đúng thứ tự 10 dòng sau:

1. `Quỷ Cốc Dị Dung · Guigu Visuals` (xếp trên cùng để giữ nền giao diện nhưng nhường ảnh chân dung cho 2 mod bên dưới)
2. `Vạn Kiếp Họa Đồ Giám` (ưu tiên ảnh chân dung thứ hai, đè QCBH)
3. `Chân Dung NPC Ngẫu Nhiên` (ưu tiên ảnh chân dung cao nhất, đè cả QCBH lẫn Họa Đồ Giám)
4. `Đồng Tu · Nam Việt` (đặt trên Sơn Hà Đồ để không đè bản đồ gốc)
5. `Sơn Hà Đồ` (nạp sau Đồng Tu để giữ bản đồ thủy mặc đẹp)
6. `Trợ Lý Mèo · Cat Assistant`
7. `Độc Hành` (giữ tính năng Sáng Tạo Công Pháp)
8. `Hồng Trần Tiên` (mở rộng cảnh giới Tiên Giới, bản đồ và cốt truyện)
9. `Thiên Đạo Đại Tu` (toàn bộ bộ mod hợp nhất của Shi, tự đọc động danh sách cảnh giới từ Hồng Trần Tiên và tự nhường Thái Hư Đăng Tiên)
10. `Quản Lý & Tích Hợp Mod` (luôn nằm dưới cùng, 100% chỉ đọc, vá xung đột, Dark Mode bảo vệ Sơn Hà Đồ, huy hiệu lưu quang Main và NPC, cập nhật hàng loạt và sao lưu Save)

Nếu bạn không dùng `Hồng Trần Tiên` mà muốn mở rộng 3 cảnh giới Luyện Hư, Hợp Thể, Đại Thừa thì có thể cài thêm gói lẻ `thai-hu-dang-tien.zip` đặt ngay trên `Thiên Đạo Đại Tu`.

## Nguồn cài từng mod ngoài

- Quỷ Cốc Dị Dung · Guigu Visuals (`v1.1.18`):
  - Link cài trực tiếp: `https://raw.githubusercontent.com/Julytus/Myriad-Fates-Mod/chan-dung-tao-hinh/chan_dung.zip`
  - Trang nguồn: https://github.com/Julytus/Myriad-Fates-Mod/tree/chan-dung-tao-hinh
  - Tích hợp xử lý: giữ khung giao diện đẹp, tự căn giữa phần đầu thẻ Nhân vật khi ảnh đại diện bị ẩn hoặc lỗi và tắt `backdrop-filter: blur(5px)` gây giật khung hình.

- Vạn Kiếp Họa Đồ Giám (`v2.3.0`):
  - Link cài bản nhẹ: `https://raw.githubusercontent.com/Pacifickwok/vankiephoadogiam/main/van-kiep-hoa-do-giam-nhe.zip`
  - Trang nguồn: https://github.com/Pacifickwok/vankiephoadogiam
  - Tích hợp xử lý: đặt dưới QCBH và trên Chân Dung NPC để lấy ảnh đạo lữ, vật phẩm, yêu thú nhưng vẫn nhường chân dung NPC ưu tiên cho Chân Dung NPC.

- Chân Dung NPC Ngẫu Nhiên (`v1.6.0+`):
  - Cài từ tệp `.zip` hoặc link cộng đồng trên Discord Vạn Kiếp Tu Tiên rồi đặt ngay dưới `Vạn Kiếp Họa Đồ Giám`.

- Đồng Tu · Nam Việt (`v3.3.1+`):
  - Cài từ tệp `.zip` cộng đồng trên Discord Vạn Kiếp Tu Tiên, đặt trên `Sơn Hà Đồ`.
  - Tích hợp xử lý: chặn cờ đổi bản đồ sang bản đồ Việt Nam, gỡ bộ lọc `#da-sac-map` làm lệch màu bản đồ Sơn Hà Đồ và ẩn nút trợ lý nổi trùng lặp, vẫn giữ phòng Đồng Tu và Bảng xếp hạng.

- Sơn Hà Đồ:
  - Cài từ tệp `.zip` cộng đồng trên Discord Vạn Kiếp Tu Tiên, đặt ngay dưới `Đồng Tu`.
  - Tích hợp xử lý: khóa `#map > canvas` giữ nguyên 100% màu gốc (hoặc dịu mắt 88%) ngay cả khi bật Dark Mode Dạ Sắc Mực Đêm hoặc Huyền Ngọc Tối.

- Trợ Lý Mèo · Cat Assistant (`v5.6.6+`):
  - Trang nguồn: https://github.com/anhluanqn1992-star/vktt-mod
  - Tích hợp xử lý: chạy song song an toàn; các phần Hộp tin sự kiện bản đồ và Huy hiệu lưu quang (mở rộng thêm cho cả nhân vật chính) đã tích hợp gọn trong 2 mod chủ lực.

- Độc Hành:
  - Trang nguồn: https://github.com/nguyenjumin00-dev/Van-kiep-tu-tien-mod
  - Tích hợp xử lý: ổn định tầng `z-index` cho hộp thông báo và ngọc giản để không đè hộp thoại game hay các mod khác, vẫn giữ trọn tính năng Sáng Tạo Công Pháp.

- Hồng Trần Tiên (`v4.10.8+`):
  - Cài từ tệp `.zip` cộng đồng trên Discord Vạn Kiếp Tu Tiên, đặt ngay trên `Thiên Đạo Đại Tu`.
  - Tích hợp xử lý: `Thiên Đạo Đại Tu` tự động đọc toàn bộ cảnh giới và phẩm chất mà Hồng Trần Tiên đăng ký (trong Chỉnh sửa nhanh, Đồ Giám, Gợi ý theo cảnh giới và Huy hiệu lưu quang) và tự nhường cảnh giới của Thái Hư Đăng Tiên để tránh đè.

## Nguồn wiki tra cứu tích hợp sẵn trong Đồ Giám

- WikiVanKiep bản đầy đủ: https://kdarknessk1402.github.io/WikiVanKiep/#vat-pham
- Vạn Kiếp Cẩm Nang: https://wiki-myriad-fate.vuhaiquan2k1.workers.dev/?lang=vi#trang-chu
