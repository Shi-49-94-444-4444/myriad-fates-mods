// Bộ Xử Lý Xung Đột, Dark Mode Thông Minh (bảo vệ màu bản đồ Sơn Hà Đồ),
// Vá QCBH (giữ nền cuộn giấy UI đẹp, ẩn art QCBH, căn lề chuẩn không đè cột nút trái, bỏ blur gây lag),
// Khôi phục Sáng gốc chuẩn 100% màu game gốc (gỡ triệt để bộ lọc & biến RGB của Đồng Tu),
// Dọn Đồng Tu (tắt đổi bản đồ VN + ẩn thanh nổi) & Ổn định Độc Hành (giữ Sáng Tạo Công Pháp)!

export const KEY_QLTH_PREFS = 'mod:quan_ly_tich_hop_mod:prefs';

export const DEFAULT_QLTH_PREFS = Object.freeze({
  darkTheme: 'off', // 'off' (Sáng gốc chuẩn game) | 'da_sac_muc' | 'huyen_ngoc' | 'dracula' | 'keep_external'
  mapMode: 'son_ha_original', // 'son_ha_original' | 'soft_dim' | 'night_tint'
  disableQcbhCharUi: false, // Tắt riêng giao diện cuộn Nhân vật của QCBH (về khung gốc gọn nhẹ, giữ mọi phần khác của QCBH)
  compactOnePageStats: true, // Thu gọn thẻ Thuộc tính vừa 1 trang không cần cuộn dọc
  fixQcbhAvatar: true,
  disableQcbhBlur: true,
  blockQcbhPortraits: true,
  blockDongTuVnMap: true,
  hideDongTuNav: true,
  hideDuplicateAssistants: true,
  stabilizeDocHanh: true,
  enablePrestigeBadges: true,
  animatePrestigeBadges: true,
  httCompat037e: false,
  updateReminder: true,
  rightClickBack: false,
  pinnedBadgeIds: [],
});

export function loadQlthPrefs() {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_QLTH_PREFS, pinnedBadgeIds: [] };
    const raw = JSON.parse(localStorage.getItem(KEY_QLTH_PREFS) || 'null');
    const merged = raw && typeof raw === 'object' ? { ...DEFAULT_QLTH_PREFS, ...raw } : { ...DEFAULT_QLTH_PREFS };
    merged.pinnedBadgeIds = Array.isArray(merged.pinnedBadgeIds)
      ? merged.pinnedBadgeIds.filter((x) => typeof x === 'string' && x).slice(0, 2)
      : [];
    for (const key of [
      'disableQcbhCharUi',
      'compactOnePageStats',
      'fixQcbhAvatar',
      'disableQcbhBlur',
      'blockQcbhPortraits',
      'blockDongTuVnMap',
      'hideDongTuNav',
      'hideDuplicateAssistants',
      'stabilizeDocHanh',
    ]) merged[key] = false;
    return merged;
  } catch {
    return { ...DEFAULT_QLTH_PREFS, pinnedBadgeIds: [] };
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
    ['disable_qcbh_char_ui', 'disableQcbhCharUi', 'boolean'],
    ['compact_one_page_stats', 'compactOnePageStats', 'boolean'],
    ['enable_prestige_badges', 'enablePrestigeBadges', 'boolean'],
    ['animate_prestige_badges', 'animatePrestigeBadges', 'boolean'],
    ['htt_compat_037e', 'httCompat037e', 'boolean'],
    ['update_reminder', 'updateReminder', 'boolean'],
    ['right_click_back', 'rightClickBack', 'boolean'],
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

export const GAME_MODS_CFG_KEY = 'tu-tien:mods';

export function readGameModsConfig() {
  try {
    if (typeof localStorage === 'undefined') return { order: [], enabled: {}, options: {} };
    const raw = JSON.parse(localStorage.getItem(GAME_MODS_CFG_KEY) || 'null');
    return {
      order: Array.isArray(raw?.order) ? raw.order.filter((x) => typeof x === 'string') : [],
      enabled: raw?.enabled && typeof raw.enabled === 'object' ? { ...raw.enabled } : {},
      options: raw?.options && typeof raw.options === 'object' ? { ...raw.options } : {},
    };
  } catch {
    return { order: [], enabled: {}, options: {} };
  }
}

export function writeGameModsOrder(nextOrder) {
  const cfg = readGameModsConfig();
  cfg.order = Array.isArray(nextOrder) ? [...new Set(nextOrder.filter((x) => typeof x === 'string' && x))] : [];
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(GAME_MODS_CFG_KEY, JSON.stringify(cfg));
  }
  return cfg;
}

/**
 * Xếp tầng ưu tiên chuẩn cho `0.3.5n` ("mod nằm DƯỚI nạp sau nên thắng"):
 * 10 QCBH -> 20 Họa Đồ Giám -> 30 Chân Dung NPC -> 40 Đồng Tu -> 50 Sơn Hà Đồ
 * -> 60 Trợ Lý Mèo -> 65 Độc Hành -> 70 Hồng Trần Tiên -> 75 mod ngoài khác
 * -> 90 Thiên Đạo Đại Tu -> 100 Quản Lý & Tích Hợp Mod (luôn dưới cùng).
 */
export function classifyModOrderTier(mod) {
  const id = String(mod?.id || '').trim();
  const hay = `${id} ${mod?.name || ''}`;
  if (id === 'quan_ly_tich_hop_mod' || /quan.?ly.?tich.?hop/i.test(hay)) {
    // Chỉ đưa QLTH lên trên Hồng Trần Tiên (tier 68) khi bật lớp phủ VÀ bản Hồng Trần Tiên đang cài đúng 7.11.17
    const gv = String(globalThis?.tuTien?.gameVersion || '');
    const modsArr = Array.isArray(globalThis?.tuTienMods) ? globalThis.tuTienMods : [];
    const httMod = modsArr.find((m) => m && m.id === 'hong_tran_tien');
    const httNeedsShim = !httMod || String(httMod.version || '') === '7.11.17';
    if (loadQlthPrefs().httCompat037e && httNeedsShim && (!gv || gv === '0.3.7e')) return 68;
    return 100;
  }
  if (id === 'thien_dao_dai_tu' || /thien.?dao.?dai.?tu/i.test(hay)) return 90;
  if (id === 'chan_dung' || /guigu|quy.?coc|chan.?dung.?tao.?hinh/i.test(hay)) return 10;
  if (/hoa.?do.?giam/i.test(hay)) return 20;
  if (/chan.?dung.?npc|npc.?portrait/i.test(hay)) return 30;
  if (id === 'dong_tu' || /dong.?tu|nam.?viet/i.test(hay)) return 40;
  if (/son.?ha.?do/i.test(hay)) return 50;
  if (id === 'ho_tro_tan_thu_hd' || /cat.?assist|tro.?ly.?meo/i.test(hay)) return 60;
  if (/doc.?hanh/i.test(hay)) return 65;
  if (id === 'cuu_kiep_tu_tien' || /hong.?tran.?tien/i.test(hay)) return 70;
  return 75;
}

