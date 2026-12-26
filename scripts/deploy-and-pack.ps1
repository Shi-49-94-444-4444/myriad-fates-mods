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
  @{ Folder = 'thai_hu_dang_tien'; Slug = 'thai-hu-dang-tien'; Group = 'rules'; Rules = $true; Where = 'Khung hiểm địa / Động phủ · Đầu trận chiến · Bảng Mod'; Summary = 'Thêm 3 cảnh giới sau Hóa Thần (Luyện Hư, Hợp Thể, Đại Thừa) có cơ chế riêng, 3 bậc đồ mới có ánh sắc lưu quang (Thánh phẩm kim sắc, Chí Bảo xích sắc, Đạo Bảo vô sắc), 29 vật phẩm, 3 bộ trang bị, 8 yêu thú và mật cảnh Thái Hư Cổ Chiến Trường.' },
  @{ Folder = 'khac_an_linh_van'; Slug = 'khac-an-linh-van'; Group = 'rules'; Rules = $true; Where = 'Viền ô túi đồ · Thẻ chi tiết vật phẩm · Bảng Mod'; Summary = 'Công pháp và pháp khí mới nhận có cơ hội kèm thêm 1 trong 12 dòng Linh Vận (Linh Ấn, Đạo Vận, Thái Cổ Ấn), đổi màu viền ô và tăng chỉ số bị động.' },
  @{ Folder = 'thien_dao_bien_so'; Slug = 'thien-dao-bien-so'; Group = 'rules'; Rules = $true; Where = 'Ô Thiên thời trên góc HUD · Bảng Mod'; Summary = 'Bật vòng xoay Chu kỳ Linh Khí (Phục Tô, Bình Hòa, Mạt Pháp) và chế độ Nhất Kiếp Thành Tiên cho nhịp chơi nhanh hơn.' },
  @{ Folder = 'tao_hoa_thien_sinh'; Slug = 'tao-hoa-thien-sinh'; Group = 'rules'; Rules = $true; Where = 'Nút Định Thiên Sinh ngay màn Khởi đầu & Bến Vong Xuyên'; Summary = 'Chọn trước Linh căn, 20 Thể chất, 16 Huyết mạch Yêu tộc (hỗ trợ Đa Thể Chất), Xuất thân, Gia phả, Nghề và Hành trang trước khi mở kiếp mới.' },
  @{ Folder = 'thien_dao_chinh_sua'; Slug = 'thien-dao-chinh-sua'; Group = 'rules'; Rules = $true; Where = 'Nút Chỉnh nhanh trên màn Nhân vật · 4 nút nhanh trên thẻ NPC · Bảng Mod'; Summary = 'Tùy chỉnh trực tiếp trong kiếp: tốc độ đi đường, sức chứa túi/kho (tự khóa mức thấp để không mất đồ), đồ rơi, cảnh giới, bảo khố, nghề, dị hỏa, ngự linh và dịch chuyển.' },
  @{ Folder = 'van_kiep_cam_nang'; Slug = 'van-kiep-cam-nang'; Group = 'support'; Rules = $false; Where = 'Nút Tính % trên màn Luyện chế & Đột phá · Khối Chỉ số · Dị hỏa / Ngự linh'; Summary = '24 bài hướng dẫn ngoại tuyến, gợi ý lộ trình theo nhân vật và máy tính % trực tiếp cho Đột phá, 4 nghề Luyện chế (Đan, Phù, Bảo, Trận), Dị hỏa và Ngự linh.' },
  @{ Folder = 'thien_co_lua_chon'; Slug = 'thien-co-lua-chon'; Group = 'support'; Rules = $false; Where = 'Ngay dưới từng lựa chọn sự kiện (có đường ngăn cách rõ ràng)'; Summary = 'Phân màu rủi ro, rê chuột xem giải thích chỉ số, vật phẩm, thương thế hoặc đối thủ ngay tại chỗ, kèm nút Chi tiết xem đủ các nhánh.' },
  @{ Folder = 'kinh_mach_sach_luoc'; Slug = 'kinh-mach-sach-luoc'; Group = 'support'; Rules = $false; Where = 'Nút Gợi ý trận & Bộ trận ngay trên thanh công cụ Kinh mạch'; Summary = 'Khóa giữ các mảnh muốn cố định, so sánh trực tiếp hơn-thua theo 4 hướng rồi tự chọn có áp dụng hay không, kèm sổ lưu bộ trận riêng cho từng kiếp.' },
  @{ Folder = 'gia_toc_bien_nien'; Slug = 'gia-toc-bien-nien'; Group = 'support'; Rules = $false; Where = 'Nút Gia tộc & Sử ký trên màn Nhân mạch · Thẻ NPC người thân · Dock HUD'; Summary = 'Theo dõi tuổi thọ và thương thế của cha mẹ, đạo lữ, con cái và tự chép Biên Niên Sử xuất ra file Cổ Thư (.html) hoặc (.md).' },
  @{ Folder = 'so_thuong_hoi'; Slug = 'so-thuong-hoi'; Group = 'support'; Rules = $false; Where = 'Nút Giá bán cạnh đầu Túi đồ · Khung Vào Thành · Thẻ vật phẩm'; Summary = 'Tìm tuyến buôn đặc sản lời nhất giữa các thành, chỉ rõ thành thu mua đồ trong túi cao nhất và báo vùng đang bão hòa.' },
  @{ Folder = 'tong_mon_tong_quan'; Slug = 'tong-mon-tong-quan'; Group = 'support'; Rules = $false; Where = 'Nút Lôi Đài trên thanh Kinh mạch · Khung Tông Môn · Thẻ NPC đồng môn'; Summary = 'Theo dõi ngân khố, nghị sự, oán khí đệ tử, cảnh báo vây sơn và Lôi Đài đấu thử 1, 5 hoặc 10 trận không mất máu hay thời gian.' }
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
