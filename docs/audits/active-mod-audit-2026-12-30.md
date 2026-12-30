# Rà soát mod đang bật và Kinh Mạch Sách Lược

Ngày rà soát: 2026-12-30

Game được đối chiếu: 0.3.6a
Lưu ý: các ảnh cũ người dùng gửi chỉ làm ví dụ về kiểu UI; không dùng ảnh để suy ra cài đặt hiện tại.

## Phạm vi và cách đọc kết quả

Đối chiếu mã game đã unpack do người dùng cung cấp (`dist/mod/tu-tien.d.ts`, `patchable.json`, bundle hiện tại), wiki Vạn Kiếp Cẩm Nang, source của các mod đang bật trong bản sao cấu hình hiện tại, cùng bộ regression `test_fixes.mjs`. Không mở hoặc thay đổi save của người chơi. Các phần đang OFF được bỏ qua theo yêu cầu.

Wiki Vạn Kiếp Cẩm Nang hiện mô tả luật Kinh Mạch ở bản 0.3.5; dùng phần đó làm nguồn giải thích cơ chế, rồi kiểm tra tên API và shape kết quả bằng mã game 0.3.6a. Trang WikiVanKiep ở link thứ hai không tải được trong lượt rà soát này, nên không dùng nó làm căn cứ.

## Trạng thái cấu hình được rà soát

Thư mục mod game hiện có hai mod hợp nhất: `thien_dao_dai_tu` và `quan_ly_tich_hop_mod`. Source ngoài trong cấu hình hiện tại gồm:

- Vạn Kiếp Họa Đồ Giám 2.3.0
- Sơn Hà Đồ 1.0.0
- Trợ Lý Mèo 5.6.6
- Hồng Trần Tiên 4.11.11
- Chỉ Đường / Pathfinder 0.3.0
- Linh Điền Quản Gia 1.1.0

Trong Thiên Đạo Đại Tu, các mô-đun đang bật là Thương Hội, Gian Thương, Động Phủ Luân Hồi, Cẩm Nang/Đồ Giám, Hộp Tin, Trợ Lý 1-Click, Kinh Mạch, Thiên Cơ, Tông Môn, Gia Tộc, Chỉnh Sửa, Tạo Hóa, Linh Vận và Biến Số. Thái Hư Đăng Tiên đang tắt khi Hồng Trần Tiên có mặt để tránh hai nguồn cùng mở rộng cảnh giới.

Trong Quản Lý & Tích Hợp Mod, huy hiệu Main/NPC và ánh sáng lướt đang bật; giao diện giữ sáng gốc và màu Sơn Hà Đồ giữ nguyên. Những công tắc khác đang tắt được giữ nguyên.

## Cơ chế Kinh Mạch dùng để đánh giá

Nguồn wiki xác nhận các điểm quan trọng sau:

- Chỉ tiếp xúc cạnh mới nối mạch; chạm góc không đủ. Linh khí đi từ đan điền qua công pháp đang thông.
- Tâm pháp sinh linh lực và dẫn truyền; Đấu pháp có chiêu và dẫn truyền nhưng không tự sinh linh lực; Pháp khí có chiêu nhưng không dẫn truyền. Bảo vật không dẫn truyền; món tụ linh là ngoại lệ về linh lực tạo ra, không phải về dẫn truyền.
- Kinh lộ tính riêng cho pháp khí theo số công pháp đang thông trên đường. Hệ, nhóm và thể chất đặc biệt có thể đổi số lần được tính.
- Hệ số món còn phụ thuộc màu ô, huyệt, sinh khắc, nội tại, kinh lộ, thuần thục và phẩm theo cảnh giới. Một món nhiều ô có thể chạm các hệ khác nhau; xoay món đổi quan hệ của từng cạnh.
- Món đang chạy mới có thể sinh điểm nghịch. Hai món khắc nhau, ô khắc, và tổ hợp đa hệ thiếu hệ trung gian đều ảnh hưởng; cùng bộ có ngoại lệ.
- Phẩm và cảnh giới không phải một phép so sánh đơn giản: trần pháp lực chủ yếu giới hạn sức chiêu; linh lực và chỉ số bị động vẫn có thể có giá trị. Đồ Nghịch Thiên có quy tắc riêng và chỉ phát huy đủ từ Nguyên Anh theo wiki.

Do đó, xếp “nhiều tâm pháp ở cuối lưới” không thể là luật tối ưu phổ quát. Tâm pháp cần tạo đường thông cho công pháp/pháp khí và tạo đủ linh lực cho nhịp đánh; vị trí pháp khí quan trọng vì kinh lộ. Chọn đồ theo phẩm hoặc cảnh giới đơn lẻ cũng dễ loại nhầm món Nghịch Thiên, món có bị động hữu ích, món nối mạch, hoặc món hoàn thiện bộ. Cần so điểm native của toàn bố cục và xem riêng các chỉ số của build.

