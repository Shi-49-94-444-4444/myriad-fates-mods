// Lõi điều phối dùng chung cho Thiên Đạo Đại Tu:
// - 1 MutationObserver duy nhất (gom nhịp theo rAF, tự tạm nghỉ khi hộp thoại lớn đang mở)
// - 1 tt.subscribe duy nhất (phân phối sạch, tránh chạy chồng logic gây slow-motion)
// - Đọc động danh sách cảnh giới (CANH_GIOI) và phẩm chất (PHAM) từ 0.3.5n -> tương thích mọi mod thêm cảnh giới như Hồng Trần Tiên

export const SUITE_ID = 'thien_dao_dai_tu';
const KEY_MODULES = `mod:${SUITE_ID}:modules`;

export const DEFAULT_MODULE_PREFS = Object.freeze({
  chinh_sua: true,
  gian_thuong: true,
  thuong_hoi: true,
  cam_nang_do_giam: true,
  thien_co: true,
  linh_van: true,
  dong_phu_luan_hoi: true,
});

export const MODULE_CATALOG = Object.freeze([
  { id: 'thuong_hoi', name: 'Sổ Thương Hội & Tiệm', desc: 'Tra tuyến buôn, nút Thương hội ngay trong Tiệm, chuyển tiệm trong thành, nhãn tránh trùng 6 kho và viền đồ xịn.' },
  { id: 'gian_thuong', name: '4 Chế Độ Gian Thương & Dọn Kho', desc: 'Khóa giá, khóa lượng theo tiệm, trễ hạ giá, nút +10/+100 và bán nhanh từ xa 1 chạm.' },
  { id: 'cam_nang_do_giam', name: 'Vạn Kiếp Cẩm Nang & Đồ Giám', desc: 'Tính % 4 nghề + khảo hạch, Đồ Giám 34+ kỳ vật từ 2 Wiki và gợi ý theo đúng cảnh giới.' },
  { id: 'dong_phu_luan_hoi', name: 'Động Phủ Luân Hồi', desc: 'Động Phủ Luân Hồi tách riêng khỏi động phủ bản đồ & Tông chủ, đi theo nhân vật & giữ trọn đồ/sơn trang qua luân hồi.' },
  { id: 'thien_co', name: 'Thiên Cơ Lựa Chọn', desc: 'Xem trước kết quả lựa chọn, chú giải khi rê chuột và bảng % rơi đồ kèm ảnh khi săn quái.' },
  { id: 'chinh_sua', name: 'Thiên Đạo Chỉnh Sửa', desc: 'Chỉnh cảnh giới động (hỗ trợ cả Hồng Trần Tiên), chỉ số, thêm vật phẩm, tiện ích vốn tiệm & hàng tiệm.' },
  { id: 'linh_van', name: 'Khắc Ấn Linh Vận', desc: '10 bậc (Linh Ấn tới Hồng Mông, Chung Yên, Đạo Bảo, Chí Cao, Thiên Đạo Công Nhận) gồm 76 dòng khắc ấn kèm điển tích khi rê chuột cho công pháp, pháp khí, phương tiện & trữ vật.' },
]);

export function normalizeModulePrefs(raw) {
  const out = { ...DEFAULT_MODULE_PREFS };
  if (raw && typeof raw === 'object') {
    for (const k of Object.keys(DEFAULT_MODULE_PREFS)) {
      if (typeof raw[k] === 'boolean') out[k] = raw[k];
    }
  }
  return out;
}

export function loadModulePrefs() {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_MODULE_PREFS };
    return normalizeModulePrefs(JSON.parse(localStorage.getItem(KEY_MODULES) || 'null'));
  } catch {
    return { ...DEFAULT_MODULE_PREFS };
  }
}

export function saveModulePrefs(prefs) {
  const clean = normalizeModulePrefs(prefs);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(KEY_MODULES, JSON.stringify(clean));
    }
  } catch {}
  return clean;
}

const KEY_OPTS_SNAP = `mod:${SUITE_ID}:opts_snap`;

