# Đồng bộ toàn bộ mod vào %APPDATA%\Myriad Fates\mods + đóng gói .zip vào dist\, Backup\zips\ và docs\latest\ (GitHub Pages)
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$modsSrc = Join-Path $root 'mods'
$distDir = Join-Path $root 'dist'
$docsDir = Join-Path $root 'docs'
$latestDir = Join-Path $docsDir 'latest'
$gameModsDir = Join-Path $env:APPDATA 'Myriad Fates\mods'
$gameBackupZips = 'd:\myriad-fates-path-to-immortality-windows\Backup\zips'

New-Item -ItemType Directory -Force -Path $distDir | Out-Null
New-Item -ItemType Directory -Force -Path $latestDir | Out-Null
New-Item -ItemType Directory -Force -Path $gameModsDir | Out-Null
New-Item -ItemType Directory -Force -Path $gameBackupZips | Out-Null

# Thứ tự chuẩn từ trên xuống dưới trong màn hình Mods
# Bộ 2 mod chủ lực mới (khuyên dùng thay 12 mod lẻ): Thiên Đạo Đại Tu -> Quản Lý & Tích Hợp Mod (luôn ở DƯỚI CÙNG)
$mods = @(
  @{ Folder = 'thien_dao_dai_tu'; Slug = 'thien-dao-dai-tu'; Group = 'flagship'; Rules = $true; Where = 'Thanh chính (Thương hội · Tông môn · Cẩm nang · Tiện ích · Hộp tin · Động phủ LH · Đồ giám) · Tiệm · Kinh mạch · Nhân vật'; Summary = 'Bộ mod hợp nhất toàn diện (có bảng Bật/Tắt từng mô-đun): Sổ Thương Hội mở đè trên Tiệm + chuyển tiệm trong thành + 4 chế độ Gian Thương + Dọn kho 1-click, Động Phủ Luân Hồi giữ đồ Khắc Ấn & Bản Mệnh qua kiếp, Đồ Giám 2 Wiki, Hộp Tin Sự Kiện Bản Đồ, Trợ Lý 1-Click, Kinh Mạch 120 FPS, Thiên Cơ, Tạo Hóa Thiên Sinh & Chỉnh Sửa Cảnh Giới Động (hỗ trợ Hồng Trần Tiên).' },
  @{ Folder = 'quan_ly_tich_hop_mod'; Slug = 'quan-ly-tich-hop-mod'; Group = 'flagship'; Rules = $false; Where = 'Cấu hình -> Mods (thanh cập nhật + nút Dark Mode · Xung đột · Backup) · Đầu màn Nhân vật & Thẻ NPC (Huy hiệu lưu quang)'; Summary = 'Luôn đặt DƯỚI CÙNG danh sách mod (100% chỉ đọc). Vá xung đột QCBH / Đồng Tu / Độc Hành / Trợ Lý Mèo, Dark Mode bảo vệ màu bản đồ Sơn Hà Đồ, ưu tiên Chân Dung NPC > Họa Đồ Giám > QCBH, huy hiệu lưu quang Main & NPC, cập nhật hàng loạt, bắt lỗi mod và sao lưu/đồng bộ Save.' },
  @{ Folder = 'thai_hu_dang_tien'; Slug = 'thai-hu-dang-tien'; Group = 'rules'; Rules = $true; Where = 'Tab Đăng tiên trong Cẩm nang (hoặc Nhân vật -> Mod) · Hiểm địa / Động phủ · Đầu trận'; Summary = 'Gói cảnh giới rời (chỉ dùng nếu KHÔNG cài Hồng Trần Tiên): thêm Luyện Hư, Hợp Thể, Đại Thừa, Thánh phẩm, Chí Bảo, Đạo Bảo, 29 vật phẩm, 8 yêu thú và mật cảnh Thái Hư.' },
  @{ Folder = 'khac_an_linh_van'; Slug = 'khac-an-linh-van'; Group = 'rules'; Rules = $true; Where = 'Nhân vật -> Mod (Linh vận) · Ô túi đồ · Thẻ vật phẩm'; Summary = 'Công pháp và pháp khí mới nhận có tỉ lệ kèm thêm 1 trong 12 dòng Linh Vận (Linh Ấn, Đạo Vận, Thái Cổ Ấn).' },
  @{ Folder = 'thien_dao_bien_so'; Slug = 'thien-dao-bien-so'; Group = 'rules'; Rules = $true; Where = 'Nhân vật -> Mod (Biến số) · Ô Thiên thời trên Dock'; Summary = 'Chu kỳ Linh Khí luân phiên Phục Tô, Bình Hòa, Mạt Pháp và chế độ Nhất Kiếp Thành Tiên.' },
  @{ Folder = 'tao_hoa_thien_sinh'; Slug = 'tao-hoa-thien-sinh'; Group = 'rules'; Rules = $true; Where = 'Nút Định Thiên Sinh ở màn Khởi đầu & Bến Vong Xuyên'; Summary = 'Chọn sẵn linh căn, thể chất, huyết mạch, xuất thân, gia phả, nghề và hành trang trước khi vào kiếp.' },
  @{ Folder = 'thien_dao_chinh_sua'; Slug = 'thien-dao-chinh-sua'; Group = 'rules'; Rules = $true; Where = 'Nút Tiện ích trên thanh chính · Nút Chỉnh nhanh trên màn Nhân vật · Thẻ NPC'; Summary = 'Chỉnh tốc độ đi đường, sức chứa túi/kho, hàng tiệm (×1..×10 và cộng dồn), đồ rơi, cảnh giới, vật phẩm, nghề, dị hỏa, ngự linh và NPC ngay trong kiếp.' },
  @{ Folder = 'van_kiep_cam_nang'; Slug = 'van-kiep-cam-nang'; Group = 'support'; Rules = $false; Where = 'Nút Cẩm nang trên thanh chính · Nút Tính % ở Luyện chế & Đột phá · Chỉ số'; Summary = 'Sổ tay tra nhanh ngoại tuyến và tính % trực tiếp cho đột phá, luyện chế 4 nghề, dị hỏa và ngự linh (tự gộp thêm tab Đăng tiên nếu cài Thái Hư).' },
  @{ Folder = 'thien_co_lua_chon'; Slug = 'thien-co-lua-chon'; Group = 'support'; Rules = $false; Where = 'Dưới từng lựa chọn sự kiện · Nhân vật -> Mod (Thiên cơ)'; Summary = 'Hiện tóm tắt kết quả, mức rủi ro và chú giải khi rê chuột vào chỉ số, vật phẩm, thương thế hoặc đối thủ.' },
  @{ Folder = 'kinh_mach_sach_luoc'; Slug = 'kinh-mach-sach-luoc'; Group = 'support'; Rules = $false; Where = 'Nút Gợi ý trận & Bộ trận trên thanh Kinh mạch'; Summary = 'Khóa mảnh cố định, so sánh cách xếp kinh mạch theo 4 hướng và lưu bộ trận riêng cho từng kiếp.' },
  @{ Folder = 'gia_toc_bien_nien'; Slug = 'gia-toc-bien-nien'; Group = 'support'; Rules = $false; Where = 'Nút Gia tộc & Sử ký trên màn Nhân mạch · Thẻ NPC · Dock'; Summary = 'Theo dõi tuổi thọ, thương thế người thân và xuất Biên Niên Sử ra file HTML hoặc Markdown.' },
  @{ Folder = 'so_thuong_hoi'; Slug = 'so-thuong-hoi'; Group = 'support'; Rules = $false; Where = 'Nút Thương hội cạnh Nhân vật · Nút Giá bán cạnh Dọn túi · Vào Thành'; Summary = 'Xem tuyến buôn kèm cảnh báo bản đồ chưa mở/chưa vượt biển, tra chi tiết từng tiệm, tìm đồ toàn bản đồ và xem giá bán đồ trong túi.' },
  @{ Folder = 'tong_mon_tong_quan'; Slug = 'tong-mon-tong-quan'; Group = 'support'; Rules = $false; Where = 'Nút Tông môn trên thanh chính · Nút Lôi Đài trên thanh Kinh mạch · Vào Tông môn'; Summary = 'Theo dõi môn hạ, oán khí, vây sơn và đấu thử Lôi Đài 1 / 5 / 10 trận không mất khí huyết hay thời gian.' },
  @{ Folder = 'cap_nhat_mod_hang_loat'; Slug = 'cap-nhat-mod-hang-loat'; Group = 'support'; Rules = $false; Where = 'Thanh cập nhật hàng loạt trong Cấu hình -> Mods'; Summary = 'Kiểm tất cả, Cập nhật tất cả và Tự động cập nhật (Bật/Tắt) cho mọi mod cài từ link (cả bộ mod này lẫn mod ngoài như Họa Đồ Giám, Trợ Lý Mèo...), kèm gán link cho mod cài từ tệp.' }
)