Mã game 0.3.6a hiện dùng `character/meridians` với `computeMeridianEffects`, `pieceRealm`, `validPlacements`, `isPiece`; phẩm/cảnh giới đến từ `character/gradeOrder` và `character/grades`. Kết quả native có thông mạch, số điểm nghịch, sinh/khắc, huyệt, hệ số, hiệu ứng bị động, linh lực và từng đường kinh lộ. Mod dùng các hàm này thay vì tự dựng lại phép tính ngũ hành hay trần phẩm.

## Những phần yếu trước khi sửa

1. Kinh Mạch Sách Lược tìm module cũ `character/kinh_mach` và gọi `tinhKinhMach`; bản 0.3.6a dùng `character/meridians` và `computeMeridianEffects`. Điều này có thể khiến mod không lấy được engine chính thức khi chạy trên game hiện tại.
2. Một số luồng trong Thiên Đạo Đại Tu còn tra module cũ cho túi đồ, cảnh giới, mảnh kinh mạch và tính đột phá. Khi API đổi tên, UI hoặc phép tính phụ trợ có thể dùng fallback sai hay không hiện dữ liệu.
3. Kinh Mạch Sách Lược từng ghi thời gian dự kiến cố định dù số mảnh và mod đang bật làm thời gian thay đổi; lát xử lý 18 ms cũng có thể vượt một frame 60 Hz.
4. Thống kê cảnh giới dưới ngưỡng trong bảng so sánh đọc `item.canh_gioi` tĩnh, trong khi lọc candidate đã cần quy tắc phẩm/cảnh giới của game. Điều này làm con số giải thích lệch điều kiện lọc.
5. Huy hiệu dùng một số nền sáng với chữ sáng, nên vài danh hiệu vàng có tương phản thấp. Ánh sáng dựa trên `background-position` dễ gây repaint thường xuyên; cache NPC dựa số lượng NPC có thể giữ kết quả cũ nếu nội dung thay nhưng số lượng không đổi.
6. Bộ xếp đồ vốn đánh giá bằng score có trọng số và tìm trong số lượng lượt hữu hạn. Gọi đó là “tối ưu chính xác toàn cục” hoặc kết luận thắng boss chỉ từ score sẽ nói quá khả năng thực tế.
7. Khóa hiện có cố định món ở vị trí hiện tại; tiêu chí #1/#2/#3 ưu tiên nhóm/tag. Chưa có ràng buộc “bắt buộc dùng đúng món X ở bất cứ vị trí nào”, nên ưu tiên một món Nghịch Thiên cụ thể chưa được đảm bảo nếu chỉ chọn tag.

## Đã cập nhật

### Tính toán và tương thích

- Thêm adapter dùng API `character/meridians` hiện hành, vẫn có fallback cho phiên bản cũ; gọi `computeMeridianEffects` bằng đúng context.
- Lấy điều kiện hợp lệ mảnh từ `isPiece`/`pieceRealm`, thứ tự phẩm từ `gradeRank`, và ngưỡng phẩm-cảnh giới từ `itemRealmOf`. Cổng `itemPlaceError` vẫn được tôn trọng nếu mod khác bổ sung.
- Sửa thống kê dưới ngưỡng để dùng cùng quy tắc với bộ lọc candidate.
- Các luồng Tạo Hóa, Chỉnh Sửa, Cẩm Nang, Thiên Cơ và Sổ Thương Hội chuyển sang API kinh mạch/phẩm/túi/đột phá hiện hành, có fallback tương thích.
- Kinh Mạch Sách Lược giữ hỗ trợ Hồng Trần Tiên và bộ tiêu chí mở rộng: 4 hướng build, Chính/Tà, hệ thường và Tứ Mạch, phẩm/cảnh giới, khóa mảnh, ưu tiên #1/#2/#3, Ngự linh, bộ đồ/combo, chỉ số linh lực, thông mạch và kinh lộ từng pháp khí.
- Khóa mảnh hiện tại là khóa vị trí. Nếu muốn bắt buộc dùng một pháp khí cụ thể ở vị trí bất kỳ, cần thêm loại ràng buộc món riêng; tiêu chí tag hiện tại chỉ tăng ưu tiên, không cam kết món cụ thể sẽ xuất hiện.
- Phần đánh giá chiến đấu dùng `combat/setup.taoBenTa` khi có, cộng đầu ra native của kinh mạch. Score vẫn là hàm xếp hạng build; nó không mô phỏng kẻ địch cụ thể, RNG, AI và mọi lượt chiến đấu.

### Tốc độ và UI/UX