/**
 * Ghép danh sách mod THỰC TẾ đang cài (cả thư mục app qua `tt.mods` lẫn kho trình duyệt IndexedDB)
 * và sắp đúng theo mảng `tu-tien:mods -> order` của game `0.3.5n` (không dùng thứ tự chữ cái của IndexedDB!).
 */
export function buildRealOrderedModList(tt, storedMods = [], gameCfg = readGameModsConfig()) {
  const byId = new Map();
  const liveIds = new Set();

  // 1. Mod đang chạy trực tiếp trong engine (gồm cả mod thư mục app như Thiên Đạo Đại Tu, Quản Lý & Tích Hợp Mod)
  const liveMods = Array.isArray(tt?.mods) ? tt.mods : [];
  for (const m of liveMods) {
    if (!m?.id) continue;
    liveIds.add(m.id);
    byId.set(m.id, {
      id: m.id,
      name: m.name || m.id,
      version: m.version || '',
      source: 'live',
    });
  }

  // 2. Mod lưu trong IndexedDB (kể cả mod đang tắt hoặc dừng vì lệch bản như Hồng Trần Tiên)
  for (const m of Array.isArray(storedMods) ? storedMods : []) {
    if (!m?.id) continue;
    const prev = byId.get(m.id);
    byId.set(m.id, {
      id: m.id,
      name: m.name || prev?.name || m.id,
      version: m.version || prev?.version || '',
      source: m.source || prev?.source || 'stored',
    });
  }

  // 3. Nếu đang mở màn Cấu hình -> Mods, đọc thêm tên/id từ thứ tự đã lưu để không bỏ sót mod nào
  const order = Array.isArray(gameCfg?.order) ? gameCfg.order : [];
  const enabledMap = gameCfg?.enabled || {};
  const list = [...byId.values()].map((m) => ({
    ...m,
    enabled: m.id in enabledMap ? enabledMap[m.id] !== false : (liveIds.has(m.id) || m.source === 'url' || m.source === 'file' || m.source === 'stored'),
  }));

  // Đúng thuật toán O5r của 0.3.5n: xếp theo vị trí trong gameCfg.order, giữ nguyên vị trí tương đối với mod chưa có trong order
  const posOf = (id) => {
    const idx = order.indexOf(id);
    return idx < 0 ? Number.POSITIVE_INFINITY : idx;
  };
  return list
    .map((x, i) => ({ x, i }))
    .sort((a, b) => posOf(a.x.id) - posOf(b.x.id) || a.i - b.i)
    .map((a) => a.x);
}

/**
 * Tính danh sách thứ tự nạp tối ưu cho đúng các mod đang cài của người chơi và ghi thẳng vào `tu-tien:mods`.
 */
export function computeAutoSortedOrder(orderedMods = [], existingOrder = []) {
  const knownIds = new Set(orderedMods.map((m) => m.id));
  const sorted = orderedMods
    .map((m, idx) => ({ m, idx, tier: classifyModOrderTier(m) }))
    .sort((a, b) => a.tier - b.tier || a.idx - b.idx)
    .map((entry) => entry.m);

  // Giữ nguyên ở cuối mọi ID lạ có thể tồn tại trong existingOrder nhưng không nằm trong danh sách quét được
  const extras = (Array.isArray(existingOrder) ? existingOrder : []).filter((id) => id && !knownIds.has(id));
  const nextOrder = [...sorted.map((m) => m.id), ...extras];
  const prevIds = orderedMods.map((m) => m.id);
  const changed = prevIds.length !== sorted.length || prevIds.some((id, i) => id !== sorted[i].id) ||
    !existingOrder.length || nextOrder.some((id, i) => existingOrder[i] !== id);

  return { sortedMods: sorted, nextOrder, changed };
}

export function autoSortInstalledMods(tt, storedMods = []) {
  const cfg = readGameModsConfig();
  const current = buildRealOrderedModList(tt, storedMods, cfg);
  if (!current.length) {
    return { ok: false, changed: false, count: 0, msg: 'Chưa phát hiện mod nào để sắp xếp.' };
  }
  const { sortedMods, nextOrder, changed } = computeAutoSortedOrder(current, cfg.order);
  writeGameModsOrder(nextOrder);
  return {
    ok: true,
    changed,
    count: sortedMods.length,
    sortedMods,
    nextOrder,
    msg: changed
      ? `Đã sắp xếp lại ${sortedMods.length} mod đúng thứ tự chuẩn — bấm Tải lại để game áp dụng.`
      : `Thứ tự ${sortedMods.length} mod hiện đã đúng chuẩn sẵn rồi.`,
  };
}

/**
 * Kiểm tra thứ tự nạp mod THỰC TẾ theo quy tắc `0.3.5n` ("Mod nạp sau / nằm DƯỚI thắng"):
 * Chỉ xét các mod đang BẬT (`enabled !== false`) theo đúng mảng thứ tự thật `tu-tien:mods -> order`.
 */
