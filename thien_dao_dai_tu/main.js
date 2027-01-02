// Thiên Đạo Đại Tu v1.0.0 (author: Shi) — Bộ mod hợp nhất chạy trên 1 runtime_bus dùng chung
// Gồm bảng Bật/Tắt từng mô-đun, 4 chế độ Gian Thương + Dọn kho 1-click, nút Thương hội + chuyển tiệm + +10/+100 trong Tiệm,
// Động Phủ Luân Hồi (giữ đồ Khắc Ấn & Bản Mệnh qua kiếp), Đồ Giám 2 Wiki & Gợi ý theo cảnh giới.

import {
  SUITE_ID,
  MODULE_CATALOG,
  loadModulePrefs,
  saveModulePrefs,
  syncModulePrefsFromModOptions,
  getDynamicRealms,
  commitStateSync,
  createRuntimeBus,
  realmNameOf,
  wrapModWithPatchHealth,
  getPatchHealthSummary,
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
  installMagicCraftPatches,
  installQuickDepositHelper,
  installMagicCraftStockHelper,
} from './lib/magic_storage.js';
import { renderSoLuanHoiTab } from './lib/so_luan_hoi.js';
import {
  getCaveState,
  listExistingMapCaves,
  foundPortableCave,
  ensurePortableCave,
  patchNativeCaveEncounter,
  installPortableCavePatches,
  isPortableSessionActive,
  isOrphanedPortableActive,
  recoverPortableSessionOnBoot,
  activatePortableSession,
  markPortableEncounterEntered,
  deactivatePortableSession,
  syncPortableSessionState,
  tickPortableCaveYearly,
  getReincarnationStorageBonus,
  getMaxNatalSlots,
  bindNatalArtifactToCave,
  restoreNatalArtifactFromCave,
  removeSavedNatalSlot,
  recordCompletedLife,
  onNewLifeReincarnation,
  countLivesAtLeast,
} from './lib/dong_phu_luan_hoi.js';
import { buildDoGiamEntries, summarizeDoGiam, getDoGiamMeta, resolveDoGiamItemSource, getRealmRecommendations } from './lib/do_giam.js';
import { enhanceActiveShopDom } from './lib/shop_enhancer.js';
import { WIKI_CODEX } from './lib/wiki_codex_data.js';

// Các mô-đun nền tảng đã kiểm chứng (import tĩnh để engine tự viết lại blob URL an toàn 100%)
import { subMod as subChinhSua } from './bundled/thien_dao_chinh_sua/main.js';
import { subMod as subThuongHoi } from './bundled/so_thuong_hoi/main.js';
import { subMod as subCamNang } from './bundled/van_kiep_cam_nang/main.js';
import { subMod as subThienCo } from './bundled/thien_co_lua_chon/main.js';
import { subMod as subLinhVan } from './bundled/khac_an_linh_van/main.js';

const SUB_MODULES = [
  { key: 'chinh_sua', mod: subChinhSua },
  { key: 'thuong_hoi', mod: subThuongHoi },
  { key: 'cam_nang_do_giam', mod: subCamNang },
  { key: 'thien_co', mod: subThienCo },
  { key: 'linh_van', mod: subLinhVan },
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

let activeHelpPopover = null;
function closeHelpPopover() {
  if (activeHelpPopover) {
    try { activeHelpPopover.cleanup?.(); } catch {}
    try { activeHelpPopover.el?.remove?.(); } catch {}
    activeHelpPopover = null;
  }
}

function bindHelpButton(btn, helpText) {
  if (!btn || !helpText) return btn;
  btn.setAttribute('aria-label', 'Ghi chú & hướng dẫn');
  btn.setAttribute('aria-expanded', 'false');
  btn.title = 'Xem hướng dẫn';
  const show = (pin = false) => {
    closeHelpPopover();
    const pop = document.createElement('div');
    pop.className = 'tddt-help-popover';
    pop.textContent = helpText;
    document.body.append(pop);
    const br = btn.getBoundingClientRect();
    const pr = pop.getBoundingClientRect();
    const left = Math.max(12, Math.min(window.innerWidth - pr.width - 12, br.right - pr.width));
    const top = Math.min(window.innerHeight - pr.height - 12, br.bottom + 6);
    pop.style.left = `${left}px`;
    pop.style.top = `${Math.max(12, top)}px`;
    btn.setAttribute('aria-expanded', 'true');
    const onDocClick = (ev) => {
      if (ev.target === btn || pop.contains(ev.target)) return;
      closeHelpPopover();
    };
    const onKey = (ev) => {
      if (ev.key === 'Escape') closeHelpPopover();
    };
    if (pin) {
      setTimeout(() => {
        document.addEventListener('pointerdown', onDocClick, true);
        document.addEventListener('keydown', onKey, true);
      }, 0);
    }
    activeHelpPopover = {
      el: pop,
      btn,
      pinned: pin,
      cleanup() {
        btn.setAttribute('aria-expanded', 'false');
        document.removeEventListener('pointerdown', onDocClick, true);
        document.removeEventListener('keydown', onKey, true);
      },
    };
  };
  btn.addEventListener('mouseenter', () => {
    if (!activeHelpPopover?.pinned) show(false);
  });
  btn.addEventListener('mouseleave', () => {
    if (activeHelpPopover && activeHelpPopover.btn === btn && !activeHelpPopover.pinned) closeHelpPopover();
  });
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (activeHelpPopover && activeHelpPopover.btn === btn && activeHelpPopover.pinned) {
      closeHelpPopover();
    } else {
      show(true);
    }
  });
  return btn;
}

function attachModalHelpButton(contentEl, helpText) {
  if (!contentEl || !helpText) return () => {};
  let installedBtn = null;
  const install = () => {
    const modal = contentEl.closest('.ui-modal, .hud-khung');
    if (!modal) return false;
    const closeBtn = modal.querySelector('.ui-modal-close, button[aria-label="Đóng"], .ui-modal-dau button:last-child, .ui-modal-head button:last-child');
    if (!closeBtn || !closeBtn.parentElement) return false;
    if (closeBtn.parentElement.querySelector('.tddt-modal-help-btn')) return true;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tddt-modal-help-btn';
    btn.textContent = '?';
    bindHelpButton(btn, helpText);
    closeBtn.parentElement.insertBefore(btn, closeBtn);
    installedBtn = btn;
    return true;
  };
  if (!install()) {
    requestAnimationFrame(() => { if (!install()) setTimeout(install, 0); });
  }
  return () => {
    closeHelpPopover();
    try { installedBtn?.remove?.(); } catch {}
  };
}

function makeInlineHelpBtn(helpText) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'tddt-modal-help-btn is-inline';
  btn.textContent = '?';
  return bindHelpButton(btn, helpText);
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

