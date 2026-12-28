// Bộ Xử Lý Xung Đột, Dark Mode Thông Minh (bảo vệ màu bản đồ Sơn Hà Đồ),
// Vá QCBH (giữ nền UI/UX đẹp + sửa khung avatar nhân vật + bỏ blur gây lag),
// Dọn Đồng Tu (tắt đổi bản đồ VN + gom trợ lý) & Ổn định Độc Hành (giữ Sáng Tạo Công Pháp)!

export const KEY_QLTH_PREFS = 'mod:quan_ly_tich_hop_mod:prefs';

export const DEFAULT_QLTH_PREFS = Object.freeze({
  darkTheme: 'off', // 'off' | 'da_sac_muc' | 'huyen_ngoc' | 'dracula'
  mapMode: 'son_ha_original', // 'son_ha_original' | 'soft_dim' | 'night_tint'
  fixQcbhAvatar: true,
  disableQcbhBlur: true,
  blockQcbhPortraits: true,
  blockDongTuVnMap: true,
  hideDuplicateAssistants: true,
  stabilizeDocHanh: true,
  enablePrestigeBadges: true,
  animatePrestigeBadges: true,
});

export function loadQlthPrefs() {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_QLTH_PREFS };
    const raw = JSON.parse(localStorage.getItem(KEY_QLTH_PREFS) || 'null');
    return raw && typeof raw === 'object' ? { ...DEFAULT_QLTH_PREFS, ...raw } : { ...DEFAULT_QLTH_PREFS };
  } catch {
    return { ...DEFAULT_QLTH_PREFS };
  }
}

export function saveQlthPrefs(patch) {
  const next = { ...loadQlthPrefs(), ...(patch || {}) };
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY_QLTH_PREFS, JSON.stringify(next));
  } catch {}
  return next;
}

const KEY_QLTH_OPTS_SNAP = 'mod:quan_ly_tich_hop_mod:opts_snap';

export function syncQlthPrefsFromModOptions(modOptions) {
  if (!modOptions || typeof modOptions !== 'object') return loadQlthPrefs();
  const mapped = {};
  const MAP = [
    ['dark_theme', 'darkTheme', 'string'],
    ['map_mode', 'mapMode', 'string'],
    ['enable_prestige_badges', 'enablePrestigeBadges', 'boolean'],
    ['animate_prestige_badges', 'animatePrestigeBadges', 'boolean'],
    ['fix_qcbh_avatar', 'fixQcbhAvatar', 'boolean'],
    ['disable_qcbh_blur', 'disableQcbhBlur', 'boolean'],
    ['block_dong_tu_vn_map', 'blockDongTuVnMap', 'boolean'],
    ['hide_duplicate_assistants', 'hideDuplicateAssistants', 'boolean'],
    ['stabilize_doc_hanh', 'stabilizeDocHanh', 'boolean'],
  ];
  let hasAny = false;
  for (const [ok, pk, tp] of MAP) {
    if (typeof modOptions[ok] === tp) {
      mapped[pk] = modOptions[ok];
      hasAny = true;
    }
  }
  if (!hasAny) return loadQlthPrefs();
  const snap = JSON.stringify(mapped);
  try {
    if (typeof localStorage !== 'undefined') {
      const prev = localStorage.getItem(KEY_QLTH_OPTS_SNAP);
      if (prev !== snap) {
        localStorage.setItem(KEY_QLTH_OPTS_SNAP, snap);
        return saveQlthPrefs(mapped);
      }
    }
  } catch {}
  return loadQlthPrefs();
}

/**
 * Kiểm tra thứ tự nạp mod thực tế theo quy tắc `0.3.5n` ("Mod nạp sau thắng" -> ưu tiên cao hơn nằm DƯỚI):
 * - Chân dung: Quỷ Cốc Dị Dung (trên) -> Vạn Kiếp Họa Đồ Giám (giữa) -> Chân Dung NPC Ngẫu Nhiên (dưới)
 * - Bản đồ / Tích hợp: Sơn Hà Đồ -> Đồng Tu -> Trợ Lý Mèo -> Độc Hành -> Hồng Trần Tiên -> Thiên Đạo Đại Tu -> Quản Lý & Tích Hợp Mod (cuối cùng!)
 */
