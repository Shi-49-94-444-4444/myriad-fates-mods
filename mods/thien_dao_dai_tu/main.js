// Thiên Đạo Đại Tu v1.0.0 (author: Shi) — Bộ mod hợp nhất chạy trên 1 runtime_bus dùng chung
// Gồm bảng Bật/Tắt từng mô-đun, 4 chế độ Gian Thương + Dọn kho 1-click, nút Thương hội + chuyển tiệm + +10/+100 trong Tiệm,
// Động Phủ Luân Hồi (giữ đồ Khắc Ấn & Bản Mệnh qua kiếp), Đồ Giám 2 Wiki, Hộp Tin Sự Kiện Bản Đồ, Trợ Lý 1-Click & Gợi ý theo cảnh giới.

import {
  SUITE_ID,
  MODULE_CATALOG,
  loadModulePrefs,
  saveModulePrefs,
  syncModulePrefsFromModOptions,
  getDynamicRealms,
  hasExternalRealmMod,
  commitStateSync,
  createRuntimeBus,
  realmNameOf,
} from './lib/runtime_bus.js';
import {
  GIAN_THUONG_MODES,
  loadGianThuongCfg,
  saveGianThuongCfg,
  installGianThuongPatches,
  previewRemoteAutoSell,
  executeRemoteAutoSell,
  toggleAutoSellKeep,
} from './lib/gian_thuong.js';
import {
  CAVE_SHOP_ITEMS,
  CAVE_FUTURE_TIERS,
  getCaveState,
  isCaveSealedForRun,
  getUnsealCost,
  tryUnsealCave,
  getSlotExpandCost,
  expandCaveSlots,
  depositToCave,
  withdrawFromCave,
  bindNatalArtifactToCave,
  restoreNatalArtifactFromCave,
  removeSavedNatalSlot,
  getMaxNatalSlots,
  buyCaveShopItem,
  toggleCaveAutomation,
  upgradeCaveZonePlot,
  getCaveZoneCandidates,
  plantCaveField,
  harvestCaveField,
  clearCaveField,
  stockCavePen,
  collectCavePen,
  removeCavePen,
  tickCavePlots,
  recordCompletedLife,
  onNewLifeReincarnation,
  canInviteDaoCompanion,
  karmaForRealm,
  countLivesAtLeast,
} from './lib/dong_phu_luan_hoi.js';
import { buildDoGiamEntries, summarizeDoGiam, getDoGiamMeta, resolveDoGiamItemSource } from './lib/do_giam.js';
import { INBOX_CATEGORIES, loadInboxPrefs, saveInboxPrefs, scanWorldInbox } from './lib/hop_tin.js';
import { runOneClickDongPhu, runOneClickAdmin, getRealmRecommendations } from './lib/tro_ly_1click.js';
import { enhanceActiveShopDom } from './lib/shop_enhancer.js';
import { WIKI_CODEX } from './lib/wiki_codex_data.js';

// 11 mô-đun nền tảng đã kiểm chứng (import tĩnh để 0.3.5n tự viết lại blob URL an toàn 100%)
import { subMod as subTaoHoa } from './bundled/tao_hoa_thien_sinh/main.js';
import { subMod as subChinhSua } from './bundled/thien_dao_chinh_sua/main.js';
import { subMod as subThuongHoi } from './bundled/so_thuong_hoi/main.js';
import { subMod as subCamNang } from './bundled/van_kiep_cam_nang/main.js';
import { subMod as subThienCo } from './bundled/thien_co_lua_chon/main.js';
import { subMod as subKinhMach } from './bundled/kinh_mach_sach_luoc/main.js';
import { subMod as subTongMon } from './bundled/tong_mon_tong_quan/main.js';
import { subMod as subGiaToc } from './bundled/gia_toc_bien_nien/main.js';
import { subMod as subLinhVan } from './bundled/khac_an_linh_van/main.js';
import { subMod as subBienSo } from './bundled/thien_dao_bien_so/main.js';
import { subMod as subDangTien } from './bundled/thai_hu_dang_tien/main.js';

const SUB_MODULES = [
  { key: 'tao_hoa', mod: subTaoHoa },
  { key: 'chinh_sua', mod: subChinhSua },
  { key: 'thuong_hoi', mod: subThuongHoi },
  { key: 'cam_nang_do_giam', mod: subCamNang },
  { key: 'thien_co', mod: subThienCo },
  { key: 'kinh_mach', mod: subKinhMach },
  { key: 'tong_mon', mod: subTongMon },
  { key: 'gia_toc', mod: subGiaToc },
  { key: 'linh_van', mod: subLinhVan },
  { key: 'bien_so', mod: subBienSo },
  { key: 'dang_tien', mod: subDangTien },
];

const ICON_BELL =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>';
const ICON_BOLT =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>';

const ICON_CAVE =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M3 20h18"/><path d="M5 20V10a7 7 0 0 1 14 0v10"/><path d="M9 20v-5a3 3 0 0 1 6 0v5"/></svg>';

const ICON_CODEX =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>';

function mkBtn(text, onClick, { kind = 'flat', disabled = false, title = '', extra = '' } = {}) {
  const b = document.createElement('button');
  b.type = 'button';
  const kCls = kind === 'primary' ? 'btn-primary nut-chinh' : kind === 'danger' ? 'btn-danger' : 'btn-flat';
  b.className = `btn-act ${kCls} btn-xs${extra ? ` ${extra}` : ''}`;
  b.textContent = text;
  b.disabled = !!disabled;
  if (title) b.title = title;
  b.onclick = (e) => { e.stopPropagation(); if (!b.disabled) onClick?.(e); };
  return b;
}

function makeHeading(txt) {
  const h = document.createElement('div');
  h.className = 'tddt-section-h';
  h.textContent = txt;
  return h;
}

// Đọc / phục hồi dữ liệu Khắc Ấn Linh Vận cho vật phẩm khi cất/rút ở Động Phủ Luân Hồi
function readLinhVanSeal(itemId) {
  try {
    const raw = JSON.parse(localStorage.getItem('mod:khac_an_linh_van:seals') || '{}');
    return raw?.[itemId] || null;
  } catch { return null; }
}

function restoreLinhVanSeal(itemId, sealData) {
  if (!sealData) return;
  try {
    const raw = JSON.parse(localStorage.getItem('mod:khac_an_linh_van:seals') || '{}');
    raw[itemId] = sealData;
    localStorage.setItem('mod:khac_an_linh_van:seals', JSON.stringify(raw));
  } catch {}
}

let activePrefs = loadModulePrefs();
const moduleErrors = new Set();
function recordModuleError(entry, phase, error) {
  moduleErrors.add(`${entry.key}:${phase}`);
  if (typeof window !== 'undefined') {
    window.__tddtModuleErrors = [...moduleErrors];
  }
  console.warn(`[Thiên Đạo Đại Tu] ${phase} ${entry.key}:`, error);
}

const BUILTIN_DANG_TIEN_REALMS = [
  { id: 'luyen_hu', ten: 'Luyện Hư', thoNguyen: 4500, tuViMoiTieu: 12000, tiLeDotPha: 0.06, namXungKich: 20, mocBeQuan: [50, 200, 500, 1000, 2000], tocDoDiLai: 45, tamDiLai: 580, cachDi: 'Phá Không Độn' },
  { id: 'hop_the', ten: 'Hợp Thể', thoNguyen: 9500, tuViMoiTieu: 32000, tiLeDotPha: 0.04, namXungKich: 35, mocBeQuan: [100, 500, 1000, 2500, 5000], tocDoDiLai: 80, tamDiLai: 780, cachDi: 'Pháp Tướng Đạp Hư' },
  { id: 'dai_thua', ten: 'Đại Thừa', thoNguyen: 22000, tuViMoiTieu: 85000, tiLeDotPha: 0.025, namXungKich: 50, mocBeQuan: [200, 1000, 2500, 5000, 10000], tocDoDiLai: 140, tamDiLai: 1000, cachDi: 'Tung Hoành Thiên Địa' },
];