/**
 * Đồng bộ 2 chiều giữa tùy chọn gốc trong `Cấu hình -> Mods` (`mod.options`) với `localStorage`:
 * - Nếu người chơi vừa gạt công tắc trong `Cấu hình -> Mods` (mod.options thay đổi), ưu tiên lấy giá trị từ màn Mods.
 * - Nếu chưa đổi màn Mods, giữ nguyên chỉnh tay trong thẻ `Đại Tu -> Mô-đun`.
 */
export function syncModulePrefsFromModOptions(modOptions) {
  if (!modOptions || typeof modOptions !== 'object') return loadModulePrefs();
  const fromOpts = {};
  let hasAny = false;
  for (const k of Object.keys(DEFAULT_MODULE_PREFS)) {
    if (typeof modOptions[k] === 'boolean') {
      fromOpts[k] = modOptions[k];
      hasAny = true;
    }
  }
  if (!hasAny) return loadModulePrefs();
  const snap = JSON.stringify(fromOpts);
  try {
    if (typeof localStorage !== 'undefined') {
      const prev = localStorage.getItem(KEY_OPTS_SNAP);
      if (prev !== snap) {
        localStorage.setItem(KEY_OPTS_SNAP, snap);
        return saveModulePrefs({ ...loadModulePrefs(), ...fromOpts });
      }
    }
  } catch {}
  return loadModulePrefs();
}

const FALLBACK_REALMS = [
  { index: 0, id: 'pham_nhan', ten: 'Phàm Nhân' },
  { index: 1, id: 'luyen_khi', ten: 'Luyện Khí' },
  { index: 2, id: 'truc_co', ten: 'Trúc Cơ' },
  { index: 3, id: 'ket_dan', ten: 'Kết Đan' },
  { index: 4, id: 'nguyen_anh', ten: 'Nguyên Anh' },
  { index: 5, id: 'hoa_than', ten: 'Hóa Thần' },
];

/**
 * Đọc danh sách cảnh giới ĐỘNG trực tiếp từ engine 0.3.5n (CANH_GIOI + CANH_GIOI_MAX + canhGioi(i)
 * + mọi bậc canh_gioi có trong tt.content.items từ Hồng Trần Tiên, Thái Hư hay mod tương lai).
 */
export function getDynamicRealms(tt) {
  const mod = tt?.core?.['kernel/realms'] || tt?.core?.['core/kernel/realms'] || tt?.core?.['character/canh_gioi'];
  const list = Array.isArray(mod?.CANH_GIOI) ? mod.CANH_GIOI : [];
  const maxFromCore = Number.isFinite(Number(mod?.CANH_GIOI_MAX)) ? Number(mod.CANH_GIOI_MAX) : list.length - 1;
  let maxIdx = Math.max(list.length - 1, maxFromCore, 5);

  if (tt?.phase === 'ready') {
    try {
      const itemsMap = tt.content?.items;
      if (itemsMap && typeof itemsMap.values === 'function') {
        for (const it of itemsMap.values()) {
          const cg = Number(it?.canh_gioi);
          if (Number.isInteger(cg) && cg > maxIdx && cg <= 60) maxIdx = cg;
        }
      }
      const enemiesMap = tt.content?.enemies;
      if (enemiesMap && typeof enemiesMap.values === 'function') {
        for (const en of enemiesMap.values()) {
          const cg = Number(en?.canh_gioi ?? en?.realm);
          if (Number.isInteger(cg) && cg > maxIdx && cg <= 60) maxIdx = cg;
        }
      }
      const run = tt.state?.()?.run;
      const nvCg = Number(run?.nhanVat?.canhGioi);
      if (Number.isInteger(nvCg) && nvCg > maxIdx && nvCg <= 60) maxIdx = nvCg;
      if (run?.npc && typeof run.npc === 'object') {
        for (const n of Object.values(run.npc)) {
          const cg = Number(n?.canhGioi);
          if (Number.isInteger(cg) && cg > maxIdx && cg <= 60) maxIdx = cg;
        }
      }
    } catch {}
  }

  const out = [];
  for (let index = 0; index <= maxIdx; index += 1) {
    let r = list[index];
    if (!r && typeof mod?.canhGioi === 'function') {
      try { r = mod.canhGioi(index); } catch {}
    }
    const fallback = FALLBACK_REALMS[index];
    const ten = r?.ten || (typeof mod?.tenCanhGioi === 'function' ? (() => { try { return mod.tenCanhGioi(index); } catch { return ''; } })() : '') || fallback?.ten || `Cảnh giới ${index}`;
    out.push({
      index,
      id: r?.id || fallback?.id || `realm_${index}`,
      ten,
      thoNguyen: Number(r?.thoNguyen) || 0,
      tuViMoiTieu: Number(r?.tuViMoiTieu) || 0,
      isModRealm: index >= 6,
    });
  }
  return out;
}

