// Bộ Xử Lý Xung Đột, Dark Mode Thông Minh (bảo vệ màu bản đồ Sơn Hà Đồ),
// Vá QCBH (giữ nền cuộn giấy UI đẹp, ẩn art QCBH, căn lề chuẩn không đè cột nút trái, bỏ blur gây lag),
// Khôi phục Sáng gốc chuẩn 100% màu game gốc (gỡ triệt để bộ lọc & biến RGB của Đồng Tu),
// Dọn Đồng Tu (tắt đổi bản đồ VN + ẩn thanh nổi) & Ổn định Độc Hành (giữ Sáng Tạo Công Pháp)!

export const KEY_QLTH_PREFS = 'mod:quan_ly_tich_hop_mod:prefs';

export const DEFAULT_QLTH_PREFS = Object.freeze({
  darkTheme: 'off', // 'off' (Sáng gốc chuẩn game) | 'da_sac_muc' | 'huyen_ngoc' | 'dracula' | 'keep_external'
  mapMode: 'son_ha_original', // 'son_ha_original' | 'soft_dim' | 'night_tint'
  fixQcbhAvatar: true,
  disableQcbhBlur: true,
  blockQcbhPortraits: true,
  blockDongTuVnMap: true,
  hideDongTuNav: true,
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
    ['block_qcbh_portraits', 'blockQcbhPortraits', 'boolean'],
    ['disable_qcbh_blur', 'disableQcbhBlur', 'boolean'],
    ['block_dong_tu_vn_map', 'blockDongTuVnMap', 'boolean'],
    ['hide_dong_tu_nav', 'hideDongTuNav', 'boolean'],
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
 * - Bản đồ / Tích hợp: Đồng Tu -> Sơn Hà Đồ -> Trợ Lý Mèo -> Độc Hành -> Hồng Trần Tiên -> Thiên Đạo Đại Tu -> Quản Lý & Tích Hợp Mod (cuối cùng!)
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
    '9. Thiên Đạo Đại Tu (toàn bộ bộ mod, tự thích ứng cảnh giới Hồng Trần Tiên)',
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
 * Sinh CSS giao diện sáng/tối chuẩn xác theo biến màu thật của 0.3.5n (`index-Cet1RmJb.css`):
 * - `off` (Sáng gốc): Khôi phục ĐÚNG 100% bảng màu gốc của game (gồm cả biến `--ui-*-rgb` để chặn Đồng Tu trộn màu nâu đục / trong suốt!),
 *   giữ nền hộp thoại giấy ngà đục rõ nét, thẻ tab đang chọn màu đỏ son `#7a1f1a` rõ nét và nút đang chọn nổi bật rõ ràng!
 * - `da_sac_muc` / `huyen_ngoc` / `dracula`: Phủ đồng nhất, tách biệt rõ 4 trạng thái (nghỉ / rê chuột / nhấn xuống / đang chọn),
 *   sửa triệt để thẻ tab `.ui-tabs > button[aria-selected="true"]` và đè gọn viền nút tối của QCBH (`html.qc-ao`)!
 */
export function buildSmartDarkCss({ theme = 'off', mapMode = 'son_ha_original' } = {}) {
  const mapFilterCss = mapMode === 'son_ha_original'
    ? '#map > canvas { filter: none !important; }'
    : mapMode === 'soft_dim'
      ? '#map > canvas { filter: brightness(0.88) contrast(1.03) !important; }'
      : '#map > canvas { filter: brightness(0.76) saturate(0.92) contrast(1.06) !important; }';

  if (theme === 'keep_external') {
    return mapMode === 'son_ha_original' ? mapFilterCss : '';
  }

  if (theme === 'off') {
    // Khôi phục ĐÚNG 100% bảng màu Sáng gốc của game (trích thẳng từ index-Cet1RmJb.css) — gỡ hoàn toàn sắc nâu đục / chữ vàng nhạt do Đồng Tu + QCBH trộn nhau!
    return `
:root, html, body, .hud-khung, .ui-modal, .ui-modal.mod-kit-modal, .bnv, .ui-trade {
  color-scheme: only light !important;
  --ui-paper: #f0e9d6 !important;
  --ui-paper-rgb: 240, 233, 214 !important;
  --ui-surface: #fbf7ec !important;
  --ui-surface-rgb: 255, 251, 240 !important;
  --ui-ink: #2b2b2b !important;
  --ui-ink-rgb: 43, 43, 43 !important;
  --ui-ink-soft: #6b6558 !important;
  --ui-ink-soft-rgb: 107, 101, 88 !important;
  --ui-accent: #7a1f1a !important;
  --ui-accent-rgb: 122, 31, 26 !important;
  --ui-panel: rgba(240, 233, 214, 0.96) !important;
  --ui-line: rgba(43, 43, 43, 0.25) !important;
  --ui-line-strong: rgba(43, 43, 43, 0.55) !important;
  --ui-line-inner: rgba(43, 43, 43, 0.18) !important;
  --ui-gold: #9a7322 !important;
  --ui-gold-rgb: 154, 115, 34 !important;
  --ui-rose: #b0506a !important;
  --ui-rose-rgb: 176, 80, 106 !important;
  --ui-jade: #2f7a5c !important;
  --ui-jade-rgb: 47, 122, 92 !important;
  --ui-orange: #b4602a !important;
  --ui-orange-rgb: 180, 96, 42 !important;
  --ui-muted: #9a958a !important;
  --ui-muted-rgb: 154, 149, 138 !important;
  --giay: #f0e9d6 !important;
  --muc: #2b2b2b !important;
  --muc-nhat: #6b6558 !important;
  --chu-do: #7a1f1a !important;
  --nen-hud: rgba(240, 233, 214, 0.96) !important;
  --vien-hud: rgba(43, 43, 43, 0.25) !important;
  --vien-muc: rgba(43, 43, 43, 0.55) !important;
  --vien-trong: rgba(43, 43, 43, 0.18) !important;
  --vang-kim: #9a7322 !important;
  --ngoc-luc: #2f7a5c !important;
  --cam-do: #b4602a !important;
  --hong-dao: #b0506a !important;
  --xam-nhat: #9a958a !important;
  --pham-2: #4f8a3c !important;
  --pham-3: #4a68a6 !important;
  --pham-4: #7a4ba3 !important;
  --pham-5: #c9661a !important;
  --pham-6: #c64a96 !important;
  --pham-7: #b52a24 !important;
  --pham-8: #8a4fc0 !important;
}
/* Hộp thoại giữ nền giấy ngà đục chuẩn game gốc, không xuyên thấu chữ đằng sau */
.ui-modal, .ui-modal.mod-kit-modal, .ui-trade {
  background-color: #f0e9d6 !important;
  color: #2b2b2b !important;
}
.qlth-card, .tddt-card, .sth-card, .kmsl-card {
  background-color: #faf5e8 !important;
  border-color: rgba(43, 43, 43, 0.24) !important;
  color: #2b2b2b !important;
}
/* Khóa độ rõ cho thẻ tab & nút đang chọn trong hộp thoại mod (ngăn QCBH html.qc-ao làm chữ tab mờ vàng & nút đen viền vàng rườm rà) */
html .ui-modal.mod-kit-modal .ui-tabs > button,
html.qc-ao .ui-modal.mod-kit-modal .ui-tabs > button {
  color: #5c5346 !important;
  background: transparent !important;
  border-bottom: 2.5px solid transparent !important;
  border-image: none !important;
  box-shadow: none !important;
  font-weight: 500 !important;
}
html .ui-modal.mod-kit-modal .ui-tabs > button:hover:not(:disabled),
html.qc-ao .ui-modal.mod-kit-modal .ui-tabs > button:hover:not(:disabled) {
  color: #7a1f1a !important;
  background: rgba(122, 31, 26, 0.07) !important;
}
html .ui-modal.mod-kit-modal .ui-tabs > button[aria-selected="true"],
html.qc-ao .ui-modal.mod-kit-modal .ui-tabs > button[aria-selected="true"],
html .ui-modal.mod-kit-modal .ui-tab.chon,
html.qc-ao .ui-modal.mod-kit-modal .ui-tab.chon {
  color: #7a1f1a !important;
  background: rgba(122, 31, 26, 0.09) !important;
  border-bottom: 2.5px solid #7a1f1a !important;
  font-weight: 700 !important;
}
html :is(.qlth-root, .tddt-root, .sth-root, .kmsl-root, .vkcn-root, .qlth-mods-bar) :is(.btn-act, .qlth-upd-btn, .sth-qbtn, .tddt-shop-btn, .tddt-qty-btn),
html.qc-ao :is(.qlth-root, .tddt-root, .sth-root, .kmsl-root, .vkcn-root, .qlth-mods-bar) :is(.btn-act, .qlth-upd-btn, .sth-qbtn, .tddt-shop-btn, .tddt-qty-btn) {
  background: #fbf7ec !important;
  color: #2b2b2b !important;
  border: 1px solid rgba(43, 43, 43, 0.34) !important;
  border-image: none !important;
  box-shadow: 0 1px 2px rgba(43, 43, 43, 0.08) !important;
}
html :is(.qlth-root, .tddt-root, .sth-root, .kmsl-root, .vkcn-root, .qlth-mods-bar) :is(.btn-act, .qlth-upd-btn, .sth-qbtn, .tddt-shop-btn, .tddt-qty-btn):hover:not(:disabled),
html.qc-ao :is(.qlth-root, .tddt-root, .sth-root, .kmsl-root, .vkcn-root, .qlth-mods-bar) :is(.btn-act, .qlth-upd-btn, .sth-qbtn, .tddt-shop-btn, .tddt-qty-btn):hover:not(:disabled) {
  background: #f2e5d2 !important;
  border-color: #7a1f1a !important;
  color: #7a1f1a !important;
}
html :is(.qlth-root, .tddt-root, .sth-root, .kmsl-root, .vkcn-root, .qlth-mods-bar) :is(.btn-primary, .nut-chinh, .is-on, .is-primary, [aria-pressed="true"]):not(:disabled),
html.qc-ao :is(.qlth-root, .tddt-root, .sth-root, .kmsl-root, .vkcn-root, .qlth-mods-bar) :is(.btn-primary, .nut-chinh, .is-on, .is-primary, [aria-pressed="true"]):not(:disabled) {
  background: #7a1f1a !important;
  color: #fffdf5 !important;
  border: 1.5px solid #5e1713 !important;
  border-image: none !important;
  box-shadow: 0 1px 4px rgba(122, 31, 26, 0.32) !important;
  font-weight: 700 !important;
}
html :is(.qlth-root, .tddt-root, .sth-root, .kmsl-root, .vkcn-root, .qlth-mods-bar) :is(.btn-primary, .nut-chinh, .is-on, .is-primary, [aria-pressed="true"]):hover:not(:disabled),
html.qc-ao :is(.qlth-root, .tddt-root, .sth-root, .kmsl-root, .vkcn-root, .qlth-mods-bar) :is(.btn-primary, .nut-chinh, .is-on, .is-primary, [aria-pressed="true"]):hover:not(:disabled) {
  background: #5e1713 !important;
  color: #ffffff !important;
}
${mapFilterCss}
`.trim();
  }

  const isJade = theme === 'huyen_ngoc';
  const isDracula = theme === 'dracula';

  const paper = isDracula ? '#282a36' : isJade ? '#121c1d' : '#16181f';
  const paperRgb = isDracula ? '40, 42, 54' : isJade ? '18, 28, 29' : '22, 24, 31';
  const surface = isDracula ? '#313444' : isJade ? '#192628' : '#1e212b';
  const surfaceRgb = isDracula ? '49, 52, 68' : isJade ? '25, 38, 40' : '30, 33, 43';
  const surfaceBtn = isDracula ? '#393c50' : isJade ? '#213336' : '#262a37';
  const surfaceHover = isDracula ? '#4c506b' : isJade ? '#2c474c' : '#353b4e';
  const surfacePress = isDracula ? '#5b6080' : isJade ? '#36585e' : '#434b63';
  const hud = isDracula ? 'rgba(40, 42, 54, 0.96)' : isJade ? 'rgba(18, 28, 29, 0.96)' : 'rgba(22, 24, 31, 0.96)';
  const ink = isDracula ? '#f8f8f2' : '#ebe5d5';
  const inkRgb = isDracula ? '248, 248, 242' : '235, 229, 213';
  const inkSoft = isDracula ? '#b4bfd9' : '#b8b2a2';
  const line = isDracula ? 'rgba(189, 147, 249, 0.34)' : isJade ? 'rgba(45, 212, 191, 0.28)' : 'rgba(235, 229, 213, 0.26)';
  const lineInner = isDracula ? 'rgba(248, 248, 242, 0.14)' : 'rgba(235, 229, 213, 0.14)';
  const accent = isDracula ? '#bd93f9' : isJade ? '#2dd4bf' : '#f08a6c';
  const accentRgb = isDracula ? '189, 147, 249' : isJade ? '45, 212, 191' : '240, 138, 108';
  const accentSoft = `rgba(${accentRgb}, 0.2)`;
  const primaryBg = isDracula ? '#7c3aed' : isJade ? '#0d9488' : '#b91c1c';
  const primaryHover = isDracula ? '#8b5cf6' : isJade ? '#14b8a6' : '#dc2626';
  const primaryBorder = isDracula ? '#e9d5ff' : isJade ? '#99f6e4' : '#fecaca';
  const primaryGlow = isDracula ? 'rgba(189, 147, 249, 0.45)' : isJade ? 'rgba(45, 212, 191, 0.42)' : 'rgba(248, 113, 113, 0.42)';

  const p1 = isDracula ? '#e2e8f0' : '#e5e0d5';
  const p2 = isDracula ? '#50fa7b' : '#6ee7b7';
  const p3 = isDracula ? '#8be9fd' : '#7dd3fc';
  const p4 = isDracula ? '#bd93f9' : '#d8b4fe';
  const p5 = isDracula ? '#ffb86c' : '#fbbf24';
  const p6 = isDracula ? '#ff79c6' : '#f9a8d4';
  const p7 = isDracula ? '#ff6e6e' : '#fb7185';
  const p8 = isDracula ? '#f1fa8c' : '#fef08a';
  const greenPos = isDracula ? '#50fa7b' : '#6ee7b7';
  const cyanOpen = isDracula ? '#8be9fd' : '#5eead4';
  const warnCol = isDracula ? '#ffb86c' : '#fde68a';
  const errCol = isDracula ? '#ff6e6e' : '#fca5a5';

  return `
:root, html, body, .hud-khung, .ui-modal, .bnv, .ui-trade {
  color-scheme: dark !important;
  --giay: ${paper} !important;
  --ui-paper: ${paper} !important;
  --ui-paper-rgb: ${paperRgb} !important;
  --ui-surface: ${surface} !important;
  --ui-surface-rgb: ${surfaceRgb} !important;
  --ui-panel: ${hud} !important;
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
  --ui-accent-rgb: ${accentRgb} !important;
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

/* Màn cuộn giấy QCBH luôn hiển thị tranh giấy sáng (menu/giay.webp) -> giữ mực tối rõ nét bên trong cột Thuộc tính */
.cdm > .hud-khung.bnv .bnv-trai {
  --ui-ink: #231f1a !important;
  --muc: #231f1a !important;
  --ui-ink-soft: #575044 !important;
  --muc-nhat: #575044 !important;
  --ui-surface: rgba(252, 248, 238, 0.92) !important;
  --giay: #f2ece0 !important;
  color: #231f1a !important;
}

/* Nút nghỉ (chưa chọn) — tách biệt rõ khỏi nền thẻ và không đụng vào tab [role="tab"] */
.btn-act, .nut-phu, button[aria-label="Đóng"], .ui-modal-close, .ui-modal-dau button, .ui-modal-head button, .bnv-dau button, .bnv-tab, .bnv-tui-loc button, .bnv-loc button, .ui-chon, .ui-select, .ui-select-nut, .qlth-upd-btn, .kmsl-goal-btn, .kmsl-opt-btn, .kmsl-tag-btn, .sth-qbtn, .sth-shop-chip, .tddt-shop-btn, .tddt-qty-btn, .bo-dem button, select, input[type="text"], input[type="number"] {
  background: ${surfaceBtn} !important;
  background-image: none !important;
  border-image: none !important;
  color: ${ink} !important;
  border: 1px solid ${line} !important;
  box-shadow: none !important;
  transition: background-color 110ms ease, border-color 110ms ease, color 110ms ease, box-shadow 110ms ease, transform 70ms ease !important;
}
.hud-khung button:not(.btn-primary):not(.nut-chinh):not(.km-o):not(.bnv-o):not([data-tui]):not(.qlth-upd-sw-wrap):not(.ui-tab):not([role="tab"]):not(.is-on):not([aria-pressed="true"]):not(.dang-chon):not(.btn-danger),
.ui-modal button:not(.btn-primary):not(.nut-chinh):not(.qlth-upd-sw-wrap):not(.ui-tab):not([role="tab"]):not(.is-on):not([aria-pressed="true"]):not(.dang-chon):not(.btn-danger) {
  background: ${surfaceBtn} !important;
  background-image: none !important;
  border-image: none !important;
  color: ${ink} !important;
  border-color: ${line} !important;
}

/* Trạng thái RÊ CHUỘT (Hover) & NHẤN XUỐNG (Active) cho nút chưa chọn — không đè lên nút đang bật (.btn-primary / .nut-chinh / .is-on / .btn-danger) */
html button:not(:disabled):not([role="tab"]):not(.ui-tab):not(.km-o):not(.bnv-o):not([data-tui]):not(.qlth-upd-sw-wrap):not(.btn-primary):not(.nut-chinh):not(.is-on):not(.is-primary):not([aria-pressed="true"]):not(.btn-danger):hover,
.btn-act:not(.btn-primary):not(.nut-chinh):not(.is-on):not(.btn-danger):hover:not(:disabled),
.qlth-upd-btn:not(.is-primary):hover:not(:disabled),
.sth-qbtn:not(.is-on):hover:not(:disabled),
.tddt-shop-btn:not(.is-on):hover:not(:disabled),
.tddt-qty-btn:hover:not(:disabled),
.bo-dem button:hover:not(:disabled) {
  background: ${surfaceHover} !important;
  background-image: none !important;
  border-color: ${accent} !important;
  color: #ffffff !important;
  box-shadow: 0 0 0 1px ${accent} !important;
}
html button:not(:disabled):not([role="tab"]):not(.ui-tab):not(.km-o):not(.bnv-o):not([data-tui]):not(.btn-primary):not(.nut-chinh):not(.is-on):not(.is-primary):not([aria-pressed="true"]):not(.btn-danger):active,
.btn-act:not(.btn-primary):not(.nut-chinh):not(.is-on):not(.btn-danger):active:not(:disabled) {
  background: ${surfacePress} !important;
  transform: translateY(1px) !important;
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.5) !important;
}
html button:focus-visible, .btn-act:focus-visible {
  outline: 2px solid ${accent} !important;
  outline-offset: 2px !important;
}
html .ui-tabs > button:focus,
html .ui-tabs > button:focus-visible {
  outline: none !important;
  border-left: 0 !important;
  border-right: 0 !important;
  border-top: 0 !important;
}

/* THẺ TAB (.ui-tabs > button / [role="tab"]) — tab đang chọn sáng màu nhấn + nền ánh mờ + gạch chân đậm 2.5px */
html .ui-tabs > button,
html.qc-ao .ui-tabs > button,
.ui-modal .ui-tab,
.bnv .ui-tab {
  background: transparent !important;
  background-image: none !important;
  border-image: none !important;
  border-top: 0 !important;
  border-left: 0 !important;
  border-right: 0 !important;
  border-bottom: 2.5px solid transparent !important;
  color: ${inkSoft} !important;
  font-weight: 500 !important;
  border-radius: 3px 3px 0 0 !important;
  box-shadow: none !important;
}
html .ui-tabs > button:hover:not(:disabled),
html.qc-ao .ui-tabs > button:hover:not(:disabled),
.ui-modal .ui-tab:hover:not(:disabled) {
  background: ${accentSoft} !important;
  color: #ffffff !important;
}
html .ui-tabs > button[aria-selected="true"],
html.qc-ao .ui-tabs > button[aria-selected="true"],
html .ui-tabs > button.dang-chon,
html.qc-ao .ui-tabs > button.dang-chon,
.ui-modal .ui-tab.chon,
.ui-modal .ui-tab[aria-selected="true"],
.bnv .ui-tab.chon {
  background: ${accentSoft} !important;
  color: ${accent} !important;
  font-weight: 700 !important;
  border-bottom: 2.5px solid ${accent} !important;
  box-shadow: none !important;
}

/* NÚT ĐANG CHỌN / ĐANG BẬT (Active / Selected) — màu đặc rực rỡ + viền sáng + hào quang nhẹ, đè thẳng html.qc-ao */
html :is(.btn-primary, .nut-chinh, .btn-act.btn-primary, .qlth-upd-btn.is-primary, .kmsl-goal-btn.is-on, .kmsl-opt-btn.is-on, .kmsl-tag-btn.is-on, .sth-qbtn.is-on, .sth-shop-chip.is-on, .tddt-city-shop-btn.is-on, .vkcn-chip.is-on, .btn-act.is-on, .btn-act[aria-pressed="true"], .hud-mod-nav-btn.dang-mo):not(:disabled),
html.qc-ao :is(.hud-khung, .ui-modal, .qlth-root, .tddt-root, .sth-root, .kmsl-root) :is(.btn-primary, .nut-chinh, .btn-act.btn-primary, .qlth-upd-btn.is-primary, .is-on, [aria-pressed="true"]):not(:disabled) {
  background: ${primaryBg} !important;
  background-image: none !important;
  border-image: none !important;
  color: #ffffff !important;
  font-weight: 700 !important;
  border: 1.5px solid ${primaryBorder} !important;
  box-shadow: 0 0 0 2px ${primaryGlow}, 0 2px 6px rgba(0, 0, 0, 0.35) !important;
}
html :is(.btn-primary, .nut-chinh, .btn-act.btn-primary, .qlth-upd-btn.is-primary, .is-on, [aria-pressed="true"]):hover:not(:disabled),
html.qc-ao :is(.hud-khung, .ui-modal, .qlth-root, .tddt-root, .sth-root, .kmsl-root) :is(.btn-primary, .nut-chinh, .btn-act.btn-primary, .qlth-upd-btn.is-primary, .is-on, [aria-pressed="true"]):hover:not(:disabled) {
  background: ${primaryHover} !important;
  border-color: #ffffff !important;
  color: #ffffff !important;
  box-shadow: 0 0 0 2px ${primaryBorder}, 0 3px 10px ${primaryGlow} !important;
}

/* Nút Xóa lọc / Nguy hiểm trên nền tối */
html .btn-danger:not(:disabled) {
  background: rgba(248, 113, 113, 0.16) !important;
  border: 1px solid ${errCol} !important;
  color: ${errCol} !important;
  font-weight: 600 !important;
}
html .btn-danger:hover:not(:disabled) {
  background: #dc2626 !important;
  border-color: #fecaca !important;
  color: #ffffff !important;
}

.linh-thach b, .ui-shop-facts .linh-thach b {
  color: ${greenPos} !important;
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

/* Đảm bảo toàn bộ thẻ sub-mod rõ chữ trên nền tối */
.kalv-root, .kalv-card, .kalv-affix-item, .kalv-stat-box,
.tdbs-root, .tdbs-card, .tclc-root, .tclc-card, .vkcn-root, .vkcn-card,
.tmtq-root, .tmtq-card, .gtbn-root, .gtbn-card, .tdcs-root, .tdcs-card, .thts-root, .thts-card {
  color: ${ink} !important;
}
.kalv-card, .kalv-affix-item, .kalv-stat-box,
.tdbs-card, .tclc-card, .vkcn-card, .tmtq-card, .gtbn-card, .tdcs-card, .thts-card {
  background: ${surface} !important;
  border-color: ${lineInner} !important;
}
.kalv-stat-label, .kalv-meta, .tdbs-sub, .tclc-sub, .vkcn-sub, .tmtq-sub, .gtbn-sub, .tddt-sub {
  color: ${inkSoft} !important;
}
.kalv-stat-num.tier-linh { color: ${greenPos} !important; }
.kalv-stat-num.tier-dao { color: ${warnCol} !important; }
.kalv-stat-num.tier-thai_co { color: ${p6} !important; }
${mapFilterCss}
`.trim();
}

/**
 * Sinh CSS vá tương thích không xâm lấn cho:
 * - QCBH: giữ nền cuộn giấy UI đẹp, ẩn toàn bộ art nhân vật QCBH (.cd-hinh / .cd-tuong / .cd-qh-hinh / .cd-lon),
 *   xóa cột trống 40% (--rong-hinh: 0px) nhưng giữ khoảng cách chuẩn 42px (118 + 42 = 160px > 138px của .cd-cot!)
 *   để Thuộc tính / Công pháp / Vật phẩm / Kinh lịch / Nhân mạch / Mod KHÔNG BAO GIỜ đè lên cột icon trái!
 * - Đồng Tu: ẩn thanh nổi .dt-shortcuts (Vào Đồng Tu · Tổ đội · Giao dịch · BXH · La Bàn).
 * - Độc Hành: khóa tầng z-index không đè hộp thoại.
 */
export function buildCompatCss({
  fixQcbhAvatar = true,
  blockQcbhPortraits = true,
  disableQcbhBlur = true,
  hideDongTuNav = true,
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

  if (blockQcbhPortraits || fixQcbhAvatar) {
    parts.push(`
.cdm .bnv {
  --rong-hinh: 0px !important;
}
.cdm .cd-hinh,
.cdm .cd-tuong,
.cd-qh-hinh,
.cd-lon,
.cd-lon > .cd-tuong {
  display: none !important;
}
@media (min-width: 1100px) and (min-height: 620px) {
  /* .cdm > .hud-khung.bnv có padding-left: 118px; .cd-cot nằm left: 54px, width: 84px (kết thúc ở 138px, nhãn tới ~142px).
     margin-left: 42px -> x = 160px, cách cột nút trái 18-22px thoáng đẹp trên mọi thẻ, không bao giờ đè icon! */
  .cdm .bnv[data-cd] > .bnv-than,
  .cdm-moi .bnv[data-cd="mod"] > .cd-mod,
  .cdm .bnv > .cd-kl,
  .cdm .bnv > .cd-qh {
    margin-left: 42px !important;
  }
  .cdm .bnv[data-cd="thuoc_tinh"] .bnv-trai > .bnv-trai-cuon {
    columns: 3 220px !important;
    column-gap: 24px !important;
  }
}
.cd-qh-hinh + .rel-detail-npc .rel-detail-dau :is(.rel-face, .cd-vien) {
  display: inline-flex !important;
}
.cd-qh .rel-tab:has(.cd-qh-hinh) {
  grid-template-columns: minmax(0, 1fr) 360px !important;
}
.ui-popup.ppl-card-pop:has(.cd-lon) {
  padding-left: 16px !important;
  width: min(540px, 95vw) !important;
}
.cdm-moi .cd-khung-anh:empty,
.cdm-moi .cd-chan-dung:empty,
.cdm-moi img[src=""],
.cdm-moi img:not([src]) {
  display: none !important;
}`);
  }

  if (hideDongTuNav) {
    parts.push(`
.dt-shortcuts,
[aria-label="Đồng Tu"].dt-shortcuts,
nav[aria-label="Đồng Tu"] {
  display: none !important;
}`);
  }

  if (hideDuplicateAssistants) {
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