export function auditModLoadOrder(installedMods = []) {
  const idxOf = (re) => installedMods.findIndex((m) => re.test(`${m?.id || ''} ${m?.name || ''}`));
  const issues = [];

  const iQcbh = idxOf(/guigu|quy.?coc|chan.?dung.?tao.?hinh/i);
  const iHdg = idxOf(/hoa.?do.?giam/i);
  const iNpc = idxOf(/chan.?dung.?npc/i);
  const iDongTu = idxOf(/dong.?tu|nam.?viet/i);
  const iSonHa = idxOf(/son.?ha.?do/i);
  const iHrt = idxOf(/hong.?tran.?tien/i);
  const iDaiTu = idxOf(/thien.?dao.?dai.?tu/i);
  const iQlth = idxOf(/quan.?ly.?tich.?hop/i);

  if (iQcbh >= 0 && iHdg >= 0 && iQcbh > iHdg) {
    issues.push('Quỷ Cốc Dị Dung đang nằm DƯỚI Vạn Kiếp Họa Đồ Giám -> hãy kéo QCBH lên TRÊN để Họa Đồ Giám đè thắng.');
  }
  if (iQcbh >= 0 && iNpc >= 0 && iQcbh > iNpc) {
    issues.push('Quỷ Cốc Dị Dung đang nằm DƯỚI Chân Dung NPC -> hãy kéo QCBH lên TRÊN để Chân Dung NPC đè thắng.');
  }
  if (iHdg >= 0 && iNpc >= 0 && iHdg > iNpc) {
    issues.push('Vạn Kiếp Họa Đồ Giám đang nằm DƯỚI Chân Dung NPC -> hãy xếp Họa Đồ Giám ở TRÊN Chân Dung NPC để Chân Dung NPC ưu tiên cao nhất.');
  }
  if (iSonHa >= 0 && iDongTu >= 0 && iSonHa < iDongTu) {
    issues.push('Sơn Hà Đồ đang nằm TRÊN Đồng Tu -> hãy đưa Sơn Hà Đồ xuống DƯỚI Đồng Tu (nạp sau thắng) để không bị Đồng Tu đè bản đồ.');
  }
  if (iQlth >= 0 && iQlth !== installedMods.length - 1) {
    issues.push('Quản Lý & Tích Hợp Mod cần đặt ở DƯỚI CÙNG danh sách để nạp cuối cùng và vá xung đột cho tất cả mod phía trên.');
  }

  // Cảnh báo nếu còn sót mod lẻ cũ của Shi đang bật song song với Thiên Đạo Đại Tu / Quản Lý & Tích Hợp Mod
  const LEGACY_IN_DAITU = new Set([
    'so_thuong_hoi', 'kinh_mach_sach_luoc', 'van_kiep_cam_nang', 'thien_co_lua_chon',
    'thien_dao_chinh_sua', 'tao_hoa_thien_sinh', 'tong_mon_tong_quan', 'gia_toc_bien_nien',
    'khac_an_linh_van', 'thien_dao_bien_so', 'cap_nhat_mod_hang_loat',
  ]);
  if (iDaiTu >= 0 || iQlth >= 0) {
    const dupes = installedMods.filter((m) => m && LEGACY_IN_DAITU.has(String(m.id || '')));
    if (dupes.length) {
      issues.push(`Đang có ${dupes.length} mod lẻ cũ đã gộp vào Thiên Đạo Đại Tu (${dupes.map((d) => d.name || d.id).join(', ')}) -> nên gỡ các mod lẻ cũ để tránh chạy trùng 2 lần.`);
    }
  }

  const recommendedOrder = [
    '1. Quỷ Cốc Dị Dung · Guigu Visuals (chỉ lấy nền UI/UX, xếp trên để bị đè chân dung)',
    '2. Vạn Kiếp Họa Đồ Giám (ưu tiên ảnh #2, đè QCBH)',
    '3. Chân Dung NPC Ngẫu Nhiên (ưu tiên ảnh #1, đè cả QCBH & Họa Đồ Giám)',
    '4. Đồng Tu · Nam Việt (nằm trên Sơn Hà Đồ để Sơn Hà Đồ thắng bản đồ)',
    '5. Sơn Hà Đồ (nạp sau Đồng Tu để giữ bản đồ chuẩn đẹp)',
    '6. Trợ Lý Mèo · Cat Assistant',
    '7. Độc Hành (giữ Sáng Tạo Công Pháp)',
    '8. Hồng Trần Tiên (mở rộng cảnh giới Tiên Giới)',
    '9. Thiên Đạo Đại Tu (toàn bộ bộ mod của Shi, tự thích ứng cảnh giới Hồng Trần Tiên)',
    '10. Quản Lý & Tích Hợp Mod (LUÔN NẰM DƯỚI CÙNG — vá xung đột, Dark Mode, huy hiệu, cập nhật & backup)',
  ];

  return {
    ok: issues.length === 0,
    issues,
    recommendedOrder,
    detected: { iQcbh, iHdg, iNpc, iDongTu, iSonHa, iHrt, iDaiTu, iQlth },
  };
}