/**
 * Đồng bộ tức thì cả HUD trái (#hud .hud-trai), Nhân vật và Túi đồ sau các thao tác sửa trực tiếp
 * (nhân bản nông run / nhanVat / tuiDo / meta để mọi selector Zustand của 0.3.5n đều nhận thay đổi ngay lập tức).
 */
export function commitStateSync(tt) {
  try {
    tt?.game?.store?.setState?.((s) => {
      if (!s || typeof s !== 'object') return s;
      const next = { ...s };
      if (s.run && typeof s.run === 'object') {
        const nextNv = s.run.nhanVat && typeof s.run.nhanVat === 'object'
          ? {
              ...s.run.nhanVat,
              tuiDo: s.run.nhanVat.tuiDo ? { ...s.run.nhanVat.tuiDo } : s.run.nhanVat.tuiDo,
            }
          : s.run.nhanVat;
        next.run = {
          ...s.run,
          nhanVat: nextNv,
          noiChon: s.run.noiChon ? { ...s.run.noiChon } : s.run.noiChon,
        };
      }
      if (s.meta && typeof s.meta === 'object') {
        next.meta = { ...s.meta };
      }
      return next;
    });
  } catch {}
}

export function realmNameOf(tt, realmIdx) {
  const list = getDynamicRealms(tt);
  const idx = Math.max(0, Math.min(list.length - 1, Math.floor(Number(realmIdx) || 0)));
  return list[idx]?.ten || `Cảnh giới ${idx}`;
}

/**
 * Đọc danh sách phẩm chất động từ engine hiện tại (gồm phẩm do mod khai báo).
 */
export function getDynamicGrades(tt) {
  const gradeOrder = tt?.core?.['character/gradeOrder'];
  const gradeMod = tt?.core?.['character/grades'];
  try {
    const ids = gradeOrder?.gradeIds?.();
    const arr = Array.isArray(ids) && gradeMod?.gradeAt
      ? ids.map((num) => ({ num, ...gradeMod.gradeAt(num) }))
      : gradeMod?.GRADE_DEFS;
    if (Array.isArray(arr) && arr.length) {
      return arr.map((g, i) => ({
        num: g?.num ?? (Array.isArray(ids) ? ids[i] : i + 1),
        id: g?.id || `grade_${Array.isArray(ids) ? ids[i] : i + 1}`,
        ten: g?.ten || `Phẩm ${i + 1}`,
        mau: g?.mau || '',
        canhGioi: Number(g?.canhGioi) || 0,
      }));
    }
  } catch {}
  const phamMod = tt?.core?.['character/pham'];
  const arr = phamMod?.PHAM;
  if (Array.isArray(arr) && arr.length) {
    return arr.map((g, i) => ({ num: g?.num ?? i + 1, id: g?.id || `grade_${i + 1}`, ten: g?.ten || `Phẩm ${i + 1}`, mau: g?.mau || '', canhGioi: Number(g?.canhGioi) || 0 }));
  }
  return [
    { num: 1, id: 'pham', ten: 'Phàm phẩm', canhGioi: 0 },
    { num: 2, id: 'hoang', ten: 'Hoàng phẩm', canhGioi: 1 },
    { num: 3, id: 'huyen', ten: 'Huyền phẩm', canhGioi: 2 },
    { num: 4, id: 'dia', ten: 'Địa phẩm', canhGioi: 3 },
    { num: 5, id: 'thien', ten: 'Thiên phẩm', canhGioi: 4 },
    { num: 6, id: 'tien', ten: 'Tiên phẩm', canhGioi: 5 },
    { num: 7, id: 'than', ten: 'Thần phẩm', canhGioi: 5 },
    { num: 8, id: 'nghich_thien', ten: 'Nghịch Thiên', canhGioi: 0 },
  ];
}