function Read-YamlField($lines, $key) {
  foreach ($ln in $lines) {
    if ($ln -match "^\s*$key\s*:\s*(.+)$") {
      return $Matches[1].Trim().Trim('"').Trim("'")
    }
  }
  return ''
}

# Dọn các file .zip cũ
Get-ChildItem -Path $distDir -Filter '*.zip' -ErrorAction SilentlyContinue | Remove-Item -Force
Get-ChildItem -Path $gameBackupZips -Filter '*.zip' -ErrorAction SilentlyContinue | Remove-Item -Force
Get-ChildItem -Path $latestDir -Filter '*.zip' -ErrorAction SilentlyContinue | Remove-Item -Force

$manifestItems = @()
$order = 1

# Dọn 12 thư mục mod lẻ cũ khỏi %APPDATA%\Myriad Fates\mods để màn hình Mods của app desktop chỉ hiện 2 mod hợp nhất (tránh chạy trùng 2 lần!)
foreach ($m in $mods) {
  if ($m.Group -ne 'flagship') {
    $legacyDst = Join-Path $gameModsDir $m.Folder
    if (Test-Path $legacyDst) {
      Remove-Item -Recurse -Force $legacyDst
      Write-Host "Cleaned legacy   -> $legacyDst"
    }
  }
}