/**
 * Sinh CSS Dark Mode thông minh: phủ đồng nhất game gốc + Thiên Đạo Đại Tu + mod ngoài,
 * đồng thời KHÓA & BẢO VỆ `#map > canvas` của Sơn Hà Đồ khỏi bộ lọc `#da-sac-map` phá màu của Đồng Tu!
 */
export function buildSmartDarkCss({ theme = 'off', mapMode = 'son_ha_original' } = {}) {
  const mapFilterCss = mapMode === 'son_ha_original'
    ? '#map > canvas { filter: none !important; }'
    : mapMode === 'soft_dim'
      ? '#map > canvas { filter: brightness(0.88) contrast(1.03) !important; }'
      : '#map > canvas { filter: brightness(0.76) saturate(0.92) contrast(1.06) !important; }';

  if (theme === 'off') {
    // Vẫn bảo vệ Sơn Hà Đồ khỏi da-sac-map nếu bật chế độ giữ màu gốc!
    return mapMode === 'son_ha_original' ? mapFilterCss : '';
  }

  const isJade = theme === 'huyen_ngoc';
  const isDracula = theme === 'dracula';

  const paper = isDracula ? '#282a36' : isJade ? '#121c1d' : '#16181f';
  const surface = isDracula ? '#313444' : isJade ? '#192628' : '#1e212b';
  const surfaceHover = isDracula ? '#44475a' : isJade ? '#223538' : '#282c3a';
  const hud = isDracula ? 'rgba(40, 42, 54, 0.96)' : isJade ? 'rgba(18, 28, 29, 0.95)' : 'rgba(22, 24, 31, 0.95)';
  const ink = isDracula ? '#f8f8f2' : '#ebe5d5';
  const inkRgb = isDracula ? '248, 248, 242' : '235, 229, 213';
  const inkSoft = isDracula ? '#b4bfd9' : '#b8b2a2';
  const line = isDracula ? 'rgba(189, 147, 249, 0.32)' : 'rgba(235, 229, 213, 0.24)';
  const lineInner = isDracula ? 'rgba(248, 248, 242, 0.14)' : 'rgba(235, 229, 213, 0.14)';
  const accent = isDracula ? '#bd93f9' : isJade ? '#2dd4bf' : '#e07a5f';
  const primaryBg = isDracula ? '#6d28d9' : isJade ? '#0f766e' : '#9b2c2c';
  const primaryBorder = isDracula ? '#bd93f9' : accent;

  // Bảng màu phẩm cấp độ tương phản cao (>= 6.5:1 trên nền tối) để đồ quý / phẩm đặc biệt nổi bật rực rỡ thay vì bị chìm!
  const p1 = isDracula ? '#e2e8f0' : '#e5e0d5';
  const p2 = isDracula ? '#50fa7b' : '#6ee7b7'; // Hoàng phẩm
  const p3 = isDracula ? '#8be9fd' : '#7dd3fc'; // Huyền phẩm
  const p4 = isDracula ? '#bd93f9' : '#d8b4fe'; // Địa phẩm
  const p5 = isDracula ? '#ffb86c' : '#fbbf24'; // Thiên phẩm
  const p6 = isDracula ? '#ff79c6' : '#f9a8d4'; // Tiên phẩm
  const p7 = isDracula ? '#ff6e6e' : '#fb7185'; // Thần phẩm
  const p8 = isDracula ? '#f1fa8c' : '#fef08a'; // Nghịch Thiên
  const greenPos = isDracula ? '#50fa7b' : '#6ee7b7';
  const cyanOpen = isDracula ? '#8be9fd' : '#5eead4';
  const warnCol = isDracula ? '#ffb86c' : '#fde68a';
  const errCol = isDracula ? '#ff6e6e' : '#fca5a5';

  return `
:root, body, .hud-khung, .ui-modal, .bnv, .ui-trade {
  --giay: ${paper} !important;
  --ui-paper: ${paper} !important;
  --ui-surface: ${surface} !important;
  --nen-hud: ${hud} !important;
  --muc: ${ink} !important;
  --ui-ink: ${ink} !important;
  --ui-ink-rgb: ${inkRgb} !important;
  --muc-nhat: ${inkSoft} !important;
  --ui-ink-soft: ${inkSoft} !important;
  --vien-muc: ${line} !important;
  --vien-hud: ${line} !important;
  --ui-line: ${line} !important;
  --ui-line-inner: ${lineInner} !important;
  --chu-do: ${accent} !important;
  --ui-accent: ${accent} !important;
  --ui-jade: ${greenPos} !important;
  --ngoc-luc: ${greenPos} !important;
  --pham-1: ${p1} !important;
  --pham-2: ${p2} !important;
  --pham-3: ${p3} !important;
  --pham-4: ${p4} !important;
  --pham-5: ${p5} !important;
  --pham-6: ${p6} !important;
  --pham-7: ${p7} !important;
  --pham-8: ${p8} !important;
}
.hud-khung, .ui-modal, .ui-modal.mod-kit-modal, .bnv, .ui-trade, .ui-trade-detail, .ui-hover-tip,
.sth-card, .kmsl-card, .tddt-card, .qlth-card {
  background-color: ${paper} !important;
  color: ${ink} !important;
  border-color: ${line} !important;
}
.ui-modal-header.co-tranh {
  background-color: ${paper} !important;
  background-blend-mode: multiply !important;
  border-bottom-color: ${line} !important;
}
.ui-modal-header.co-tranh::before,
.ui-modal-header.co-tranh::after {
  opacity: 0.22 !important;
}
.sth-entry, .kmsl-loadout-item, .kmsl-skill-card, .kmsl-filter-bar, .tddt-box, .tddt-shop-top-bar {
  background-color: ${surface} !important;
  color: ${ink} !important;
  border-color: ${lineInner} !important;
}
.btn-act, .nut-phu, button[aria-label="Đóng"], .ui-modal-close, .ui-modal-dau button, .ui-modal-head button, .bnv-dau button, .bnv-tab, .bnv-tui-loc button, .bnv-loc button, .ui-chon, .ui-select, .ui-select-nut, .qlth-upd-btn, .kmsl-goal-btn, .kmsl-opt-btn, .kmsl-tag-btn, .sth-qbtn, .sth-shop-chip, .tddt-shop-btn, .tddt-qty-btn, .bo-dem button, select, input[type="text"], input[type="number"] {
  background: ${surface} !important;
  background-image: none !important;
  color: ${ink} !important;
  border-color: ${line} !important;
}
.btn-act:hover:not(:disabled), .sth-qbtn:hover:not(:disabled), .tddt-shop-btn:hover:not(:disabled), .tddt-qty-btn:hover:not(:disabled), .bo-dem button:hover:not(:disabled) {
  background: ${surfaceHover} !important;
  background-image: none !important;
  border-color: ${accent} !important;
  color: ${ink} !important;
}
.hud-khung button:not(.btn-primary):not(.nut-chinh):not(.km-o):not(.bnv-o):not([data-tui]):not(.qlth-upd-sw-wrap):not(.ui-tab):not(.is-on),
.ui-modal button:not(.btn-primary):not(.nut-chinh):not(.qlth-upd-sw-wrap):not(.ui-tab):not(.is-on) {
  background: ${surface} !important;
  background-image: none !important;
  color: ${ink} !important;
  border-color: ${line} !important;
}
.ui-modal .ui-tab, .bnv .ui-tab {
  color: ${inkSoft} !important;
}
.ui-modal .ui-tab.chon, .ui-modal .ui-tab[aria-selected="true"], .bnv .ui-tab.chon {
  color: ${accent} !important;
}
.btn-primary, .nut-chinh, .btn-act.btn-primary, .qlth-upd-btn.is-primary, .kmsl-goal-btn.is-on, .sth-qbtn.is-on, .sth-shop-chip.is-on, .tddt-city-shop-btn.is-on {
  background: ${primaryBg} !important;
  background-image: none !important;
  color: #ffffff !important;
  border-color: ${primaryBorder} !important;
}
.linh-thach b, .ui-shop-facts .linh-thach b {
  color: ${greenPos} !important;
}
.nut-phu, .hud-khung .nut-phu, .ui-modal .nut-phu {
  background: ${surface} !important;
  background-image: none !important;
  color: ${ink} !important;
  border-color: ${line} !important;
}

/* Nâng độ tương phản & phát sáng cho toàn bộ màu phẩm chất vật phẩm (Hoàng -> Thần -> Nghịch Thiên -> Thánh/Chí/Đạo Bảo) trên nền tối */
:is(.bnv-pham, .ten-vat, .bm-pham, .pham-2).pham-2 { color: ${p2} !important; }
:is(.bnv-pham, .ten-vat, .bm-pham, .pham-3).pham-3 { color: ${p3} !important; }
:is(.bnv-pham, .ten-vat, .bm-pham, .pham-4).pham-4 { color: ${p4} !important; }
:is(.bnv-pham, .ten-vat, .bm-pham, .pham-5).pham-5 { color: ${p5} !important; }
:is(.bnv-pham, .ten-vat, .bm-pham, .pham-6).pham-6 { color: ${p6} !important; }
:is(.bnv-pham, .ten-vat, .bm-pham, .pham-7).pham-7 { color: ${p7} !important; }
:is(.bnv-pham, .ten-vat, .bm-pham, .pham-8).pham-8 {
  color: ${p8} !important;
  background-image: linear-gradient(100deg, ${p3} 0%, ${p8} 28%, ${p6} 54%, ${p4} 78%, ${p2} 100%) !important;
  -webkit-background-clip: text !important;
  background-clip: text !important;
  -webkit-text-fill-color: transparent !important;
  filter: drop-shadow(0 0 2px rgba(189, 147, 249, 0.45));
}
:is(.bnv-o, .bnv-tt-anh, [data-ui="item_tile"]):is(.pham-2, .pham-3, .pham-4, .pham-5, .pham-6, .pham-7, .pham-8) {
  background-color: color-mix(in srgb, var(--pc, ${p4}) 18%, ${surface}) !important;
  border-color: color-mix(in srgb, var(--pc, ${p4}) 82%, #ffffff) !important;
  box-shadow: inset 0 0 10px color-mix(in srgb, var(--pc, ${p4}) 24%, transparent), 0 0 6px color-mix(in srgb, var(--pc, ${p4}) 38%, transparent) !important;
}
:is(.bnv-o, .bnv-tt-anh, [data-ui="item_tile"]).pham-8 {
  border-color: ${p8} !important;
  box-shadow: 0 0 8px rgba(139, 233, 253, 0.55), 0 0 14px rgba(189, 147, 249, 0.45) !important;
}
.km-manh:is(.pham-2, .pham-3, .pham-4, .pham-5, .pham-6, .pham-7, .pham-8) {
  border-color: color-mix(in srgb, var(--pc, ${p4}) 78%, #ffffff) !important;
}

/* Nâng tương phản cho màu tiền tệ, mũi tên thương hội, nhãn trạng thái & chữ phụ trên nền tối */
.sth-tip-row.is-up { color: ${greenPos} !important; }
.sth-tip-row.is-open { color: ${cyanOpen} !important; }
.sth-tip-row.is-tribe { color: ${p4} !important; }
.sth-tip-row.is-down { color: ${errCol} !important; }
.sth-tip-row.is-gold { color: ${warnCol} !important; }
.sth-tip-row.is-blue { color: ${p3} !important; }
.sth-tip-row.is-muted, .sth-qlabel, .tddt-shop-sep { color: ${inkSoft} !important; }
.sth-tip-tag {
  background-color: rgba(255, 184, 108, 0.2) !important;
  color: ${warnCol} !important;
}
.sth-badge.is-funds {
  background-color: rgba(80, 250, 123, 0.16) !important;
  border-color: rgba(80, 250, 123, 0.45) !important;
  color: ${greenPos} !important;
}
.sth-badge.is-funds-low {
  background-color: rgba(255, 184, 108, 0.18) !important;
  border-color: rgba(255, 184, 108, 0.45) !important;
  color: ${warnCol} !important;
}
.sth-travel-time.is-med { color: ${warnCol} !important; }
.sth-travel-time.is-long { color: ${p6} !important; }
.tddt-inshop-market-btn {
  border-color: ${accent} !important;
  color: ${accent} !important;
}
.tddt-pill.is-ok {
  background-color: rgba(80, 250, 123, 0.18) !important;
  border-color: rgba(80, 250, 123, 0.5) !important;
  color: ${greenPos} !important;
}
.tddt-pill.is-warn {
  background-color: rgba(255, 184, 108, 0.18) !important;
  border-color: rgba(255, 184, 108, 0.52) !important;
  color: ${warnCol} !important;
}
.tddt-pill.is-seal {
  background-color: rgba(189, 147, 249, 0.22) !important;
  border-color: rgba(189, 147, 249, 0.6) !important;
  color: ${p4} !important;
}
.qlth-ok-line { color: ${greenPos} !important; }
.qlth-warn-line { color: ${errCol} !important; }
${mapFilterCss}
`.trim();
}