(window.tuTienMods ??= []).push({
  id: SUITE_ID,
  boot(tt, mod) {
    const trackedMod = wrapModWithPatchHealth(mod);
    activePrefs = syncModulePrefsFromModOptions(mod?.options);
    if (typeof window !== 'undefined') {
      window.__tddtGetDynamicRealms = getDynamicRealms;
      window.__tddtCommitStateSync = commitStateSync;
    }
    // 1. Gắn 4 Chế Độ Gian Thương trực tiếp tại ranh giới core/world/phong_tho + core/encounter/shop/trade
    installGianThuongPatches(trackedMod, () => activePrefs.gian_thuong !== false);
    // 1b. Gắn Động Phủ Tùy Thân lên hệ thống Động Phủ gốc (core/progress/cave_dwelling)
    installPortableCavePatches(trackedMod, tt, () => activePrefs.dong_phu_luan_hoi !== false);
    // 1b2. Gắn Túi Đồ Ma Pháp (chế đồ từ xa lấy nguyên liệu từ các Kho Động Phủ)
    installMagicCraftPatches(trackedMod, () => activePrefs.thien_dao_chinh_sua !== false);
    // 1c. Theo dõi chuyển kiếp (luân hồi) ngay tại pha boot() để mod.patch luôn hợp lệ trên 0.3.7d
    try {
      trackedMod.patch('core/kernel/run', 'endLife', (orig) => function patchedEndLife(metaArg, runArg, contentArg) {
        try {
          if (activePrefs.dong_phu_luan_hoi && metaArg && runArg) recordCompletedLife(metaArg, runArg);
        } catch {}
        return orig.call(this, metaArg, runArg, contentArg);
      }, { expect: 'fb97e645' });
    } catch {}

    // 2. Boot từng mô-đun nền tảng đang bật (cô lập lỗi từng mô-đun để 1 chỗ không làm sập toàn bộ Đại Tu)
    for (const entry of SUB_MODULES) {
      if (!activePrefs[entry.key] || !entry.mod?.boot) continue;
      try {
        entry.mod.boot(tt, trackedMod);
      } catch (e) {
        recordModuleError(entry, 'boot', e);
      }
    }
  },
  ready(tt, rawMod) {
    const mod = wrapModWithPatchHealth(rawMod);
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

    // 2. Khởi chạy ready() các mô-đun nền tảng đang bật
    for (const entry of SUB_MODULES) {
      if (!activePrefs[entry.key] || !entry.mod?.ready) continue;
      try {
        entry.mod.ready(tt, mod);
      } catch (e) {
        recordModuleError(entry, 'ready', e);
      }
    }

    // State bền cho bộ lọc Đồ Giám & Trợ lý & Gian thương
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

    const getAssetUrl = (relPath) => {
      try {
        return typeof mod?.assetUrl === 'function' ? mod.assetUrl(relPath) : '';
      } catch {
        return '';
      }
    };

    // - Đồ Giám & Sổ Luân Hồi -> đưa vào Cẩm nang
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
      registerExtraTab('__vkCamNangExtraTabs', {
        id: 'so_luan_hoi',
        title: 'Sổ Luân Hồi',
        mount: (box, ttApi) => {
          const wrap = document.createElement('div');
          wrap.className = 'tddt-root';
          box.append(wrap);
          renderSoLuanHoiTab(wrap, ttApi || tt, {
            bannerUrl: getAssetUrl('assets/so_luan_hoi_banner.webp'),
          });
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

    // Modal Bản Mệnh Pháp Bảo & trạng thái Động Phủ Tùy Thân (gọn, đồng bộ giao diện game gốc)
    let activeDongPhuModal = null;
    const portableBannerUrl = getAssetUrl('assets/dong_phu_banner.webp');
    if (portableBannerUrl && typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--tddt-portable-banner', `url("${portableBannerUrl}")`);
    }
    const setDongPhuNavActive = (on) => {
      const isOn = !!on;
      document.querySelectorAll('button[data-nav-id="tddt_dong_phu"]').forEach((b) => b.classList.toggle('dang-mo', isOn));
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('tddt-portable-cave-open', isOn);
      }
    };
    const openBanMenhModal = (toggle = false) => {
      if (toggle && activeDongPhuModal) {
        try { activeDongPhuModal.close(); } catch {}
        activeDongPhuModal = null;
        return;
      }
      try { activeDongPhuModal?.close?.(); } catch {}
      const h = mod.ui.kit.modal({
        title: 'Kho Bản Mệnh Pháp Bảo',
        size: 'sm',
        closeOnBackdrop: true,
        mount(el) {
          return mountBanMenhCompact(el, tt);
        },
      });
      activeDongPhuModal = h;
      h?.closed?.then?.(() => {
        if (activeDongPhuModal === h) activeDongPhuModal = null;
      });
    };
    const enterNativePortableCave = (meta, run) => {
      try { activeDongPhuModal?.close?.(); } catch {}
      const caveBefore = getCaveState(meta);
      const migrated = Number(caveBefore._lastMigratedCount) || 0;
      ensurePortableCave(meta, run, tt);
      try { patchNativeCaveEncounter(tt?.content, tt, () => activePrefs.dong_phu_luan_hoi !== false); } catch {}
      if (migrated > 0) {
        delete caveBefore._lastMigratedCount;
        tt.ui?.toast?.(`Đã tự động chuyển ${migrated} vật phẩm từ Kho cũ sang Động Phủ Luân Hồi.`);
      }
      if (run.realmTrip) {
        tt.ui?.toast?.('Đang trong bí cảnh — hãy ra khỏi bí cảnh trước khi mở Động Phủ Luân Hồi.');
        return;
      }
      try {
        if (!isPortableSessionActive(run) && run.oNoi) {
          try { tt.game?.leavePlace?.(); } catch {}
        }
        activatePortableSession(run.viTri, tt, run, meta);
        // Đặt trực tiếp run.oNoi = run.viTri thay vì reopenPlace() để không bị cổng tông môn/linh áp của ô bản đồ bên dưới chặn
        run.oNoi = run.viTri;
        if ('gateAsk' in run) delete run.gateAsk;
        const tryEnterCave = () => {
          const liveRun = tt.state?.()?.run;
          if (isPortableSessionActive(liveRun) && !liveRun?.active) {
            if (liveRun.oNoi !== liveRun.viTri) liveRun.oNoi = liveRun.viTri;
            tt.game?.chooseActivity?.('ev.dong_phu');
            if (tt.state?.()?.run?.active) { markPortableEncounterEntered(); return true; }
          }
          return Boolean(tt.state?.()?.run?.active);
        };
        let entered = false;
        try { entered = tryEnterCave(); } catch (actErr) {
          console.warn('[Thiên Đạo Đại Tu] chooseActivity ev.dong_phu:', actErr);
        }
        if (!entered) {
          setTimeout(() => {
            try { if (tryEnterCave()) return; } catch {}
            const checkRun = tt.state?.()?.run;
            if (isPortableSessionActive(checkRun) && !checkRun?.active) {
              deactivatePortableSession(tt);
              delete checkRun.oNoi;
              commitStateSync(tt);
              setDongPhuNavActive(false);
              tt.ui?.toast?.('Không thể mở Động Phủ Luân Hồi lúc này — hãy thử lại sau khi kết thúc thao tác hiện tại.');
            }
          }, 120);
        }
        setDongPhuNavActive(true);
      } catch (err) {
        deactivatePortableSession(tt);
        if (run && typeof run === 'object') delete run.oNoi;
        console.warn('[Thiên Đạo Đại Tu] openPortableCave:', err);
        tt.ui?.toast?.('Không thể mở Động Phủ Luân Hồi lúc này.');
      }
    };
    const openFoundCaveConfirmModal = (meta, run) => {
      try { activeDongPhuModal?.close?.(); } catch {}
      const h = mod.ui.kit.modal({
        title: '',
        size: 'lg',
        closeOnBackdrop: true,
        mount(el) {
          const cleanupHelp = attachModalHelpButton(
            el,
            'Động Phủ Luân Hồi tách riêng hoàn toàn với động phủ bản đồ & động phủ Tông chủ:\n' +
              '• Đi theo nhân vật mọi nơi, không đụng vào động phủ cố định trên bản đồ.\n' +
              '• Bảo toàn kho đồ, linh điền, sơn trang, trận nhãn và Bản Mệnh Pháp Bảo qua mọi kiếp luân hồi.\n' +
              '• Tích lũy kho mỗi kiếp: Trúc Cơ +10 · Kim Đan +20 (+1 ô Bản Mệnh) · Nguyên Anh +100 · Hóa Thần +200 · Cảnh giới cao hơn ×2 mỗi bậc.',
          );
          const wrap = document.createElement('div');
          wrap.className = 'tddt-khaimo-fullbleed';
          const artUrl = getAssetUrl('assets/dong_phu_khai_mo.webp');
          if (artUrl) {
            const img = document.createElement('img');
            img.className = 'tddt-khaimo-bg';
            img.src = artUrl;
            img.alt = 'Khai mở Động Phủ Luân Hồi';
            img.loading = 'eager';
            wrap.append(img);
          }
          const ctaBar = document.createElement('div');
          ctaBar.className = 'tddt-khaimo-cta-wrap';
          const ctaBtn = document.createElement('button');
          ctaBtn.type = 'button';
          ctaBtn.className = 'tddt-khaimo-cta';
          ctaBtn.textContent = 'KHAI MỞ ĐỘNG PHỦ LUÂN HỒI';
          ctaBtn.addEventListener('click', () => {
            try { h?.close?.(); } catch {}
            setTimeout(() => {
              try {
                const liveSt = tt.state?.();
                const liveMeta = liveSt?.meta || meta;
                const liveRun = liveSt?.run || run;
                foundPortableCave(liveMeta, liveRun, tt);
                try { tt.game?.writeMeta?.(liveMeta); } catch {}
                commitStateSync(tt);
                tt.ui?.toast?.('Đã khai mở Động Phủ Luân Hồi thành công!');
                enterNativePortableCave(liveMeta, liveRun);
              } catch (e) {
                console.warn('[Thiên Đạo Đại Tu] confirmFoundPortableCave:', e);
                tt.ui?.toast?.('Không thể khai mở Động Phủ Luân Hồi lúc này, hãy thử lại sau khi rời sự kiện hiện tại.');
              }
            }, 30);
          });
          ctaBar.append(ctaBtn);
          wrap.append(ctaBar);
          el.append(wrap);
          return cleanupHelp;
        },
      });
      activeDongPhuModal = h;
      h?.closed?.then?.(() => {
        if (activeDongPhuModal === h) activeDongPhuModal = null;
      });
    };
    const openPortableCaveNow = () => {
      const st = tt.state?.();
      const run = st?.run;
      const meta = st?.meta;
      if (!run || !meta) {
        tt.ui?.toast?.('Hãy vào một kiếp chơi để mở Động Phủ Luân Hồi.');
        return;
      }
      if (!run.tran && run.active && !isPortableSessionActive(run, meta) && isOrphanedPortableActive(run, meta)) {
        // Cứu save bị kẹt trạng thái Động Phủ Luân Hồi sau khi reload/tắt ngang
        deactivatePortableSession(tt);
        try {
          delete run.active;
          delete run.oNoi;
          if ('subPlace' in run) delete run.subPlace;
          try { tt.game?.writeMeta?.(meta); } catch {}
          commitStateSync(tt);
          tt.game?.leavePlace?.();
        } catch {}
        setDongPhuNavActive(false);
        tt.ui?.toast?.('Đã tự khôi phục trạng thái Động Phủ Luân Hồi bị treo — bạn có thể di chuyển hoặc bấm lại để vào.');
        return;
      }
      if (run.tran || (run.active && !isPortableSessionActive(run, meta))) {
        tt.ui?.toast?.('Đang trong sự kiện/trận đấu — hoàn tất rồi bấm lại để vào Động Phủ Luân Hồi.');
        return;
      }
      if (!meta.shiLuanHoiCave?.founded) {
        deactivatePortableSession(tt);
        openFoundCaveConfirmModal(meta, run);
        return;
      }
      if (isPortableSessionActive(run, meta)) {
        deactivatePortableSession(tt);
        try {
          if ('active' in run) delete run.active;
          delete run.oNoi;
          if ('subPlace' in run) delete run.subPlace;
          commitStateSync(tt);
        } catch {}
        try { tt.game?.leavePlace?.(); } catch {}
        setDongPhuNavActive(false);
        return;
      }
      enterNativePortableCave(meta, run);
    };
    if (typeof window !== 'undefined') {
      window.__tddtOpenDongPhu = () => openPortableCaveNow();
      window.__tddtOpenBanMenh = () => openBanMenhModal(false);
    }

    const HUB_ORB_SVG =
      '<svg viewBox="0 0 40 40" fill="none" aria-hidden="true">' +
      '<defs>' +
      '<linearGradient id="tddtOrbRing" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">' +
      '<stop offset="0%" stop-color="#38bdf8"/><stop offset="50%" stop-color="#c084fc"/><stop offset="100%" stop-color="#fef08a"/>' +
      '</linearGradient>' +
      '<linearGradient id="tddtOrbStar" x1="10" y1="6" x2="30" y2="34" gradientUnits="userSpaceOnUse">' +
      '<stop offset="0%" stop-color="#fffbeb"/><stop offset="55%" stop-color="#fde047"/><stop offset="100%" stop-color="#38bdf8"/>' +
      '</linearGradient>' +
      '</defs>' +
      '<circle cx="20" cy="20" r="16.5" stroke="url(#tddtOrbRing)" stroke-width="1.25" stroke-dasharray="3 2.2" opacity="0.88"/>' +
      '<polygon points="20,5 32.5,12.5 32.5,27.5 20,35 7.5,27.5 7.5,12.5" stroke="url(#tddtOrbRing)" stroke-width="1.15" fill="rgba(124,58,237,0.18)"/>' +
      '<path d="M20 7.5L22.6 16.4L31.5 20L22.6 23.6L20 32.5L17.4 23.6L8.5 20L17.4 16.4Z" fill="url(#tddtOrbStar)" stroke="#ffffff" stroke-width="0.7" stroke-linejoin="round"/>' +
      '<circle cx="20" cy="20" r="2.9" fill="#0f0724" stroke="#fef08a" stroke-width="1.1"/>' +
      '<circle cx="20" cy="20" r="1.2" fill="#38bdf8"/>' +
      '<circle cx="11" cy="11" r="1" fill="#fef08a" opacity="0.9"/>' +
      '<circle cx="29.5" cy="10.5" r="0.9" fill="#38bdf8" opacity="0.9"/>' +
      '<circle cx="29" cy="29.5" r="1" fill="#f0abfc" opacity="0.9"/>' +
      '</svg>';

    const NAV_ICONS = {
      dao_an: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2.5L14.8 9.2L21.5 12L14.8 14.8L12 21.5L9.2 14.8L2.5 12L9.2 9.2Z"/></svg>',
      tuy_chinh_an: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
      di_bao: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="12 2 15.5 8.5 22 9.5 17 14.2 18.5 21 12 17.5 5.5 21 7 14.2 2 9.5 8.5 8.5 12 2"/></svg>',
      so_luan_hoi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/><path d="M16.2 3.8A9 9 0 0 1 21 12"/></svg>',
      do_giam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.35-4.35"/></svg>',
      tinh_toan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="3" width="16" height="18" rx="2"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="13" x2="10" y2="13"/><line x1="14" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="10" y2="17"/><line x1="14" y1="17" x2="16" y2="17"/></svg>',
      cam_nang: ICON_CODEX,
      tien_ich: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="2" y1="14" x2="6" y2="14"/><line x1="10" y1="8" x2="14" y2="8"/><line x1="18" y1="16" x2="22" y2="16"/></svg>',
      mo_dun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>',
      thuong_hoi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3v18"/><path d="M5 7h14"/><path d="M6 7l-3 7h6l-3-7z"/><path d="M18 7l-3 7h6l-3-7z"/><path d="M8 21h8"/></svg>',
      dong_phu: ICON_CAVE,
      thien_co: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 3v18"/><path d="M3 12h18"/><circle cx="12" cy="12" r="3"/></svg>',
    };

    const HUB_SECTIONS = [
      {
        id: 'dao_an',
        label: 'Đạo Ấn',
        title: 'Thiên Đạo Ấn Ký',
        sub: 'Thống kê 10 bậc Đạo Ấn hiện có và tra cứu điển tích khắc ấn',
        banner: 'assets/hub_dao_an_banner.webp',
      },
      {
        id: 'tuy_chinh_an',
        label: 'Tùy chỉnh',
        title: 'Tùy Chỉnh Đạo Ấn',
        sub: 'Thiết lập tỉ lệ khắc ấn, nguồn áp dụng và gỡ khắc ấn an toàn',
        banner: 'assets/hub_tuy_chinh_banner.webp',
      },
      {
        id: 'di_bao',
        label: 'Dị Bảo',
        title: 'Dị Bảo Tiên Lộ',
        sub: 'Chọn dị bảo mang theo kiếp sau, Khai Ấn và Tẩy Luyện Đạo Ấn',
        banner: 'assets/hub_di_bao_banner.webp',
      },
      {
        id: 'so_luan_hoi',
        label: 'Sổ Luân Hồi',
        title: 'Sổ Luân Hồi · Biên Niên Sử',
        sub: 'Lịch sử các kiếp tu hành, đồ thị cảnh giới và mốc thưởng Động Phủ Luân Hồi',
        banner: 'assets/so_luan_hoi_banner.webp',
        skipHead: true,
      },
      {
        id: 'do_giam',
        label: 'Đồ Giám',
        title: 'Vạn Kiếp Đồ Giám',
        sub: 'Tra cứu nguồn rơi vật phẩm, công pháp, đan phương và kỳ ngộ toàn bản đồ',
        banner: 'assets/hub_do_giam_banner.webp',
      },
      {
        id: 'tinh_toan',
        label: 'Tính toán',
        title: 'Tính Toán Đột Phá',
        sub: 'Ước tính tỉ lệ đột phá, luyện đan và các ngưỡng chỉ số quan trọng',
        banner: 'assets/hub_tinh_toan_banner.webp',
      },
      {
        id: 'cam_nang',
        label: 'Cẩm nang',
        title: 'Cẩm Nang Hành Đạo',
        sub: 'Theo dõi hành trình, cơ duyên và tiến độ tu luyện trong kiếp hiện tại',
        banner: 'assets/hub_cam_nang_banner.webp',
      },
      {
        id: 'tien_ich',
        label: 'Tiện ích',
        title: 'Thiên Đạo Tiện Ích',
        sub: 'Tốc độ di chuyển, mở rộng túi/kho an toàn và tùy chỉnh trải nghiệm',
        banner: 'assets/hub_tien_ich_banner.webp',
      },
      {
        id: 'mo_dun',
        label: 'Mô-đun',
        title: 'Quản Lý Mô-đun',
        sub: 'Bật tắt từng mô-đun tích hợp và kiểm tra trạng thái tương thích',
        banner: 'assets/hub_mo_dun_banner.webp',
      },
      {
        id: 'thuong_hoi',
        label: 'Thương hội',
        title: 'Sổ Thương Hội',
        sub: 'Tuyến buôn lời cao, tra tiệm toàn bản đồ và tự động bán dọn kho',
        banner: 'assets/hub_thuong_hoi_banner.webp',
      },
      {
        id: 'dong_phu',
        label: 'Động phủ',
        title: 'Động Phủ Luân Hồi',
        sub: 'Vào động phủ di động mọi nơi, giữ đồ Khắc Ấn và Pháp Bảo Bản Mệnh qua kiếp',
        banner: 'assets/dong_phu_khai_mo.webp',
      },
      {
        id: 'thien_co',
        label: 'Thiên Cơ',
        title: 'Thiên Cơ Lựa Chọn',
        sub: 'Xem trước hệ quả lựa chọn, chuỗi sự kiện và tỉ lệ rơi đồ khi rê chuột quái',
        banner: 'assets/hub_thien_co_banner.webp',
      },
    ];

    let activeQuickModal = null;
    let refreshHubFab = () => {};

    const openQuickPanel = (initialSection = 'dao_an', toggle = false) => {
      if (toggle && activeQuickModal) {
        try { activeQuickModal.close(); } catch {}
        activeQuickModal = null;
        refreshHubFab();
        return;
      }
      try { activeQuickModal?.close?.(); } catch {}
      const normalizedInit = initialSection === 'linh_van' ? 'dao_an' : initialSection;
      const h = mod.ui.kit.modal({
        title: 'Thiên Đạo Đại Tu',
        size: 'lg',
        closeOnBackdrop: true,
        mount(el) {
          let activeId = HUB_SECTIONS.some((s) => s.id === normalizedInit) ? normalizedInit : 'dao_an';
          let innerCleanup = null;

          const shell = document.createElement('div');
          shell.className = 'tddt-hub-shell';

          const sidebar = document.createElement('div');
          sidebar.className = 'tddt-hub-sidebar';

          const st = tt.state?.() || {};
          const nv = st.run?.nhanVat || {};
          const charBox = document.createElement('div');
          charBox.className = 'tddt-hub-char';
          const realmLbl = realmNameOf(tt, Number(nv.canhGioi) || 0);
          charBox.innerHTML = `<div class="tddt-hub-char-name">${nv.ten || 'Đạo hữu'}</div><div class="tddt-hub-char-sub">${realmLbl} · Kiếp ${Number(st.run?.kiep) || 1}</div>`;

          const navList = document.createElement('div');
          navList.className = 'tddt-hub-nav';

          const ph = getPatchHealthSummary();
          const modErrs = Array.isArray(window.__tddtModuleErrors) ? window.__tddtModuleErrors : [];
          const attachHeaderHealth = () => {
            const modalEl = el.closest('.ui-modal');
            const headEl = modalEl?.querySelector('.ui-modal-header');
            if (!headEl || headEl.querySelector('.tddt-hub-header-health')) return;
            const badge = document.createElement('span');
            badge.className = `tddt-hub-header-health${ph.allOk && !modErrs.length ? '' : ' is-warn'}`;
            badge.textContent = ph.allOk && !modErrs.length
              ? `Tương thích: ${ph.okCount}/${ph.total} ổn định`
              : `Cảnh báo: ${ph.failedCount} lệch / ${modErrs.length} lỗi`;
            headEl.append(badge);
          };
          requestAnimationFrame(attachHeaderHealth);

          sidebar.append(charBox, navList);

          const mainPane = document.createElement('div');
          mainPane.className = 'tddt-hub-main';

          const renderSection = () => {
            try { innerCleanup?.(); } catch {}
            innerCleanup = null;

            const rollCount = typeof window.__tddtGetRelicRollCount === 'function' ? Number(window.__tddtGetRelicRollCount()) || 0 : 0;
            navList.innerHTML = '';
            for (const sec of HUB_SECTIONS) {
              const btn = document.createElement('button');
              btn.type = 'button';
              btn.className = `tddt-hub-nav-item${activeId === sec.id ? ' is-active' : ''}`;
              const pillHtml = sec.id === 'di_bao' && rollCount > 0 ? `<span class="tddt-hub-nav-pill">${rollCount}</span>` : '';
              btn.innerHTML = `<span class="tddt-hub-nav-ico">${NAV_ICONS[sec.id] || ''}</span><span class="tddt-hub-nav-lbl">${sec.label}</span>${pillHtml}`;
              btn.onclick = () => {
                if (activeId === sec.id) return;
                activeId = sec.id;
                mainPane.scrollTop = 0;
                renderSection();
              };
              navList.append(btn);
            }

            mainPane.innerHTML = '';
            const sec = HUB_SECTIONS.find((s) => s.id === activeId) || HUB_SECTIONS[0];
            const applyHubBg = (relPath) => {
              const modalEl = el.closest('.ui-modal');
              if (!modalEl) return;
              const url = getAssetUrl(relPath || sec.banner);
              if (url) modalEl.style.setProperty('--tddt-hub-bg', `url("${url}")`);
              else modalEl.style.removeProperty('--tddt-hub-bg');
            };
            if (typeof window !== 'undefined') window.__tddtSetHubBg = applyHubBg;
            applyHubBg(sec.banner);
            requestAnimationFrame(() => applyHubBg(sec.banner));

            if (!sec.skipHead) {
              const headEl = document.createElement('div');
              headEl.className = 'tddt-hub-page-head';
              headEl.innerHTML = `<div class="tddt-hub-page-title">${sec.title}</div><div class="tddt-hub-page-sub">${sec.sub}</div>`;
              mainPane.append(headEl);
            }

            const body = document.createElement('div');
            body.className = 'tddt-hub-body';
            mainPane.append(body);

            const mounts = window.__tddtHubMounts || {};
            const extraCamNang = Array.isArray(window.__vkCamNangExtraTabs) ? window.__vkCamNangExtraTabs : [];
            const extraTienIch = Array.isArray(window.__tddtTienIchExtraTabs) ? window.__tddtTienIchExtraTabs : [];

            if (activeId === 'dong_phu') {
              const stNow = tt.state?.() || {};
              const metaNow = stNow.meta || {};
              const runNow = stNow.run || {};
              const caveNow = getCaveState(metaNow);
              const bonusSlots = getReincarnationStorageBonus(caveNow);
              const maxNatals = getMaxNatalSlots(caveNow);
              const isInside = isPortableSessionActive(runNow, metaNow);
              const card = document.createElement('div');
              card.className = 'tddt-hub-cave-card';
              card.innerHTML = `
                <div><strong>Trạng thái hiện tại:</strong> ${isInside ? 'Đang ở trong Động Phủ Luân Hồi' : 'Đang hành tẩu ngoài bản đồ'}</div>
                <div><strong>Kho Luân Hồi:</strong> +${bonusSlots} ô cộng dồn qua các kiếp · <strong>Bản Mệnh Pháp Bảo:</strong> tối đa ${maxNatals} ô giữ xuyên kiếp.</div>
              `;
              const acts = document.createElement('div');
              acts.className = 'tddt-hub-cave-actions';
              acts.append(
                mkBtn(isInside ? 'Rời Động Phủ' : 'Vào Động Phủ Luân Hồi', () => {
                  try { h?.close?.(); } catch {}
                  openPortableCaveNow();
                }, { kind: 'primary' }),
                mkBtn('Quản lý Pháp Bảo Bản Mệnh', () => {
                  try { h?.close?.(); } catch {}
                  openBanMenhModal(false);
                }),
              );
              card.append(acts);
              body.append(card);
            } else if (activeId === 'so_luan_hoi' || activeId === 'do_giam') {
              const tabDef = extraCamNang.find((t) => t?.id === activeId);
              if (tabDef && typeof tabDef.mount === 'function') {
                innerCleanup = tabDef.mount(body, tt);
              } else {
                const empty = document.createElement('div');
                empty.className = 'tddt-hub-cave-card';
                empty.textContent = 'Không tìm thấy dữ liệu mục này. Hãy kiểm tra mô-đun Vạn Kiếp Cẩm Nang trong phần Mô-đun.';
                body.append(empty);
              }
            } else if (activeId === 'mo_dun') {
              const tabDef = extraTienIch.find((t) => t?.id === 'mo_dun') || extraTienIch[0];
              if (tabDef && typeof tabDef.mount === 'function') {
                innerCleanup = tabDef.mount(body, tt);
              } else {
                const empty = document.createElement('div');
                empty.className = 'tddt-hub-cave-card';
                empty.textContent = 'Không tìm thấy danh sách Mô-đun.';
                body.append(empty);
              }
            } else if (typeof mounts[activeId] === 'function') {
              innerCleanup = mounts[activeId](body);
            } else {
              const empty = document.createElement('div');
              empty.className = 'tddt-hub-cave-card';
              empty.textContent = 'Mô-đun này đang tắt trong phần Mô-đun.';
              body.append(empty);
            }
          };

          shell.append(sidebar, mainPane);
          el.append(shell);
          renderSection();
          return () => {
            if (typeof window !== 'undefined') window.__tddtSetHubBg = null;
            try { innerCleanup?.(); } catch {}
          };
        },
      });
      activeQuickModal = h;
      refreshHubFab();
      h?.closed?.then?.(() => {
        if (activeQuickModal === h) activeQuickModal = null;
        refreshHubFab();
      });
    };

    if (typeof window !== 'undefined') {
      window.__tddtOpenHub = openQuickPanel;
    }

    // Nút tròn overlay nổi bên phải màn hình (kéo thả tự do, đồng bộ lượt Roll Dị Bảo)
    const HUB_FAB_ID = 'tddt-hub-fab';
    const HUB_FAB_POS_KEY = 'tddt:hub_fab_pos:v1';
    let hubFabBtn = null;
    let hubFabBadge = null;

    const loadFabPos = () => {
      try {
        const raw = localStorage.getItem(HUB_FAB_POS_KEY);
        if (!raw) return null;
        const p = JSON.parse(raw);
        if (typeof p?.top === 'number' && typeof p?.right === 'number') return p;
      } catch {}
      return null;
    };
    const clampFabPos = (el, topPx, rightPx) => {
      const maxTop = Math.max(56, window.innerHeight - 62);
      const maxRight = Math.max(12, window.innerWidth - 62);
      const t = Math.min(maxTop, Math.max(54, Math.round(topPx)));
      const r = Math.min(maxRight, Math.max(10, Math.round(rightPx)));
      el.style.top = `${t}px`;
      el.style.right = `${r}px`;
      return { top: t, right: r };
    };

    refreshHubFab = () => {
      const hasHud = Boolean(document.getElementById('hud'));
      if (!hasHud) {
        if (hubFabBtn) hubFabBtn.style.display = 'none';
        return;
      }
      if (!hubFabBtn || !document.body.contains(hubFabBtn)) {
        document.getElementById(HUB_FAB_ID)?.remove();
        document.getElementById('kalv-dao-an-fab')?.remove();
        hubFabBtn = document.createElement('button');
        hubFabBtn.id = HUB_FAB_ID;
        hubFabBtn.type = 'button';
        hubFabBtn.className = 'tddt-hub-fab';
        hubFabBtn.title = 'Thiên Đạo Đại Tu — Đạo Ấn · Cẩm nang · Tiện ích · Thương hội (kéo để di chuyển)';
        hubFabBtn.setAttribute('aria-label', 'Thiên Đạo Đại Tu');
        hubFabBtn.innerHTML = HUB_ORB_SVG;

        hubFabBadge = document.createElement('span');
        hubFabBadge.className = 'tddt-hub-fab-badge';
        hubFabBadge.hidden = true;
        hubFabBtn.append(hubFabBadge);

        const saved = loadFabPos();
        if (saved) clampFabPos(hubFabBtn, saved.top, saved.right);

        let dragStart = null;
        let dragged = false;
        hubFabBtn.addEventListener('pointerdown', (e) => {
          if (e.button !== 0) return;
          const rect = hubFabBtn.getBoundingClientRect();
          dragStart = { x: e.clientX, y: e.clientY, top: rect.top, right: window.innerWidth - rect.right, pointerId: e.pointerId };
          dragged = false;
          try { hubFabBtn.setPointerCapture(e.pointerId); } catch {}
        });
        hubFabBtn.addEventListener('pointermove', (e) => {
          if (!dragStart) return;
          const dx = e.clientX - dragStart.x;
          const dy = e.clientY - dragStart.y;
          if (!dragged && Math.hypot(dx, dy) > 5) dragged = true;
          if (dragged) clampFabPos(hubFabBtn, dragStart.top + dy, dragStart.right - dx);
        });
        hubFabBtn.addEventListener('pointerup', () => {
          if (!dragStart) return;
          try { hubFabBtn.releasePointerCapture(dragStart.pointerId); } catch {}
          if (dragged) {
            const rect = hubFabBtn.getBoundingClientRect();
            const pos = clampFabPos(hubFabBtn, rect.top, window.innerWidth - rect.right);
            try { localStorage.setItem(HUB_FAB_POS_KEY, JSON.stringify(pos)); } catch {}
          }
          dragStart = null;
        });
        hubFabBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (dragged) { dragged = false; return; }
          hubFabBtn.blur();
          openQuickPanel('linh_van', true);
        });
        document.body.append(hubFabBtn);
      }
      hubFabBtn.style.display = 'flex';
      hubFabBtn.classList.toggle('is-open', Boolean(activeQuickModal));
      if (hubFabBadge) {
        const errCnt = Array.isArray(window.__tddtModuleErrors) ? window.__tddtModuleErrors.length : 0;
        const rolls = typeof window.__tddtGetRelicRollCount === 'function' ? Number(window.__tddtGetRelicRollCount()) || 0 : 0;
        if (errCnt > 0) {
          hubFabBadge.textContent = '!';
          hubFabBadge.hidden = false;
        } else if (rolls > 0) {
          hubFabBadge.textContent = rolls > 99 ? '99+' : String(rolls);
          hubFabBadge.hidden = false;
        } else {
          hubFabBadge.hidden = true;
        }
      }
    };
    bus.onState('hub_fab', refreshHubFab);
    bus.onDom('hub_fab', refreshHubFab);

    // Đăng ký 1 bảng gọn trong Nhân vật -> Mod cho Động Phủ Tùy Thân & Bản Mệnh
    mod.ui.addPanel({
      id: 'tddt_hub_panel',
      title: 'Động Phủ',
      mount(el) {
        return mountDongPhuHub(el, tt);
      },
    });

    // Đồng bộ trạng thái nút Động phủ trên HUD theo phiên Động Phủ Tùy Thân

    // (Patch core/kernel/run.endLife đã được gắn trong boot() để đạt 100% tương thích pha boot của 0.3.7d)

    let cleanupKhoHelp = null;
    let lastKhoHelpOpen = false;
    const syncKhoHelpButton = (run, meta) => {
      const inPortableKho = Boolean(isPortableSessionActive(run) && run?.active?.waiting?.kind === 'kho_do');
      if (inPortableKho === lastKhoHelpOpen) return;
      lastKhoHelpOpen = inPortableKho;
      if (cleanupKhoHelp) { try { cleanupKhoHelp(); } catch {} cleanupKhoHelp = null; }
      if (!inPortableKho || !meta) return;
      const bonus = getReincarnationStorageBonus(getCaveState(meta));
      const helpText =
        `Kho Động Phủ Luân Hồi (đang cộng thêm +${bonus} ô luân hồi):\n` +
        '• Tách riêng hoàn toàn với kho động phủ bản đồ & động phủ Tông chủ.\n' +
        '• Vật phẩm trong kho này được bảo toàn nguyên vẹn qua mọi kiếp luân hồi.\n' +
        '• Cộng dồn sức chứa mỗi kiếp hoàn thành: Trúc Cơ +10 · Kim Đan +20 · Nguyên Anh +100 · Hóa Thần +200 · Cảnh giới cao hơn ×2 mỗi bậc.';
      requestAnimationFrame(() => {
        const modals = document.querySelectorAll('.ui-modal');
        const topModal = modals[modals.length - 1];
        if (topModal && lastKhoHelpOpen) {
          cleanupKhoHelp = attachModalHelpButton(topModal, helpText);
        }
      });
    };

    let lastSeenSaveSlot = null;
    let lastSeenSeed = null;
    const syncReincarnation = () => {
      if (!activePrefs.dong_phu_luan_hoi) return;
      recoverPortableSessionOnBoot(tt);
      syncPortableSessionState(tt);
      const st = tt.state?.();
      const run = st?.run;
      const meta = st?.meta;
      // Chỉ đóng phiên khi thực sự đổi ô lưu (saveSlot) hoặc đổi kiếp (seed) — KHÔNG so sánh `meta !== lastSeenMetaRef` vì autosave/clone state tạo object mới cùng save!
      const curSlot = meta?.saveSlot ?? null;
      const curSeed = run?.seed ?? null;
      const changedSaveSlot = Boolean(lastSeenSaveSlot !== null && curSlot !== null && curSlot !== lastSeenSaveSlot);
      const changedSeed = Boolean(lastSeenSeed !== null && curSeed !== null && curSeed !== lastSeenSeed);
      if (changedSaveSlot || changedSeed) {
        deactivatePortableSession(tt);
        try { activeDongPhuModal?.close?.(); } catch {}
        activeDongPhuModal = null;
      }
      if (curSlot !== null) lastSeenSaveSlot = curSlot;
      if (curSeed !== null) lastSeenSeed = curSeed;
      setDongPhuNavActive(isPortableSessionActive(run, meta));
      syncKhoHelpButton(run, meta);
      if (!run || !meta) return;
      if (typeof run.oNoi === 'boolean') delete run.oNoi;
      // Không tự khởi tạo meta.shiLuanHoiCave trên save chưa từng khai mở Động Phủ Luân Hồi!
      if (!meta.shiLuanHoiCave?.founded) return;
      tickPortableCaveYearly(meta, run, tt);
      const cave = getCaveState(meta);
      const prevLife = cave.lastActiveLife;
      if (prevLife?.seed && run.seed && prevLife.seed !== run.seed) {
        deactivatePortableSession(tt);
        onNewLifeReincarnation(meta, prevLife, run);
      }
      const nv = run.nhanVat || {};
      const curRealm = Number(nv.canhGioi) || 0;
      const sameLife = Boolean(prevLife?.seed && prevLife.seed === run.seed);
      const bestRealm = Math.max(curRealm, sameLife ? Number(prevLife.maxRealm) || 0 : 0);
      const sectId = nv.tongMon || nv.theLuc || nv.giaToc;
      cave.lastActiveLife = {
        seed: run.seed,
        kiep: run.kiep,
        nam: run.nam,
        name: String(nv.ten || '').trim(),
        maxRealm: bestRealm,
        maxRealmName: realmNameOf(tt, bestRealm),
        age: Math.max(0, Math.round(Number(nv.tuoi) || 0)),
        linhThach: Math.max(0, Math.round(Number(nv.linhThach) || 0)),
        relicCount: Array.isArray(meta?.tienLo?.relics) ? meta.tienLo.relics.length : 0,
        wins: Number(run?.playerCounters?.tran_thang || run?.stats?.wins || 0),
        sectName: sectId ? String(run?.theLuc?.[sectId]?.ten || '').trim() : '',
        align: String(nv.duongTu || '').trim(),
        nhanVat: { canhGioi: curRealm, ten: nv.ten, tuoi: nv.tuoi, linhThach: nv.linhThach },
      };
    };
    bus.onState('reincarnation', syncReincarnation);

    // Gắn nút nhanh trên thanh HUD chính (Động phủ LH + Đồ Giám + Thiên Cơ)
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

      // Dọn các nút cũ (bao gồm nút Nhanh đã chuyển sang nút tròn overlay bên phải)
      // Thanh trên chỉ giữ gọn: Động phủ · Thương hội
      group.querySelectorAll('button[data-nav-id="tddt_quick"], button[data-nav-id="tddt_dao_an"], button[data-nav-id="tddt_cave"], button[data-nav-id="tddt_codex"], button[data-nav-id="van_kiep_cam_nang"], button[data-nav-id="thien_dao_tien_ich"]').forEach((b) => b.remove());

      if (activePrefs.dong_phu_luan_hoi) {
        ensureNav('tddt_dong_phu', 40, 'Động phủ', ICON_CAVE, 'Động Phủ Luân Hồi (bấm để mở / rời)', () => openPortableCaveNow());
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

    };

    bus.onDom('top_nav', syncTopNavButtons, { pauseOnModal: true });
    bus.onDom('shop_and_ctx', syncShopAndContextUi, { pauseOnModal: false });
    bus.onState('top_nav_state', syncTopNavButtons);

    // =========================================================================
    // GIAO DIỆN ĐỘNG PHỦ TÙY THÂN · KHO BẢN MỆNH PHÁP BẢO (GỌN, ĐỒNG BỘ UI GAME GỐC)
    // =========================================================================
    function mountBanMenhCompact(el, ttApi) {
      const kit = ttApi.ui.kit;
      const st = ttApi.state?.();
      const cave = st?.meta ? getCaveState(st.meta) : null;
      const bonusSlots = cave ? getReincarnationStorageBonus(cave) : 0;
      const kimDanLives = cave ? countLivesAtLeast(cave, 3) : 0;
      const cleanupHelp = attachModalHelpButton(
        el,
        `Kho Bản Mệnh Pháp Bảo:\n` +
          `• Mặc định 1 ô, mỗi kiếp hoàn thành đạt Kim Đan trở lên mở thêm +1 ô (hiện +${kimDanLives} ô).\n` +
          `• Pháp bảo khắc lưu ở kiếp này sẽ triệu hồi được ở kiếp sau (chống nhân bản).\n\n` +
          `Kho đồ Động Phủ Luân Hồi (hiện +${bonusSlots} ô luân hồi):\n` +
          `• Trúc Cơ +10 · Kim Đan +20 · Nguyên Anh +100 · Hóa Thần +200 · Cảnh giới cao hơn ×2 mỗi bậc.`,
      );
      const root = document.createElement('div');
      root.className = 'tddt-root tddt-compact-modal';
      el.append(root);
      const render = () => {
        root.replaceChildren();
        if (!activePrefs.dong_phu_luan_hoi) {
          root.append(kit.empty({ text: 'Chưa bật mô-đun Động Phủ Luân Hồi.' }));
          return;
        }
        renderBanMenhSection(root, ttApi, render, { compactHeader: true });
      };
      render();
      return cleanupHelp;
    }
    function mountDongPhuHub(el, ttApi) {
      const kit = ttApi.ui.kit;
      const root = document.createElement('div');
      root.className = 'tddt-root';
      el.append(root);
      const render = () => {
        root.replaceChildren();
        if (!activePrefs.dong_phu_luan_hoi) {
          root.append(kit.empty({ text: 'Chưa bật mô-đun Động Phủ Luân Hồi.' }));
          return;
        }
        renderDongPhuTuiThanPanel(root, ttApi, render);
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
            const rowActs = document.createElement('div');
            rowActs.className = 'tddt-row';
            if (srcInfo.inShops && typeof window.__tddtOpenThuongHoi === 'function') {
              rowActs.append(mkBtn('Tra tiệm', () => {
                window.__tddtOpenThuongHoi('shops', false, { shopQuery: e.ten, expectedShops: srcInfo.shops });
              }, {
                title: `Tìm "${e.ten}" ngay trong Sổ Thương Hội -> Tra tiệm (${srcInfo.shops.slice(0, 3).join(', ')})`,
              }));
            } else {
              const srcTag = document.createElement('span');
              srcTag.className = 'tddt-pill';
              srcTag.textContent = srcInfo.tagLabel;
              srcTag.title = `Món này không bán ở tiệm thường (${srcInfo.tagLabel})`;
              rowActs.append(srcTag);
            }
            if (isCatAssistantActive()) {
              rowActs.append(mkBtn('Tìm Mèo', () => {
                openCatAssistantSearch(e.ten);
              }, {
                title: `Mở Trợ Lý Mèo và tra ngay "${e.ten}"`,
              }));
            }
            row.append(rowActs);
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

      // --- ĐỘNG PHỦ TÙY THÂN · BẢN MỆNH PHÁP BẢO (GỌN, CHUẨN UI GAME GỐC) ---
      function renderDongPhuTuiThanPanel(box, ttApi, render) {
        const kit = ttApi.ui.kit;
        const st = ttApi.state?.();
        const run = st?.run;
        const meta = st?.meta;
        if (!run || !meta) {
          box.append(kit.empty({ text: 'Hãy vào một kiếp chơi để dùng Động Phủ Luân Hồi.' }));
          return;
        }
        const dp = ensurePortableCave(meta, run, ttApi);
        const cave = getCaveState(meta);
        const bonusSlots = getReincarnationStorageBonus(cave);
        const maxNatals = getMaxNatalSlots(cave);
        const savedNatals = Array.isArray(cave.savedNatals) ? cave.savedNatals : [];
        const usedKho = Object.values(dp.kho || {}).filter((q) => (Number(q) || 0) > 0).length;
        const totalCap = typeof ttApi.core?.['progress/cave_dwelling']?.storageCapacity === 'function'
          ? ttApi.core['progress/cave_dwelling'].storageCapacity(dp)
          : 12 + bonusSlots;
        const busy = Boolean(run.suKien || run.tran);

        // 1. Khối vào Động Phủ Luân Hồi + tổng quan luân hồi
        const headCard = document.createElement('div');
        headCard.className = 'tddt-card';
        const headRow = document.createElement('div');
        headRow.className = 'tddt-row-between';
        const realmLives = Object.entries(cave.milestones.realmLives || {})
          .filter(([, c]) => Number(c) > 0)
          .sort((a, b) => Number(b[0]) - Number(a[0]))
          .map(([r, c]) => `${realmNameOf(ttApi, Number(r)) || `Bậc ${r}`} ×${c}`);
        const caveRuleTip =
          'Tích lũy kho mỗi kiếp: Trúc Cơ +10 · Kim Đan +20 (+1 ô Bản Mệnh) · Nguyên Anh +100 · Hóa Thần +200 · Cảnh giới cao hơn ×2 mỗi bậc.' +
          (realmLives.length ? `\nĐã ghi nhận: ${realmLives.join(', ')}.` : '');
        const titleCol = document.createElement('div');
        const titleRow = document.createElement('div');
        titleRow.className = 'tddt-row';
        titleRow.append(makeHeading('Động Phủ Luân Hồi'), makeInlineHelpBtn(caveRuleTip));
        titleCol.append(titleRow);
        const statLine = document.createElement('div');
        statLine.className = 'tddt-sub';
        statLine.textContent = `Kho gốc: ${usedKho}/${totalCap} ô (+${bonusSlots} ô luân hồi) · Linh điền: ${(dp.linhDien || []).length} luống · Đã ghi ${cave.milestones.totalLives} kiếp`;
        titleCol.append(statLine);
        headRow.append(
          titleCol,
          mkBtn(busy ? 'Đang bận sự kiện' : 'Bước vào Động Phủ', () => openPortableCaveNow(), { kind: 'primary', disabled: busy }),
        );
        headCard.append(headRow);
        box.append(headCard);

        renderBanMenhSection(box, ttApi, render);
      }

      function renderBanMenhSection(box, ttApi, render, { compactHeader = false } = {}) {
        const st = ttApi.state?.();
        const run = st?.run;
        const meta = st?.meta;
        if (!run || !meta) return;
        const cave = getCaveState(meta);
        const maxNatals = getMaxNatalSlots(cave);
        const savedNatals = Array.isArray(cave.savedNatals) ? cave.savedNatals : [];
        const kimDanLives = countLivesAtLeast(cave, 3);

        const natalCard = document.createElement('div');
        natalCard.className = 'tddt-card';
        const natalHead = document.createElement('div');
        natalHead.className = 'tddt-row-between';
        const natalInfo = document.createElement('div');
        if (compactHeader) {
          natalInfo.append(makeHeading(`Ô lưu Bản Mệnh (${savedNatals.length}/${maxNatals})`));
        } else {
          const nRow = document.createElement('div');
          nRow.className = 'tddt-row';
          nRow.append(
            makeHeading(`Bản Mệnh Pháp Bảo (${savedNatals.length}/${maxNatals} ô)`),
            makeInlineHelpBtn(`Mặc định 1 ô · +${kimDanLives} ô từ các kiếp đạt Kim Đan trở lên.\nKhắc lưu ở kiếp này, triệu hồi ở kiếp sau (chống nhân bản).`),
          );
          natalInfo.append(nRow);
        }
        natalHead.append(
          natalInfo,
          mkBtn('Khắc lưu Bản Mệnh', () => {
            const r = bindNatalArtifactToCave(meta, run);
            commitStateSync(ttApi);
            ttApi.ui?.toast?.(r.msg);
            render();
          }, { kind: 'primary', disabled: !run.nhanVat?.natal }),
        );
        natalCard.append(natalHead);

        const natalList = document.createElement('div');
        natalList.className = 'tddt-natal-list';
        for (let ni = 0; ni < maxNatals; ni++) {
          const entry = savedNatals[ni];
          const slotEl = document.createElement('div');
          slotEl.className = `tddt-natal-slot${entry ? ' is-filled' : ' is-empty'}`;
          if (!entry) {
            slotEl.innerHTML = `<div class="tddt-item-info"><strong>Ô Bản Mệnh #${ni + 1} · Trống</strong><div class="tddt-sub">Bấm "Khắc lưu Bản Mệnh" để gửi Bản Mệnh Pháp Bảo qua kiếp sau.</div></div>`;
          } else {
            const nObj = entry.natal || {};
            const nId = nObj.item || nObj.itemId || nObj.id || '';
            const nName = nObj.ten || ttApi.content?.items?.get?.(nId)?.ten || nId || 'Bản Mệnh Pháp Bảo';
            const sameLife = Boolean(entry.savedSeed && entry.savedSeed === run.seed);
            slotEl.append(makeItemThumb(ttApi, nId, 'BM'));
            const info = document.createElement('div');
            info.className = 'tddt-item-info';
            info.innerHTML = `<strong>${nName}</strong><div class="tddt-sub">${sameLife ? 'Vừa khắc trong kiếp này · triệu hồi ở kiếp sau' : `Lưu từ kiếp ${entry.savedKiep || '?'} · sẵn sàng triệu hồi`}</div>`;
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
            slotEl.append(info, acts);
          }
          natalList.append(slotEl);
        }
        natalCard.append(natalList);
        box.append(natalCard);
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
        note.textContent = 'Tắt mô-đun nào bạn không cần rồi bấm Tải lại game để giảm tối đa tải trình duyệt.';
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

      // --- TÍCH HỢP NÚT "TÌM MÈO" TỪ ĐỒ GIÁM (CHỈ HIỆN KHI TRỢ LÝ MÈO ĐANG BẬT) ---
      function isCatAssistantActive() {
        try {
          if (typeof document === 'undefined') return false;
          return Boolean(
            document.querySelector('.htt-fab, .htt-win, .htt-root') ||
            typeof window.__HTT_MUC === 'function',
          );
        } catch {
          return false;
        }
      }

      function openCatAssistantSearch(queryText) {
        const q = String(queryText || '').trim();
        if (!q || typeof document === 'undefined') return;
        const clickBtnByText = (root, text, exact = false) => {
          const scope = root || document;
          const btns = [...scope.querySelectorAll('button')];
          const found = btns.find((b) => {
            const t = (b.textContent || '').replace(/\s+/g, ' ').trim();
            return exact ? t === text : t.includes(text);
          });
          if (found) {
            try { found.click(); } catch {}
            return true;
          }
          return false;
        };
        const fillSearch = () => {
          const win = document.querySelector('.htt-win, .htt-root');
          if (!win) return false;
          const inp = win.querySelector('input.htt-o-tim, input[placeholder*="Tìm món"], input[type="search"]');
          if (!inp) return false;
          try {
            const proto = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
            if (proto?.set) proto.set.call(inp, q);
            else inp.value = q;
            inp.dispatchEvent(new Event('input', { bubbles: true }));
            inp.dispatchEvent(new Event('change', { bubbles: true }));
            inp.focus();
          } catch {}
          return true;
        };
        // 1. Mở cửa sổ Trợ Lý Mèo nếu đang đóng
        const existingWin = document.querySelector('.htt-win');
        const isWinVisible = existingWin && existingWin.offsetParent !== null && getComputedStyle(existingWin).display !== 'none';
        if (!isWinVisible) {
          const fab = document.querySelector('.htt-fab button, button.htt-fab, .htt-fab');
          if (fab) {
            try { fab.click(); } catch {}
          }
        }
        // 2. Chuyển sang nhóm Tài vật -> tab Tìm -> điền từ khóa
        setTimeout(() => {
          const win = document.querySelector('.htt-win, .htt-root') || document;
          clickBtnByText(win.querySelector('.htt-nav') || win, 'Tài vật', false);
          setTimeout(() => {
            const win2 = document.querySelector('.htt-win, .htt-root') || document;
            clickBtnByText(win2, 'Tìm', true);
            setTimeout(() => {
              if (!fillSearch()) {
                setTimeout(fillSearch, 140);
              }
            }, 90);
          }, 90);
        }, isWinVisible ? 20 : 120);
      }

      // --- TRỢ LÝ DẪN DƯỢC: NÚT "ƯU TIÊN" CẠNH DROPDOWN [Dẫn dược] (KHÔNG PATCH, KHÔNG ĐỤNG REACT DOM) ---
      const KEY_DAN_DUOC_PRIO = 'mod:thien_dao_dai_tu:dan_duoc_prio';
      let danDuocPrioOn = (() => {
        try { return localStorage.getItem(KEY_DAN_DUOC_PRIO) === '1'; } catch { return false; }
      })();

      function scoreCatalystOptionText(text) {
        const t = String(text || '').toLowerCase();
        if (!t || t.includes('không dùng')) return { rank: 0, tone: 'none' };
        // Cùng hệ: tỉ lệ hỏng x0,9 -> ưu tiên số 1 cho tỉ lệ thành công
        if (t.includes('cùng hệ') || t.includes('0,9') || t.includes('0.9')) return { rank: 1, tone: 'best' };
        // Tương sinh: +10% hạng Hạ thành Trung -> ưu tiên số 2
        if (t.includes('hạng hạ thành trung') || t.includes('tương sinh')) return { rank: 2, tone: 'good' };
        // Khắc hệ: hỏng x1,5 -> đẩy xuống cuối cùng
        if (t.includes('khắc hệ') || t.includes('1,5') || t.includes('1.5')) return { rank: 4, tone: 'bad' };
        // Không có tác dụng / hợp hệ nhưng không chia hạng
        return { rank: 3, tone: 'neutral' };
      }

      function applyCatalystListboxSort(enabled) {
        if (typeof document === 'undefined') return;
        const expandedDanBtn = [...document.querySelectorAll('dd[data-tddt-dan-dd="1"] button.ui-select[aria-expanded="true"]')][0];
        if (!expandedDanBtn) return;
        const listboxes = [...document.querySelectorAll('[role="listbox"]')].filter((lb) => lb.offsetParent !== null);
        for (const lb of listboxes) {
          const opts = [...lb.querySelectorAll('[role="option"]')];
          if (opts.length < 2) continue;
          const looksLikeCatalyst = opts.some((o) => {
            const txt = (o.textContent || '').toLowerCase();
            return txt.includes('không dùng') || txt.includes('cùng hệ') || txt.includes('khắc hệ') || txt.includes('hạng hạ thành trung') || txt.includes('không có tác dụng');
          });
          if (!looksLikeCatalyst) continue;
          if (enabled) {
            lb.style.display = 'flex';
            lb.style.flexDirection = 'column';
            for (const opt of opts) {
              const { rank, tone } = scoreCatalystOptionText(opt.textContent);
              opt.style.order = String(rank);
              if (tone === 'best') {
                opt.style.color = '#7ee787';
                opt.style.opacity = '';
              } else if (tone === 'good') {
                opt.style.color = '#93c5fd';
                opt.style.opacity = '';
              } else if (tone === 'bad') {
                opt.style.color = '';
                opt.style.opacity = '0.58';
              } else {
                opt.style.color = '';
                opt.style.opacity = '';
              }
            }
          } else {
            for (const opt of opts) {
              opt.style.order = '';
              opt.style.color = '';
              opt.style.opacity = '';
            }
          }
        }
      }

      function installCatalystPriorityHelper() {
        if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
        if (window.__tddtCatalystPrioObs) return;

        const syncCatalystButton = () => {
          const dts = document.querySelectorAll('dt');
          for (const dt of dts) {
            const label = (dt.textContent || '').replace(/\s+/g, ' ').trim();
            if (label !== 'Dẫn dược') continue;
            const dd = dt.nextElementSibling;
            if (!dd || dd.tagName !== 'DD') continue;
            const selBtn = dd.querySelector('button.ui-select');
            if (!selBtn) continue;
            dd.dataset.tddtDanDd = '1';
            dd.style.display = 'flex';
            dd.style.alignItems = 'center';
            dd.style.gap = '6px';
            dd.style.flexWrap = 'nowrap';
            selBtn.style.flex = '1 1 auto';
            selBtn.style.minWidth = '0';

            let prioBtn = dd.querySelector(':scope > button.tddt-dan-prio-btn');
            if (!prioBtn) {
              prioBtn = document.createElement('button');
              prioBtn.type = 'button';
              prioBtn.className = 'tddt-dan-prio-btn';
              prioBtn.style.cssText = 'flex:0 0 auto;padding:4px 10px;font-size:12px;font-weight:600;border-radius:3px;cursor:pointer;white-space:nowrap;border:1px solid var(--vien-hud,var(--ui-line,rgba(43,43,43,.34)));background:var(--giay,var(--ui-paper,#f7f1e1));color:var(--muc,var(--ui-ink,#2b2b2b));transition:background .15s,border-color .15s,color .15s;';
              prioBtn.title = 'Sắp xếp danh sách dẫn dược: đưa loại tăng tỉ lệ thành công (cùng hệ ×0,9) và nâng phẩm (+10% Trung) lên đầu, đẩy khắc hệ xuống cuối';
              prioBtn.onclick = (ev) => {
                ev.stopPropagation();
                danDuocPrioOn = !danDuocPrioOn;
                try { localStorage.setItem(KEY_DAN_DUOC_PRIO, danDuocPrioOn ? '1' : '0'); } catch {}
                updateBtnVisual(prioBtn);
                applyCatalystListboxSort(danDuocPrioOn);
                tt.ui?.toast?.(danDuocPrioOn ? 'Đã bật sắp xếp ưu tiên Dẫn dược (cùng hệ & tương sinh lên đầu).' : 'Đã tắt sắp xếp ưu tiên Dẫn dược.');
              };
              dd.append(prioBtn);
            }
            updateBtnVisual(prioBtn);
          }
          if (danDuocPrioOn) applyCatalystListboxSort(true);
        };

        const updateBtnVisual = (btn) => {
          btn.textContent = danDuocPrioOn ? '✓ Ưu tiên' : 'Ưu tiên';
          btn.style.background = danDuocPrioOn
            ? 'var(--chu-do, var(--ui-accent, #7a1f1a))'
            : 'var(--giay, var(--ui-paper, #f7f1e1))';
          btn.style.borderColor = danDuocPrioOn
            ? 'var(--chu-do, var(--ui-accent, #7a1f1a))'
            : 'var(--vien-hud, var(--ui-line, rgba(43, 43, 43, 0.34)))';
          btn.style.color = danDuocPrioOn
            ? '#fffdf8'
            : 'var(--muc, var(--ui-ink, #2b2b2b))';
        };

        if (typeof window !== 'undefined' && window.__tddtBus) {
          window.__tddtCatalystPrioObs = window.__tddtBus.onDom('tddt:catalystPrio', () => {
            try { syncCatalystButton(); } catch {}
          });
        } else {
          let rafId = 0;
          const scheduleSync = () => {
            if (rafId) return;
            rafId = requestAnimationFrame(() => {
              rafId = 0;
              try { syncCatalystButton(); } catch {}
            });
          };
          const obs = new MutationObserver(scheduleSync);
          obs.observe(document.body, { childList: true, subtree: true });
          window.__tddtCatalystPrioObs = obs;
          scheduleSync();
        }
      }

      installCatalystPriorityHelper();
      installQuickDepositHelper(tt);
      installMagicCraftStockHelper(tt);
  },
});