- Tạo chỉ mục placement một lần cho mỗi món, dùng mask hình học để kiểm tra chồng lấn/kề cạnh, giảm lượt gọi qua Proxy của Hồng Trần Tiên.
- Chia tìm kiếm thành lát 7 ms thay vì 18 ms để nhường luồng thường xuyên hơn. Mức Nhanh/Sâu/Cực sâu ghi số cấu hình tối đa thay vì hứa số giây cố định.
- Nút chọn desktop thu còn khoảng 70% chiều cao trước đó; điện thoại giữ vùng chạm 40 px. Thêm trạng thái bàn phím `focus-visible`, `aria-pressed`, nhãn nhóm, hỗ trợ reduced motion và giới hạn vùng cuộn thẻ.
- Huy hiệu chuyển sang màu đá quý tối hơn với tương phản chữ/nền đo được trên 4.7:1 cho các màu chính; hiệu ứng sáng dùng transform riêng, tạm dừng khi mở Kinh Mạch hoặc màn Nhân vật.
- Cache huy hiệu Main invalidates khi object NPC thay đổi kể cả khi số NPC không đổi.

### Tương tác với các mod đang bật

- Hồng Trần Tiên mở rộng hệ/mảnh/cảnh giới; bộ xếp đọc candidate và đầu ra engine hiện tại, không hard-code toàn bộ nội dung của mod đó. Bộ regression xác nhận nhóm Tứ Mạch/archetype được nhận diện.
- TDDT đang giữ module Đăng Tiên tắt khi Hồng Trần Tiên cài, tránh đè nguồn cảnh giới. Tự thu hoạch của TDDT đang tắt trong khi Linh Điền Quản Gia có mặt, tránh hai automation cùng thao tác ruộng.
- Trợ Lý Mèo đang ở chế độ chỉ báo mục quan trọng; thông báo vàng ở bảng mèo. Đây phù hợp với cấu hình `bao: quan`, không đủ bằng chứng để kết luận tính năng thông báo bị hỏng.
- Chỉ Đường và Trợ Lý Mèo có thể cùng có automation săn/điều hướng, nhưng chưa thấy mutex chung. Chưa kết luận xung đột hiện tại vì trạng thái từng automation chưa được xác nhận trong bản cấu hình đọc được; nếu cùng bật, nên theo dõi hành động lặp hoặc cùng đổi mục tiêu.
- Họa Đồ Giám có `auto_update=1` và `approved_ver` mới hơn bản cài. Chưa thay cấu hình hay khẳng định updater lỗi vì chưa xác minh được ý nghĩa cờ trong runtime.
- QLTH đặt cuối danh sách mod như quy ước hiện có. Những mod/feature OFF không bị đổi.

## Kết quả kiểm tra và giới hạn

- `test_fixes.mjs`: 37 đạt, 0 lỗi. Lần chạy cuối: `computeSuggestion(deep)` 225 ms, 1.055 evaluations; số `validPlacements` giảm 523 xuống 35. Đây là fixture test, không phải thời gian trên save thật.
- Benchmark async: 413 ms, 1.400 evaluations trên fixture.
- `node --check` qua các file JavaScript đã sửa; `git diff --check` sạch.
- Kiểm tra tương phản cho các màu huy hiệu/danh hiệu chính đạt tối thiểu 4.75:1.
- Không mở game thật trong lượt này, nên chưa xác nhận click path, kích thước modal ở mọi độ phân giải, animation thực tế, thông báo của Trợ Lý Mèo hoặc FPS trong save cuối game. Hồng Trần Tiên và Trợ Lý Mèo khai báo game 0.3.5m trong manifest trong khi game là 0.3.6a; static compatibility checks không thay thế được runtime test.

## Kết luận kỹ thuật

Phiên bản này tin cậy hơn ở chỗ lấy phép tính và điều kiện hợp lệ trực tiếp từ game/mod đang cài; giảm lag do gọi placement lặp; hiển thị giải thích ngưỡng nhất quán; và nén UI desktop nhưng giữ mục tiêu chạm trên điện thoại. Kết quả “tốt nhất” là tốt nhất trong các cấu hình mà heuristic đã duyệt theo tiêu chí đã chọn, không đảm bảo toàn cục và không phải lời hứa thắng mọi boss. Khi chơi cuối game, nên so các hướng Giao chiến/Phòng thủ/Cân bằng với kẻ địch cụ thể, kiểm tra linh lực mỗi lượt, kinh lộ từng pháp khí, điểm nghịch, phẩm/cảnh giới và thuần thục trước khi áp dụng.

Nguồn cơ chế: [Vạn Kiếp Cẩm Nang — Kinh mạch và phẩm](https://wiki-myriad-fate.vuhaiquan2k1.workers.dev/#kinh-mach), đặc biệt ghi rõ luật bài viết theo 0.3.5; API áp dụng được kiểm tra độc lập trong mã game 0.3.6a.
