// Bộ Xử Lý Xung Đột, Dark Mode Thông Minh (bảo vệ màu bản đồ Sơn Hà Đồ),
// Vá QCBH (giữ nền UI/UX đẹp + sửa khung avatar nhân vật + bỏ blur gây lag),
// Dọn Đồng Tu (tắt đổi bản đồ VN + gom trợ lý) & Ổn định Độc Hành (giữ Sáng Tạo Công Pháp)!

export const KEY_QLTH_PREFS = 'mod:quan_ly_tich_hop_mod:prefs';

export const DEFAULT_QLTH_PREFS = Object.freeze({
  darkTheme: 'off', // 'off' | 'da_sac_muc' | 'huyen_ngoc'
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
  const paper = isJade ? '#121c1d' : '#16181f';
  const surface = isJade ? '#192628' : '#1e212b';
  const hud = isJade ? 'rgba(18, 28, 29, 0.95)' : 'rgba(22, 24, 31, 0.95)';
  const ink = '#ebe5d5';
  const inkSoft = '#b5ae9d';
  const line = 'rgba(235, 229, 213, 0.22)';
  const lineInner = 'rgba(235, 229, 213, 0.13)';
  const accent = isJade ? '#2dd4bf' : '#e07a5f';

  return `
:root, body, .hud-khung, .ui-modal, .bnv, .ui-trade {
  --giay: ${paper} !important;
  --ui-paper: ${paper} !important;
  --ui-surface: ${surface} !important;
  --nen-hud: ${hud} !important;
  --muc: ${ink} !important;
  --ui-ink: ${ink} !important;
  --ui-ink-rgb: 235, 229, 213 !important;
  --muc-nhat: ${inkSoft} !important;
  --ui-ink-soft: ${inkSoft} !important;
  --vien-muc: ${line} !important;
  --ui-line: ${line} !important;
  --ui-line-inner: ${lineInner} !important;
  --chu-do: ${accent} !important;
  --ui-accent: ${accent} !important;
}
.hud-khung, .ui-modal, .ui-modal.mod-kit-modal, .bnv, .ui-trade, .ui-trade-detail,
.sth-card, .kmsl-card, .tddt-card, .qlth-card {
  background-color: ${paper} !important;
  color: ${ink} !important;
  border-color: ${line} !important;
}
.sth-entry, .kmsl-loadout-item, .kmsl-skill-card, .kmsl-filter-bar, .tddt-box {
  background-color: ${surface} !important;
  color: ${ink} !important;
  border-color: ${lineInner} !important;
}
.btn-act, .nut-phu, button[aria-label="Đóng"], .ui-modal-close, .ui-modal-dau button, .ui-modal-head button, .bnv-dau button, .bnv-tab, .bnv-tui-loc button, .bnv-loc button, .ui-chon, .ui-select, .ui-select-nut, .qlth-upd-btn, .kmsl-goal-btn, .kmsl-opt-btn, .kmsl-tag-btn, .sth-qbtn, .sth-shop-chip, select, input[type="text"], input[type="number"] {
  background-color: ${surface} !important;
  color: ${ink} !important;
  border-color: ${line} !important;
}
.hud-khung button:not(.btn-primary):not(.nut-chinh):not(.km-o):not(.bnv-o):not([data-tui]):not(.qlth-upd-sw-wrap):not(.ui-tab),
.ui-modal button:not(.btn-primary):not(.nut-chinh):not(.qlth-upd-sw-wrap):not(.ui-tab) {
  background-color: ${surface} !important;
  color: ${ink} !important;
  border-color: ${line} !important;
}
.ui-modal .ui-tab, .bnv .ui-tab {
  color: ${inkSoft} !important;
}
.ui-modal .ui-tab.chon, .ui-modal .ui-tab[aria-selected="true"], .bnv .ui-tab.chon {
  color: ${accent} !important;
}
.btn-primary, .nut-chinh, .qlth-upd-btn.is-primary, .kmsl-goal-btn.is-on, .sth-shop-chip.is-on {
  background-color: ${isJade ? '#0f766e' : '#9b2c2c'} !important;
  color: #fffdf7 !important;
  border-color: ${accent} !important;
}
.tddt-pill.is-ok {
  background-color: rgba(16, 185, 129, 0.2) !important;
  border-color: rgba(110, 231, 183, 0.55) !important;
  color: #6ee7b7 !important;
}
.tddt-pill.is-warn {
  background-color: rgba(245, 158, 11, 0.2) !important;
  border-color: rgba(252, 211, 77, 0.55) !important;
  color: #fde68a !important;
}
.tddt-pill.is-seal {
  background-color: rgba(167, 139, 250, 0.22) !important;
  border-color: rgba(196, 181, 253, 0.6) !important;
  color: #ddd6fe !important;
}
.qlth-ok-line { color: #6ee7b7 !important; }
.qlth-warn-line { color: #fca5a5 !important; }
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