foreach ($m in $mods) {
  $src = Join-Path $modsSrc $m.Folder
  if (-not (Test-Path $src)) { continue }
  $yamlLines = Get-Content -Encoding UTF8 (Join-Path $src 'mod.yaml')
  $id = Read-YamlField $yamlLines 'id'
  $name = Read-YamlField $yamlLines 'name'
  $ver = Read-YamlField $yamlLines 'version'
  $gameVer = Read-YamlField $yamlLines 'game_version'

  $dst = Join-Path $gameModsDir $m.Folder
  $verZipName = "$($m.Slug)-$ver.zip"
  $fixedZipName = "$($m.Slug).zip"
  $zip = Join-Path $distDir $verZipName
  $bakZip = Join-Path $gameBackupZips $verZipName
  $pubZip = Join-Path $latestDir $fixedZipName

  if ($m.Group -eq 'flagship') {
    New-Item -ItemType Directory -Force -Path $dst | Out-Null
    & robocopy $src $dst /MIR /NFL /NDL /NJH /NJS /NC /NS /NP | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "robocopy failed for $dst (exit $LASTEXITCODE)" }
    $global:LASTEXITCODE = 0
    Write-Host "Installed folder -> $dst"
  }

  Compress-Archive -Path $src -DestinationPath $zip -CompressionLevel Optimal
  Copy-Item -Force $zip $bakZip
  Copy-Item -Force $zip $pubZip
  $sizeBytes = (Get-Item $pubZip).Length
  Write-Host "Packed + Pages   -> $pubZip ($ver, $sizeBytes bytes)"

  $manifestItems += [ordered]@{
    order = $order
    id = $id
    slug = $m.Slug
    name = $name
    version = $ver
    gameVersion = $gameVer
    group = $m.Group
    affectsRules = $m.Rules
    zip = "latest/$fixedZipName"
    size = $sizeBytes
    where = $m.Where
    summary = $m.Summary
  }
  $order++
}

$manifest = [ordered]@{
  title = 'Bộ Mod Vạn Kiếp Tu Tiên'
  gameVersion = '0.3.7b'
  updatedAt = (Get-Date).ToString('yyyy-MM-dd HH:mm')
  mods = $manifestItems
}

$jsonText = $manifest | ConvertTo-Json -Depth 5
[System.IO.File]::WriteAllText((Join-Path $docsDir 'manifest.json'), $jsonText, (New-Object System.Text.UTF8Encoding($false)))
Write-Host "Wrote manifest   -> $(Join-Path $docsDir 'manifest.json')"
