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
$mods = @(
  @{ Folder = 'thai_hu_dang_tien'; Slug = 'thai-hu-dang-tien'; Group = 'rules'; Rules = $true; Where = 'Nhân vật → Mod → Đăng Tiên · Khung hiểm địa / Động phủ · Đầu trận'; Summary = 'Mở rộng 3 cảnh giới Luyện Hư, Hợp Thể, Đại Thừa với đặc quyền cơ chế riêng, 29 vật phẩm, 3 bộ trang bị, 3 đan phương, 8 yêu thú, 40 ảnh SVG và mật cảnh Thái Hư Cổ Chiến Trường.' },
  @{ Folder = 'khac_an_linh_van'; Slug = 'khac-an-linh-van'; Group = 'rules'; Rules = $true; Where = 'Nhân vật → Mod → Linh Vận · Thẻ đồ & viền ô túi'; Summary = 'Khắc ngẫu nhiên 12 dòng Linh Vận thuộc 3 bậc (Linh Ấn, Đạo Vận, Thái Cổ Ấn) lên công pháp và pháp khí mới nhận.' },
  @{ Folder = 'thien_dao_bien_so'; Slug = 'thien-dao-bien-so'; Group = 'rules'; Rules = $true; Where = 'Ô Thiên thời trên thanh Dock HUD'; Summary = 'Chu kỳ Linh Khí Đại Lục luân phiên Phục Tô, Bình Hòa, Mạt Pháp và chế độ Nhất Kiếp Thành Tiên.' },
  @{ Folder = 'tao_hoa_thien_sinh'; Slug = 'tao-hoa-thien-sinh'; Group = 'rules'; Rules = $true; Where = 'Nút Định Thiên Sinh ngay màn Mở Đầu & Bến Vong Xuyên'; Summary = 'Tùy chỉnh linh căn, 20 thể chất, 16 huyết mạch yêu tộc, đa thể chất, gia phả, nghề và hành trang trước khi khởi đầu kiếp mới.' },
  @{ Folder = 'thien_dao_chinh_sua'; Slug = 'thien-dao-chinh-sua'; Group = 'rules'; Rules = $true; Where = 'Nhân vật → Mod → Thiên Đạo · Thanh chỉnh nhanh trên Thẻ NPC'; Summary = 'Bảng tùy chỉnh nóng 5 thẻ trong kiếp: cước lực, túi/kho có khóa chống mất đồ, rơi đồ 2 trục, cảnh giới, bảo khố, đạo vận và NPC.' },
  @{ Folder = 'van_kiep_cam_nang'; Slug = 'van-kiep-cam-nang'; Group = 'support'; Rules = $false; Where = 'Nhân vật → Mod → Cẩm Nang · Khối Chỉ số · Dị hỏa / Ngự linh'; Summary = '24 bài hướng dẫn ngoại tuyến, lộ trình theo linh căn và thể chất đang chơi, kèm nhắc hớ theo ngữ cảnh.' },
  @{ Folder = 'thien_co_lua_chon'; Slug = 'thien-co-lua-chon'; Group = 'support'; Rules = $false; Where = 'Trực tiếp dưới từng lựa chọn sự kiện'; Summary = 'Phân màu rủi ro, lọc sạch lỗi ô vuông tên đồ, rê chuột xem giải thích chỉ số / vật phẩm / địch và hộp Chi tiết 4 nhánh.' },
  @{ Folder = 'kinh_mach_sach_luoc'; Slug = 'kinh-mach-sach-luoc'; Group = 'support'; Rules = $false; Where = 'Nhân vật → Mod → Kinh Mạch'; Summary = 'Phân tích kinh mạch theo công thức gốc, so sánh hơn thua theo 4 hướng và lưu bộ trận cá nhân (không tự động sửa lưới).' },
  @{ Folder = 'gia_toc_bien_nien'; Slug = 'gia-toc-bien-nien'; Group = 'support'; Rules = $false; Where = 'Nhân vật → Mod → Gia Tộc · Thẻ NPC · Dock HUD'; Summary = 'Theo dõi tuổi thọ và thương thế của người thân, đạo lữ, sư đồ và xuất Biên Niên Sử ra file Cổ Thư (.html) hoặc (.md).' },
  @{ Folder = 'so_thuong_hoi'; Slug = 'so-thuong-hoi'; Group = 'support'; Rules = $false; Where = 'Nhân vật → Mod → Thương Hội · Khung Vào Thành · Tooltip vật phẩm'; Summary = 'Tìm tuyến buôn đặc sản lời nhất giữa Đông–Tây Thổ, gợi ý thành bán đồ trong túi được giá và báo điểm bão hòa.' },
  @{ Folder = 'tong_mon_tong_quan'; Slug = 'tong-mon-tong-quan'; Group = 'support'; Rules = $false; Where = 'Nhân vật → Mod → Lôi Đài · Khung Vào Tông Môn · Thẻ NPC'; Summary = 'Quản lý môn hạ, độ oán khí, vây sơn, nhật ký tông môn và Lôi Đài mô phỏng 1/5/10 trận thử bộ trận không tốn máu hay năm.' }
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

  if (Test-Path $dst) { Remove-Item -Recurse -Force $dst }
  Copy-Item -Recurse -Force $src $dst
  Write-Host "Installed folder -> $dst"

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
  gameVersion = '0.3.5i'
  updatedAt = (Get-Date).ToString('yyyy-MM-dd HH:mm')
  mods = $manifestItems
}

$jsonText = $manifest | ConvertTo-Json -Depth 5
[System.IO.File]::WriteAllText((Join-Path $docsDir 'manifest.json'), $jsonText, (New-Object System.Text.UTF8Encoding($false)))
Write-Host "Wrote manifest   -> $(Join-Path $docsDir 'manifest.json')"