(window.tuTienMods ??= []).push({
  id: SUITE_ID,
  boot(tt, mod) {
    activePrefs = syncModulePrefsFromModOptions(mod?.options);
    if (typeof window !== 'undefined') {
      window.__tddtGetDynamicRealms = getDynamicRealms;
      window.__tddtCommitStateSync = commitStateSync;
    }
    // 1. Gắn 4 Chế Độ Gian Thương trực tiếp tại ranh giới core/world/phong_tho + core/encounter/shop/trade
    installGianThuongPatches(mod, () => activePrefs.gian_thuong !== false);

    // 2. Nếu chưa có mod cảnh giới ngoài (như Hồng Trần Tiên) và bật mô-đun Đăng Tiên, đăng ký động Luyện Hư / Hợp Thể / Đại Thừa qua addRealm chuẩn 0.3.5n
    const extRealmModBoot = hasExternalRealmMod(tt);
    if (activePrefs.dang_tien && !extRealmModBoot) {
      const rMod = tt?.core?.['kernel/realms'];
      if (Array.isArray(rMod?.CANH_GIOI) && rMod.CANH_GIOI.length <= 6 && typeof rMod.addRealm === 'function') {
        for (const r of BUILTIN_DANG_TIEN_REALMS) {
          try { rMod.addRealm(r); } catch {}
        }
      }
    }

    // 3. Boot từng mô-đun nền tảng đang bật (cô lập lỗi từng mô-đun để 1 chỗ không làm sập toàn bộ Đại Tu)
    const hasCustomRealms = getDynamicRealms(tt).length > 6;
    for (const entry of SUB_MODULES) {
      if (!activePrefs[entry.key] || !entry.mod?.boot) continue;
      if (entry.key === 'dang_tien' && (extRealmModBoot || !hasCustomRealms)) continue;
      try {
        entry.mod.boot(tt, mod);
      } catch (e) {
        recordModuleError(entry, 'boot', e);
      }
    }
  },
  ready(tt, mod) {
    activePrefs = syncModulePrefsFromModOptions(mod?.options);
    // Đưa <style data-mod="thien_dao_dai_tu"> ra sau các mod ngoài (trước #qlth-*) để màu của mod mình luôn ưu tiên
    const pinDaiTuStyles = () => {
      if (typeof document === 'undefined' || !document.body) return;
      const ownStyles = [...document.querySelectorAll('style[data-mod="thien_dao_dai_tu"]')];
      const anchor = document.getElementById('qlth-compat-style') || document.getElementById('qlth-dark-style') || null;
      for (const st of ownStyles) {
        try {
          if (anchor && anchor.parentNode === document.body) document.body.insertBefore(st, anchor);
          else document.body.appendChild(st);
        } catch {}
      }
    };
    pinDaiTuStyles();
    setTimeout(pinDaiTuStyles, 500);

    // 1. Tạo 1 Runtime Bus duy nhất TRƯỚC khi chạy sub-mod để toàn bộ 11 mô-đun dùng chung 1 MutationObserver (giảm tối đa lag!)
    const bus = createRuntimeBus(tt);

    const extRealmMod = hasExternalRealmMod(tt);
    const hasCustomRealms = getDynamicRealms(tt).length > 6;

    // 2. Khởi chạy ready() các mô-đun nền tảng đang bật
    for (const entry of SUB_MODULES) {
      if (!activePrefs[entry.key] || !entry.mod?.ready) continue;
      // Nếu Hồng Trần Tiên đang cài, Thái Hư Đăng Tiên tự nhường để tránh đè cảnh giới!
      if (entry.key === 'dang_tien' && (extRealmMod || !hasCustomRealms)) {
        try {
          if (typeof window !== 'undefined') window.__tddtDangTienYielded = true;
        } catch {}
        continue;
      }
      try {
        entry.mod.ready(tt, mod);
      } catch (e) {
        recordModuleError(entry, 'ready', e);
      }
    }

    // State bền cho bộ lọc Đồ Giám & Trợ lý & Gian thương & Động Phủ Luân Hồi
    let caveSubTab = 'vault';
    let caveBagQuery = '';
    let caveDepositQty = 1;
    let dgOnlyRelics = false;
    let dgOnlyMissing = false;
    let dgOnlyMod = false;
    let dgRealm = -1;
    let dgKind = 'all';
    let dgQuery = '';
    let dgLimit = 48;
    let autoSellMode = 'below_realm';
    let adminFocus = 'phat_trien';

    const registerExtraTab = (globalKey, tabDef) => {
      if (typeof window === 'undefined') return;
      const arr = Array.isArray(window[globalKey]) ? window[globalKey] : [];
      window[globalKey] = [...arr.filter((t) => t && t.id !== tabDef.id), tabDef];
    };

    // - Đồ Giám -> đưa vào Cẩm nang
    if (activePrefs.cam_nang_do_giam) {
      registerExtraTab('__vkCamNangExtraTabs', {
        id: 'do_giam',
        title: 'Đồ Giám',
        mount: (box, ttApi) => {
          const wrap = document.createElement('div');
          wrap.className = 'tddt-root';
          box.append(wrap);
          renderDoGiamTab(wrap, ttApi || tt);
        },
      });
    }

    // - Gian Thương -> đưa vào Thương hội
    if (activePrefs.gian_thuong) {
      registerExtraTab('__tddtThuongHoiExtraTabs', {
        id: 'gian_thuong',
        title: 'Gian Thương',
        mount: (box, ttApi) => {
          const wrap = document.createElement('div');
          wrap.className = 'tddt-root';
          box.append(wrap);
          const rerender = () => {
            wrap.replaceChildren();
            renderGianThuongTab(wrap, ttApi || tt, rerender);
          };
          rerender();
        },
      });
    }

    // - Mô-đun (bật/tắt 15 mô-đun Đại Tu) -> đưa vào Tiện ích
    registerExtraTab('__tddtTienIchExtraTabs', {
      id: 'modules',
      title: 'Mô-đun',
      mount: (box, ttApi) => {
        const wrap = document.createElement('div');
        wrap.className = 'tddt-root';
        box.append(wrap);
        renderModulesTab(wrap, ttApi || tt);
      },
    });

    // Modal 1: ĐỘNG PHỦ (3 thẻ gọn sạch: Động phủ · Trợ lý 1-Click · Tông môn)
    let activeDongPhuModal = null;
    const setDongPhuNavActive = (on) => {
      document.querySelectorAll('button[data-nav-id="tddt_dong_phu"]').forEach((b) => b.classList.toggle('dang-mo', !!on));
    };
    const openDongPhuModal = (defaultTab = 'dong_phu_lh', toggle = false) => {
      if (toggle && activeDongPhuModal) {
        try { activeDongPhuModal.close(); } catch {}
        activeDongPhuModal = null;
        setDongPhuNavActive(false);
        return;
      }
      try { activeDongPhuModal?.close?.(); } catch {}
      const h = mod.ui.kit.modal({
        title: 'Động Phủ',
        size: 'lg',
        closeOnBackdrop: true,
        mount(el) {
          return mountDongPhuHub(el, tt, defaultTab);
        },
      });
      activeDongPhuModal = h;
      setDongPhuNavActive(true);
      h?.closed?.then?.(() => {
        if (activeDongPhuModal === h) {
          activeDongPhuModal = null;
          setDongPhuNavActive(false);
        }
      });
    };
    if (typeof window !== 'undefined') window.__tddtOpenDongPhu = (tab = 'dong_phu_lh') => openDongPhuModal(tab, false);

    let activeQuickModal = null;
    const openQuickPanel = () => {
      try { activeQuickModal?.close?.(); } catch {}
      const h = mod.ui.kit.modal({
        title: 'Truy cập nhanh Thiên Đạo Đại Tu',
        size: 'md',
        closeOnBackdrop: true,
        mount(el) {
          const grid = document.createElement('div');
          grid.className = 'tddt-quick-grid';
          const items = [
            ['Hộp tin', 'Thông báo sự kiện & cơ duyên', () => openNotifyModal(true)],
            ['Cẩm nang', 'Sổ tay & Đồ Giám', () => window.__tddtOpenCamNang?.('kiep_nay')],
            ['Tiện ích', 'Tiện ích & Mô-đun', () => window.__tddtOpenTienIch?.('tien_ich')],
            ['Thương hội', 'Tuyến buôn & Tiệm', () => window.__tddtOpenThuongHoi?.('routes')],
            ['Động phủ', 'Động phủ & Trợ lý 1-Click', () => window.__tddtOpenDongPhu?.('dong_phu_lh')],
            ['Tông môn', 'Tông Môn & Lôi Đài', () => window.__tddtOpenDongPhu?.('tong_mon')],
            ['Kinh mạch', 'Gợi ý, Bộ trận & Tự chiến', () => window.__tddtOpenKinhMach?.('goi_y')],
            ['Thiên Cơ', 'Tùy chỉnh gợi ý lựa chọn', () => window.__tddtOpenThienCo?.()],
          ];
          for (const [label, desc, run] of items) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'tddt-quick-btn';
            btn.innerHTML = `<strong>${label}</strong><span>${desc}</span>`;
            btn.onclick = () => {
              try { h?.close?.(); } catch {}
              try { run?.(); } catch (e) { window.__tddtQuickErr = String(e?.stack || e); }
            };
            grid.append(btn);
          }
          el.append(grid);
        },
      });
      activeQuickModal = h;
      h?.closed?.then?.(() => {
        if (activeQuickModal === h) activeQuickModal = null;
      });
    };

    // Modal 2: THÔNG BÁO (tách riêng Hộp tin sự kiện bản đồ khỏi Động phủ)
    let activeNotifyModal = null;
    const setNotifyNavActive = (on) => {
      document.querySelectorAll('button[data-nav-id="tddt_notify"]').forEach((b) => b.classList.toggle('dang-mo', !!on));
    };
    const openNotifyModal = (toggle = false) => {
      if (toggle && activeNotifyModal) {
        try { activeNotifyModal.close(); } catch {}
        activeNotifyModal = null;
        setNotifyNavActive(false);
        return;
      }
      try { activeNotifyModal?.close?.(); } catch {}
      const h = mod.ui.kit.modal({
        title: 'Thông Báo & Sự Kiện Bản Đồ',
        size: 'lg',
        closeOnBackdrop: true,
        mount(el) {
          const wrap = document.createElement('div');
          wrap.className = 'tddt-root';
          el.append(wrap);
          const rerender = () => {
            wrap.replaceChildren();
            renderHopTinTab(wrap, tt, rerender);
          };
          rerender();
        },
      });
      activeNotifyModal = h;
      setNotifyNavActive(true);
      h?.closed?.then?.(() => {
        if (activeNotifyModal === h) {
          activeNotifyModal = null;
          setNotifyNavActive(false);
        }
      });
    };

    // Đăng ký 1 bảng gọn trong Nhân vật -> Mod cho Động phủ · Trợ lý · Tông môn
    mod.ui.addPanel({
      id: 'tddt_hub_panel',
      title: 'Động Phủ · Trợ Lý · Tông Môn',
      mount(el) {
        return mountDongPhuHub(el, tt, 'dong_phu_lh');
      },
    });

    // Theo dõi chuyển kiếp (luân hồi) + cập nhật Linh điền / Ao / Chuồng Luân Hồi theo năm
    try {
      mod.patch('core/kernel/run', 'endLife', (orig) => function patchedEndLife(metaArg, runArg, contentArg) {
        try {
          if (activePrefs.dong_phu_luan_hoi && metaArg && runArg) recordCompletedLife(metaArg, runArg);
        } catch {}
        return orig.call(this, metaArg, runArg, contentArg);
      }, { expect: '6e391336' });
    } catch {}

    let lastRunSnap = null;
    let lastPlotTickYear = -1;
    const syncReincarnation = () => {
      if (!activePrefs.dong_phu_luan_hoi) return;
      const st = tt.state?.();
      const run = st?.run;
      const meta = st?.meta;
      if (!run || !meta) return;
      // Nạp save khác (meta đổi) -> bỏ snapshot cũ, không ghi nhận nhầm
      if (lastRunSnap && lastRunSnap.meta !== meta) {
        lastRunSnap = null;
        lastPlotTickYear = -1;
      }
      if (lastRunSnap && lastRunSnap.seed && run.seed && lastRunSnap.seed !== run.seed) {
        onNewLifeReincarnation(meta, lastRunSnap, run);
        lastRunSnap = null;
        lastPlotTickYear = -1;
      }
      const curRealm = Number(run.nhanVat?.canhGioi) || 0;
      const sameLife = lastRunSnap && lastRunSnap.seed === run.seed;
      lastRunSnap = {
        meta,
        seed: run.seed,
        kiep: run.kiep,
        nam: run.nam,
        maxRealm: Math.max(curRealm, sameLife ? lastRunSnap.maxRealm || 0 : 0),
        nhanVat: { canhGioi: curRealm },
      };
      const curNam = Number(run.nam) || 1000;
      if (curNam !== lastPlotTickYear) {
        lastPlotTickYear = curNam;
        const tk = tickCavePlots(meta, run, tt);
        if (tk.harvested > 0) {
          commitStateSync(tt);
          tt.ui?.toast?.(`Khôi Lỗi Thu Hoạch Động Phủ Luân Hồi: tự thu +${tk.harvested} vật phẩm vào kho.`);
        }
      }
    };
    bus.onState('reincarnation', syncReincarnation);

    // Gắn nút nhanh trên thanh HUD chính (Hộp tin có chấm đỏ + Động phủ LH + Đồ Giám & 1-Click)
    const syncTopNavButtons = () => {
      const hudPhai = document.querySelector('#hud .hud-phai');
      if (!hudPhai) return;
      const bar = [...hudPhai.children].find((el) => el.classList?.contains('hud-cong-cu') && !el.classList.contains('hud-status-nut'));
      if (!bar) return;
      if (![...bar.querySelectorAll('button')].some((b) => (b.textContent || '').includes('Nhân vật'))) return;

      let group = hudPhai.querySelector(':scope > .hud-mod-nav-group');
      if (!group) {
        group = document.createElement('div');
        group.className = 'hud-mod-nav-group';
        bar.insertAdjacentElement('afterend', group);
      }

      const ensureNav = (navId, order, label, iconSvg, tip, onClick) => {
        let btn = group.querySelector(`button[data-nav-id="${navId}"]`);
        if (!btn) {
          btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'hud-mod-nav-btn';
          btn.dataset.navId = navId;
          btn.dataset.navOrder = String(order);
          btn.title = tip;
          btn.innerHTML = `<span class="icon">${iconSvg}</span><span class="hud-mod-nav-lbl">${label}</span>`;
          btn.onclick = (e) => { e.stopPropagation(); btn.blur(); onClick(); };
          group.append(btn);
          const sorted = [...group.querySelectorAll(':scope > button')].sort((a, b) => Number(a.dataset.navOrder || 99) - Number(b.dataset.navOrder || 99));
          sorted.forEach((b) => group.append(b));
        }
        return btn;
      };

      // Dọn các nút cũ (Đại Tu / Động phủ LH / Hộp tin / Tông môn tách lẻ) để thanh trên chỉ giữ đúng 5 nút gọn:
      // Thông báo · Cẩm nang · Tiện ích · Động phủ · Thương hội
      group.querySelectorAll('button[data-nav-id="tddt_inbox"], button[data-nav-id="tddt_cave"], button[data-nav-id="tddt_codex"], button[data-nav-id="tong_mon_tong_quan"]').forEach((b) => b.remove());

      const quickBtn = ensureNav('tddt_quick', 10, 'Nhanh', ICON_BOLT, 'Truy cập nhanh Cẩm nang, Tiện ích, Thương hội, Động phủ, Tông môn, Kinh mạch và Thiên Cơ', openQuickPanel);
      const inboxPrefs = loadInboxPrefs();
      const msgs = scanWorldInbox(tt).filter((m) => inboxPrefs.enabled[m.kind] !== false);
      const unread = msgs.filter((m) => !inboxPrefs.seenKeys.includes(m.key)).length;
      const errorCount = Array.isArray(window.__tddtModuleErrors) ? window.__tddtModuleErrors.length : 0;
      let quickDot = quickBtn.querySelector('.tddt-unread-dot');
      if (unread > 0 || errorCount > 0) {
        if (!quickDot) {
          quickDot = document.createElement('span');
          quickDot.className = 'tddt-unread-dot';
          quickBtn.append(quickDot);
        }
        quickDot.textContent = errorCount > 0 ? '!' : String(unread);
      } else if (quickDot) {
        quickDot.remove();
      }

      if (activePrefs.su_kien_hop_tin) {
        const bellBtn = ensureNav('tddt_notify', 15, 'Thông báo', ICON_BELL, 'Thông báo sự kiện bản đồ và cảnh báo cơ duyên sắp hết hạn', () => openNotifyModal(true));
        const inboxPrefs = loadInboxPrefs();
        const msgs = scanWorldInbox(tt).filter((m) => inboxPrefs.enabled[m.kind] !== false);
        const unread = msgs.filter((m) => !inboxPrefs.seenKeys.includes(m.key)).length;
        let dot = bellBtn.querySelector('.tddt-unread-dot');
        if (unread > 0) {
          if (!dot) {
            dot = document.createElement('span');
            dot.className = 'tddt-unread-dot';
            bellBtn.append(dot);
          }
          if (dot.textContent !== String(unread)) dot.textContent = String(unread);
        } else if (dot) {
          dot.remove();
        }
      }

      if (activePrefs.dong_phu_luan_hoi || activePrefs.tro_ly_1click || activePrefs.tong_mon) {
        ensureNav('tddt_dong_phu', 40, 'Động phủ', ICON_CAVE, 'Động Phủ Luân Hồi, Trợ Lý 1-Click và Tông Môn · Lôi Đài', () => openDongPhuModal('dong_phu_lh', true));
      }
    };

    // Nâng cấp trực tiếp bên trong màn Tiệm (nút Thương hội mở đè + Dọn kho mở thẳng tab Gian Thương + chuyển tiệm + +10/+100/gõ tay)
    const syncShopAndContextUi = () => {
      if (activePrefs.thuong_hoi || activePrefs.gian_thuong) {
        try {
          enhanceActiveShopDom(tt, {
            gianThuongOn: Boolean(activePrefs.gian_thuong),
            onOpenMarket: () => {
              if (typeof window.__tddtOpenThuongHoi === 'function') window.__tddtOpenThuongHoi('routes', false);
            },
            onOpenAutoSell: () => {
              if (typeof window.__tddtOpenThuongHoi === 'function') window.__tddtOpenThuongHoi('gian_thuong', false);
            },
          });
        } catch (err) {
          window.__tddtShopErr = String(err?.stack || err);
        }
      }

      // Gắn nút Trợ lý 1-Click trực tiếp ở màn Động phủ / Sơn trang & Tông môn / Gia tộc
      if (activePrefs.tro_ly_1click) {
        const dpHeader = document.querySelector('.estate-head, .dong-phu-head, [class*="estate"] h2');
        if (dpHeader && !dpHeader.parentElement?.querySelector('.tddt-1click-dp-btn')) {
          dpHeader.insertAdjacentElement('afterend', mkBtn('Thu hoạch 1-Click', () => {
            const r = runOneClickDongPhu(tt);
            tt.ui?.toast?.(r.msg);
          }, { kind: 'primary', extra: 'tddt-1click-dp-btn' }));
        }
      }
    };

    bus.onDom('top_nav', syncTopNavButtons, { pauseOnModal: true });
    bus.onDom('shop_and_ctx', syncShopAndContextUi, { pauseOnModal: false });
    bus.onState('top_nav_state', syncTopNavButtons);

    // =========================================================================
    // GIAO DIỆN ĐỘNG PHỦ (3 THẺ GỌN SẠCH: ĐỘNG PHỦ · TRỢ LÝ 1-CLICK · TÔNG MÔN)
    // CÁC PHẦN KHÁC ĐÃ GẮN ĐÚNG CHỖ: ĐỒ GIÁM -> CẨM NANG, GIAN THƯƠNG -> THƯƠNG HỘI, MÔ-ĐUN -> TIỆN ÍCH, HỘP TIN -> THÔNG BÁO
    // =========================================================================
    function mountDongPhuHub(el, ttApi, defaultTab) {
      const kit = ttApi.ui.kit;
      const root = document.createElement('div');
      root.className = 'tddt-root';
      el.append(root);

      let activeTab = defaultTab || 'dong_phu_lh';

      const render = () => {
        root.replaceChildren();
        const tabs = [];
        if (activePrefs.dong_phu_luan_hoi) {
          tabs.push({ id: 'dong_phu_lh', title: 'Động phủ', mount: (b) => renderDongPhuLuanHoiTab(b, ttApi, render) });
        }
        if (activePrefs.tro_ly_1click) {
          tabs.push({ id: 'tro_ly', title: 'Trợ lý 1-Click', mount: (b) => renderTroLy1ClickTab(b, ttApi, render) });
        }
        if (activePrefs.tong_mon) {
          tabs.push({
            id: 'tong_mon',
            title: 'Tông môn',
            mount: (b) => {
              if (typeof window !== 'undefined' && typeof window.__tddtMountTongMon === 'function') {
                return window.__tddtMountTongMon(b, ttApi, { defaultTab: 'sect' });
              }
              b.append(kit.empty({ text: 'Mô-đun Tông môn đang tắt.' }));
            },
          });
        }
        if (!tabs.length) {
          root.append(kit.empty({ text: 'Chưa bật mô-đun Động phủ, Trợ lý hay Tông môn.' }));
          return;
        }
        if (!tabs.some((t) => t.id === activeTab)) activeTab = tabs[0].id;
        root.append(
          kit.tabs({
            value: activeTab,
            variant: 'underline',
            onChange: (id) => { activeTab = id; },
            tabs,
          }),
        );
      };

      render();
      return () => {};
    }

    // Ảnh vật phẩm thật kiểu ô túi đồ (truyền object { id } đúng chuẩn 0.3.5n -> hiện đủ 100% ảnh Công pháp / Bí phương / Pháp khí / Đan dược / Mod ngoài + rê chuột xem thẻ chi tiết!)
    function makeItemThumb(ttApi, itemId, fallbackName = '') {
      const kit = ttApi?.ui?.kit;
      const item = itemId ? ttApi.content?.items?.get?.(itemId) : null;
      const host = document.createElement('div');
      host.className = 'tddt-item-thumb-host';
      if (itemId && item && typeof kit?.itemTile === 'function') {
        try {
          host.append(kit.itemTile({ id: String(itemId), size: 42 }));
          return host;
        } catch {}
      }
      if (itemId && item && typeof kit?.itemIcon === 'function') {
        try {
          const grade = Number(item?.pham_cap) || 1;
          const wrap = document.createElement('div');
          wrap.className = `tddt-item-thumb pham-${grade}`;
          wrap.append(kit.itemIcon({ id: String(itemId), size: 34 }));
          host.append(wrap);
          return host;
        } catch {}
      }
      const grade = Number(item?.pham_cap) || 1;
      const wrap = document.createElement('div');
      wrap.className = `tddt-item-thumb pham-${grade}`;
      const url = itemId ? (ttApi.assets?.get?.('item', itemId) || '') : '';
      if (url) {
        const img = document.createElement('img');
        img.src = url;
        img.alt = item?.ten || fallbackName || '';
        img.loading = 'lazy';
        img.onerror = () => { img.remove(); wrap.textContent = (item?.ten || fallbackName || '?').slice(0, 2); };
        wrap.append(img);
      } else {
        wrap.textContent = (item?.ten || fallbackName || '?').slice(0, 2);
      }
      host.append(wrap);
      return host;
    }

    // --- ĐỒ GIÁM TRỰC TIẾP (GẮN TRONG CẨM NANG) ---
    function renderDoGiamTab(box, ttApi) {
        const rec = getRealmRecommendations(ttApi);
        const dgMeta = getDoGiamMeta(ttApi);
        const recCard = document.createElement('div');
        recCard.className = 'tddt-card';
        const recHead = document.createElement('div');
        recHead.className = 'tddt-row-between';
        recHead.append(makeHeading(`Gợi ý tối ưu cho ${rec.realmName} (chỉ hiện đúng cảnh giới hiện tại)`));
        const wikiLinks = document.createElement('div');
        wikiLinks.className = 'tddt-row';
        for (const [lbl, url] of [['WikiVanKiep mới', WIKI_CODEX.wikiUrlPrimary], ['Wiki Cẩm Nang cũ', WIKI_CODEX.wikiUrlLegacy]]) {
          const a = document.createElement('a');
          a.href = url;
          a.target = '_blank';
          a.rel = 'noopener';
          a.className = 'btn-act btn-flat btn-xs';
          a.textContent = lbl;
          wikiLinks.append(a);
        }
        recHead.append(wikiLinks);
        recCard.append(recHead);

        // Khối Đồ Giám đầy đủ sắp theo Cảnh giới -> Loại (cập nhật tại chỗ, 0px giật cuộn)
        const dgCard = document.createElement('div');
        dgCard.className = 'tddt-card';
        dgCard.id = 'tddt-dogiam-section';

        const head = document.createElement('div');
        head.className = 'tddt-row-between';
        const dgTitle = makeHeading('Đồ Giám Vạn Kiếp');
        const pills = document.createElement('div');
        pills.className = 'tddt-row';

        const sourceMetaEl = document.createElement('div');
        sourceMetaEl.className = 'tddt-sub';
        sourceMetaEl.textContent = dgMeta.modRealmCount > 0 || dgMeta.modItemCount > 0
          ? `Đọc trực tiếp từ game & mod đang chạy: ${dgMeta.realms.length} cảnh giới (gồm ${dgMeta.modRealmCount} cảnh giới Mod) · ${dgMeta.totalItems.toLocaleString('vi-VN')} vật phẩm (${dgMeta.modItemCount} đồ Mod).`
          : `Đọc trực tiếp từ game & mọi mod đang bật: ${dgMeta.realms.length} cảnh giới · ${dgMeta.totalItems.toLocaleString('vi-VN')} vật phẩm.${dgMeta.stoppedRealmMod ? ` (${dgMeta.stoppedRealmMod} đang dừng do lệch phiên bản game nên chưa nạp cảnh giới thêm.)` : ' Khi cài thêm mod cảnh giới, danh sách sẽ tự mở rộng.'}`;

        let btnRelics;
        let btnMissing;
        let btnMod;
        let btnClear;
        const searchInp = document.createElement('input');
        const realmSel = document.createElement('select');
        const kindSel = document.createElement('select');
        const activeFilterBar = document.createElement('div');
        activeFilterBar.className = 'tddt-row tddt-active-filters';
        const dgList = document.createElement('div');
        dgList.className = 'tddt-scroll-list';

        const hasAnyFilter = () =>
          Boolean(dgQuery.trim()) || dgRealm >= 0 || dgKind !== 'all' || dgOnlyRelics || dgOnlyMissing || dgOnlyMod;

        const clearAllFilters = () => {
          dgQuery = '';
          dgRealm = -1;
          dgKind = 'all';
          dgOnlyRelics = false;
          dgOnlyMissing = false;
          dgOnlyMod = false;
          dgLimit = 48;
          refreshDoGiamList();
        };

        const refreshDoGiamList = ({ keepScroll = false } = {}) => {
          const prevListScroll = keepScroll ? dgList.scrollTop : 0;
          const allEntries = buildDoGiamEntries(ttApi, {
            onlyRelics: dgOnlyRelics,
            realmFilter: dgRealm,
            kindFilter: dgKind,
            onlyMod: dgOnlyMod,
            onlyMissing: dgOnlyMissing,
            query: dgQuery,
          });
          const fullSum = summarizeDoGiam(buildDoGiamEntries(ttApi, { onlyRelics: dgOnlyRelics, onlyMod: dgOnlyMod }));
          dgTitle.textContent = `Đồ Giám Vạn Kiếp (${fullSum.unlocked}/${fullSum.total} đã mở · ${fullSum.pct}%)`;

          if (btnRelics) {
            btnRelics.textContent = dgOnlyRelics ? 'Kỳ vật: Bật' : 'Chỉ Kỳ vật';
            btnRelics.className = `btn-act ${dgOnlyRelics ? 'btn-primary nut-chinh is-on' : 'btn-flat'} btn-xs`;
          }
          if (btnMissing) {
            btnMissing.textContent = dgOnlyMissing ? 'Chưa mở: Bật' : 'Chỉ chưa mở';
            btnMissing.className = `btn-act ${dgOnlyMissing ? 'btn-primary nut-chinh is-on' : 'btn-flat'} btn-xs`;
          }
          if (btnMod) {
            btnMod.textContent = dgOnlyMod ? `Đồ Mod: Bật` : `Đồ Mod (${dgMeta.modItemCount})`;
            btnMod.className = `btn-act ${dgOnlyMod ? 'btn-primary nut-chinh is-on' : 'btn-flat'} btn-xs`;
          }
          const filtering = hasAnyFilter();
          if (btnClear) {
            btnClear.disabled = !filtering;
            btnClear.hidden = !filtering;
          }
          if (searchInp.value !== dgQuery) searchInp.value = dgQuery;
          if (realmSel.value !== String(dgRealm)) realmSel.value = String(dgRealm);
          if (kindSel.value !== dgKind) kindSel.value = dgKind;

          // Hiển thị thanh chip bộ lọc đang bật để luôn biết đang lọc gì & bấm bỏ nhanh từng mục hoặc bỏ hết
          activeFilterBar.replaceChildren();
          activeFilterBar.hidden = !filtering;
          if (filtering) {
            const tags = [];
            if (dgQuery.trim()) tags.push({ lbl: `Từ khóa: "${dgQuery.trim()}"`, clear: () => { dgQuery = ''; dgLimit = 48; refreshDoGiamList(); } });
            if (dgRealm >= 0) {
              const rName = dgMeta.realms[dgRealm]?.ten || `Cảnh giới ${dgRealm}`;
              tags.push({ lbl: `Cảnh giới: ${rName}`, clear: () => { dgRealm = -1; dgLimit = 48; refreshDoGiamList(); } });
            }
            if (dgKind !== 'all') {
              const kName = dgMeta.kinds.find((k) => k.id === dgKind)?.label || dgKind;
              tags.push({ lbl: `Loại: ${kName}`, clear: () => { dgKind = 'all'; dgLimit = 48; refreshDoGiamList(); } });
            }
            if (dgOnlyRelics) tags.push({ lbl: 'Chỉ Kỳ vật', clear: () => { dgOnlyRelics = false; dgLimit = 48; refreshDoGiamList(); } });
            if (dgOnlyMissing) tags.push({ lbl: 'Chỉ chưa mở', clear: () => { dgOnlyMissing = false; dgLimit = 48; refreshDoGiamList(); } });
            if (dgOnlyMod) tags.push({ lbl: 'Chỉ đồ Mod', clear: () => { dgOnlyMod = false; dgLimit = 48; refreshDoGiamList(); } });

            const cnt = document.createElement('span');
            cnt.className = 'tddt-sub';
            cnt.textContent = `Khớp ${allEntries.length.toLocaleString('vi-VN')} món:`;
            activeFilterBar.append(cnt);
            for (const tg of tags) {
              activeFilterBar.append(mkBtn(`${tg.lbl} ×`, tg.clear, { title: 'Bấm để bỏ tiêu chí lọc này' }));
            }
            activeFilterBar.append(mkBtn('Xóa tất cả bộ lọc', clearAllFilters, { kind: 'danger' }));
          }

          dgList.replaceChildren();
          if (!allEntries.length) {
            const emBox = document.createElement('div');
            emBox.className = 'tddt-box';
            const em = document.createElement('div');
            em.className = 'tddt-sub';
            em.textContent = 'Không tìm thấy vật phẩm khớp bộ lọc hiện tại.';
            emBox.append(em);
            if (filtering) emBox.append(mkBtn('Xóa lọc', clearAllFilters, { kind: 'primary' }));
            dgList.append(emBox);
            return;
          }

          const shown = allEntries.slice(0, dgLimit);
          for (const e of shown) {
            const row = document.createElement('div');
            row.className = `tddt-box tddt-item-row${e.isUnlocked ? ' is-unlocked' : ''}`;
            const thumb = makeItemThumb(ttApi, e.id, e.ten);
            const info = document.createElement('div');
            info.className = 'tddt-item-info';
            const top = document.createElement('div');
            top.className = 'tddt-item-head';
            const rawItem = ttApi.content?.items?.get?.(e.id);
            const srcInfo = resolveDoGiamItemSource(ttApi, rawItem || e);
            const gCls = rawItem?.pham_cap ? ` pham-${rawItem.pham_cap}` : '';
            const modBadge = e.isMod ? ' <span class="tddt-pill is-seal">Mod</span>' : '';
            top.innerHTML = `<strong class="ten-vat${gCls}">${e.ten}</strong> <span class="tddt-pill">${e.realmName}</span> <span class="tddt-pill">${e.loaiLabel}</span>${modBadge} <span class="tddt-pill ${e.isUnlocked ? 'is-ok' : 'is-warn'}">${e.isUnlocked ? 'Đã mở' : 'Chưa có'}</span>`;
            const src = document.createElement('div');
            src.className = 'tddt-sub';
            src.textContent = `Cách kiếm: ${srcInfo.text}`;
            info.append(top, src);
            row.append(thumb, info);
            if (srcInfo.inShops && typeof window.__tddtOpenThuongHoi === 'function') {
              row.append(mkBtn('Tra tiệm', () => {
                window.__tddtOpenThuongHoi('shops', false, { shopQuery: e.ten, expectedShops: srcInfo.shops });
              }, {
                title: `Tìm "${e.ten}" ngay trong Sổ Thương Hội -> Tra tiệm (${srcInfo.shops.slice(0, 3).join(', ')})`,
              }));
            } else {
              const srcTag = document.createElement('span');
              srcTag.className = 'tddt-pill';
              srcTag.textContent = srcInfo.tagLabel;
              srcTag.title = `Món này không bán ở tiệm thường (${srcInfo.tagLabel})`;
              row.append(srcTag);
            }
            dgList.append(row);
          }

          if (allEntries.length > shown.length) {
            const pager = document.createElement('div');
            pager.className = 'tddt-row-between tddt-pager';
            const stat = document.createElement('span');
            stat.className = 'tddt-sub';
            stat.textContent = `Đang hiện ${shown.length.toLocaleString('vi-VN')} / ${allEntries.length.toLocaleString('vi-VN')} món`;
            const pBtns = document.createElement('div');
            pBtns.className = 'tddt-row';
            const step = Math.min(48, allEntries.length - shown.length);
            pBtns.append(
              mkBtn(`Xem thêm (+${step})`, () => { dgLimit += 48; refreshDoGiamList({ keepScroll: true }); }, { kind: 'primary' }),
              mkBtn(`Hiện tất cả (${allEntries.length.toLocaleString('vi-VN')})`, () => { dgLimit = allEntries.length; refreshDoGiamList({ keepScroll: true }); }),
            );
            pager.append(stat, pBtns);
            dgList.append(pager);
          }
          if (keepScroll) dgList.scrollTop = prevListScroll;
        };

        const recGrid = document.createElement('div');
        recGrid.className = 'tddt-grid-2';
        for (const sec of rec.sections) {
          const col = document.createElement('div');
          col.className = 'tddt-card';
          const sh = document.createElement('div');
          sh.style.fontWeight = '700';
          sh.textContent = sec.title;
          col.append(sh);
          if (sec.items) {
            for (const it of sec.items) {
              const r = document.createElement('div');
              r.className = `tddt-box tddt-item-row${it.owned ? ' is-unlocked' : ''}`;
              const thumb = makeItemThumb(ttApi, it.itemId, it.name);
              const left = document.createElement('div');
              left.className = 'tddt-item-info';
              const rawIt = ttApi.content?.items?.get?.(it.itemId);
              const gCls = rawIt?.pham_cap ? ` pham-${rawIt.pham_cap}` : '';
              left.innerHTML = `<strong class="ten-vat${gCls}">${it.name}</strong><div class="tddt-sub">${it.note}</div>`;
              r.append(thumb, left);
              if (!it.owned) {
                r.append(mkBtn('Tìm', () => {
                  dgOnlyRelics = false;
                  dgOnlyMissing = false;
                  dgOnlyMod = false;
                  dgRealm = -1;
                  dgKind = 'all';
                  dgLimit = 48;
                  dgQuery = it.name;
                  refreshDoGiamList();
                  dgCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, { title: 'Tìm trong Đồ Giám (bấm Xóa lọc để xem lại toàn bộ)' }));
              }
              col.append(r);
            }
          }
          if (sec.tips) {
            for (const tp of sec.tips) {
              const r = document.createElement('div');
              r.className = 'tddt-box';
              r.innerHTML = `<div><strong>${tp.name}</strong><div class="tddt-sub">${tp.note}</div></div>`;
              col.append(r);
            }
          }
          recGrid.append(col);
        }
        recCard.append(recGrid);
        box.append(recCard);

        btnRelics = mkBtn('', () => { dgOnlyRelics = !dgOnlyRelics; dgLimit = 48; refreshDoGiamList(); });
        btnMissing = mkBtn('', () => { dgOnlyMissing = !dgOnlyMissing; dgLimit = 48; refreshDoGiamList(); });
        pills.append(btnRelics, btnMissing);
        if (dgMeta.modItemCount > 0) {
          btnMod = mkBtn('', () => { dgOnlyMod = !dgOnlyMod; dgLimit = 48; refreshDoGiamList(); });
          pills.append(btnMod);
        }
        head.append(dgTitle, pills);
        dgCard.append(head, sourceMetaEl);

        const filterRow = document.createElement('div');
        filterRow.className = 'tddt-row';
        searchInp.type = 'text';
        searchInp.className = 'tddt-input';
        searchInp.style.flex = '1 1 180px';
        searchInp.placeholder = 'Tìm tên vật phẩm, cảnh giới, loại hoặc nguồn rơi...';
        searchInp.value = dgQuery;
        searchInp.oninput = () => { dgQuery = searchInp.value; dgLimit = 48; refreshDoGiamList(); };
        searchInp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); dgQuery = searchInp.value; dgLimit = 48; refreshDoGiamList(); } };

        realmSel.className = 'tddt-input';
        realmSel.append(new Option('Mọi cảnh giới', '-1', dgRealm === -1, dgRealm === -1));
        dgMeta.realms.forEach((r) => realmSel.append(new Option(`${r.ten}${r.isModRealm ? ' [Mod]' : ''}`, String(r.index), dgRealm === r.index, dgRealm === r.index)));
        realmSel.onchange = () => { dgRealm = Number(realmSel.value); dgLimit = 48; refreshDoGiamList(); };

        kindSel.className = 'tddt-input';
        kindSel.append(new Option('Mọi loại', 'all', dgKind === 'all', dgKind === 'all'));
        dgMeta.kinds.forEach((k) => kindSel.append(new Option(`${k.label} (${k.count})`, k.id, dgKind === k.id, dgKind === k.id)));
        kindSel.onchange = () => { dgKind = kindSel.value; dgLimit = 48; refreshDoGiamList(); };

        btnClear = mkBtn('Xóa lọc', clearAllFilters, { kind: 'danger', title: 'Xóa toàn bộ từ khóa và bộ lọc để xem lại tất cả vật phẩm' });
        filterRow.append(searchInp, realmSel, kindSel, mkBtn('Lọc', () => { dgQuery = searchInp.value; dgLimit = 48; refreshDoGiamList(); }), btnClear);
        dgCard.append(filterRow, activeFilterBar, dgList);
        box.append(dgCard);
        refreshDoGiamList();
      }

      // --- THÔNG BÁO SỰ KIỆN BẢN ĐỒ (TÁCH RIÊNG THÀNH NÚT THÔNG BÁO) ---
      function renderHopTinTab(box, ttApi, render) {
        const iprefs = loadInboxPrefs();
        const allMsgs = scanWorldInbox(ttApi);
        const visible = allMsgs.filter((m) => iprefs.enabled[m.kind] !== false);

        const card = document.createElement('div');
        card.className = 'tddt-card';
        const head = document.createElement('div');
        head.className = 'tddt-row-between';
        head.append(
          makeHeading(`Hộp Tin Sự Kiện Bản Đồ (${visible.length} tin)`),
          mkBtn('Đã xem hết', () => {
            const nextSeen = [...new Set([...iprefs.seenKeys, ...visible.map((m) => m.key)])];
            saveInboxPrefs({ ...iprefs, seenKeys: nextSeen });
            syncTopNavButtons();
            render();
          }),
        );
        card.append(head);

        // Bộ lọc loại tin
        const flt = document.createElement('div');
        flt.className = 'tddt-row';
        for (const cat of INBOX_CATEGORIES) {
          const isOn = iprefs.enabled[cat.id] !== false;
          flt.append(mkBtn(cat.label, () => {
            saveInboxPrefs({ ...iprefs, enabled: { ...iprefs.enabled, [cat.id]: !isOn } });
            syncTopNavButtons();
            render();
          }, { kind: isOn ? 'primary' : 'flat' }));
        }
        card.append(flt);

        const list = document.createElement('div');
        list.className = 'tddt-scroll-list';
        if (!visible.length) {
          const empty = document.createElement('div');
          empty.className = 'tddt-sub';
          empty.textContent = 'Hiện chưa có sự kiện khẩn hay cơ duyên sắp hết hạn nào quanh bản đồ.';
          list.append(empty);
        } else {
          for (const m of visible) {
            const row = document.createElement('div');
            row.className = `tddt-box is-${m.severity}`;
            const info = document.createElement('div');
            info.style.flex = '1';
            const isNew = !iprefs.seenKeys.includes(m.key);
            info.innerHTML = `${isNew ? '<span class="tddt-pill is-warn">Mới</span> ' : ''}<strong>${m.title}</strong><div class="tddt-sub">${m.sub}</div>`;
            row.append(info);
            if (m.slot) {
              row.append(mkBtn('Đi tới', () => {
                try {
                  ttApi.game.travelTo(m.slot);
                  ttApi.ui?.toast?.(`Đang di chuyển tới ${m.title}`);
                } catch (e) {
                  ttApi.ui?.toast?.(`Chưa thể đi ngay: ${e?.message || e}`);
                }
              }));
            }
            list.append(row);
          }
        }
        card.append(list);
        box.append(card);
      }

      // --- ĐỘNG PHỦ LUÂN HỒI (THẺ 1 CỦA NÚT ĐỘNG PHỦ — PHONG CÁCH LƯỚI Ô ĐỘNG PHỦ GỐC CỦA GAME) ---
      function renderDongPhuLuanHoiTab(box, ttApi, render) {
        const kit = ttApi.ui.kit;
        const st = ttApi.state?.();
        const run = st?.run;
        const meta = st?.meta;
        if (!run || !meta) {
          box.append(kit.empty({ text: 'Hãy vào một kiếp chơi để quản lý Động Phủ Luân Hồi.' }));
          return;
        }
        const cave = getCaveState(meta);
        const sealed = isCaveSealedForRun(meta, run);

        // Đầu phủ kiểu estate-modal: trạng thái Cấm chế, Ấn Luân Hồi & ô Bản Mệnh Pháp Bảo
        const headCard = document.createElement('div');
        headCard.className = 'tddt-card tddt-estate-head';
        const topRow = document.createElement('div');
        topRow.className = 'tddt-row-between';
        const titleWrap = document.createElement('div');
        titleWrap.append(makeHeading('Động Phủ Luân Hồi · Bậc 1'));
        const subLine = document.createElement('div');
        subLine.className = 'tddt-sub';
        const realmLives = Object.entries(cave.milestones.realmLives || {})
          .filter(([, c]) => Number(c) > 0)
          .sort((a, b) => Number(b[0]) - Number(a[0]))
          .map(([r, c]) => `${realmNameOf(ttApi, Number(r)) || `Bậc ${r}`} ×${c}`);
        subLine.textContent = `Ấn Luân Hồi: ${cave.milestones.karmaTokens} · Đã ghi ${cave.milestones.totalLives} kiếp` +
          (realmLives.length ? ` (cao nhất mỗi kiếp: ${realmLives.join(', ')})` : '');
        subLine.title = 'Mỗi kiếp chỉ tính cảnh giới cao nhất. Ấn nhận: Nguyên Anh 1 · Hóa Thần 2 · Tiên cảnh 3 · mỗi bậc cao hơn +1.\n' +
          'Ấn Luân Hồi là tiền chung (tiêu để mở ô kho…). Mốc nâng bậc Động Phủ xét theo SỐ KIẾP đạt cảnh giới, không tiêu Ấn.';
        const ruleLine = document.createElement('div');
        ruleLine.className = 'tddt-sub';
        ruleLine.textContent = `Ấn/kiếp theo cảnh giới cao nhất: Nguyên Anh ${karmaForRealm(4)} · Hóa Thần ${karmaForRealm(5)} · Tiên cảnh ${karmaForRealm(6)} (+1 mỗi bậc trên). Mốc nâng bậc tính theo số kiếp, không tiêu Ấn.`;
        titleWrap.append(subLine, ruleLine);

        const rightPills = document.createElement('div');
        rightPills.className = 'tddt-row';
        const badge = document.createElement('span');
        badge.className = `tddt-pill ${sealed ? 'is-warn' : 'is-ok'}`;
        badge.textContent = sealed ? 'Cấm chế đang phong ấn' : `Kho ${cave.vault.length}/${cave.slotCap} ô`;
        rightPills.append(badge);
        topRow.append(titleWrap, rightPills);
        headCard.append(topRow);

        if (sealed) {
          const cost = getUnsealCost(meta);
          const sealBox = document.createElement('div');
          sealBox.className = 'tddt-box is-gold';
          const sInfo = document.createElement('div');
          sInfo.innerHTML = '<strong>Động Phủ đang khóa Cấm chế đầu kiếp</strong><div class="tddt-sub">Đạt Trúc Cơ trở lên và dùng linh thạch để giải phong toàn bộ kho, linh điền và Bản Mệnh kiếp trước.</div>';
          sealBox.append(
            sInfo,
            mkBtn(`Phá cấm chế (${cost.toLocaleString('vi-VN')} LT)`, () => {
              const r = tryUnsealCave(meta, run);
              commitStateSync(ttApi);
              ttApi.ui?.toast?.(r.msg);
              render();
            }, { kind: 'primary' }),
          );
          headCard.append(sealBox);
          box.append(headCard);
          return;
        }

        // Thanh Bản Mệnh Pháp Bảo (hỗ trợ 1 -> 2 ô khi mua Ấn Ký Lưu Bản Mệnh, chống dupe tuyệt đối)
        const expCost = getSlotExpandCost(meta, 1);
        const maxNatals = getMaxNatalSlots(cave);
        const savedNatals = Array.isArray(cave.savedNatals) ? cave.savedNatals : [];
        const hasAnKy = cave.ownedShopItems.includes('an_ky_ban_menh');
        const natalBox = document.createElement('div');
        natalBox.className = 'tddt-box';
        natalBox.style.flexDirection = 'column';
        natalBox.style.alignItems = 'stretch';
        const natalHead = document.createElement('div');
        natalHead.className = 'tddt-row-between';
        const natalTitle = document.createElement('div');
        natalTitle.innerHTML = `<strong>Bản Mệnh Pháp Bảo (${savedNatals.length}/${maxNatals} ô lưu)</strong>` +
          `<div class="tddt-sub">${hasAnKy ? 'Đã kích hoạt Ấn Ký Lưu Bản Mệnh (2 ô lưu · giảm 30% phí phá cấm chế)' : 'Mặc định lưu 1 món (mua Ấn Ký Lưu Bản Mệnh để mở 2 ô & giảm 30% phí phá cấm chế)'} · Không mời đạo lữ.</div>`;
        natalHead.append(
          natalTitle,
          mkBtn('Khắc lưu Bản Mệnh hiện tại', () => {
            const r = bindNatalArtifactToCave(meta, run);
            commitStateSync(ttApi);
            ttApi.ui?.toast?.(r.msg);
            render();
          }, { kind: 'primary', disabled: !run.nhanVat?.natal }),
        );
        natalBox.append(natalHead);

        if (savedNatals.length) {
          for (let ni = 0; ni < savedNatals.length; ni++) {
            const entry = savedNatals[ni];
            const nObj = entry?.natal || {};
            const nId = nObj.item || nObj.itemId || nObj.id || '';
            const nName = nObj.ten || ttApi.content?.items?.get?.(nId)?.ten || nId || 'Bản Mệnh Pháp Bảo';
            const sameLife = entry.savedSeed && entry.savedSeed === run.seed;
            const row = document.createElement('div');
            row.className = 'tddt-item-row';
            row.style.display = 'flex';
            row.style.marginTop = '4px';
            row.append(makeItemThumb(ttApi, nId, 'BM'));
            const info = document.createElement('div');
            info.className = 'tddt-item-info';
            info.innerHTML = `<strong>${nName}</strong><div class="tddt-sub">${sameLife ? 'Vừa khắc trong kiếp này · chỉ triệu hồi ở kiếp sau (chống nhân bản)' : `Lưu từ kiếp ${entry.savedKiep || '?'} · sẵn sàng triệu hồi`}</div>`;
            const acts = document.createElement('div');
            acts.className = 'tddt-row';
            acts.append(
              mkBtn('Triệu hồi', () => {
                const r = restoreNatalArtifactFromCave(meta, run, ni);
                commitStateSync(ttApi);
                ttApi.ui?.toast?.(r.msg);
                render();
              }, { kind: !sameLife && !run.nhanVat?.natal ? 'primary' : 'flat', disabled: sameLife || Boolean(run.nhanVat?.natal) }),
              mkBtn('Xóa ấn', () => {
                const r = removeSavedNatalSlot(meta, ni);
                commitStateSync(ttApi);
                ttApi.ui?.toast?.(r.msg);
                render();
              }),
            );
            row.append(info, acts);
            natalBox.append(row);
          }
        }
        headCard.append(natalBox);
        box.append(headCard);

        // Thanh chuyển khu vực kiểu estate-tabs gốc của game: Kho Luân Hồi · Linh Điền / Ao / Chuồng · Nội Các Cửa Tiệm
        const subNav = document.createElement('div');
        subNav.className = 'tddt-row tddt-estate-subtabs';
        const subDefs = [
          ['vault', `Kho Luân Hồi (${cave.vault.length}/${cave.slotCap})`],
          ['plots', `Linh Điền · Ao · Chuồng (${(cave.extraPlots?.field || 0) + (cave.extraPlots?.pond || 0) + (cave.extraPlots?.coop || 0)} ô)`],
          ['shop', `Nội Các Cửa Tiệm (${cave.ownedShopItems.length}/${CAVE_SHOP_ITEMS.length})`],
        ];
        for (const [sid, slbl] of subDefs) {
          subNav.append(mkBtn(slbl, () => { caveSubTab = sid; render(); }, { kind: caveSubTab === sid ? 'primary' : 'flat' }));
        }
        box.append(subNav);

        if (caveSubTab === 'vault') {
          // KHU 1: Lưới ô Kho Luân Hồi kiểu ô túi/kho thật của game
          const vaultCard = document.createElement('div');
          vaultCard.className = 'tddt-card';
          const vHead = document.createElement('div');
          vHead.className = 'tddt-row-between';
          vHead.append(makeHeading(`Lưới Kho Luân Hồi (${cave.vault.length}/${cave.slotCap} ô — bảo toàn Khắc Ấn Linh Vận)`));
          const vActs = document.createElement('div');
          vActs.className = 'tddt-row';
          vActs.append(
            mkBtn(`+1 ô kho (${expCost.toLocaleString('vi-VN')} LT)`, () => {
              const r = expandCaveSlots(meta, run, 1);
              commitStateSync(ttApi);
              ttApi.ui?.toast?.(r.msg);
              render();
            }),
            mkBtn(`+1 ô kho (1 Ấn)`, () => {
              const r = expandCaveSlots(meta, run, 1, { useKarma: true });
              commitStateSync(ttApi);
              ttApi.ui?.toast?.(r.msg);
              render();
            }, { kind: 'primary', disabled: cave.milestones.karmaTokens <= 0 }),
          );
          vHead.append(vActs);
          vaultCard.append(vHead);

          const vGrid = document.createElement('div');
          vGrid.className = 'tddt-estate-grid';
          for (let idx = 0; idx < cave.slotCap; idx++) {
            const entry = cave.vault[idx];
            const tile = document.createElement('div');
            if (!entry) {
              tile.className = 'tddt-plot-tile is-empty';
              tile.innerHTML = `<div class="tddt-plot-title">Ô kho #${idx + 1}</div><div class="tddt-sub">Trống · chọn đồ bên dưới để cất</div>`;
            } else {
              const it = ttApi.content?.items?.get?.(entry.itemId);
              const gCls = it?.pham_cap ? ` pham-${it.pham_cap}` : '';
              tile.className = `tddt-plot-tile is-filled${entry.sealData ? ' is-gold' : ''}`;
              const top = document.createElement('div');
              top.className = 'tddt-plot-top';
              top.append(makeItemThumb(ttApi, entry.itemId, it?.ten || entry.itemId));
              const metaCol = document.createElement('div');
              metaCol.className = 'tddt-item-info';
              metaCol.innerHTML = `<div class="tddt-plot-title ten-vat${gCls}">${it?.ten || entry.itemId} ×${entry.qty}</div>` +
                `<div class="tddt-sub">${entry.sealData ? `${entry.sealData.label || entry.sealData.tier} · ` : ''}Cất năm ${entry.storedYear}</div>`;
              top.append(metaCol);
              const foot = document.createElement('div');
              foot.className = 'tddt-plot-foot';
              foot.append(mkBtn('Rút về túi', () => {
                const r = withdrawFromCave(meta, run, idx);
                if (r.ok && r.sealData) restoreLinhVanSeal(r.itemId, r.sealData);
                commitStateSync(ttApi);
                ttApi.ui?.toast?.(r.msg);
                render();
              }, { kind: 'primary' }));
              tile.append(top, foot);
            }
            vGrid.append(tile);
          }
          vaultCard.append(vGrid);

          // Khay chọn đồ từ túi kiểu lưới trực quan (thay cho thẻ <select> khô cứng)
          const depHead = document.createElement('div');
          depHead.className = 'tddt-row-between';
          depHead.style.marginTop = '6px';
          depHead.append(makeHeading('Cất nhanh từ túi đồ vào Kho Luân Hồi'));
          const depCtrl = document.createElement('div');
          depCtrl.className = 'tddt-row';
          const qSearch = document.createElement('input');
          qSearch.type = 'text';
          qSearch.className = 'tddt-input';
          qSearch.style.width = '180px';
          qSearch.placeholder = 'Lọc tên đồ trong túi...';
          qSearch.value = caveBagQuery;
          const qQty = document.createElement('input');
          qQty.type = 'number';
          qQty.min = '1';
          qQty.className = 'tddt-input tddt-input-num';
          qQty.value = String(caveDepositQty);
          qQty.title = 'Số lượng mỗi lần cất';
          qQty.onchange = () => { caveDepositQty = Math.max(1, Math.floor(Number(qQty.value) || 1)); };
          depCtrl.append(qSearch, qQty);
          depHead.append(depCtrl);
          vaultCard.append(depHead);

          const bagGrid = document.createElement('div');
          bagGrid.className = 'tddt-bag-strip';
          const renderBagGrid = () => {
            bagGrid.replaceChildren();
            const q = caveBagQuery.trim().toLowerCase();
            const bagIds = Object.keys(run.nhanVat?.tuiDo || {})
              .filter((id) => (Number(run.nhanVat.tuiDo[id]) || 0) > 0)
              .filter((id) => {
                if (!q) return true;
                const it = ttApi.content?.items?.get?.(id);
                return (it?.ten || id).toLowerCase().includes(q);
              })
              .slice(0, 36);
            if (!bagIds.length) {
              const em = document.createElement('div');
              em.className = 'tddt-sub';
              em.textContent = 'Không tìm thấy vật phẩm phù hợp trong túi.';
              bagGrid.append(em);
              return;
            }
            for (const id of bagIds) {
              const it = ttApi.content?.items?.get?.(id);
              const qty = Number(run.nhanVat.tuiDo[id]) || 0;
              const seal = readLinhVanSeal(id);
              const chip = document.createElement('div');
              chip.className = 'tddt-bag-chip';
              chip.append(makeItemThumb(ttApi, id, it?.ten || id));
              const info = document.createElement('div');
              info.className = 'tddt-item-info';
              const gCls = it?.pham_cap ? ` pham-${it.pham_cap}` : '';
              info.innerHTML = `<div class="tddt-bag-name ten-vat${gCls}">${it?.ten || id}</div><div class="tddt-sub">Có ×${qty}${seal ? ` · ${seal.label || seal.tier}` : ''}</div>`;
              chip.append(
                info,
                mkBtn('Cất', () => {
                  const take = Math.max(1, Math.min(qty, caveDepositQty));
                  const r = depositToCave(meta, run, id, take, { sealData: seal });
                  commitStateSync(ttApi);
                  ttApi.ui?.toast?.(r.msg);
                  render();
                }, { kind: 'primary' }),
              );
              bagGrid.append(chip);
            }
          };
          qSearch.oninput = () => { caveBagQuery = qSearch.value; renderBagGrid(); };
          renderBagGrid();
          vaultCard.append(bagGrid);
          box.append(vaultCard);
        } else if (caveSubTab === 'plots') {
          // KHU 2: Linh Điền, Ao Linh Ngư, Chuồng Linh Cầm theo đúng thẻ ô estate-grid gốc
          const plotCard = document.createElement('div');
          plotCard.className = 'tddt-card';
          const autoBar = document.createElement('div');
          autoBar.className = 'tddt-row-between';
          autoBar.append(makeHeading('Khu Nuôi Trồng Vĩnh Viễn (tự mang sang kiếp sau)'));
          const autoBtns = document.createElement('div');
          autoBtns.className = 'tddt-row';
          autoBtns.append(
            mkBtn(`Tự tưới nước: ${cave.automation.autoWater ? 'Bật' : 'Tắt'}`, () => {
              const r = toggleCaveAutomation(meta, 'autoWater', !cave.automation.autoWater);
              if (!r.ok) ttApi.ui?.toast?.(r.msg);
              render();
            }, { kind: cave.automation.autoWater ? 'primary' : 'flat' }),
            mkBtn(`Tự thu hoạch: ${cave.automation.autoHarvest ? 'Bật' : 'Tắt'}`, () => {
              const r = toggleCaveAutomation(meta, 'autoHarvest', !cave.automation.autoHarvest);
              if (!r.ok) ttApi.ui?.toast?.(r.msg);
              render();
            }, { kind: cave.automation.autoHarvest ? 'primary' : 'flat' }),
          );
          autoBar.append(autoBtns);
          plotCard.append(autoBar);

          const hasYield = cave.ownedShopItems.includes('phap_tran_phong_nien');
          const hasSpeed = cave.ownedShopItems.includes('thoi_quang_tran');
          const hasWater = cave.automation?.autoWater && cave.ownedShopItems.includes('khoi_loi_tuoi_nuoc');
          const buffLine = document.createElement('div');
          buffLine.className = 'tddt-sub';
          buffLine.textContent = `Hiệu lực: Sản lượng ${hasYield ? '+50% (Phong Niên)' : 'cơ bản'} · Tốc độ ${hasSpeed ? '-35% (Thời Quang)' : 'cơ bản'}${hasWater ? ' · Tự tưới (-15%)' : ''}.`;
          plotCard.append(buffLine);

          const curNam = Number(run.nam) || 1000;
          const zoneDefs = [
            { key: 'field', title: 'Linh điền Luân Hồi', slotLabel: 'Luống đất', pickVerb: 'Gieo linh dược', emptyHint: 'Chọn linh dược trong túi để gieo trồng vĩnh viễn.' },
            { key: 'pond', title: 'Ao linh ngư Luân Hồi', slotLabel: 'Ô mặt nước', pickVerb: 'Thả linh ngư', emptyHint: 'Chọn cá / linh ngư trong túi để thả nuôi.' },
            { key: 'coop', title: 'Chuồng linh cầm Luân Hồi', slotLabel: 'Tổ linh cầm', pickVerb: 'Thả linh cầm', emptyHint: 'Chọn linh cầm (Linh Kê / Linh Áp / Tiên Hạc…) để thả nuôi.' },
          ];

          for (const z of zoneDefs) {
            const cnt = Number(cave.extraPlots?.[z.key]) || 0;
            const nextCost = Math.round(2500 * Math.pow(1.45, cnt));
            const cands = getCaveZoneCandidates(ttApi, run, z.key);
            const secH = document.createElement('div');
            secH.className = 'tddt-row-between';
            secH.style.marginTop = '4px';
            secH.innerHTML = `<strong>${z.title} (${cnt} ô · trong túi có ${cands.length} giống hợp lệ)</strong>`;
            plotCard.append(secH);

            const grid = document.createElement('div');
            grid.className = 'tddt-estate-grid';
            const slotArr = z.key === 'field' ? cave.plantedBeds : z.key === 'pond' ? cave.stockedPonds : cave.stockedCoops;

            for (let i = 0; i < cnt; i++) {
              const stObj = slotArr[i];
              const pt = document.createElement('div');
              if (!stObj) {
                pt.className = 'tddt-plot-tile is-empty';
                const top = document.createElement('div');
                top.innerHTML = `<div class="tddt-plot-title">${z.slotLabel} #${i + 1} · Trống</div><div class="tddt-sub">${cands.length ? z.emptyHint : 'Trong túi chưa có giống phù hợp.'}</div>`;
                pt.append(top);
                if (cands.length) {
                  const pickRow = document.createElement('div');
                  pickRow.className = 'tddt-row';
                  const sel = document.createElement('select');
                  sel.className = 'tddt-input';
                  sel.style.flex = '1 1 110px';
                  sel.style.minWidth = '0';
                  for (const c of cands) {
                    const opt = document.createElement('option');
                    opt.value = c.itemId;
                    opt.textContent = `${c.item?.ten || c.itemId} (×${c.qty})`;
                    sel.append(opt);
                  }
                  pickRow.append(
                    sel,
                    mkBtn(z.key === 'field' ? 'Gieo' : 'Thả', () => {
                      const r = z.key === 'field'
                        ? plantCaveField(meta, run, ttApi, i, sel.value)
                        : stockCavePen(meta, run, ttApi, z.key, i, sel.value);
                      commitStateSync(ttApi);
                      ttApi.ui?.toast?.(r.msg);
                      render();
                    }, { kind: 'primary' }),
                  );
                  pt.append(pickRow);
                }
              } else if (z.key === 'field') {
                const it = ttApi.content?.items?.get?.(stObj.itemId);
                const ready = curNam >= (stObj.readyYear || 0) - 1e-6;
                const leftY = Math.max(0, Math.round(((stObj.readyYear || curNam) - curNam) * 10) / 10);
                pt.className = `tddt-plot-tile is-filled${ready ? ' is-gold' : ''}`;
                const top = document.createElement('div');
                top.className = 'tddt-plot-top';
                top.append(makeItemThumb(ttApi, stObj.itemId, it?.ten || stObj.itemId));
                const info = document.createElement('div');
                info.className = 'tddt-item-info';
                info.innerHTML = `<div class="tddt-plot-title">${it?.ten || stObj.itemId}</div>` +
                  `<div class="tddt-sub">${ready ? `Đã chín! Thu +${hasYield ? 4 : 2} cây (tự gieo lại)` : `Còn ${leftY} năm chín`}</div>`;
                top.append(info);
                const foot = document.createElement('div');
                foot.className = 'tddt-plot-foot';
                if (ready) {
                  foot.append(mkBtn('Thu hoạch', () => {
                    const r = harvestCaveField(meta, run, ttApi, i, { replant: true });
                    commitStateSync(ttApi);
                    ttApi.ui?.toast?.(r.msg);
                    render();
                  }, { kind: 'primary' }));
                }
                foot.append(mkBtn('Nhổ', () => {
                  const r = clearCaveField(meta, run, i);
                  commitStateSync(ttApi);
                  ttApi.ui?.toast?.(r.msg);
                  render();
                }));
                pt.append(top, foot);
              } else {
                const it = ttApi.content?.items?.get?.(stObj.itemId);
                const prodIt = ttApi.content?.items?.get?.(stObj.productId || stObj.itemId);
                const nest = Number(stObj.nest) || 0;
                const leftY = Math.max(0, Math.round(((stObj.nextAt || curNam) - curNam) * 10) / 10);
                pt.className = `tddt-plot-tile is-filled${nest > 0 ? ' is-gold' : ''}`;
                const top = document.createElement('div');
                top.className = 'tddt-plot-top';
                top.append(makeItemThumb(ttApi, stObj.itemId, it?.ten || stObj.itemId));
                const info = document.createElement('div');
                info.className = 'tddt-item-info';
                info.innerHTML = `<div class="tddt-plot-title">${it?.ten || stObj.itemId}</div>` +
                  `<div class="tddt-sub">${nest > 0 ? `Có ${nest} ${prodIt?.ten || 'sản phẩm'} chờ thu!` : `Sản xuất: ${prodIt?.ten || '—'} · còn ${leftY} năm`}</div>`;
                top.append(info);
                const foot = document.createElement('div');
                foot.className = 'tddt-plot-foot';
                if (nest > 0) {
                  foot.append(mkBtn(`Thu (×${nest})`, () => {
                    const r = collectCavePen(meta, run, ttApi, z.key, i);
                    commitStateSync(ttApi);
                    ttApi.ui?.toast?.(r.msg);
                    render();
                  }, { kind: 'primary' }));
                }
                foot.append(mkBtn('Vớt về', () => {
                  const r = removeCavePen(meta, run, ttApi, z.key, i);
                  commitStateSync(ttApi);
                  ttApi.ui?.toast?.(r.msg);
                  render();
                }));
                pt.append(top, foot);
              }
              grid.append(pt);
            }
            const addTile = document.createElement('div');
            addTile.className = 'tddt-plot-tile is-empty';
            const addInfo = document.createElement('div');
            addInfo.innerHTML = `<div class="tddt-plot-title">Mở rộng +1 ${z.slotLabel.toLowerCase()}</div><div class="tddt-sub">Giữ vĩnh viễn sang mọi kiếp</div>`;
            const addFoot = document.createElement('div');
            addFoot.className = 'tddt-plot-foot';
            addFoot.append(mkBtn(`Mở (${nextCost.toLocaleString('vi-VN')} LT)`, () => {
              const r = upgradeCaveZonePlot(meta, run, z.key);
              commitStateSync(ttApi);
              ttApi.ui?.toast?.(r.msg);
              render();
            }, { kind: 'primary' }));
            addTile.append(addInfo, addFoot);
            grid.append(addTile);
            plotCard.append(grid);
          }
          box.append(plotCard);
        } else {
          // KHU 3: Nội Các Cửa Tiệm & Lộ trình nâng bậc
          const shopCard = document.createElement('div');
          shopCard.className = 'tddt-card';
          shopCard.append(makeHeading('Nội Các Cửa Tiệm (mở vĩnh viễn qua các kiếp)'));
          const sGrid = document.createElement('div');
          sGrid.className = 'tddt-grid-2';
          for (const item of CAVE_SHOP_ITEMS) {
            const owned = !item.repeatable && cave.ownedShopItems.includes(item.id);
            const tile = document.createElement('div');
            tile.className = `tddt-plot-tile${owned ? ' is-filled is-gold' : ''}`;
            const info = document.createElement('div');
            info.innerHTML = `<div class="tddt-plot-title">${item.name}</div><div class="tddt-sub">${item.desc}</div>`;
            const foot = document.createElement('div');
            foot.className = 'tddt-plot-foot';
            foot.append(mkBtn(owned ? 'Đã sở hữu' : item.soon ? 'Sắp mở' : `Mua (${item.cost.toLocaleString('vi-VN')} LT)`, () => {
              const r = buyCaveShopItem(meta, run, item.id);
              commitStateSync(ttApi);
              ttApi.ui?.toast?.(r.msg);
              render();
            }, { kind: owned || item.soon ? 'flat' : 'primary', disabled: owned || item.soon }));
            tile.append(info, foot);
            sGrid.append(tile);
          }
          shopCard.append(sGrid);

          const road = document.createElement('div');
          road.className = 'tddt-sub';
          road.textContent = 'Lộ trình nâng bậc (xét số kiếp, không tiêu Ấn): ' + CAVE_FUTURE_TIERS.map((t) =>
            t.minRealm !== undefined ? `${t.name} (${t.req} — hiện ${Math.min(t.lives, countLivesAtLeast(cave, t.minRealm))}/${t.lives})` : `${t.name} (${t.req})`).join(' -> ');
          shopCard.append(road);
          box.append(shopCard);
        }
      }

      // --- TRỢ LÝ TOÀN NĂNG 1-CLICK (THẺ 2 CỦA NÚT ĐỘNG PHỦ) ---
      function renderTroLy1ClickTab(box, ttApi, render) {
        const dpCard = document.createElement('div');
        dpCard.className = 'tddt-card';
        dpCard.append(makeHeading('Trợ Lý 1-Click Động Phủ & Sơn Trang'));
        const dpSub = document.createElement('div');
        dpSub.className = 'tddt-sub';
        dpSub.textContent = 'Tự động thu hoạch mọi luống linh điền đã chín, thu sản vật ao linh ngư, chuồng linh cầm và rượu/trà đã ủ xong tại Động phủ đang đứng.';
        dpCard.append(
          dpSub,
          mkBtn('Thu hoạch & Xử lý Động Phủ 1-Click', () => {
            const r = runOneClickDongPhu(ttApi);
            ttApi.ui?.toast?.(r.msg);
          }, { kind: 'primary' }),
        );
        box.append(dpCard);

        const adCard = document.createElement('div');
        adCard.className = 'tddt-card';
        adCard.append(makeHeading('Trợ Lý 1-Click Tông Môn & Gia Tộc'));
        const fRow = document.createElement('div');
        fRow.className = 'tddt-row';
        for (const [fk, flbl] of [['phat_trien', 'Ưu tiên Phát triển đều'], ['linh_thach', 'Ưu tiên Gia sản / Linh thạch'], ['an_toan', 'Ưu tiên Phòng hộ / An toàn']]) {
          fRow.append(mkBtn(flbl, () => { adminFocus = fk; render(); }, { kind: adminFocus === fk ? 'primary' : 'flat' }));
        }
        const aRow = document.createElement('div');
        aRow.className = 'tddt-row';
        aRow.append(
          mkBtn('Tối ưu Tông Môn 1-Click', () => {
            const r = runOneClickAdmin(ttApi, { focus: adminFocus, clan: false });
            ttApi.ui?.toast?.(r.msg);
          }, { kind: 'primary' }),
          mkBtn('Tối ưu Gia Tộc 1-Click', () => {
            const r = runOneClickAdmin(ttApi, { focus: adminFocus, clan: true });
            ttApi.ui?.toast?.(r.msg);
          }, { kind: 'primary' }),
        );
        adCard.append(fRow, aRow);
        box.append(adCard);
      }

      // --- 4 CHẾ ĐỘ GIAN THƯƠNG & AUTO BÁN / DỌN KHO 1-CLICK (GẮN TRONG THƯƠNG HỘI) ---
      function renderGianThuongTab(box, ttApi, render) {
        const gt = loadGianThuongCfg();
        const gtCard = document.createElement('div');
        gtCard.className = 'tddt-card';
        gtCard.append(makeHeading('4 Chế Độ Gian Thương (áp dụng trực tiếp vào giá bán tại Tiệm)'));

        const modeRow = document.createElement('div');
        modeRow.className = 'tddt-row';
        for (const m of GIAN_THUONG_MODES) {
          modeRow.append(mkBtn(m.label, () => { saveGianThuongCfg({ mode: m.id }); render(); }, {
            kind: gt.mode === m.id ? 'primary' : 'flat',
            title: m.hint,
          }));
        }
        gtCard.append(modeRow);

        const curHint = GIAN_THUONG_MODES.find((m) => m.id === gt.mode)?.hint || '';
        const hEl = document.createElement('div');
        hEl.className = 'tddt-sub';
        hEl.textContent = curHint;
        gtCard.append(hEl);

        if (gt.mode === 'lock_cap') {
          const capRow = document.createElement('div');
          capRow.className = 'tddt-row';
          const lbl = document.createElement('span');
          lbl.textContent = 'Định mức tối đa mỗi tiệm (món):';
          const inp = document.createElement('input');
          inp.type = 'number';
          inp.min = '1';
          inp.value = String(gt.capPerShop);
          inp.className = 'tddt-input tddt-input-num';
          capRow.append(lbl, inp, mkBtn('Lưu', () => { saveGianThuongCfg({ capPerShop: Number(inp.value) || 100 }); ttApi.ui?.toast?.('Đã lưu định mức bán mỗi tiệm.'); render(); }, { kind: 'primary' }));
          gtCard.append(capRow);
        }

        if (gt.mode === 'delayed_drop') {
          const thRow = document.createElement('div');
          thRow.className = 'tddt-row';
          const lbl = document.createElement('span');
          lbl.textContent = 'Số lượng bán giữ nguyên giá trước khi hạ:';
          const inp = document.createElement('input');
          inp.type = 'number';
          inp.min = '1';
          inp.value = String(gt.dropThreshold);
          inp.className = 'tddt-input tddt-input-num';
          thRow.append(lbl, inp, mkBtn('Lưu', () => { saveGianThuongCfg({ dropThreshold: Number(inp.value) || 20 }); ttApi.ui?.toast?.('Đã lưu ngưỡng hạ giá.'); render(); }, { kind: 'primary' }));
          gtCard.append(thRow);
        }
        box.append(gtCard);

        // Auto Bán / Dọn Kho 1-Click Kiểu B (bán thẳng từ xa theo giá đỉnh)
        const asCard = document.createElement('div');
        asCard.className = 'tddt-card';
        asCard.append(makeHeading('Dọn Kho & Bán Nhanh 1-Click (Kiểu B — bán từ xa theo giá đỉnh, tự né đồ khóa/kỳ vật/mảnh lắp)'));

        const selRow = document.createElement('div');
        selRow.className = 'tddt-row';
        for (const [mk, mlbl] of [
          ['below_realm', 'Đồ dưới 1 đại cảnh giới'],
          ['trade_goods', 'Toàn bộ Hàng buôn'],
          ['learned_recipes', 'Bí phương đã học'],
        ]) {
          selRow.append(mkBtn(mlbl, () => { autoSellMode = mk; render(); }, { kind: autoSellMode === mk ? 'primary' : 'flat' }));
        }
        asCard.append(selRow);

        const prev = previewRemoteAutoSell(ttApi, { mode: autoSellMode, realmGap: 2 });
        const sumEl = document.createElement('div');
        sumEl.className = 'tddt-sub';
        sumEl.textContent = prev.lines.length
          ? `Tìm thấy ${prev.lines.length} loại (${prev.totalQty} món), ước thu +${prev.totalEarned.toLocaleString('vi-VN')} linh thạch (đã giữ an toàn ${prev.skippedCount} món khóa/kỳ vật/đan đột phá).`
          : 'Không có vật phẩm nào khớp tiêu chí dọn kho lúc này.';
        asCard.append(sumEl);

        if (prev.lines.length) {
          const list = document.createElement('div');
          list.className = 'tddt-scroll-list';
          for (const ln of prev.lines.slice(0, 25)) {
            const row = document.createElement('div');
            row.className = 'tddt-box';
            row.innerHTML = `<span><strong>${ln.name}</strong> ×${ln.qty}${ln.keptEquipped ? ` <span class="tddt-sub">(đã chừa ${ln.keptEquipped} đang đeo)</span>` : ''}</span><span class="tddt-pill is-ok">+${ln.subTotal.toLocaleString('vi-VN')} LT</span>`;
            row.append(mkBtn('Giữ lại', () => { toggleAutoSellKeep(ln.itemId, true); render(); }, { kind: 'flat' }));
            list.append(row);
          }
          asCard.append(list);
          asCard.append(mkBtn(`Bán nhanh tất cả (+${prev.totalEarned.toLocaleString('vi-VN')} LT)`, () => {
            const r = executeRemoteAutoSell(ttApi, prev);
            ttApi.ui?.toast?.(r.msg);
            render();
          }, { kind: 'primary' }));
        }
        if (prev.keptList?.length) {
            const keptRow = document.createElement('div');
            keptRow.className = 'tddt-row';
            const lbl = document.createElement('span');
            lbl.className = 'tddt-sub';
            lbl.textContent = 'Đang giữ lại (bấm để bỏ giữ):';
            keptRow.append(lbl);
            for (const k of prev.keptList.slice(0, 30)) {
              keptRow.append(mkBtn(`${k.name} ✕`, () => { toggleAutoSellKeep(k.itemId, false); render(); }, { kind: 'flat' }));
            }
            asCard.append(keptRow);
        }
        box.append(asCard);
      }

      // --- BẬT / TẮT TỪNG MÔ-ĐUN TRONG THIÊN ĐẠO ĐẠI TU (GẮN TRONG TIỆN ÍCH) ---
      function renderModulesTab(box, ttApi) {
        const card = document.createElement('div');
        card.className = 'tddt-card';
        card.append(makeHeading('Bật / Tắt từng mô-đun bên trong Thiên Đạo Đại Tu'));
        const note = document.createElement('div');
        note.className = 'tddt-sub';
        note.textContent = extRealmMod
          ? 'Đang phát hiện mod cảnh giới ngoài (Hồng Trần Tiên): Thái Hư Đăng Tiên tự nhường chuỗi cảnh giới để tránh xung đột. Sau khi đổi công tắc, bấm Tải lại game để áp dụng trọn vẹn.'
          : 'Tắt mô-đun nào bạn không cần rồi bấm Tải lại game để giảm tối đa tải trình duyệt.';
        card.append(note);

        for (const m of MODULE_CATALOG) {
          const row = document.createElement('label');
          row.className = 'tddt-box';
          row.style.cursor = 'pointer';
          const info = document.createElement('div');
          info.style.flex = '1';
          info.innerHTML = `<strong>${m.name}</strong><div class="tddt-sub">${m.desc}</div>`;
          const chk = document.createElement('input');
          chk.type = 'checkbox';
          chk.checked = activePrefs[m.id] !== false;
          chk.onchange = () => {
            activePrefs = saveModulePrefs({ ...activePrefs, [m.id]: chk.checked });
          };
          row.append(info, chk);
          card.append(row);
        }

        card.append(mkBtn('Tải lại game để áp dụng cấu hình mô-đun', () => location.reload(), { kind: 'primary' }));
        box.append(card);
      }
  },
});