/**
 * Tự nhận diện xem đã có mod ngoài mở rộng cảnh giới sau Hóa Thần (như Hồng Trần Tiên) hay chưa.
 */
export function hasExternalRealmMod(tt) {
  const realms = getDynamicRealms(tt);
  if (realms.length > 6) {
    const ownIds = new Set(['luyen_hu', 'hop_the', 'dai_thua']);
    const hasForeign = realms.slice(6).some((r) => !ownIds.has(r.id));
    if (hasForeign) return true;
  }
  if (typeof document !== 'undefined') {
    if (document.querySelector('.hrt-dai-dao-tool, .hrt-has-dai-dao')) return true;
  }
  if (typeof window !== 'undefined' && Array.isArray(window.tuTienMods)) {
    if (window.tuTienMods.some((m) => /hong.?tran|chan.?tien|tien.?de/i.test(String(m?.id || '')))) return true;
  }
  return false;
}

function isPureTooltipMutation(mutations) {
  if (!Array.isArray(mutations) || !mutations.length) return false;
  for (const m of mutations) {
    if (m.type !== 'childList') return false;
    // Bỏ qua các thay đổi bên trong chính nút/hộp của mod để tránh tự kích hoạt vòng lặp observer
    const tCl = m.target?.classList;
    if (tCl && (tCl.contains('tddt-root') || tCl.contains('tddt-shop-top-bar') || tCl.contains('tddt-bulk-gt-bar') || tCl.contains('qlth-root'))) {
      continue;
    }
    const nodes = [...m.addedNodes, ...m.removedNodes];
    if (!nodes.length) continue;
    for (const nd of nodes) {
      if (nd.nodeType === 3) continue;
      if (nd.nodeName === 'STYLE') continue;
      const cl = nd.classList;
      if (!cl || (!cl.contains('ui-hover-tip') && !cl.contains('tclc-tip') && !cl.contains('htt-tip') && !cl.contains('tddt-unread-dot'))) {
        return false;
      }
    }
  }
  return true;
}

const MOD_TIP_SELECTOR = [
  '.hud-mod-nav-btn',
  '.sth-bag-btn',
  '.kmsl-km-btn',
  '.tdcs-char-btn',
  '.tddt-bulk-peak-btn',
  '.tddt-1click-dp-btn',
  '.tddt-root [title], .tddt-root [data-tddt-tip]',
  '.sth-root [title], .sth-root [data-tddt-tip]',
  '.sth-shop-quickbar [title], .sth-shop-quickbar [data-tddt-tip]',
  '.tddt-shop-top-bar [title], .tddt-shop-top-bar [data-tddt-tip]',
  '.tddt-bulk-gt-bar [title], .tddt-bulk-gt-bar [data-tddt-tip]',
  '.kmsl-root [title], .kmsl-root [data-tddt-tip]',
  '.tdcs-root [title], .tdcs-root [data-tddt-tip]',
  '.qlth-root [title], .qlth-root [data-tddt-tip]',
  '.qlth-mods-bar [title], .qlth-mods-bar [data-tddt-tip]',
  '.vkcn-root [title], .vkcn-root [data-tddt-tip]',
  '.tmtq-root [title], .tmtq-root [data-tddt-tip]',
  '.gtbn-root [title], .gtbn-root [data-tddt-tip]',
].join(',');

/**
 * Thay thế toàn bộ tooltip mặc định xấu của trình duyệt (title="...") trên các nút của bộ mod
 * bằng đúng kiểu tooltip giấy ngà viền son gốc của game (.ui-hover-tip) — chỉ dùng 1 node duy nhất, 0 React portal, 0 lag!
 */