/**
 * Sinh CSS vá tương thích không xâm lấn cho QCBH (giữ nền đẹp, sửa avatar bị lỗi/căn giữa, tắt blur nặng),
 * Đồng Tu (ẩn nút trợ lý trùng lặp) và Độc Hành (khóa z-index không đè hộp thoại).
 */
export function buildCompatCss({
  fixQcbhAvatar = true,
  disableQcbhBlur = true,
  hideDuplicateAssistants = true,
  stabilizeDocHanh = true,
} = {}) {
  const parts = [];

  if (disableQcbhBlur) {
    parts.push(`
.cdm-moi {
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  background: rgba(10, 13, 14, 0.72) !important;
}`);
  }

  if (fixQcbhAvatar) {
    // Khi chân dung QCBH bị ẩn hoặc hỏng trên màn Nhân vật, canh giữa gọn phần thông tin và ẩn hộp rỗng lệch khung
    parts.push(`
.cdm-moi .cd-khung-anh:empty,
.cdm-moi .cd-chan-dung:empty,
.cdm-moi img[src=""],
.cdm-moi img:not([src]) {
  display: none !important;
}
.cdm-moi .bnv-trai-dau {
  display: flex !important;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 4px;
}
.cdm-moi .bnv-trai .qlth-badge-stack {
  justify-content: center;
}`);
  }

  if (hideDuplicateAssistants) {
    // Ẩn các nút trợ lý trùng lặp rải rác ngoài HUD (vẫn giữ nút quản lý mod & tính năng lõi của Đồng Tu / Độc Hành)
    parts.push(`
.dt-la-ban-fab,
.hb-fab-dup {
  display: none !important;
}`);
  }

  if (stabilizeDocHanh) {
    parts.push(`
#td-dh-toast {
  z-index: 98 !important;
  pointer-events: none !important;
}
#td-dh-ngoc-gian {
  z-index: 92 !important;
}`);
  }

  return parts.join('\n').trim();
}
