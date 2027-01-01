# AGENTS.md — Myriad Fates Mods (`0.3.7b`)

Tài liệu ngắn gọn cho agent khi làm việc trên repo `myriad-fates-mods`.

## 1. Đường dẫn quan trọng

- **Repo mã nguồn (làm việc & commit tại đây)**: `C:\Users\Admin\.gemini\antigravity\scratch\myriad-fates-mods`
- **GitHub**: `https://github.com/Shi-49-94-444-4444/myriad-fates-mods.git` (nhánh `main`)
- **2 mod tự viết đang cài vào game**:
  - `C:\Users\Admin\AppData\Roaming\Myriad Fates\mods\thien_dao_dai_tu` (`v1.0.19`)
  - `C:\Users\Admin\AppData\Roaming\Myriad Fates\mods\quan_ly_tich_hop_mod` (`v1.0.14`)
- **Game desktop & mod ngoài (không còn dùng `app.asar`)**:
  - Thư mục gốc: `C:\Users\Admin\AppData\Roaming\tu-tien-desktop`
  - Bundle game đang chạy: `C:\Users\Admin\AppData\Roaming\tu-tien-desktop\game\active\assets\` (`index-*.js`, `content-*.json`)
  - Bảng hash kiểm tra `expect` của `mod.patch`: `C:\Users\Admin\AppData\Roaming\tu-tien-desktop\game\active\mod\patchable.json`
  - Mod ngoài cài trong trình duyệt/app: `C:\Users\Admin\AppData\Roaming\tu-tien-desktop\IndexedDB\`
- **Save game**: `C:\Users\Admin\AppData\Roaming\Myriad Fates\saves\`

## 2. Cấu trúc 2 mod chính

1. **`mods/thien_dao_dai_tu/`** (đổi luật, `game_version: "0.3.7b"`):
   - Core: `main.js`, `lib/runtime_bus.js`, `lib/gian_thuong.js`, `lib/shop_enhancer.js`, `lib/do_giam.js`, `lib/dong_phu_luan_hoi.js`.
   - Sub-mods trong `bundled/`: `so_thuong_hoi`, `thien_dao_chinh_sua`, `tao_hoa_thien_sinh`, `khac_an_linh_van`, `thien_co_lua_chon`, `tong_mon_tong_quan`, `gia_toc_bien_nien`, `thien_dao_bien_so`, `van_kiep_cam_nang`.
   - *Lưu ý*: Kinh Mạch Sách Lược / custom auto combat và Cẩm nang tĩnh cũ đã tách/bỏ khỏi flagship.
2. **`mods/quan_ly_tich_hop_mod/`** (100% chỉ đọc, luôn đặt **dưới cùng**, `game_version: "0.3.7b"`):
   - `main.js`, `lib/updater_core.js`, `lib/prestige_badges.js`, `lib/compat_resolver.js`, `lib/save_shield.js`.

## 3. Quy ước kỹ thuật & lưu ý khi game cập nhật

- **Kiểm tra hash `expect` khi game đổi bản**:
  - Đối chiếu mọi `{ expect: '...' }` trong `mod.patch(path, name, fn, { expect })` với `tu-tien-desktop\game\active\mod\patchable.json` (`files[path][name].hash`).
  - Tham số `{ expect }` phải là **đối số thứ 4 của `mod.patch(...)`**, không đặt nhầm vào hàm helper bên trong.
  - Phải kiểm tra chữ ký hàm trong `index-*.js` trước khi cập nhật hash (đảm bảo logic bọc vẫn khớp).
- **API 0.3.7b đáng chú ý**:
  - `core/character/character · pillResistanceFactor` (thay tên cũ `heSoDuocKhang`), `drugCapped`, `drugUseFactor`.
  - `core/world/local_customs` (`buyPrice`, `sellPrice`, `soldAt`, `stillBuys`), `core/world/market_glut`, `core/world/fog` (`isSlotRevealed`), `core/character/bag`.
- **An toàn DOM & Hiệu năng**:
  - Tuyệt đối không gọi `appendChild` đồng bộ bên trong `MutationObserver` (tránh vòng lặp microtask làm treo màn vẽ bản đồ).
  - Giữ tương thích linh hoạt với **Hồng Trần Tiên** (không crash khi tắt/gỡ HTT).

## 4. Quy trình chuẩn (Windows PowerShell 5.1)

Luôn sửa code trong repo `myriad-fates-mods` trước, kiểm tra xong mới deploy đè vào `%APPDATA%\Myriad Fates\mods\` và push git:

```powershell
# 1. Kiểm cú pháp JS
node --check 'mods\thien_dao_dai_tu\main.js'

# 2. Cài đè vào game + đóng gói .zip & docs/manifest.json
powershell -ExecutionPolicy Bypass -File scripts/deploy-and-pack.ps1

# 3. Commit & push (khi người dùng yêu cầu)
git status -sb
```
