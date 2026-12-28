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
  createRuntimeBus,
} from './lib/runtime_bus.js';
import {
  GIAN_THUONG_MODES,
  loadGianThuongCfg,
  saveGianThuongCfg,
  installGianThuongPatches,
  previewRemoteAutoSell,
  executeRemoteAutoSell,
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
  buyCaveShopItem,
  toggleCaveAutomation,
  upgradeCaveZonePlot,
  onNewLifeReincarnation,
  canInviteDaoCompanion,
} from './lib/dong_phu_luan_hoi.js';
import { buildDoGiamEntries, summarizeDoGiam, getDoGiamMeta } from './lib/do_giam.js';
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

(window.tuTienMods ??= []).push({
  id: SUITE_ID,
  boot(tt, mod) {
    activePrefs = syncModulePrefsFromModOptions(mod?.options);
    // 1. Gắn 4 Chế Độ Gian Thương trực tiếp tại ranh giới core/world/phong_tho + core/encounter/shop/trade
    installGianThuongPatches(mod, () => activePrefs.gian_thuong !== false);

    // 2. Boot từng mô-đun nền tảng đang bật (cô lập lỗi từng mô-đun để 1 chỗ không làm sập toàn bộ Đại Tu)
    const extRealmModBoot = hasExternalRealmMod(tt);
    const hasCustomRealms = getDynamicRealms(tt).length > 6;
    for (const entry of SUB_MODULES) {
      if (!activePrefs[entry.key] || !entry.mod?.boot) continue;
      if (entry.key === 'dang_tien' && (extRealmModBoot || !hasCustomRealms)) continue;
      try {
        entry.mod.boot(tt, mod);
      } catch (e) {
        console.warn(`[Thiên Đạo Đại Tu] boot ${entry.key}:`, e);
      }
    }
  },
  ready(tt, mod) {
    activePrefs = syncModulePrefsFromModOptions(mod?.options);
    const extRealmMod = hasExternalRealmMod(tt);
    const hasCustomRealms = getDynamicRealms(tt).length > 6;

    // 1. Khởi chạy ready() các mô-đun nền tảng đang bật
    for (const entry of SUB_MODULES) {
      if (!activePrefs[entry.key] || !entry.mod?.ready) continue;
      // Nếu Hồng Trần Tiên đang cài hoặc chưa mở gói cảnh giới riêng, Thái Hư Đăng Tiên tự nhường để tránh đè!
      if (entry.key === 'dang_tien' && (extRealmMod || !hasCustomRealms)) {
        try {
          if (typeof window !== 'undefined') window.__tddtDangTienYielded = true;
        } catch {}
        continue;
      }
      try {
        entry.mod.ready(tt, mod);
      } catch (e) {
        console.warn(`[Thiên Đạo Đại Tu] ready ${entry.key}:`, e);
      }
    }

    // 2. Tạo 1 Runtime Bus duy nhất (1 MutationObserver + 1 tt.subscribe) cho toàn bộ tính năng Đại Tu mới
    const bus = createRuntimeBus(tt);

    // State bền cho bộ lọc Đồ Giám & Trợ lý & Gian thương khi gắn vào Cẩm nang / Động phủ / Thương hội / Tiện ích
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

    // Theo dõi chuyển kiếp (luân hồi) tự động để ghi nhận mốc cảnh giới & bật Cấm chế Động Phủ Luân Hồi
    let lastRunSnap = null;
    const syncReincarnation = () => {
      if (!activePrefs.dong_phu_luan_hoi) return;
      const st = tt.state?.();
      const run = st?.run;
      const meta = st?.meta;
      if (!run || !meta) return;
      if (lastRunSnap && lastRunSnap.seed && run.seed && lastRunSnap.seed !== run.seed) {
        onNewLifeReincarnation(meta, lastRunSnap, run);
      }
      lastRunSnap = { seed: run.seed, nam: run.nam, nhanVat: { canhGioi: run.nhanVat?.canhGioi || 0 } };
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
            const gCls = rawItem?.pham_cap ? ` pham-${rawItem.pham_cap}` : '';
            const modBadge = e.isMod ? ' <span class="tddt-pill is-seal">Mod</span>' : '';
            top.innerHTML = `<strong class="ten-vat${gCls}">${e.ten}</strong> <span class="tddt-pill">${e.realmName}</span> <span class="tddt-pill">${e.loaiLabel}</span>${modBadge} <span class="tddt-pill ${e.isUnlocked ? 'is-ok' : 'is-warn'}">${e.isUnlocked ? 'Đã mở' : 'Chưa có'}</span>`;
            const src = document.createElement('div');
            src.className = 'tddt-sub';
            src.textContent = `Cách kiếm: ${e.source}`;
            info.append(top, src);
            row.append(thumb, info);
            if (!e.isUnlocked && typeof window.__tddtOpenThuongHoi === 'function') {
              row.append(mkBtn('Tra tiệm', () => window.__tddtOpenThuongHoi('shops')));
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

      // --- ĐỘNG PHỦ LUÂN HỒI (THẺ 1 CỦA NÚT ĐỘNG PHỦ) ---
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

        // Khối 1: Trạng thái phong ấn / Cấm chế & Thành tựu Luân Hồi
        const headCard = document.createElement('div');
        headCard.className = 'tddt-card';
        const topRow = document.createElement('div');
        topRow.className = 'tddt-row-between';
        topRow.append(makeHeading('Động Phủ Luân Hồi · Bậc 1 (tồn tại qua mọi kiếp)'));
        const badge = document.createElement('span');
        badge.className = `tddt-pill ${sealed ? 'is-warn' : 'is-ok'}`;
        badge.textContent = sealed ? 'Đang phong ấn Cấm chế' : `Đã giải phong · Kho ${cave.vault.length}/${cave.slotCap} ô`;
        topRow.append(badge);
        headCard.append(topRow);

        const metaInfo = document.createElement('div');
        metaInfo.className = 'tddt-sub';
        metaInfo.textContent = `Ấn Luân Hồi: ${cave.milestones.karmaTokens} · Kiếp đạt Nguyên Anh: ${cave.milestones.nguyenAnhLives} · Hóa Thần: ${cave.milestones.hoaThanLives} · Tiên cảnh: ${cave.milestones.immortalLives} · Lưu ý: Động Phủ Luân Hồi không cho mời đạo lữ vào.`;
        headCard.append(metaInfo);

        if (sealed) {
          const cost = getUnsealCost(meta);
          const sealRow = document.createElement('div');
          sealRow.className = 'tddt-row';
          sealRow.append(
            mkBtn(`Phá cấm chế (cần Trúc Cơ+ & ${cost.toLocaleString('vi-VN')} LT)`, () => {
              const r = tryUnsealCave(meta, run);
              try { ttApi.game?.store?.setState?.((s) => ({ ...s })); } catch {}
              ttApi.ui?.toast?.(r.msg);
              render();
            }, { kind: 'primary' }),
          );
          headCard.append(sealRow);
        } else {
          const expCost = getSlotExpandCost(meta, 1);
          const actRow = document.createElement('div');
          actRow.className = 'tddt-row';
          actRow.append(
            mkBtn(`Mở +1 ô kho (${expCost.toLocaleString('vi-VN')} LT)`, () => {
              const r = expandCaveSlots(meta, run, 1);
              try { ttApi.game?.store?.setState?.((s) => ({ ...s })); } catch {}
              ttApi.ui?.toast?.(r.msg);
              render();
            }),
            mkBtn(`Dùng 1 Ấn Luân Hồi (+1 ô)`, () => {
              const r = expandCaveSlots(meta, run, 1, { useKarma: true });
              ttApi.ui?.toast?.(r.msg);
              render();
            }, { disabled: (cave.milestones.karmaTokens || 0) <= 0 }),
            mkBtn('Khắc lưu Bản Mệnh Pháp Bảo', () => {
              const r = bindNatalArtifactToCave(meta, run);
              ttApi.ui?.toast?.(r.msg);
              render();
            }),
            mkBtn('Triệu hồi Bản Mệnh kiếp trước', () => {
              const r = restoreNatalArtifactFromCave(meta, run);
              try { ttApi.game?.store?.setState?.((s) => ({ ...s })); } catch {}
              ttApi.ui?.toast?.(r.msg);
              render();
            }, { disabled: !cave.savedNatal }),
          );
          headCard.append(actRow);
        }
        box.append(headCard);

        if (!sealed) {
          // Khối 2: Kho Luân Hồi (Rút về túi & Cất từ túi kèm bảo toàn Khắc Ấn Linh Vận!)
          const vaultCard = document.createElement('div');
          vaultCard.className = 'tddt-card';
          vaultCard.append(makeHeading(`Kho Luân Hồi (${cave.vault.length}/${cave.slotCap} ô — giữ nguyên Khắc Ấn Linh Vận)`));

          if (!cave.vault.length) {
            const em = document.createElement('div');
            em.className = 'tddt-sub';
            em.textContent = 'Kho Luân Hồi đang trống. Chọn vật phẩm bên dưới để cất mang sang kiếp sau.';
            vaultCard.append(em);
          } else {
            cave.vault.forEach((entry, idx) => {
              const it = ttApi.content?.items?.get?.(entry.itemId);
              const row = document.createElement('div');
              row.className = 'tddt-box';
              const sealBadge = entry.sealData ? ` <span class="tddt-pill is-seal">${entry.sealData.label || entry.sealData.tier}</span>` : '';
              const left = document.createElement('div');
              left.innerHTML = `<strong>${it?.ten || entry.itemId} ×${entry.qty}</strong>${sealBadge}<div class="tddt-sub">Cất năm ${entry.storedYear}</div>`;
              row.append(
                left,
                mkBtn('Rút về túi', () => {
                  const r = withdrawFromCave(meta, run, idx);
                  if (r.ok && r.sealData) restoreLinhVanSeal(r.itemId, r.sealData);
                  try { ttApi.game?.store?.setState?.((s) => ({ ...s })); } catch {}
                  ttApi.ui?.toast?.(r.msg);
                  render();
                }, { kind: 'primary' }),
              );
              vaultCard.append(row);
            });
          }

          // Cất đồ từ túi vào Kho Luân Hồi
          const bagIds = Object.keys(run.nhanVat?.tuiDo || {}).filter((id) => (Number(run.nhanVat.tuiDo[id]) || 0) > 0);
          if (bagIds.length) {
            const depRow = document.createElement('div');
            depRow.className = 'tddt-row';
            const sel = document.createElement('select');
            sel.className = 'tddt-input';
            sel.style.flex = '1';
            for (const id of bagIds) {
              const it = ttApi.content?.items?.get?.(id);
              const seal = readLinhVanSeal(id);
              sel.append(new Option(`${it?.ten || id} (×${run.nhanVat.tuiDo[id]})${seal ? ` [${seal.label || seal.tier}]` : ''}`, id));
            }
            const qtyInp = document.createElement('input');
            qtyInp.type = 'number';
            qtyInp.min = '1';
            qtyInp.value = '1';
            qtyInp.className = 'tddt-input tddt-input-num';
            depRow.append(
              sel,
              qtyInp,
              mkBtn('Cất vào Động Phủ LH', () => {
                const id = sel.value;
                const q = Math.max(1, Math.floor(Number(qtyInp.value) || 1));
                const sealData = readLinhVanSeal(id);
                const r = depositToCave(meta, run, id, q, { sealData });
                try { ttApi.game?.store?.setState?.((s) => ({ ...s })); } catch {}
                ttApi.ui?.toast?.(r.msg);
                render();
              }, { kind: 'primary' }),
            );
            vaultCard.append(depRow);
          }
          box.append(vaultCard);

          // Khối 3: Khu Nuôi Trồng Luân Hồi & Nội Các Cửa Tiệm (mua item mới bật được Tự tưới / Tự thu hoạch!)
          const shopCard = document.createElement('div');
          shopCard.className = 'tddt-card';
          shopCard.append(makeHeading('Khu Nuôi Trồng & Nội Các Cửa Tiệm (mở vĩnh viễn qua các kiếp)'));

          const plotRow = document.createElement('div');
          plotRow.className = 'tddt-row';
          for (const [zk, zlbl] of [['field', 'Linh điền'], ['pond', 'Ao linh ngư'], ['coop', 'Chuồng linh cầm']]) {
            const cur = cave.extraPlots?.[zk] || 0;
            const cost = Math.round(2500 * Math.pow(1.45, cur));
            plotRow.append(mkBtn(`${zlbl} (${cur} ô) · +1 (${cost.toLocaleString('vi-VN')} LT)`, () => {
              const r = upgradeCaveZonePlot(meta, run, zk);
              try { ttApi.game?.store?.setState?.((s) => ({ ...s })); } catch {}
              ttApi.ui?.toast?.(r.msg);
              render();
            }));
          }
          shopCard.append(plotRow);

          const autoRow = document.createElement('div');
          autoRow.className = 'tddt-row';
          autoRow.append(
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
          shopCard.append(autoRow);

          for (const item of CAVE_SHOP_ITEMS) {
            const owned = !item.repeatable && cave.ownedShopItems.includes(item.id);
            const row = document.createElement('div');
            row.className = `tddt-box${owned ? ' is-unlocked' : ''}`;
            const left = document.createElement('div');
            left.innerHTML = `<strong>${item.name}</strong><div class="tddt-sub">${item.desc}</div>`;
            row.append(
              left,
              mkBtn(owned ? 'Đã mở' : `Mua (${item.cost.toLocaleString('vi-VN')} LT)`, () => {
                const r = buyCaveShopItem(meta, run, item.id);
                try { ttApi.game?.store?.setState?.((s) => ({ ...s })); } catch {}
                ttApi.ui?.toast?.(r.msg);
                render();
              }, { kind: owned ? 'flat' : 'primary', disabled: owned }),
            );
            shopCard.append(row);
          }

          // Lộ trình bậc tiến hóa (khóa cho giai đoạn sau)
          const road = document.createElement('div');
          road.className = 'tddt-sub';
          road.textContent = 'Lộ trình nâng bậc sau này: ' + CAVE_FUTURE_TIERS.map((t) => `${t.name} (${t.req})`).join(' -> ');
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
            row.innerHTML = `<span><strong>${ln.name}</strong> ×${ln.qty}</span><span class="tddt-pill is-ok">+${ln.subTotal.toLocaleString('vi-VN')} LT</span>`;
            list.append(row);
          }
          asCard.append(list);
          asCard.append(mkBtn(`Bán nhanh tất cả (+${prev.totalEarned.toLocaleString('vi-VN')} LT)`, () => {
            const r = executeRemoteAutoSell(ttApi, prev);
            ttApi.ui?.toast?.(r.msg);
            render();
          }, { kind: 'primary' }));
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