function installNativeModTooltips() {
  if (typeof document === 'undefined' || !document.body) return () => {};
  if (window.__tddtNativeTipCleanup) return window.__tddtNativeTipCleanup;

  let tipEl = null;
  let activeTarget = null;
  let showTimer = null;

  const hideTip = () => {
    if (showTimer !== null) {
      clearTimeout(showTimer);
      showTimer = null;
    }
    activeTarget = null;
    if (tipEl) tipEl.hidden = true;
  };

  const showFor = (el) => {
    if (!el || !el.isConnected) return hideTip();
    const rawTitle = el.getAttribute('title');
    if (rawTitle) {
      el.setAttribute('data-tddt-tip', rawTitle);
      el.removeAttribute('title');
    }
    const text = (el.getAttribute('data-tddt-tip') || '').trim();
    if (!text) return hideTip();

    if (!tipEl || !tipEl.isConnected) {
      tipEl = document.createElement('div');
      tipEl.className = 'ui-hover-tip tddt-native-tip';
      tipEl.setAttribute('role', 'tooltip');
      tipEl.hidden = true;
      document.body.append(tipEl);
    }
    tipEl.textContent = text;
    tipEl.hidden = false;

    const r = el.getBoundingClientRect();
    const tw = tipEl.offsetWidth || 240;
    const th = tipEl.offsetHeight || 48;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 8;

    let left = r.left + r.width / 2 - tw / 2;
    let top = r.bottom + 8;
    if (top + th + pad > vh && r.top - th - 8 >= pad) {
      top = r.top - th - 8;
    }
    if (left + tw + pad > vw) left = vw - tw - pad;
    if (left < pad) left = pad;
    if (top + th + pad > vh) top = Math.max(pad, vh - th - pad);

    tipEl.style.left = `${Math.round(left)}px`;
    tipEl.style.top = `${Math.round(top)}px`;
  };

  const onOver = (ev) => {
    const raw = ev.target?.closest?.(MOD_TIP_SELECTOR);
    if (!raw) {
      if (activeTarget) hideTip();
      return;
    }
    const rawTitle = raw.getAttribute('title');
    if (rawTitle) {
      raw.setAttribute('data-tddt-tip', rawTitle);
      raw.removeAttribute('title');
    }
    if (!raw.getAttribute('data-tddt-tip')) return;
    if (activeTarget === raw && tipEl && !tipEl.hidden) return;
    activeTarget = raw;
    if (showTimer !== null) clearTimeout(showTimer);
    showTimer = setTimeout(() => {
      showTimer = null;
      if (activeTarget === raw) showFor(raw);
    }, 180);
  };

  const onOut = (ev) => {
    if (!activeTarget) return;
    const next = ev.relatedTarget;
    if (next && activeTarget.contains(next)) return;
    hideTip();
  };

  document.addEventListener('pointerover', onOver, true);
  document.addEventListener('pointerout', onOut, true);
  document.addEventListener('pointerdown', hideTip, true);
  window.addEventListener('scroll', hideTip, true);
  window.addEventListener('blur', hideTip);

  const cleanup = () => {
    hideTip();
    document.removeEventListener('pointerover', onOver, true);
    document.removeEventListener('pointerout', onOut, true);
    document.removeEventListener('pointerdown', hideTip, true);
    window.removeEventListener('scroll', hideTip, true);
    window.removeEventListener('blur', hideTip);
    try { tipEl?.remove(); } catch {}
    tipEl = null;
    if (window.__tddtNativeTipCleanup === cleanup) window.__tddtNativeTipCleanup = null;
  };
  window.__tddtNativeTipCleanup = cleanup;
  return cleanup;
}

/**
 * Tạo 1 bộ điều phối DOM + State duy nhất cho toàn bộ Thiên Đạo Đại Tu (thay 12+ MutationObserver rời rạc).
 * Bỏ qua các thay đổi thuần tooltip khi rê chuột và gom nhịp gọn ở 60ms để mở Nhân vật / Chỉnh sửa mượt mà.
 */