export function auditModLoadOrder(installedMods = []) {
  const activeMods = installedMods.filter((m) => m && m.enabled !== false);
  const idxOf = (fn) => activeMods.findIndex(fn);
  const issues = [];

  const iQcbh = idxOf((m) => classifyModOrderTier(m) === 10);
  const iHdg = idxOf((m) => classifyModOrderTier(m) === 20);
  const iNpc = idxOf((m) => classifyModOrderTier(m) === 30);
  const iDongTu = idxOf((m) => classifyModOrderTier(m) === 40);
  const iSonHa = idxOf((m) => classifyModOrderTier(m) === 50);
  const iHrt = idxOf((m) => classifyModOrderTier(m) === 70);
  const iDaiTu = idxOf((m) => classifyModOrderTier(m) === 90);
  const iQlth = idxOf((m) => classifyModOrderTier(m) === 100);

  if (iQcbh >= 0 && iHdg >= 0 && iQcbh > iHdg) {
    issues.push('Quỷ Cốc Dị Dung đang nằm DƯỚI Vạn Kiếp Họa Đồ Giám -> bấm Tự sắp xếp để đưa QCBH lên TRÊN.');
  }
  if (iQcbh >= 0 && iNpc >= 0 && iQcbh > iNpc) {
    issues.push('Quỷ Cốc Dị Dung đang nằm DƯỚI Chân Dung NPC -> bấm Tự sắp xếp để đưa QCBH lên TRÊN.');
  }
  if (iHdg >= 0 && iNpc >= 0 && iHdg > iNpc) {
    issues.push('Vạn Kiếp Họa Đồ Giám đang nằm DƯỚI Chân Dung NPC -> bấm Tự sắp xếp để đặt Họa Đồ Giám TRÊN Chân Dung NPC.');
  }
  if (iSonHa >= 0 && iDongTu >= 0 && iSonHa < iDongTu) {
    issues.push('Sơn Hà Đồ đang nằm TRÊN Đồng Tu -> bấm Tự sắp xếp để đưa Sơn Hà Đồ xuống DƯỚI Đồng Tu (giữ bản đồ chuẩn).');
  }
  if (iDaiTu >= 0 && iQlth >= 0 && iDaiTu > iQlth) {
    issues.push('Thiên Đạo Đại Tu đang nằm DƯỚI Quản Lý & Tích Hợp Mod -> hãy đặt Quản Lý & Tích Hợp Mod ở DƯỚI CÙNG.');
  } else if (iQlth >= 0 && iQlth !== activeMods.length - 1) {
    issues.push('Quản Lý & Tích Hợp Mod chưa nằm ở DƯỚI CÙNG danh sách -> bấm Tự sắp xếp để đặt xuống cuối cùng.');
  }

  const LEGACY_IN_DAITU = new Set([
    'so_thuong_hoi', 'kinh_mach_sach_luoc', 'van_kiep_cam_nang', 'thien_co_lua_chon',
    'thien_dao_chinh_sua', 'tao_hoa_thien_sinh', 'tong_mon_tong_quan', 'gia_toc_bien_nien',
    'khac_an_linh_van', 'thien_dao_bien_so', 'cap_nhat_mod_hang_loat',
  ]);
  if (iDaiTu >= 0 || iQlth >= 0) {
    const dupes = activeMods.filter((m) => m && LEGACY_IN_DAITU.has(String(m.id || '')));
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
    currentOrder: installedMods.map((m, idx) => ({
      pos: idx + 1,
      id: m.id,
      name: m.name || m.id,
      enabled: m.enabled !== false,
    })),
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

  if (theme === 'off' || theme === 'game_native') {
    // Nhường 100% bảng màu cho game 0.3.7d (Giấy / Dịu mắt / Tối) — chỉ giữ bảo vệ màu bản đồ Sơn Hà Đồ nếu chọn
    return mapMode === 'son_ha_original' ? '' : mapFilterCss;
  }

  if (theme === 'keep_external') {
    return mapMode === 'son_ha_original' ? mapFilterCss : '';
  }

  if (theme === 'light_paper') {
    // Ép khôi phục bảng màu Giấy sáng gốc (#f0e9d6) — dùng khi muốn đè mod ngoài (Đồng Tu, QCBH)
    return `
:root:root, html:root, html.qc-ao, body, .hud-khung, .ui-modal, .ui-modal.mod-kit-modal, .bnv, .ui-trade {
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
  border: 1px solid #5e1713 !important;
  border-image: none !important;
  box-shadow: 0 1px 3px rgba(122, 31, 26, 0.28) !important;
  font-weight: 700 !important;
}
html :is(.qlth-root, .tddt-root, .sth-root, .kmsl-root, .vkcn-root, .qlth-mods-bar) :is(.btn-primary, .nut-chinh, .is-on, .is-primary, [aria-pressed="true"]):hover:not(:disabled),
html.qc-ao :is(.qlth-root, .tddt-root, .sth-root, .kmsl-root, .vkcn-root, .qlth-mods-bar) :is(.btn-primary, .nut-chinh, .is-on, .is-primary, [aria-pressed="true"]):hover:not(:disabled) {
  background: #5e1713 !important;
  color: #ffffff !important;
}
html .qlth-upd-sw-wrap,
html.qc-ao .qlth-upd-sw-wrap {
  background: transparent !important;
  border: 0 !important;
  box-shadow: none !important;
  padding: 2px 0 !important;
}
${mapFilterCss}
`.trim();
  }

  const isJade = theme === 'huyen_ngoc';
  const isDracula = theme === 'dracula';

  // Học trực tiếp từ bảng màu tối 0.3.7d: độ tương phản dịu mắt (nền ~16%, thẻ ~22%),
  // chữ kem/tím nhạt không chói trắng, viền trung tính mảnh, màu nhấn trầm sang trọng
  // và bộ biến thủy mặc (--ink-art-filter, --ink-art-blend: screen) để tranh nền hòa quyện tự nhiên.
  const paper = isDracula ? '#25212c' : isJade ? '#182425' : '#1f2026';
  const paperRgb = isDracula ? '37, 33, 44' : isJade ? '24, 36, 37' : '31, 32, 38';
  const surface = isDracula ? '#332d3d' : isJade ? '#223133' : '#2c2e37';
  const surfaceRgb = isDracula ? '51, 45, 61' : isJade ? '34, 49, 51' : '44, 46, 55';
  const surfaceBtn = isDracula ? '#3b3447' : isJade ? '#293b3e' : '#343742';
  const surfaceHover = isDracula ? '#484058' : isJade ? '#334a4e' : '#404452';
  const surfacePress = isDracula ? '#534966' : isJade ? '#3d585c' : '#4b5060';
  const hud = isDracula ? 'rgba(37, 33, 44, 0.95)' : isJade ? 'rgba(24, 36, 37, 0.95)' : 'rgba(31, 32, 38, 0.95)';
  const ink = isDracula ? '#e6dff0' : isJade ? '#dfe9e6' : '#e4ddd0';
  const inkRgb = isDracula ? '230, 223, 240' : isJade ? '223, 233, 230' : '228, 221, 208';
  const inkSoft = isDracula ? '#b3a8c4' : isJade ? '#9fb5b0' : '#b3aa9a';
  const muted = isDracula ? '#8b809e' : isJade ? '#788f8a' : '#8b8478';
  const line = `rgba(${inkRgb}, 0.22)`;
  const lineStrong = `rgba(${inkRgb}, 0.48)`;
  const lineInner = `rgba(${inkRgb}, 0.14)`;
  const accent = isDracula ? '#c39ef3' : isJade ? '#66c4b5' : '#dc876b';
  const accentRgb = isDracula ? '195, 158, 243' : isJade ? '102, 196, 181' : '220, 135, 107';
  const accentSoft = `rgba(${accentRgb}, 0.16)`;
  const primaryBg = isDracula ? '#694499' : isJade ? '#2c756d' : '#9c3f2c';
  const primaryHover = isDracula ? '#7a52ae' : isJade ? '#35887f' : '#b04a35';
  const onAccent = isDracula ? '#f4eefc' : isJade ? '#eaf7f4' : '#f3e8d2';
  const onTint = isDracula ? '#1d1924' : isJade ? '#131d1e' : '#1b1c22';
  const primaryBorder = isDracula ? 'rgba(218, 198, 247, 0.48)' : isJade ? 'rgba(153, 230, 218, 0.45)' : 'rgba(243, 212, 196, 0.45)';
  const primaryGlow = isDracula ? 'rgba(195, 158, 243, 0.22)' : isJade ? 'rgba(102, 196, 181, 0.22)' : 'rgba(220, 135, 107, 0.22)';

  // Bộ màu ngọc/thủy mặc dịu mắt đồng bộ 0.3.7d
  const p1 = isDracula ? '#d8d1e3' : '#d8d2c6';
  const p2 = isDracula ? '#88c499' : '#8cc08a';
  const p3 = isDracula ? '#8bb4e6' : '#8fb0dc';
  const p4 = isDracula ? '#c39ef3' : '#bd9ade';
  const p5 = isDracula ? '#e8a060' : '#ec9a55';
  const p6 = isDracula ? '#e592c4' : '#e58cc0';
  const p7 = isDracula ? '#ea8682' : '#ee8272';
  const p8 = isDracula ? '#e2c779' : '#d9b25f';
  const greenPos = isDracula ? '#7ec4a8' : '#7fc4a0';
  const greenPosRgb = isDracula ? '126, 196, 168' : '127, 196, 160';
  const cyanOpen = isDracula ? '#7cc4c8' : '#74bdb5';
  const warnCol = isDracula ? '#e4a26a' : '#e39a63';
  const warnColRgb = isDracula ? '228, 162, 106' : '227, 154, 99';
  const goldCol = isDracula ? '#dab56a' : '#d9b25f';
  const goldColRgb = isDracula ? '218, 181, 106' : '217, 178, 95';
  const roseCol = isDracula ? '#df90a9' : '#dd8ea2';
  const roseColRgb = isDracula ? '223, 144, 169' : '221, 142, 162';
  const errCol = isDracula ? '#e6858a' : '#e88a76';
  const errColRgb = isDracula ? '230, 133, 138' : '232, 138, 118';
  const artPaper = isDracula ? '#a99eba' : isJade ? '#9cb3ae' : '#b5aa94';
  const sceneVeil = isDracula ? 'rgba(22, 18, 29, 0.50)' : isJade ? 'rgba(14, 22, 23, 0.50)' : 'rgba(20, 20, 24, 0.50)';

  return `
:root:root, html:root, html.qc-ao, body, .hud-khung, .ui-modal, .bnv, .ui-trade {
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
  --ui-muted: ${muted} !important;
  --vien-muc: ${line} !important;
  --vien-hud: ${line} !important;
  --ui-line: ${line} !important;
  --ui-line-strong: ${lineStrong} !important;
  --ui-line-inner: ${lineInner} !important;
  --chu-do: ${accent} !important;
  --ui-accent: ${accent} !important;
  --ui-accent-rgb: ${accentRgb} !important;
  --ui-accent-fill: ${primaryBg} !important;
  --ui-on-accent: ${onAccent} !important;
  --ui-on-tint: ${onTint} !important;
  --ui-gold: ${goldCol} !important;
  --ui-gold-rgb: ${goldColRgb} !important;
  --ui-rose: ${roseCol} !important;
  --ui-rose-rgb: ${roseColRgb} !important;
  --ui-jade: ${greenPos} !important;
  --ui-jade-rgb: ${greenPosRgb} !important;
  --ui-orange: ${warnCol} !important;
  --ui-orange-rgb: ${warnColRgb} !important;
  --ngoc-luc: ${greenPos} !important;
  --ui-tone-green: ${p2} !important;
  --ui-tone-teal: ${cyanOpen} !important;
  --ui-tone-blue: ${p3} !important;
  --ui-tone-purple: ${p4} !important;
  --ui-tone-rose: ${roseCol} !important;
  --ui-tone-red: ${errCol} !important;
  --ui-tone-orange: ${warnCol} !important;
  --ui-tone-gold: ${goldCol} !important;
  --ui-tone-gray: ${inkSoft} !important;
  --ui-grade-2: ${p2} !important;
  --ui-grade-3: ${p3} !important;
  --ui-grade-4: ${p4} !important;
  --ui-grade-5: ${p5} !important;
  --ui-grade-6: ${p6} !important;
  --ui-grade-7: ${p7} !important;
  --ui-grade-8: ${p8} !important;
  --pham-1: ${p1} !important;
  --pham-2: ${p2} !important;
  --pham-3: ${p3} !important;
  --pham-4: ${p4} !important;
  --pham-5: ${p5} !important;
  --pham-6: ${p6} !important;
  --pham-7: ${p7} !important;
  --pham-8: ${p8} !important;
  --art-paper: ${artPaper} !important;
  --ui-bar-green: #76a692 !important;
  --scene-veil: ${sceneVeil} !important;
  --stage-veil: .45 !important;
  --sinh: ${p2} !important;
  --khac: ${errCol} !important;
  --ink-art-filter: invert(1) hue-rotate(180deg) brightness(.70) !important;
  --ink-art-blend: screen !important;
}
.hud-khung, .ui-modal, .ui-modal.mod-kit-modal, .bnv, .ui-trade, .ui-trade-detail,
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

/* Cuộn giấy QCBH (Nhân vật + Ngự linh) đồng bộ nền tối bằng background-blend-mode: multiply
   -> biến giấy sáng menu/giay.webp thành cuộn lụa mực tối sang trọng mà vẫn giữ nguyên 100% màu chân dung & biểu tượng đồ! */
.cdm > .hud-khung.bnv,
html .cdm > .hud-khung.bnv,
:root:root .hud-man > .ui-familiar:has(>.ui-modal-body>.fam-lay),
html .ui-familiar {
  background-color: ${paper} !important;
  background-blend-mode: multiply !important;
  color: ${ink} !important;
  --giay: ${paper} !important;
  --ui-paper: ${paper} !important;
  --ui-surface: ${surface} !important;
  --muc: ${ink} !important;
  --ui-ink: ${ink} !important;
  --muc-nhat: ${inkSoft} !important;
  --ui-ink-soft: ${inkSoft} !important;
  --vien-muc: ${line} !important;
  --ui-line: ${line} !important;
  --chu-do: ${accent} !important;
  --ui-accent: ${accent} !important;
}
.cdm .bnv-trai,
.cdm .bnv-trai :is(.bnv-dong, .bnv-muc, .bnv-ten, .bnv-phu, .hud-phu, span, div, b, strong),
.cdm .cd-mod,
.ui-familiar :is(.fam-lay, .fam-detail, .fam-head, .fam-body, .fam-card, .fam-sec, .fam-box, .fam-stat, .fam-hrow, .fam-note, .hud-phu, p, span, div, dt, dd) {
  color: inherit;
}
.cdm .bnv-trai .hud-phu,
.cdm .bnv-trai .bnv-phu,
.ui-familiar .hud-phu,
.ui-familiar small,
.ui-familiar .fam-sub {
  color: ${inkSoft} !important;
}
.cdm .bnv-trai .bnv-radar text,
.cdm .bnv-trai svg text {
  fill: ${ink} !important;
}

/* Đổi các thẻ giấy sáng của QCBH trong Kinh lịch, Nhân mạch, Vật phẩm, Mod & Ngự linh sang nền tối sắc nét */
.cd-kl li {
  border-image: none !important;
  background: ${surface} !important;
  border: 1px solid ${line} !important;
  border-radius: 4px !important;
  color: ${ink} !important;
}
.cd-kl h2 > small,
.cd-kl-trong {
  color: ${inkSoft} !important;
}
.cdm .bnv-tui {
  border-image: none !important;
  border: 1px solid ${line} !important;
  border-radius: 4px !important;
  background: rgba(0, 0, 0, 0.24) !important;
  padding: 6px !important;
}
.cdm .bnv > .cd-qh {
  --qh-chu: ${ink} !important;
  --vien-muc: ${line} !important;
  color: ${ink} !important;
}
.cd-qh .rel-root-card,
.cd-qh .rel-tree .rel-card,
.cd-qh .rel-leaf > .rel-card,
.cd-qh .rel-detail-npc {
  border-image: none !important;
  background: ${surface} !important;
  border: 1px solid ${line} !important;
  border-radius: 4px !important;
  color: ${ink} !important;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.32) !important;
}
.cd-qh .rel-root-card :is(b, .rel-card-ten, .rel-card-luc, .rel-card-the),
.cd-qh .rel-tree .rel-card :is(b, strong, .rel-card-ten, .rel-card-luc, .rel-card-the),
.cd-qh .rel-detail-npc :is(b, strong, th, td, p, div, span) {
  color: ${ink} !important;
}
.cd-qh .rel-tree .rel-card :is(.hud-phu, .rel-card-phu),
.cd-qh .rel-detail-npc .hud-phu {
  color: ${inkSoft} !important;
}
.cd-qh .rel-tree .rel-card.dang-chon,
.cd-qh .rel-leaf.chon > .rel-card,
.cd-qh .rel-leaf[aria-selected="true"] > .rel-card {
  border-color: ${accent} !important;
  background: ${accentSoft} !important;
  box-shadow: 0 0 0 1.5px ${accent} !important;
}
/* Thanh tab con trong Nhân vật -> Mod (Tạo hình, Hồng Trần Tiên, Thiên cơ, Linh vận, Biến số) trên cuộn tối */
.cdm :is(.cd-mod, .bnv-mod) .bnv-the > button,
.cdm :is(.cd-mod, .bnv-mod) [role="tab"] {
  background: transparent !important;
  border-image: none !important;
  color: ${inkSoft} !important;
  border-bottom: 2px solid transparent !important;
}
.cdm :is(.cd-mod, .bnv-mod) .bnv-the > button:hover,
.cdm :is(.cd-mod, .bnv-mod) [role="tab"]:hover {
  color: #ffffff !important;
  background: ${accentSoft} !important;
}
.cdm :is(.cd-mod, .bnv-mod) .bnv-the > button:is(.dang-chon, .chon, [aria-selected="true"]),
.cdm :is(.cd-mod, .bnv-mod) [role="tab"][aria-selected="true"] {
  background: ${accentSoft} !important;
  color: ${accent} !important;
  border-bottom: 2px solid ${accent} !important;
  font-weight: 700 !important;
}
/* Ngự linh (ui-familiar) theo QCBH — dùng đúng class thật của 0.3.5n (.fam-stat, .fam-sk, .fam-opt-card, .fam-tabs, .fam-hrow...) */
:root:root .ui-familiar .fam-lay .fam-hrow,
.ui-familiar :is(.fam-stat, .fam-sk, .fam-opt-card, .fam-card, .fam-row, .fam-study-row, .fam-rare-row, .fam-bm-b, .fam-aux-slot) {
  border-image: none !important;
  background: ${surface} !important;
  border: 1px solid ${lineInner} !important;
  border-radius: 4px !important;
  color: ${ink} !important;
  box-shadow: none !important;
}
.ui-familiar :is(.fam-name, .fam-stat-v, .fam-sk-n, .fam-bm-h, .fam-bond-h, .fam-row-n, .fam-hrow-n, .fam-kv b, .fam-kv strong) {
  color: ${ink} !important;
}
.ui-familiar :is(.fam-stat-l, .fam-hint, .fam-sk-sum, .fam-sk-meta, .fam-bm-d, .fam-exp-t, .fam-row-d, .fam-opt-m, .fam-kv, .fam-stock-text, .fam-hrow-c) {
  color: ${inkSoft} !important;
}
.ui-familiar :is(.fam-tabs, .fam-views) > button {
  background: transparent !important;
  border-image: none !important;
  color: ${inkSoft} !important;
  border-bottom: 2px solid transparent !important;
}
.ui-familiar :is(.fam-tabs, .fam-views) > button:hover {
  color: #ffffff !important;
  background: ${accentSoft} !important;
}
.ui-familiar :is(.fam-tabs, .fam-views) > button:is(.dang-chon, .chon, .sel, [aria-selected="true"]) {
  background: ${accentSoft} !important;
  color: ${accent} !important;
  border-bottom: 2px solid ${accent} !important;
  font-weight: 700 !important;
}
:root:root .ui-familiar .fam-lay .fam-hrow.sel,
.ui-familiar :is(.fam-opt-card, .fam-sk, .fam-card):is(.sel, .is-on, .dang-chon, [aria-pressed="true"]) {
  border-image: none !important;
  background: ${accentSoft} !important;
  border: 1.5px solid ${accent} !important;
  color: #ffffff !important;
}
.ui-select > .ui-prefix {
  color: ${inkSoft} !important;
  margin-right: 4px !important;
}
.ui-toggle.bat > span {
  color: ${accent} !important;
}
.cdm .vkcn-inline-banner,
.cdm .bnv-trai .vkcn-alert {
  background: ${surface} !important;
  border: 1px solid ${line} !important;
  border-left: 3.5px solid ${accent} !important;
  color: ${ink} !important;
}
.cdm .vkcn-inline-banner span {
  color: ${ink} !important;
}
.cdm .vkcn-inline-banner button {
  background: ${primaryBg} !important;
  border-color: ${primaryBorder} !important;
  color: #ffffff !important;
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
/* Các nút gốc khác trong .hud-khung / .ui-modal (.noi-nhom-gap, Cảnh trí, Thành chủ, v.v.) tự ăn biến màu --giay/--vien-muc/--muc-nhat của 0.3.7d, không ép đóng khung toàn cục */

/* Giữ nguyên công tắc bật/tắt Mod (.mod-sw), mũi tên xếp thứ tự (.mod-xep button) và checkbox rõ nét trong màn hình Mods */
.ui-modal .mod-xep button,
.ui-modal .mod-nut-icon {
  background: transparent !important;
  border: 1px solid transparent !important;
  color: ${inkSoft} !important;
  box-shadow: none !important;
}
.ui-modal .mod-xep button:hover:not(:disabled),
.ui-modal .mod-nut-icon:hover:not(:disabled) {
  background: ${accentSoft} !important;
  border-color: ${accent} !important;
  color: ${accent} !important;
  box-shadow: none !important;
}
.ui-modal button.mod-sw {
  background: rgba(${inkRgb}, 0.14) !important;
  border: 1px solid ${lineStrong} !important;
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.35) !important;
  padding: 0 !important;
}
.ui-modal button.mod-sw:after {
  background: ${inkSoft} !important;
}
.ui-modal button.mod-sw.on {
  background: ${primaryBg} !important;
  border-color: ${accent} !important;
  box-shadow: 0 0 0 1px rgba(${accentRgb}, 0.25) !important;
}
.ui-modal button.mod-sw.on:after {
  background: ${onAccent} !important;
}
.ui-modal button.mod-sw:hover:not(:disabled) {
  border-color: ${accent} !important;
}
.mod-kit input[type="checkbox"]:checked,
:is(.ui-popup, .menu-dialog, .ui-modal) input[type="checkbox"]:checked {
  border-color: ${accent} !important;
  background-color: ${primaryBg} !important;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'%3E%3Cpath d='M5 .5 9.5 5 5 9.5.5 5z' fill='%23f4eefc'/%3E%3C/svg%3E") !important;
}

/* Trạng thái RÊ CHUỘT (Hover) & NHẤN XUỐNG (Active) cho nút chưa chọn — không đè lên nút đang bật (.btn-primary / .nut-chinh / .is-on / .btn-danger) */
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

/* NÚT ĐANG CHỌN / ĐANG BẬT (Active / Selected) — đồng nhất kích thước, tông tím/ngọc trầm sang kiểu 0.3.7d */
html :is(.btn-primary, .nut-chinh, .btn-act.btn-primary, .qlth-upd-btn.is-primary, .kmsl-goal-btn.is-on, .kmsl-opt-btn.is-on, .kmsl-tag-btn.is-on, .sth-qbtn.is-on, .sth-shop-chip.is-on, .tddt-city-shop-btn.is-on, .vkcn-chip.is-on, .btn-act.is-on, .btn-act[aria-pressed="true"], .hud-mod-nav-btn.dang-mo):not(:disabled),
html.qc-ao :is(.hud-khung, .ui-modal, .qlth-root, .tddt-root, .sth-root, .kmsl-root, .qlth-mods-bar) :is(.btn-primary, .nut-chinh, .btn-act.btn-primary, .qlth-upd-btn.is-primary, .is-on, [aria-pressed="true"]):not(:disabled) {
  background: ${primaryBg} !important;
  background-image: none !important;
  border-image: none !important;
  color: ${onAccent} !important;
  font-weight: 700 !important;
  border: 1px solid ${primaryBorder} !important;
  box-shadow: 0 1px 3px ${primaryGlow} !important;
}
html :is(.btn-primary, .nut-chinh, .btn-act.btn-primary, .qlth-upd-btn.is-primary, .is-on, [aria-pressed="true"]):hover:not(:disabled),
html.qc-ao :is(.hud-khung, .ui-modal, .qlth-root, .tddt-root, .sth-root, .kmsl-root, .qlth-mods-bar) :is(.btn-primary, .nut-chinh, .btn-act.btn-primary, .qlth-upd-btn.is-primary, .is-on, [aria-pressed="true"]):hover:not(:disabled) {
  background: ${primaryHover} !important;
  border-color: ${accent} !important;
  color: ${onAccent} !important;
  box-shadow: 0 2px 6px ${primaryGlow} !important;
}
/* Công tắc Tự cập nhật giữ nền trong suốt không đóng khung nút */
html .qlth-upd-sw-wrap,
html.qc-ao .qlth-upd-sw-wrap,
html .qlth-upd-sw-wrap:hover,
html.qc-ao .qlth-upd-sw-wrap:hover {
  background: transparent !important;
  background-image: none !important;
  border: 0 !important;
  box-shadow: none !important;
  color: ${ink} !important;
  padding: 2px 0 !important;
}

/* Nút Xóa lọc / Nguy hiểm trên nền tối */
html .btn-danger:not(:disabled) {
  background: rgba(${errColRgb}, 0.14) !important;
  border: 1px solid rgba(${errColRgb}, 0.52) !important;
  color: ${errCol} !important;
  font-weight: 600 !important;
}
html .btn-danger:hover:not(:disabled) {
  background: #9e353d !important;
  border-color: ${errCol} !important;
  color: ${onAccent} !important;
}

.linh-thach b, .ui-shop-facts .linh-thach b {
  color: ${greenPos} !important;
}

/* Màu phẩm chất vật phẩm hài hòa kiểu thủy mặc tối 0.3.7d */
:is(.bnv-pham, .ten-vat, .bm-pham, .pham-2).pham-2 { color: ${p2} !important; }
:is(.bnv-pham, .ten-vat, .bm-pham, .pham-3).pham-3 { color: ${p3} !important; }
:is(.bnv-pham, .ten-vat, .bm-pham, .pham-4).pham-4 { color: ${p4} !important; }
:is(.bnv-pham, .ten-vat, .bm-pham, .pham-5).pham-5 { color: ${p5} !important; }
:is(.bnv-pham, .ten-vat, .bm-pham, .pham-6).pham-6 { color: ${p6} !important; }
:is(.bnv-pham, .ten-vat, .bm-pham, .pham-7).pham-7 { color: ${p7} !important; }
:is(.bnv-pham, .ten-vat, .bm-pham, .pham-8).pham-8 {
  color: ${p8} !important;
  background-image: linear-gradient(100deg, ${p3} 0%, ${p8} 30%, ${p6} 56%, ${p4} 80%, ${p2} 100%) !important;
  -webkit-background-clip: text !important;
  background-clip: text !important;
  -webkit-text-fill-color: transparent !important;
  filter: drop-shadow(0 0 1.5px rgba(${accentRgb}, 0.32));
}
:is(.bnv-o, .bnv-tt-anh, [data-ui="item_tile"]):not([data-sth-tier]):is(.pham-2, .pham-3, .pham-4, .pham-5, .pham-6, .pham-7, .pham-8) {
  background-color: color-mix(in srgb, var(--pc, ${p4}) 12%, ${surface}) !important;
  border-color: color-mix(in srgb, var(--pc, ${p4}) 60%, ${surface}) !important;
  box-shadow: inset 0 0 8px color-mix(in srgb, var(--pc, ${p4}) 16%, transparent) !important;
}
:is(.bnv-o, .bnv-tt-anh, [data-ui="item_tile"]):not([data-sth-tier]).pham-8 {
  border-color: ${p8} !important;
  box-shadow: 0 0 6px rgba(${goldColRgb}, 0.32), 0 0 10px rgba(${accentRgb}, 0.28) !important;
}
.km-manh:is(.pham-2, .pham-3, .pham-4, .pham-5, .pham-6, .pham-7, .pham-8) {
  border-color: color-mix(in srgb, var(--pc, ${p4}) 60%, ${surface}) !important;
}

/* Nâng tương phản cho màu tiền tệ, mũi tên thương hội, nhãn trạng thái & chữ phụ trên nền tối */
.sth-tip-row.is-up { color: ${greenPos} !important; }
.sth-tip-row.is-open { color: ${cyanOpen} !important; }
.sth-tip-row.is-tribe { color: ${p4} !important; }
.sth-tip-row.is-down { color: ${errCol} !important; }
.sth-tip-row.is-gold { color: ${goldCol} !important; }
.sth-tip-row.is-blue { color: ${p3} !important; }
.sth-tip-row.is-muted, .sth-qlabel, .tddt-shop-sep { color: ${inkSoft} !important; }
.sth-tip-tag {
  background-color: rgba(${warnColRgb}, 0.16) !important;
  color: ${warnCol} !important;
}
.sth-badge.is-funds {
  background-color: rgba(${greenPosRgb}, 0.14) !important;
  border-color: rgba(${greenPosRgb}, 0.42) !important;
  color: ${greenPos} !important;
}
.sth-badge.is-funds-low {
  background-color: rgba(${warnColRgb}, 0.15) !important;
  border-color: rgba(${warnColRgb}, 0.42) !important;
  color: ${warnCol} !important;
}
.sth-travel-time.is-med { color: ${warnCol} !important; }
.sth-travel-time.is-long { color: ${p6} !important; }
.tddt-inshop-market-btn {
  border-color: ${accent} !important;
  color: ${accent} !important;
}
.tddt-pill.is-ok {
  background-color: rgba(${greenPosRgb}, 0.14) !important;
  border-color: rgba(${greenPosRgb}, 0.42) !important;
  color: ${greenPos} !important;
}
.tddt-pill.is-warn {
  background-color: rgba(${warnColRgb}, 0.15) !important;
  border-color: rgba(${warnColRgb}, 0.44) !important;
  color: ${warnCol} !important;
}
.tddt-pill.is-seal {
  background-color: rgba(${accentRgb}, 0.16) !important;
  border-color: rgba(${accentRgb}, 0.46) !important;
  color: ${p4} !important;
}
.qlth-ok-line { color: ${greenPos} !important; }
.qlth-warn-line { color: ${errCol} !important; }

/* Đảm bảo toàn bộ thẻ sub-mod (Khắc Ấn Linh Vận, Thiên Đạo Biến Số, Thiên Cơ, Cẩm Nang...) rõ nét 100% trên nền tối kể cả trong cuộn giấy QCBH */
.kalv-root, .kalv-card, .kalv-affix-item, .kalv-stat-box,
.tdbs-root, .tdbs-card, .tdbs-era, .tclc-root, .tclc-card, .vkcn-root, .vkcn-card,
.tmtq-root, .tmtq-card, .gtbn-root, .gtbn-card, .tdcs-root, .tdcs-card, .thts-root, .thts-card {
  color: ${ink} !important;
}
/* Giữ nguyên màu viền & gradient phân bậc của .kalv-affix-item và .kalv-stat-box để Dark Mode vẫn rực rỡ hiệu ứng như Light Mode */
.kalv-card,
.tdbs-card, .tclc-card, .vkcn-card, .tmtq-card, .gtbn-card, .tdcs-card, .thts-card {
  background: ${surface} !important;
  background-image: none !important;
  border-color: ${lineInner} !important;
}
:is(.kalv-root, .tdbs-root, .tclc-root, .vkcn-root, .tmtq-root, .gtbn-root, .tdcs-root) :is(h1, h2, h3, label, .ui-text, .ui-text-heading, .ui-toggle, .ui-toggle span, .ui-select-prefix, .ui-check, .ui-check span, strong, b) {
  color: ${ink} !important;
}
:is(.kalv-root, .tdbs-root, .tclc-root, .vkcn-root) :is(.ui-text-muted, .hud-phu, small, .kalv-stat-label, .kalv-meta, .tdbs-sub, .tclc-sub, .vkcn-sub, .tmtq-sub, .gtbn-sub, .tddt-sub) {
  color: ${inkSoft} !important;
}
.tdbs-era {
  background: ${surface} !important;
  background-image: none !important;
  border: 1px solid ${line} !important;
  border-left: 4px solid ${greenPos} !important;
}
.tdbs-era.is-normal {
  border-left-color: ${warnCol} !important;
}
.tdbs-era.is-drought {
  border-left-color: ${errCol} !important;
}
.tdbs-era-title { color: ${greenPos} !important; }
.tdbs-era.is-normal .tdbs-era-title { color: ${warnCol} !important; }
.tdbs-era.is-drought .tdbs-era-title { color: ${errCol} !important; }

/* Vá bổ sung Dracula / Dark Mode cho Động Phủ Tùy Thân, nút dấu ?, Thiên Cơ gợi ý, hộp lỗi & dropdown select */
.tddt-natal-slot,
.tddt-confirm-body,
.qlth-err-item,
.qlth-backup-row,
.qlth-toggle-row,
.qlth-preview-box {
  background: ${surface} !important;
  border-color: ${lineInner} !important;
  color: ${ink} !important;
}
.tddt-natal-slot.is-filled {
  border-left-color: ${warnCol} !important;
}
.tddt-box.is-unlocked {
  background: rgba(${greenPosRgb}, 0.1) !important;
  border-color: rgba(${greenPosRgb}, 0.42) !important;
}
.tddt-box.is-gold {
  background: rgba(${goldColRgb}, 0.12) !important;
  border-color: rgba(${goldColRgb}, 0.44) !important;
}
.tddt-box.is-red {
  background: rgba(${errColRgb}, 0.13) !important;
  border-color: rgba(${errColRgb}, 0.46) !important;
}
.tddt-modal-help-btn {
  background: ${surfaceBtn} !important;
  color: ${ink} !important;
  border-color: ${line} !important;
}
.tddt-modal-help-btn:hover,
.tddt-modal-help-btn[aria-expanded="true"] {
  background: ${surfaceHover} !important;
  border-color: ${accent} !important;
  color: ${accent} !important;
}
.tddt-help-popover,
.ui-hover-tip.tddt-native-tip,
.tclc-tip {
  background: ${paper} !important;
  color: ${ink} !important;
  border-color: ${line} !important;
  border-left-color: ${accent} !important;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.52) !important;
}
.tclc-hint-bar,
.tclc-bar,
.tclc-inline-bar {
  background: ${surface} !important;
  border-color: ${lineInner} !important;
  color: ${ink} !important;
}
.tclc-badge.is-safe, .tclc-tag.is-safe {
  background: rgba(${greenPosRgb}, 0.14) !important;
  color: ${greenPos} !important;
  border-color: rgba(${greenPosRgb}, 0.42) !important;
}
.tclc-badge.is-warn, .tclc-tag.is-warn {
  background: rgba(${warnColRgb}, 0.15) !important;
  color: ${warnCol} !important;
  border-color: rgba(${warnColRgb}, 0.44) !important;
}
.tclc-badge.is-danger, .tclc-tag.is-danger {
  background: rgba(${errColRgb}, 0.15) !important;
  color: ${errCol} !important;
  border-color: rgba(${errColRgb}, 0.46) !important;
}
select option {
  background: ${surface} !important;
  color: ${ink} !important;
}
button:disabled,
.btn-act:disabled {
  color: ${inkSoft} !important;
  opacity: 0.72 !important;
}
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
  disableQcbhCharUi = false,
  compactOnePageStats = true,
  fixQcbhAvatar = true,
  blockQcbhPortraits = true,
  disableQcbhBlur = true,
  hideDongTuNav = true,
  hideDuplicateAssistants = true,
  stabilizeDocHanh = true,
} = {}) {
  const parts = [];

  // Luôn vá lỗi Hồng Trần Tiên đè chữ bảng Tác dụng trong cột chi tiết Tiệm (.ui-trade-detail .bnv-tt-bang)
  parts.push(`
:root:root .ui-trade-detail .ui-trade-detail-info { overflow-x: hidden !important; }
:root:root .ui-trade-detail .bnv-tt-bang > div {
  display: flex !important;
  flex-wrap: wrap !important;
  justify-content: space-between !important;
  align-items: baseline !important;
  gap: 2px 8px !important;
  min-width: 0 !important;
}
:root:root .ui-trade-detail .bnv-tt-bang dt { flex: 0 1 auto !important; white-space: normal !important; min-width: 0 !important; }
:root:root .ui-trade-detail .bnv-tt-bang dd { flex: 1 1 auto !important; min-width: 0 !important; text-align: right !important; white-space: normal !important; overflow-wrap: anywhere !important; }
:root:root .ui-trade-detail .bnv-tt-bang dd > span,
:root:root .ui-trade-detail .bnv-tt-bang dd > b { white-space: normal !important; }`);

  if (disableQcbhBlur) {
    parts.push(`
.cdm-moi {
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  background: rgba(10, 13, 14, 0.72) !important;
}`);
  }

  if (disableQcbhCharUi) {
    parts.push(`
/* Tắt riêng giao diện cuộn giấy Nhân vật của QCBH -> dùng khung Nhân vật phẳng gọn nhẹ, giữ mọi phần khác của QCBH */
.cdm > .hud-khung.bnv,
html .cdm > .hud-khung.bnv {
  background-image: none !important;
  background-color: var(--giay, #f0e9d6) !important;
  background-blend-mode: normal !important;
  border-image: none !important;
  border: 1px solid var(--vien-muc, rgba(43, 43, 43, 0.42)) !important;
  border-radius: 4px !important;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.36) !important;
  padding: 12px 16px !important;
  width: min(1160px, 95vw) !important;
  max-width: 95vw !important;
  max-height: 92dvh !important;
  display: flex !important;
  flex-direction: column !important;
}
.cdm > .hud-khung.bnv::before,
.cdm > .hud-khung.bnv::after,
.cdm .cd-truc,
.cdm .cd-hinh,
.cdm .cd-tuong,
.cdm .cd-ky-ten {
  display: none !important;
}
/* Biến cột nút dọc .cd-cot của QCBH thành hàng thẻ ngang gọn trên đầu khung để mọi tab (Thuộc tính..Mod) bấm mượt và không chiếm bề ngang */
.cdm .cd-cot {
  position: static !important;
  inset: auto !important;
  transform: none !important;
  width: auto !important;
  height: auto !important;
  display: flex !important;
  flex-direction: row !important;
  flex-wrap: wrap !important;
  align-items: center !important;
  gap: 6px !important;
  padding: 0 36px 8px 0 !important;
  margin: 0 0 8px 0 !important;
  border-bottom: 1px solid var(--vien-hud, rgba(43, 43, 43, 0.24)) !important;
  background: none !important;
}
.cdm .cd-cot > button {
  position: static !important;
  width: auto !important;
  height: 30px !important;
  min-height: 30px !important;
  padding: 0 12px !important;
  margin: 0 !important;
  display: inline-flex !important;
  flex-direction: row !important;
  align-items: center !important;
  gap: 5px !important;
  border-radius: 3px !important;
  border-image: none !important;
  background-image: none !important;
  font-size: calc(13px * var(--co-chu, 1)) !important;
}
.cdm .cd-cot > button :is(img, .cd-cot-anh, .cd-icon, picture) {
  display: none !important;
}
.cdm .bnv[data-cd] > .bnv-than,
.cdm-moi .bnv[data-cd="mod"] > .cd-mod,
.cdm .bnv > .cd-kl,
.cdm .bnv > .cd-qh {
  margin-left: 0 !important;
}`);
  }

  if (compactOnePageStats) {
    parts.push(`
/* Thu gọn thẻ Thuộc tính để hiển thị trọn vẹn trong 1 trang mà không cần cuộn dọc (cả khung gốc lẫn QCBH) */
@media (min-width: 1100px) and (min-height: 620px) {
  .bnv .bnv-trai > .bnv-trai-cuon,
  .cdm .bnv[data-cd="thuoc_tinh"] .bnv-trai > .bnv-trai-cuon {
    padding-top: 2px !important;
    padding-bottom: 2px !important;
    column-gap: 24px !important;
    font-size: calc(12.5px * var(--co-chu, 1)) !important;
    line-height: 1.24 !important;
  }
  .bnv .bnv-trai-cuon .ui-collapse,
  .cdm .bnv[data-cd="thuoc_tinh"] .ui-collapse {
    margin: 0 0 5px !important;
  }
  .bnv .bnv-trai-cuon .ui-collapse-dau,
  .cdm .bnv[data-cd="thuoc_tinh"] .ui-collapse-dau {
    padding: 2px 6px !important;
    margin-bottom: 3px !important;
    min-height: 22px !important;
  }
  .bnv .bnv-trai-cuon .bnv-dong,
  .cdm .bnv[data-cd="thuoc_tinh"] .bnv-dong {
    padding-top: 1px !important;
    padding-bottom: 1px !important;
    line-height: 1.24 !important;
  }
  .bnv .bnv-trai-cuon .bnv-radar,
  .cdm .bnv[data-cd="thuoc_tinh"] .bnv-radar {
    max-height: 142px !important;
    margin: 2px auto 4px !important;
  }
  .bnv .bnv-trai-cuon .bnv-radar svg,
  .cdm .bnv[data-cd="thuoc_tinh"] .bnv-radar svg {
    max-height: 138px !important;
    width: auto !important;
  }
  .bnv .bnv-trai-cuon .qlth-main-badge-host {
    margin-bottom: 4px !important;
  }
  .cdm .bnv[data-cd="thuoc_tinh"] .bnv-trai-cuon img {
    max-height: 112px !important;
    width: auto !important;
  }
  .cdm .bnv[data-cd="thuoc_tinh"] .vkcn-inline-banner {
    padding: 4px 8px !important;
    margin-top: 4px !important;
  }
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
  /* Cân đối Thuộc tính: giới hạn bề rộng đọc chuẩn (<= 1080px, căn giữa cuộn), chống thưa rời rạc và chống cắt đôi khối / biểu đồ Radar giữa các cột! */
  .cdm .bnv[data-cd="thuoc_tinh"] .bnv-trai > .bnv-trai-cuon {
    max-width: 1080px !important;
    margin: 0 auto !important;
    columns: 3 270px !important;
    column-gap: 32px !important;
  }
  .cdm .bnv[data-cd="thuoc_tinh"] .bnv-trai-cuon > *,
  .cdm .bnv[data-cd="thuoc_tinh"] .ui-collapse,
  .cdm .bnv[data-cd="thuoc_tinh"] .bnv-radar,
  .cdm .bnv[data-cd="thuoc_tinh"] .qlth-main-badge-host,
  .cdm .bnv[data-cd="thuoc_tinh"] .vkcn-inline-banner {
    break-inside: avoid !important;
    page-break-inside: avoid !important;
  }
  .cdm .bnv[data-cd="thuoc_tinh"] .ui-collapse {
    margin: 0 0 10px !important;
  }
  /* Chống tràn chữ (tên thế lực / phàm nhân) ra khỏi đáy thẻ Nhân mạch trong QCBH */
  .cd-qh .rel-tree .rel-card,
  .cd-qh .rel-leaf > .rel-card {
    height: auto !important;
    min-height: 84px !important;
    padding: 8px 10px !important;
    overflow: hidden !important;
  }
  /* Gọn hàng nút Bán Nhanh / Cửa Hàng của Trợ Lý Mèo phía trên túi đồ Vật phẩm để đều mắt hơn */
  .cdm .htt-ban-khung,
  .cdm .htt-ban-tui {
    justify-content: flex-start !important;
    gap: 8px !important;
  }
}
/* Bảo đảm thanh 5 nút mod luôn nằm đúng luồng trên HUD phải, không che đè hộp con bên dưới */
#hud .hud-phai > .hud-mod-nav-group:not(.is-inline) {
  position: relative !important;
  flex: none !important;
  z-index: 3 !important;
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