export function createRuntimeBus(tt) {
  const domHandlers = new Map();
  const stateHandlers = new Map();
  let domTimer = null;
  let stateTimer = null;
  let obs = null;
  let unsub = null;
  const cleanupNativeTips = installNativeModTooltips();

  const flushDom = () => {
    domTimer = null;
    const modalPaused = typeof document !== 'undefined' && document.documentElement.classList.contains('kmsl-modal-open');
    for (const entry of domHandlers.values()) {
      if (modalPaused && entry.pauseOnModal) continue;
      try { entry.fn(); } catch {}
    }
  };

  const scheduleDom = () => {
    if (domTimer !== null) return;
    domTimer = setTimeout(flushDom, 120);
  };

  const flushState = () => {
    stateTimer = null;
    for (const entry of stateHandlers.values()) {
      try { entry.fn(); } catch {}
    }
  };

  const scheduleState = () => {
    if (stateTimer !== null) return;
    stateTimer = setTimeout(flushState, 180);
  };

  if (typeof document !== 'undefined' && document.body && typeof MutationObserver !== 'undefined') {
    obs = new MutationObserver((mutations) => {
      if (!domHandlers.size) return;
      if (isPureTooltipMutation(mutations)) return;
      scheduleDom();
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  if (typeof tt?.subscribe === 'function') {
    unsub = tt.subscribe(() => {
      if (stateHandlers.size) scheduleState();
      // Chỉ quét lại DOM khi đang mở Tiệm / Bán nhanh / Nhân vật / Hộp thoại (tránh quét thừa mỗi bước đi trên bản đồ!)
      if (domHandlers.size && typeof document !== 'undefined' && document.querySelector('.ui-trade, .ui-bulk-sell, .bnv, .ui-modal')) {
        scheduleDom();
      }
    });
  }

  const bus = {
    onDom(key, fn, { pauseOnModal = false, immediate = true } = {}) {
      domHandlers.set(key, { fn, pauseOnModal });
      if (immediate) scheduleDom();
      return () => domHandlers.delete(key);
    },
    onState(key, fn) {
      stateHandlers.set(key, { fn });
      return () => stateHandlers.delete(key);
    },
    triggerDom: scheduleDom,
    triggerState: scheduleState,
    destroy() {
      try { obs?.disconnect(); } catch {}
      try { unsub?.(); } catch {}
      try { cleanupNativeTips?.(); } catch {}
      if (domTimer !== null) clearTimeout(domTimer);
      if (stateTimer !== null) clearTimeout(stateTimer);
      domHandlers.clear();
      stateHandlers.clear();
    },
  };

  if (typeof window !== 'undefined') {
    window.__tddtBus = bus;
    window.__tddtGetDynamicRealms = getDynamicRealms;
    window.__tddtCommitStateSync = commitStateSync;
  }
  return bus;
}

// =========================================================================
// PATCH HEALTH REPORTER — Theo dõi toàn bộ mod.patch để báo sớm khi game cập nhật
// =========================================================================
const patchHealthMap = new Map();

export function recordPatchHealth(path, name, ok, error = null) {
  const key = `${path}:${name}`;
  patchHealthMap.set(key, {
    path,
    name,
    ok: Boolean(ok),
    error: error ? String(error?.message || error) : null,
  });
  if (typeof window !== 'undefined') {
    window.__tddtPatchHealth = getPatchHealthSummary();
  }
}

export function getPatchHealthSummary() {
  const entries = [...patchHealthMap.values()];
  const failed = entries.filter((e) => !e.ok);
  return {
    total: entries.length,
    okCount: entries.length - failed.length,
    failedCount: failed.length,
    failed,
    allOk: failed.length === 0,
  };
}

/**
 * Bọc `mod` bằng Proxy trên target rỗng `{}` để tránh lỗi Proxy invariant khi engine `Object.freeze(mod)`,
 * đồng thời ghi nhận tình trạng mọi lời gọi `mod.patch(path, name, fn, opts)` vào `window.__tddtPatchHealth`.
 */
export function wrapModWithPatchHealth(mod) {
  if (!mod || typeof mod.patch !== 'function') return mod;
  if (mod.__tddtPatchWrapped) return mod;
  return new Proxy({}, {
    get(_empty, prop) {
      if (prop === '__tddtPatchWrapped') return true;
      if (prop === 'patch') {
        return (path, name, make, opts) => {
          try {
            const res = mod.patch(path, name, make, opts);
            recordPatchHealth(path, name, true, null);
            return res;
          } catch (e) {
            recordPatchHealth(path, name, false, e);
            throw e;
          }
        };
      }
      const val = mod[prop];
      return typeof val === 'function' ? val.bind(mod) : val;
    },
    has(_empty, prop) {
      return prop === '__tddtPatchWrapped' || prop in mod;
    },
    ownKeys() {
      return Reflect.ownKeys(mod);
    },
    getOwnPropertyDescriptor(_empty, prop) {
      const desc = Reflect.getOwnPropertyDescriptor(mod, prop);
      if (!desc) return undefined;
      return { ...desc, configurable: true };
    },
  });
}
