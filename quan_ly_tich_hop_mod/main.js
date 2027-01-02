// Quản Lý & Tích Hợp Mod (author: Shi, 100% chỉ đọc, đặt DƯỚI CÙNG danh sách mod!)
// - Cập nhật hàng loạt 3 tầng cho mọi mod cài từ link (nội bộ lẫn mod ngoài) + Gán link
// - Dark Mode thông minh bảo vệ bản đồ Sơn Hà Đồ khỏi bộ lọc phá màu của Đồng Tu
// - Vá xung đột QCBH (giữ nền UI/UX đẹp + sửa khung avatar nhân vật + bỏ blur nặng), Đồng Tu (chặn đổi bản đồ VN + gom trợ lý), Độc Hành (ổn định lớp phủ, giữ Sáng Tạo Công Pháp)
// - Huy hiệu cảnh giới & danh hiệu lưu quang toàn diện cho CẢ Nhân vật chính (Main) lẫn NPC
// - Kiểm lỗi mod trực tiếp, Kiểm tra thứ tự nạp mod, Backup & Khôi phục Save, Đồng bộ Save

import {
  readAllStoredMods,
  readUrlInstalledMods,
  checkUrlModsForUpdates,
  installUpdatedModRecord,
  attachUrlToInstalledMod,
  isAutoUpdateEnabled,
  setAutoUpdateEnabled,
  getSessionAutoKey,
} from './lib/updater_core.js';
import {
  loadQlthPrefs,
  saveQlthPrefs,
  syncQlthPrefsFromModOptions,
  buildRealOrderedModList,
  autoSortInstalledMods,
  auditModLoadOrder,
  buildSmartDarkCss,
  buildCompatCss,
} from './lib/compat_resolver.js';
import {
  BADGE_CATALOG,
  buildPrestigeBadges,
  computePlayerPrestige,
  computeNpcPrestige,
  scanExternalBadges,
  getBadgeRarityMeta,
  createTitlePillElement,
  renderBadgeNode,
  getLockedBadgeCatalog,
} from './lib/prestige_badges.js';
import {
  capturedErrors,
  installErrorCapture,
  listLocalBackups,
  createLocalSaveBackup,
  restoreLocalSaveBackup,
  downloadBackupFile,
  downloadSessionLog,
  repairCurrentSaveForUpdates,
  isElectronDesktop,
  isAutoVktEnabled,
  setAutoVktEnabled,
  getLinkedSavesDirHandle,
  pickAutoSaveDirectory,
  getLastAutoVktInfo,
  exportModConfigBundle,
  importModConfigBundle,
  flushPendingVktToLinkedDir,
  exportNativeVktToLinkedDir,
} from './lib/save_shield.js';
import {
  installHtt037eCompatShim,
  getHttCompatShimStatus,
  TARGET_GAME_VERSION,
  TARGET_HTT_VERSION,
} from './lib/htt_compat_shim.js';

const MOD_ID = 'quan_ly_tich_hop_mod';
installErrorCapture();
installHtt037eCompatShim();

const ICON_REFRESH =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>' +
  '<path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>';

const ICON_DOWNLOAD =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';

const ICON_SHIELD =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>';

const ICON_SORT =
  '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="m21 8-4-4-4 4"/><path d="M17 4v16"/></svg>';

function formatBytes(n) {
  const v = Number(n) || 0;
  if (v <= 0) return '';
  if (v < 1024) return `${v} B`;
  if (v < 1024 * 1024) return `${Math.round(v / 1024)} KB`;
  return `${(v / (1024 * 1024)).toFixed(1)} MB`;
}

let _pinningStyles = false;
let _lastPinAt = 0;

function isOurStyleNode(nd) {
  if (!nd || nd.nodeName !== 'STYLE') return false;
  if (nd.id === 'qlth-dark-style' || nd.id === 'qlth-compat-style') return true;
  const dm = nd.getAttribute?.('data-mod');
  return dm === 'thien_dao_dai_tu' || dm === 'quan_ly_tich_hop_mod';
}

function pinOurStylesLast(force = false) {
  if (_pinningStyles || typeof document === 'undefined' || !document.body) return false;
  const now = Date.now();
  if (!force && now - _lastPinAt < 500) return false;

  const body = document.body;
  // Game 0.3.6a chèn toàn bộ <style data-mod="..."> vào cuối document.body.
  // Đặt style của bộ mod mình (thien_dao_dai_tu -> quan_ly_tich_hop_mod -> #qlth-compat-style -> #qlth-dark-style)
  // nằm SAU mọi <style> của mod khác để màu sắc của mod mình luôn ưu tiên cao nhất.
  const ordered = [
    ...document.querySelectorAll('style[data-mod="thien_dao_dai_tu"]'),
    ...document.querySelectorAll('style[data-mod="quan_ly_tich_hop_mod"]'),
    document.getElementById('qlth-compat-style'),
    document.getElementById('qlth-dark-style'),
  ].filter(Boolean);
  if (!ordered.length) return false;

  // Chỉ di chuyển DOM khi THỰC SỰ sai thứ tự hoặc có <style> của mod KHÁC nằm sau style của mình!
  // Tránh tuyệt đối appendChild thừa gây vòng lặp MutationObserver / treo màn vẽ bản đồ.
  let needMove = false;
  for (let i = 0; i < ordered.length; i++) {
    if (ordered[i].parentNode !== body) {
      needMove = true;
      break;
    }
    if (i > 0 && !(ordered[i - 1].compareDocumentPosition(ordered[i]) & 4 /* DOCUMENT_POSITION_FOLLOWING */)) {
      needMove = true;
      break;
    }
  }
  if (!needMove) {
    let sib = ordered[0].nextElementSibling;
    while (sib) {
      if (sib.nodeName === 'STYLE' && !isOurStyleNode(sib)) {
        needMove = true;
        break;
      }
      sib = sib.nextElementSibling;
    }
  }
  if (!needMove) return false;

  _pinningStyles = true;
  _lastPinAt = now;
  try {
    for (const el of ordered) {
      try { body.appendChild(el); } catch {}
    }
  } finally {
    // Giữ cờ qua hết microtask của MutationObserver để không bao giờ tự kích hoạt lại chính mình
    Promise.resolve().then(() => { _pinningStyles = false; });
  }
  return true;
}

function applyDynamicStyleTag(id, cssText) {
  if (typeof document === 'undefined') return;
  const host = document.body || document.head;
  if (!host) return;
  let tag = document.getElementById(id);
  if (!cssText) {
    tag?.remove();
    return;
  }
  if (!tag) {
    tag = document.createElement('style');
    tag.id = id;
    host.append(tag);
  }
  if (tag.textContent !== cssText) tag.textContent = cssText;
  pinOurStylesLast(true);
}

function stripDongTuMapColorFilters(tt) {
  try {
    const map = tt?.map;
    const Cmf = tt?.pixi?.ColorMatrixFilter;
    if (!map) return;
    const layers = [
      map.worldLayer,
      map.screenLayer,
      map.fog?.root,
      map.nodes?.texts,
      map.nodes?.topNames,
      map.nodes?.pin?.name,
    ];
    let stripped = false;
    for (const layer of layers) {
      if (!layer || !Array.isArray(layer.filters) || !layer.filters.length) continue;
      const kept = layer.filters.filter((f) => {
        if (!f) return false;
        if (Cmf && f instanceof Cmf) return false;
        if (f.constructor?.name === 'ColorMatrixFilter') return false;
        return true;
      });
      if (kept.length !== layer.filters.length) {
        layer.filters = kept.length ? kept : null;
        stripped = true;
      }
    }
    if (stripped) map.requestRender?.();
  } catch {}
}

function applyAllThemeAndCompat(prefs, tt) {
  const darkCss = buildSmartDarkCss({ theme: prefs.darkTheme, mapMode: prefs.mapMode });
  const compatCss = buildCompatCss(prefs);
  applyDynamicStyleTag('qlth-dark-style', darkCss);
  applyDynamicStyleTag('qlth-compat-style', compatCss);
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.qlthTheme = prefs.darkTheme || 'off';
    if (prefs.darkTheme && prefs.darkTheme !== 'off' && prefs.darkTheme !== 'game_native' && prefs.darkTheme !== 'keep_external') {
      document.documentElement.dataset.modPalette = 'qlth';
    } else if (prefs.darkTheme === 'off' || prefs.darkTheme === 'game_native') {
      delete document.documentElement.dataset.modPalette;
    } else if (document.documentElement.dataset.modPalette === 'qlth') {
      delete document.documentElement.dataset.modPalette;
    }
  }

  // Khi người chơi chọn "Theo màu nền game" hoặc "Ép giấy sáng gốc", gỡ sạch biến inline da-sac của Đồng Tu trên :root
  if ((prefs.darkTheme === 'off' || prefs.darkTheme === 'game_native' || prefs.darkTheme === 'light_paper') && typeof document !== 'undefined') {
    const rs = document.documentElement.style;
    for (const k of [
      '--giay', '--ui-paper', '--ui-paper-rgb', '--ui-surface', '--ui-surface-rgb',
      '--nen-hud', '--ui-panel', '--muc', '--ui-ink', '--ui-ink-rgb',
      '--muc-nhat', '--ui-ink-soft', '--ui-ink-soft-rgb', '--ui-muted', '--ui-muted-rgb',
      '--vien-muc', '--ui-line', '--ui-line-inner', '--ui-line-strong',
      '--chu-do', '--ui-accent', '--ui-accent-rgb',
      '--ui-gold', '--ui-gold-rgb', '--ui-jade', '--ui-jade-rgb',
      '--ui-orange', '--ui-orange-rgb', '--ui-rose', '--ui-rose-rgb',
    ]) {
      try { rs.removeProperty(k); } catch {}
    }
  }

  // Bảo vệ bản đồ Sơn Hà Đồ khỏi cả SVG `#da-sac-map` lẫn PIXI `ColorMatrixFilter` mà Đồng Tu gắn khi dùng chung Chân Dung
  if ((prefs.mapMode === 'son_ha_original' || prefs.darkTheme === 'off') && typeof document !== 'undefined') {
    document.querySelectorAll('filter#da-sac-map').forEach((f) => f.closest('svg')?.remove());
    document.querySelectorAll('style').forEach((st) => {
      if (st.id !== 'qlth-dark-style' && st.textContent && st.textContent.includes('#da-sac-map')) {
        st.remove();
      }
    });
    stripDongTuMapColorFilters(tt);
  }
  // Vô hiệu cờ bản đồ Nam Việt của Đồng Tu nếu được bật
  if (prefs.blockDongTuVnMap && typeof localStorage !== 'undefined') {
    try {
      if (localStorage.getItem('mod:dong_tu:vn_map') !== '0') {
        localStorage.setItem('mod:dong_tu:vn_map', '0');
      }
    } catch {}
  }
}

function makeNativeBtn(text, onClick, { kind = 'flat', disabled = false, title = '', extra = '' } = {}) {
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

function makeToggleRow(label, desc, checked, onChange) {
  const row = document.createElement('label');
  row.className = 'qlth-toggle-row';
  const info = document.createElement('div');
  info.className = 'qlth-toggle-info';
  const t = document.createElement('div');
  t.className = 'qlth-toggle-title';
  t.textContent = label;
  const d = document.createElement('div');
  d.className = 'qlth-sub';
  d.textContent = desc;
  info.append(t, d);

  const inp = document.createElement('input');
  inp.type = 'checkbox';
  inp.className = 'qlth-chk';
  inp.checked = Boolean(checked);
  inp.onchange = () => onChange(inp.checked);

  row.append(info, inp);
  return row;
}

(window.tuTienMods ??= []).push({
  id: MOD_ID,
  ready(tt, mod) {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (window.__qlthLoadedV1) return;
    window.__qlthLoadedV1 = true;

    let prefs = syncQlthPrefsFromModOptions(mod?.options);
    applyAllThemeAndCompat(prefs, tt);
    // Quét lại 1 nhịp sau khi các mod khác (Đồng Tu da-sac) khởi tạo xong PIXI ColorMatrixFilter
    setTimeout(() => applyAllThemeAndCompat(prefs, tt), 600);

    // Tự động đẩy bản .vkt lưu đệm & tự xuất định kỳ 5 phút + khi đột phá / sang kiếp mới vào thư mục <gốc game>/saves
    void flushPendingVktToLinkedDir();
    let lastAutoVktAt = 0;
    let lastAutoSig = '';
    let lastKnownRealm = -1;
    let lastKnownSeed = '';
    const buildAutoSig = () => {
      const st = tt?.state?.() || tt?.game?.store?.getState?.();
      const r = st?.run;
      if (!r) return '';
      return `${r.seed || ''}|${st?.meta?.kiep || 0}|${Math.floor(Number(r.nam) || 0)}|${r.nhanVat?.canhGioi || 0}|${Math.floor(Number(r.nhanVat?.tuVi) || 0)}`;
    };
    const triggerAutoVktBackup = (force = false, opts = {}) => {
      if (!isAutoVktEnabled()) return;
      const now = Date.now();
      if (!force && now - lastAutoVktAt < 4000) return;
      const sig = buildAutoSig();
      if (!force && !sig) return;
      if (!force && sig === lastAutoSig) return;
      lastAutoVktAt = now;
      if (sig) lastAutoSig = sig;
      if (isElectronDesktop()) {
        try { createLocalSaveBackup('Tự sao lưu ngầm'); } catch {}
        return;
      }
      void exportNativeVktToLinkedDir(tt, { tag: 'auto', ...opts });
    };
    // Tự động xuất mỗi 5 phút khi có tiến triển mới (vì beforeunload không chờ ghi đĩa async trên Electron/Chromium)
    setInterval(() => { triggerAutoVktBackup(false); }, 5 * 60 * 1000);
    // Tự động xuất khi đột phá cảnh giới hoặc bắt đầu kiếp mới
    if (typeof tt?.subscribe === 'function') {
      tt.subscribe(() => {
        const r = tt?.state?.()?.run;
        if (!r) return;
        const seed = String(r.seed || '');
        const realm = Number(r.nhanVat?.canhGioi) || 0;
        if (lastKnownSeed && seed && seed !== lastKnownSeed) {
          lastKnownSeed = seed;
          lastKnownRealm = realm;
          triggerAutoVktBackup(true);
        } else if (lastKnownRealm >= 0 && realm > lastKnownRealm) {
          lastKnownRealm = realm;
          triggerAutoVktBackup(true);
        } else if (!lastKnownSeed) {
          lastKnownSeed = seed;
          lastKnownRealm = realm;
        }
      });
    }
    window.addEventListener('beforeunload', () => triggerAutoVktBackup(true));
    window.addEventListener('pagehide', () => triggerAutoVktBackup(true));
    document.addEventListener('click', (ev) => {
      const btn = ev.target?.closest?.('button');
      if (!btn) return;
      const txt = (btn.textContent || '').trim().toLowerCase();
      // Chỉ ghi ngầm khi bấm đúng nút Tải lại / Khởi động lại (bỏ includes('cập nhật') để không bắt nhầm 'Nhật ký cập nhật')
      if (txt === 'tải lại' || txt === 'tải lại game' || txt === 'khởi động lại') {
        triggerAutoVktBackup(true, { requestPerm: false, fallbackDownload: false });
      }
    }, true);

    const setPref = (patch) => {
      prefs = saveQlthPrefs(patch);
      applyAllThemeAndCompat(prefs, tt);
      syncMainBadgesAndDom();
    };

    // 1. Đẩy mọi bảng / thanh thông báo nổi của mod ngoài (Trợ Lý Mèo `.htt-win`, `.htt-phieu-chet`, `.htt-giat`...) xuống dưới hàng 5 nút mod mà KHÔNG gây forced reflow khi không có hộp nổi!
    const watchedTopWidgets = new WeakSet();
    let adjustingTopWidgets = false;
    let lastBodyChildCount = -1;
    const adjustOverlappingTopWidgets = (forceScan = false) => {
      if (adjustingTopWidgets) return;
      const navGroup = document.querySelector('#hud .hud-phai > .hud-mod-nav-group');
      if (!navGroup || navGroup.classList.contains('is-inline')) return;

      const known = document.querySelectorAll('.htt-win, .htt-phieu-chet, .htt-giat, .hud-error-toast, #hud > .hud-anchor.at-top');
      const bodyLen = document.body.children.length;
      if (!forceScan && !known.length && bodyLen === lastBodyChildCount) return;
      lastBodyChildCount = bodyLen;

      const candidates = new Set([...known]);
      if (forceScan || bodyLen !== lastBodyChildCount || !known.length) {
        for (const child of document.body.children) {
          if (!child || child.id === 'hud' || child.id === 'root' || child.id === 'app') continue;
          const cl = child.classList;
          if (cl?.contains('hud-man') || cl?.contains('ui-modal-backdrop') || cl?.contains('mo-dau-goc-man') || cl?.contains('ui-hover-tip') || cl?.contains('tclc-tip') || cl?.contains('htt-tip') || cl?.contains('htt-fab') || cl?.contains('htt-tsn')) continue;
          if (child.style?.position === 'fixed') candidates.add(child);
        }
      }
      if (!candidates.size) return;

      const nr = navGroup.getBoundingClientRect();
      if (nr.height < 8 || nr.width < 20) return;
      const safeTop = Math.ceil(nr.bottom) + 8;

      adjustingTopWidgets = true;
      try {
        for (const el of candidates) {
          if (!el || !el.isConnected) continue;
          if (el.dataset?.qlthUserDragged === '1') continue;
          const r = el.getBoundingClientRect();
          if (r.height < 12 || r.width < 40 || r.height > window.innerHeight * 0.92) continue;
          const horizOverlap = r.right > nr.left - 8 && r.left < nr.right + 8;
          if (horizOverlap && r.top >= 0 && r.top < safeTop) {
            el.style.top = `${safeTop}px`;
            if (el.classList?.contains('htt-win')) {
              const maxH = Math.max(280, window.innerHeight - safeTop - 16);
              if (r.height > maxH) el.style.height = `${maxH}px`;
            }
            if (!watchedTopWidgets.has(el) && typeof MutationObserver === 'function') {
              watchedTopWidgets.add(el);
              const wmo = new MutationObserver(() => {
                if (!el.isConnected) { wmo.disconnect(); return; }
                adjustOverlappingTopWidgets(true);
              });
              wmo.observe(el, { attributes: true, attributeFilter: ['style'] });
            }
          }
        }
      } finally {
        adjustingTopWidgets = false;
      }
    };

    // Gắn huy hiệu lưu quang cho CẢ Main Character (đầu màn Nhân vật) lẫn NPC (thẻ NPC) — tối ưu 0 reflow!
    const checkedQcbhHeads = new WeakSet();
    const syncMainBadgesAndDom = () => {
      const bnvLeft = document.querySelector('.bnv-trai');
      // Dùng class nhẹ thay cho html:has(.bnv) để loại bỏ lag toàn DOM khi mở màn Nhân vật
      document.documentElement.classList.toggle('qlth-bnv-open', Boolean(bnvLeft));

      if (!bnvLeft && !document.querySelector('.ui-modal')) {
        adjustOverlappingTopWidgets();
      }
      if (!bnvLeft) return;

      // Sửa khung avatar QCBH bị thiếu (chỉ kiểm 1 lần mỗi lần mở bảng Nhân vật, không gọi getComputedStyle gây reflow!)
      if (prefs.fixQcbhAvatar) {
        const cdm = bnvLeft.closest('.cdm-moi');
        if (cdm) {
          const leftHead = cdm.querySelector('.bnv-trai-dau, .bnv-trai > div:first-child');
          if (leftHead && !checkedQcbhHeads.has(leftHead)) {
            checkedQcbhHeads.add(leftHead);
            const imgs = leftHead.querySelectorAll('img');
            let hasVisibleImg = false;
            for (const im of imgs) {
              if (im.complete && im.naturalWidth > 0 && !im.hidden && im.style?.display !== 'none') {
                hasVisibleImg = true;
                break;
              }
            }
            leftHead.classList.toggle('qlth-qcbh-center', !hasVisibleImg);
          }
        }
      }

      // Gắn huy hiệu Main bên trong vùng cuộn `.bnv-trai-cuon`
      const bnvScroll = bnvLeft.querySelector('.bnv-trai-cuon') || bnvLeft;
      if (bnvScroll !== bnvLeft) {
        const stale = bnvLeft.querySelector(':scope > .qlth-main-badge-host');
        if (stale) stale.remove();
      }
      let slot = bnvScroll.querySelector('.qlth-main-badge-host');
      if (!prefs.enablePrestigeBadges) {
        slot?.remove();
        return;
      }
      const data = computePlayerPrestige(tt);
      if (!data) return;
      // Quét huy hiệu từ mod ngoài (Hồng Trần Tiên / Thiên Đạo Hành / QCBH...) để chống trùng cảnh giới & danh hiệu
      const extScan = scanExternalBadges(bnvLeft, data.realmPill?.text || '');
      const extKey = `${extScan.hasExternalRealm ? 1 : 0}:${extScan.externalNormTexts.size}`;
      const pinKey = Array.isArray(prefs.pinnedBadgeIds) ? prefs.pinnedBadgeIds.join(',') : '';
      const sig = `${data.realmPill.text}|${data.titlePills.map((p) => p.text).join(',')}|${prefs.animatePrestigeBadges ? 1 : 0}|${extKey}|${pinKey}`;
      if (slot && slot.dataset.sig === sig) return;
      const rendered = renderBadgeNode(data, {
        animated: prefs.animatePrestigeBadges,
        skipRealmPill: extScan.hasExternalRealm,
        externalNormTexts: extScan.externalNormTexts,
        pinnedIds: prefs.pinnedBadgeIds,
      });
      if (!rendered.childElementCount) {
        slot?.remove();
        return;
      }
      if (!slot) {
        slot = document.createElement('div');
        slot.className = 'qlth-main-badge-host';
        const anchor = bnvScroll.querySelector('.bnv-ten, .bnv-trai-dau, .bnv-dau');
        if (anchor) anchor.insertAdjacentElement('afterend', slot);
        else bnvScroll.prepend(slot);
      }
      slot.dataset.sig = sig;
      slot.replaceChildren(rendered);
    };

    // Slot huy hiệu trên thẻ NPC (`npcCard`) — dùng cache O(1) toàn bản đồ + chống trùng huy hiệu mod ngoài!
    try {
      mod.ui.addSlot('npcCard', {
        id: 'qlth_npc_prestige',
        title: 'Danh hiệu & Cảnh giới',
        mount(el, ttApi, npcId) {
          if (!prefs.enablePrestigeBadges) {
            if (el.parentElement) el.parentElement.hidden = true;
            return;
          }
          const badgeData = computeNpcPrestige(ttApi, npcId);
          if (!badgeData) {
            if (el.parentElement) el.parentElement.hidden = true;
            return;
          }
          const cardRoot = el.closest('.ui-modal, .npc-card, [class*="npc"]') || el.parentElement?.parentElement || null;
          const extScan = scanExternalBadges(cardRoot, badgeData.realmPill?.text || '');
          const rendered = renderBadgeNode(badgeData, {
            animated: prefs.animatePrestigeBadges,
            skipRealmPill: extScan.hasExternalRealm,
            externalNormTexts: extScan.externalNormTexts,
          });
          if (!rendered.childElementCount) {
            if (el.parentElement) el.parentElement.hidden = true;
            return;
          }
          if (el.parentElement) el.parentElement.hidden = false;
          el.replaceChildren(rendered);
        },
      });
    } catch {}

    // 2. Bảng chính Quản Lý & Tích Hợp Mod (4 thẻ: Dark Mode · Xung Đột · Huy Hiệu · Lỗi & Backup)
    let activeModal = null;
    const openIntegratorModal = (defaultTab = 'dark') => {
      try { activeModal?.close?.(); } catch {}
      const h = mod.ui.kit.modal({
        title: 'Quản Lý & Tích Hợp Mod',
        size: 'lg',
        closeOnBackdrop: true,
        mount(el) {
          return mountIntegratorUi(el, tt, defaultTab);
        },
      });
      activeModal = h;
      h?.closed?.then?.(() => { if (activeModal === h) activeModal = null; });
    };

    mod.ui.addPanel({
      id: 'qlth_panel',
      title: 'Quản Lý Giao Diện, Tương Thích & Sao Lưu',
      mount(el) {
        return mountIntegratorUi(el, tt, 'dark');
      },
    });

    function mountIntegratorUi(el, ttApi, defaultTab) {
      const kit = ttApi.ui.kit;
      const root = document.createElement('div');
      root.className = 'qlth-root';
      el.append(root);
      let activeTab = defaultTab || 'dark';

      const render = () => {
        root.replaceChildren();
        root.append(
          kit.tabs({
            value: activeTab,
            variant: 'underline',
            onChange: (id) => { activeTab = id; },
            tabs: [
              { id: 'dark', title: 'Giao Diện & Sơn Hà Đồ', mount: (b) => renderDarkTab(b) },
              { id: 'compat', title: 'Tương Thích & Thứ Tự', mount: (b) => renderCompatTab(b) },
              { id: 'badges', title: 'Huy Hiệu Lưu Quang', mount: (b) => renderBadgesTab(b) },
              { id: 'shield', title: 'Nhật Ký & Sao Lưu', mount: (b) => renderShieldTab(b) },
            ],
          }),
        );
      };

      const renderDarkTab = (box) => {
        const card = document.createElement('div');
        card.className = 'qlth-card';
        const h1 = document.createElement('div');
        h1.className = 'qlth-section-h';
        h1.textContent = 'Giao diện màu (tách riêng: dùng màu nền của game hoặc bảng màu riêng của mod)';
        card.append(h1);

        const themeRow = document.createElement('div');
        themeRow.className = 'qlth-row';
        for (const opt of [
          { id: 'off', lbl: 'Theo màu nền game (Giấy / Dịu mắt / Tối)' },
          { id: 'da_sac_muc', lbl: 'Dạ Sắc Mực Đêm (Mod)' },
          { id: 'huyen_ngoc', lbl: 'Huyền Ngọc Tối (Mod)' },
          { id: 'dracula', lbl: 'Dracula (Mod)' },
          { id: 'light_paper', lbl: 'Ép giấy sáng (đè mod ngoài)' },
          { id: 'keep_external', lbl: 'Theo mod ngoài' },
        ]) {
          themeRow.append(makeNativeBtn(opt.lbl, () => { setPref({ darkTheme: opt.id }); render(); }, {
            kind: prefs.darkTheme === opt.id ? 'primary' : 'flat',
            extra: prefs.darkTheme === opt.id ? 'is-on' : '',
          }));
        }
        card.append(themeRow);

        const h2 = document.createElement('div');
        h2.className = 'qlth-section-h';
        h2.textContent = 'Bảo vệ màu bản đồ Sơn Hà Đồ (gỡ bộ lọc phá màu của Đồng Tu)';
        card.append(h2);

        const mapRow = document.createElement('div');
        mapRow.className = 'qlth-row';
        for (const opt of [
          { id: 'son_ha_original', lbl: 'Giữ màu Sơn Hà Đồ 100%' },
          { id: 'soft_dim', lbl: 'Dịu mắt 88%' },
          { id: 'night_tint', lbl: 'Đêm dịu 76%' },
        ]) {
          mapRow.append(makeNativeBtn(opt.lbl, () => { setPref({ mapMode: opt.id }); render(); }, {
            kind: prefs.mapMode === opt.id ? 'primary' : 'flat',
            extra: prefs.mapMode === opt.id ? 'is-on' : '',
          }));
        }
        card.append(mapRow);

        const note = document.createElement('div');
        note.className = 'qlth-sub';
        note.textContent = 'Mọi bảng màu tối (Dạ Sắc Mực Đêm, Huyền Ngọc Tối, Dracula) đều tự nâng độ tương phản cho màu phẩm chất đồ quý (Hoàng -> Thần -> Nghịch Thiên -> Thánh/Chí/Đạo Bảo) và giữ màu bản đồ Sơn Hà Đồ.';
        card.append(note);
        box.append(card);
      };

      const renderCompatTab = (box) => {
        // Thẻ Lớp phủ tương thích tạm thời cho Hồng Trần Tiên 7.11.17 trên Game 0.3.7e
        const httCard = document.createElement('div');
        httCard.className = 'qlth-card';
        const hh = document.createElement('div');
        hh.className = 'qlth-section-h';
        hh.textContent = `Lớp phủ tương thích tạm thời · Hồng Trần Tiên ${TARGET_HTT_VERSION}`;
        httCard.append(
          hh,
          makeToggleRow(
            `Cho phép Hồng Trần Tiên ${TARGET_HTT_VERSION} chạy trên Game ${TARGET_GAME_VERSION}`,
            'Dùng tạm trong lúc chờ tác giả Hồng Trần Tiên cập nhật. Tự động tắt khi Hồng Trần Tiên hoặc Game lên bản mới. Cần đặt Quản Lý & Tích Hợp Mod nằm trên Hồng Trần Tiên trong danh sách Mod.',
            Boolean(prefs.httCompat037e),
            async (on) => {
              setPref({ httCompat037e: on });
              try {
                const stored = await readAllStoredMods();
                const res = autoSortInstalledMods(ttApi, stored);
                if (res.changed) {
                  upState.needsReload = true;
                  upState.statusText = on
                    ? 'Đã bật lớp phủ & đưa Quản Lý Mod lên trên Hồng Trần Tiên — bấm Tải lại game để áp dụng.'
                    : 'Đã tắt lớp phủ & đưa Quản Lý Mod về dưới cùng — bấm Tải lại game để áp dụng.';
                  renderBar();
                }
              } catch {}
              ttApi.ui?.toast?.(on ? 'Đã bật lớp phủ Hồng Trần Tiên 0.3.7e — hãy tải lại game!' : 'Đã tắt lớp phủ Hồng Trần Tiên 0.3.7e — hãy tải lại game.');
              render();
            },
          ),
        );

        const stInfo = getHttCompatShimStatus();
        const stLine = document.createElement('div');
        if (stInfo.state === 'active') {
          stLine.className = 'qlth-ok-line';
          stLine.textContent = `Đang hoạt động: Hồng Trần Tiên ${TARGET_HTT_VERSION} đã nạp đầy đủ trên Game ${TARGET_GAME_VERSION}.`;
        } else if (stInfo.state === 'order_needed') {
          stLine.className = 'qlth-warn-line';
          stLine.textContent = 'Hồng Trần Tiên đang nằm trên Quản Lý & Tích Hợp Mod nên lớp phủ chưa kịp kích hoạt. Bấm nút bên dưới để tự đổi vị trí rồi tải lại game.';
        } else if (stInfo.state === 'disabled') {
          stLine.className = 'qlth-sub';
          stLine.textContent = 'Trạng thái: Đang tắt.';
        } else if (stInfo.state === 'not_needed') {
          stLine.className = 'qlth-ok-line';
          stLine.textContent = `Trạng thái: Đã tự tắt (Game ${stInfo.gameVersion || '?'} / Hồng Trần Tiên ${stInfo.httVersion || 'đã cập nhật'} — không còn cần lớp phủ).`;
        } else {
          stLine.className = 'qlth-sub';
          stLine.textContent = 'Trạng thái: Sẵn sàng hỗ trợ Hồng Trần Tiên 7.11.17 (nếu vừa bật, hãy bấm Tự sắp xếp thứ tự mod rồi tải lại game).';
        }
        httCard.append(stLine);

        if (stInfo.state === 'order_needed' || upState.needsReload) {
          const fixRow = document.createElement('div');
          fixRow.className = 'qlth-row';
          fixRow.style.marginTop = '8px';
          fixRow.append(
            makeNativeBtn('Đưa lên trên Hồng Trần Tiên & Tải lại game', async () => {
              try {
                setPref({ httCompat037e: true });
                const stored = await readAllStoredMods();
                autoSortInstalledMods(ttApi, stored);
                if (isAutoVktEnabled()) {
                  try { await exportNativeVktToLinkedDir(ttApi, { tag: 'auto' }); } catch {}
                }
                location.reload();
              } catch (e) {
                ttApi.ui?.toast?.(`Lỗi sắp xếp: ${e?.message || e}`);
              }
            }, { kind: 'primary' }),
          );
          httCard.append(fixRow);
        }
        box.append(httCard);

        // Thẻ Tiện ích & Tự động cập nhật (mô tả rõ bật/tắt kiểu Quỷ Cốc Dịch Dung)
        const qolCard = document.createElement('div');
        qolCard.className = 'qlth-card';
        const qh = document.createElement('div');
        qh.className = 'qlth-section-h';
        qh.textContent = 'Cập nhật tự động & Tiện ích thao tác';
        qolCard.append(
          qh,
          makeToggleRow(
            'Tự cập nhật khi mở game',
            'Tự tải & cài bản mới cho các mod cài từ link lúc khởi động (tự sao lưu save trước). Tắt thì chỉ kiểm tra thủ công.',
            isAutoUpdateEnabled(),
            (on) => {
              setAutoUpdateEnabled(on);
              renderBar();
              ttApi.ui?.toast?.(on ? 'Đã bật tự cập nhật mod khi mở game.' : 'Đã tắt tự cập nhật mod khi mở game.');
              render();
            },
          ),
          makeToggleRow(
            'Nhắc khi có bản mới',
            'Hiện thông báo nhẹ lúc mở game nếu có mod cài từ link đã ra bản mới (kể cả khi tắt Tự cập nhật).',
            prefs.updateReminder !== false,
            (on) => {
              setPref({ updateReminder: on });
              render();
            },
          ),
          makeToggleRow(
            'Chuột phải để lùi lại / đóng bảng',
            'Bấm chuột phải để đóng bảng/hộp thoại đang mở như phím Esc. Mặc định tắt để không trùng nếu bạn đang bật bên Quỷ Cốc Dịch Dung.',
            Boolean(prefs.rightClickBack),
            (on) => {
              setPref({ rightClickBack: on });
              render();
            },
          ),
        );
        box.append(qolCard);

        const ordCard = document.createElement('div');
        ordCard.className = 'qlth-card';
        const ohRow = document.createElement('div');
        ohRow.className = 'qlth-row-between';
        const oh = document.createElement('div');
        oh.className = 'qlth-section-h';
        oh.textContent = 'Kiểm tra & Tự sắp xếp thứ tự nạp mod (0.3.5n: nằm DƯỚI nạp sau nên thắng)';
        const ordBtns = document.createElement('div');
        ordBtns.className = 'qlth-row';

        const listBox = document.createElement('div');
        listBox.className = 'qlth-sub';
        listBox.textContent = 'Đang đọc thứ tự nạp thực tế từ game...';

        const refreshAuditBox = async () => {
          try {
            const stored = await readAllStoredMods();
            if (!listBox.isConnected) return;
            const realList = buildRealOrderedModList(ttApi, stored);
            const audit = auditModLoadOrder(realList);
            listBox.replaceChildren();
            if (audit.issues.length) {
              for (const iss of audit.issues) {
                const p = document.createElement('div');
                p.className = 'qlth-warn-line';
                p.textContent = `! ${iss}`;
                listBox.append(p);
              }
            } else {
              const ok = document.createElement('div');
              ok.className = 'qlth-ok-line';
              ok.textContent = `Đã kiểm tra ${realList.length} mod đang cài: thứ tự nạp thực tế đúng chuẩn (Chân Dung NPC > Họa Đồ Giám > QCBH, Sơn Hà Đồ > Đồng Tu, Quản Lý & Tích Hợp ở dưới cùng).`;
              listBox.append(ok);
            }

            if (audit.currentOrder.length) {
              const curHead = document.createElement('div');
              curHead.style.marginTop = '8px';
              curHead.style.fontWeight = '700';
              curHead.textContent = `Thứ tự thực tế đang lưu trong game (${audit.currentOrder.length} mod, từ trên xuống dưới):`;
              listBox.append(curHead);
              for (const item of audit.currentOrder) {
                const d = document.createElement('div');
                d.textContent = `${item.pos}. ${item.name}${item.enabled ? '' : ' (đang tắt)'}`;
                if (!item.enabled) d.style.opacity = '0.6';
                listBox.append(d);
              }
            }

            const recHead = document.createElement('div');
            recHead.style.marginTop = '8px';
            recHead.style.fontWeight = '700';
            recHead.textContent = 'Quy tắc chuẩn khi tự sắp xếp:';
            listBox.append(recHead);
            for (const line of audit.recommendedOrder) {
              const d = document.createElement('div');
              d.textContent = line;
              listBox.append(d);
            }
          } catch {}
        };

        let reloadBtn = null;
        ordBtns.append(
          makeNativeBtn('Tự sắp xếp thứ tự mod', async () => {
            try {
              const stored = await readAllStoredMods();
              const res = autoSortInstalledMods(ttApi, stored);
              ttApi.ui?.toast?.(res.msg);
              if (res.changed) {
                upState.needsReload = true;
                upState.statusText = res.msg;
                renderBar();
                if (reloadBtn) reloadBtn.hidden = false;
              }
              await refreshAuditBox();
            } catch (e) {
              ttApi.ui?.toast?.(`Lỗi sắp xếp: ${e?.message || e}`);
            }
          }, { kind: 'primary' }),
        );
        reloadBtn = makeNativeBtn('Tải lại game', async () => {
          if (isAutoVktEnabled()) {
            try { await exportNativeVktToLinkedDir(ttApi, { tag: 'auto' }); } catch {}
          }
          location.reload();
        }, { kind: 'primary' });
        reloadBtn.hidden = !upState.needsReload;
        ordBtns.append(reloadBtn);

        ohRow.append(oh, ordBtns);
        ordCard.append(ohRow, listBox);
        refreshAuditBox();

        box.append(ordCard);
      };

      const renderBadgesTab = (box) => {
        const card = document.createElement('div');
        card.className = 'qlth-card';
        const h1 = document.createElement('div');
        h1.className = 'qlth-section-h';
        h1.textContent = `Hệ thống ${BADGE_CATALOG.length} Huy hiệu Lưu quang & Kho Thành Tựu`;
        card.append(
          h1,
          makeToggleRow('Hiển thị huy hiệu lưu quang trên Nhân vật chính & thẻ NPC', 'Tự động xét 100 điều kiện thật của game (Xếp hạng bản đồ, Đệ Nhất Ma Tu/Chính Đạo, Tông Chủ, Bách Nghệ, Linh Căn, Dị Hỏa, Chiến Tích, Luân Hồi...) và hiển thị 2 danh hiệu đỉnh nhất (hoặc 2 danh hiệu bạn ghim).', prefs.enablePrestigeBadges, (on) => { setPref({ enablePrestigeBadges: on }); render(); }),
          makeToggleRow('Hiệu ứng ánh sáng chuyển động nhẹ', 'Tắt để giữ khung tĩnh, nhẹ máy hơn.', prefs.animatePrestigeBadges, (on) => { setPref({ animatePrestigeBadges: on }); render(); }),
        );

        const prevWrap = document.createElement('div');
        prevWrap.className = 'qlth-preview-box';

        const cur = computePlayerPrestige(ttApi) || buildPrestigeBadges({
          isMain: true, realmIndex: 5, realmName: 'Hóa Thần', minorName: 'Đại Viên Mãn', isDemon: true, rankPos: 1, rankTotal: 239, isSectLeader: true,
        });
        const unlockedList = Array.isArray(cur?.allUnlocked) ? cur.allUnlocked : [];
        const lockedList = getLockedBadgeCatalog(unlockedList);
        const totalCatalog = cur?.totalCatalog || BADGE_CATALOG.length;

        const topPreviewHost = document.createElement('div');
        const renderTopPreview = () => {
          topPreviewHost.replaceChildren();
          const curPins = Array.isArray(prefs.pinnedBadgeIds) ? prefs.pinnedBadgeIds : [];
          const pl = document.createElement('div');
          pl.className = 'qlth-sub';
          pl.textContent = curPins.length > 0
            ? `Đang hiển thị trên thẻ Nhân vật (đã ghim ${curPins.length}/2 huy hiệu cố định — bấm vào huy hiệu bên dưới để ghim/bỏ ghim):`
            : 'Đang hiển thị trên thẻ Nhân vật (tự động chọn Top 2 — bấm vào bất kỳ huy hiệu đã đạt nào bên dưới để ghim tối đa 2 huy hiệu):';
          topPreviewHost.append(
            pl,
            renderBadgeNode(cur, {
              animated: prefs.animatePrestigeBadges,
              pinnedIds: curPins,
            }),
          );
        };

        let filterMode = 'unlocked';
        let searchQuery = '';

        const toolbar = document.createElement('div');
        toolbar.className = 'qlth-badge-toolbar';
        const filterGroup = document.createElement('div');
        filterGroup.className = 'qlth-filter-group';

        const filterDefs = [
          { id: 'unlocked', label: `Đã đạt (${unlockedList.length}/${totalCatalog})` },
          { id: 'locked', label: `Chưa đạt (${lockedList.length})` },
          { id: 'all', label: `Tất cả (${totalCatalog})` },
        ];
        const filterBtns = new Map();

        const unpinBtn = document.createElement('button');
        unpinBtn.type = 'button';
        unpinBtn.className = 'qlth-filter-btn is-unpin';
        unpinBtn.textContent = 'Bỏ ghim tất cả';
        unpinBtn.addEventListener('click', () => {
          setPref({ pinnedBadgeIds: [] });
          renderTopPreview();
          renderBadgeCatalogList();
        });

        const searchInput = document.createElement('input');
        searchInput.type = 'search';
        searchInput.className = 'qlth-badge-search';
        searchInput.placeholder = 'Tìm tên hoặc điều kiện huy hiệu...';
        searchInput.addEventListener('input', () => {
          searchQuery = searchInput.value.trim().toLowerCase();
          renderBadgeCatalogList();
        });

        const listHost = document.createElement('div');

        const togglePin = (badgeId) => {
          if (!badgeId) return;
          const curPins = Array.isArray(prefs.pinnedBadgeIds) ? [...prefs.pinnedBadgeIds] : [];
          const idx = curPins.indexOf(badgeId);
          let nextPins;
          if (idx >= 0) {
            curPins.splice(idx, 1);
            nextPins = curPins;
          } else {
            nextPins = [...curPins, badgeId].slice(-2);
          }
          setPref({ pinnedBadgeIds: nextPins });
          renderTopPreview();
          renderBadgeCatalogList();
        };

        const matchesSearch = (item) => {
          if (!searchQuery) return true;
          const hay = `${item.text || ''} ${item.reason || ''}`.toLowerCase();
          return hay.includes(searchQuery);
        };

        const renderBadgeCatalogList = () => {
          const curPins = Array.isArray(prefs.pinnedBadgeIds) ? prefs.pinnedBadgeIds : [];
          const pinSet = new Set(curPins);
          unpinBtn.style.display = curPins.length > 0 ? '' : 'none';
          filterBtns.forEach((btn, id) => btn.classList.toggle('is-active', id === filterMode));
          listHost.replaceChildren();

          const showUnlocked = filterMode === 'unlocked' || filterMode === 'all';
          const showLocked = filterMode === 'locked' || filterMode === 'all';

          let renderedAny = false;

          if (showUnlocked) {
            const matched = unlockedList.filter(matchesSearch);
            if (matched.length > 0) {
              renderedAny = true;
              if (filterMode === 'all') {
                const sub = document.createElement('div');
                sub.className = 'qlth-sub';
                sub.style.margin = '6px 0 4px';
                sub.textContent = `Đã đạt (${matched.length}) — bấm để ghim lên thẻ Nhân vật (tối đa 2):`;
                listHost.append(sub);
              }
              const grid = document.createElement('div');
              grid.className = `qlth-badge-stack${prefs.animatePrestigeBadges ? ' is-anim' : ''}`;
              matched.forEach((b, idx) => {
                const pill = createTitlePillElement(b, { index: idx });
                const isPinned = pinSet.has(b.id);
                pill.classList.add('is-clickable');
                if (isPinned) {
                  pill.classList.add('is-pinned');
                  const mark = document.createElement('span');
                  mark.className = 'qlth-pin-mark';
                  mark.textContent = '★';
                  mark.title = 'Đã ghim lên thẻ Nhân vật';
                  pill.append(mark);
                }
                const baseTip = b.reason ? `${b.reason} — ` : '';
                pill.title = `${baseTip}${isPinned ? 'Bấm để bỏ ghim' : 'Bấm để ghim lên thẻ Nhân vật (tối đa 2)'}`;
                pill.addEventListener('click', () => togglePin(b.id));
                grid.append(pill);
              });
              listHost.append(grid);
            }
          }

          if (showLocked) {
            const matched = lockedList.filter(matchesSearch);
            if (matched.length > 0) {
              renderedAny = true;
              const sub = document.createElement('div');
              sub.className = 'qlth-sub';
              sub.style.margin = '8px 0 4px';
              sub.textContent = `Chưa đạt (${matched.length}) — điều kiện mở khóa để cày:`;
              listHost.append(sub);

              const grid = document.createElement('div');
              grid.className = `qlth-locked-grid${prefs.badgeAnim ? ' is-anim' : ''}`;
              matched.forEach((b, idx) => {
                const rarity = getBadgeRarityMeta(b);
                const row = document.createElement('div');
                row.className = `qlth-locked-card is-${rarity.cls}`;
                const head = document.createElement('div');
                head.className = 'qlth-locked-card-head';
                const pill = createTitlePillElement(b, { index: idx });
                pill.classList.add('is-locked-preview');
                const rTag = document.createElement('span');
                rTag.className = `qlth-rarity-tag is-${rarity.cls}`;
                rTag.textContent = rarity.label;
                head.append(pill, rTag);
                const cond = document.createElement('div');
                cond.className = 'qlth-locked-cond';
                cond.textContent = b.reason || 'Đạt điều kiện ẩn trong quá trình tu luyện.';
                row.append(head, cond);
                grid.append(row);
              });
              listHost.append(grid);
            }
          }

          if (!renderedAny) {
            const empty = document.createElement('div');
            empty.className = 'qlth-badge-empty';
            empty.textContent = searchQuery
              ? `Không tìm thấy huy hiệu nào khớp "${searchInput.value.trim()}".`
              : (filterMode === 'unlocked' ? 'Chưa mở khóa huy hiệu nào ở kiếp này.' : 'Bạn đã mở khóa toàn bộ 100/100 huy hiệu!');
            listHost.append(empty);
          }
        };

        filterDefs.forEach((f) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'qlth-filter-btn';
          btn.textContent = f.label;
          btn.addEventListener('click', () => {
            filterMode = f.id;
            renderBadgeCatalogList();
          });
          filterBtns.set(f.id, btn);
          filterGroup.append(btn);
        });
        filterGroup.append(unpinBtn);
        toolbar.append(filterGroup, searchInput);

        renderTopPreview();
        renderBadgeCatalogList();

        prevWrap.append(topPreviewHost, toolbar, listHost);
        card.append(prevWrap);
        box.append(card);
      };

      const renderShieldTab = (box) => {
        const onElectron = isElectronDesktop();
        const vktCard = document.createElement('div');
        vktCard.className = 'qlth-card';
        const vh = document.createElement('div');
        vh.className = 'qlth-section-h';
        vh.textContent = onElectron
          ? 'Tự sao lưu ngầm trong máy & Xuất tệp lưu chuẩn game (.vkt)'
          : 'Tự động xuất tệp lưu chuẩn game (.vkt) vào thư mục /saves';
        vktCard.append(vh);

        const vktStatus = document.createElement('div');
        vktStatus.className = 'qlth-sub';
        const refreshDirStatus = async () => {
          if (onElectron) {
            vktStatus.textContent = 'Bản ứng dụng máy tính không cho tự ghi thẳng ra thư mục ngoài, nên khi bật công tắc trên, mod sẽ tự sao lưu ngầm trong máy (khôi phục ngay ở mục dưới). Khi cần cất tệp .vkt ra thư mục /saves, bấm "Tải tệp lưu chuẩn game (.vkt)" bên dưới.';
            return;
          }
          const h = await getLinkedSavesDirHandle();
          if (!vktStatus.isConnected) return;
          if (!h) {
            vktStatus.textContent = 'Chưa liên kết thư mục gốc game. Bấm nút bên dưới chọn thư mục gốc game 1 lần — mod sẽ tự tạo thư mục con /saves và tự xuất .vkt mỗi khi tải lại, đổi mod, cập nhật hoặc thoát game.';
            return;
          }
          let perm = 'prompt';
          try { perm = await h.queryPermission?.({ mode: 'readwrite' }); } catch {}
          const last = getLastAutoVktInfo();
          const lastTxt = last?.filename ? ` · Lần xuất gần nhất: ${last.filename} (${last.at})` : '';
          vktStatus.textContent = perm === 'granted'
            ? `Đang tự xuất ngầm .vkt vào .../${h.name} mỗi 5 phút & khi đột phá/sang kiếp (giữ 15 bản gần nhất)${lastTxt}`
            : `Trình duyệt vừa mở lại nên tạm khóa quyền ghi thư mục .../${h.name} — bấm "Chọn thư mục /saves (ghi ngầm)" 1 lần cho phiên này${lastTxt}`;
        };
        vktStatus.textContent = onElectron ? '' : 'Đang kiểm tra thư mục saves đã liên kết...';
        void refreshDirStatus();

        vktCard.append(
          makeToggleRow(
            onElectron
              ? 'Tự sao lưu ngầm mỗi 5 phút, khi đột phá, sang kiếp hoặc tải lại game'
              : 'Tự xuất ngầm .vkt mỗi 5 phút, khi đột phá, sang kiếp hoặc tải lại/cập nhật',
            onElectron
              ? 'Ghi ngầm vào kho sao lưu nhanh trong máy (khôi phục 1 chạm, tuyệt đối không bật hộp thoại Save As).'
              : 'Ghi thẳng vào thư mục /saves đã cấp quyền (không bật hộp thoại chọn nơi lưu).',
            isAutoVktEnabled(),
            (on) => { setAutoVktEnabled(on); render(); },
          ),
          vktStatus,
        );

        const vktBtns = document.createElement('div');
        vktBtns.className = 'qlth-row';
        if (!onElectron) {
          vktBtns.append(
            makeNativeBtn('Chọn thư mục /saves (ghi ngầm)', async () => {
              const r = await pickAutoSaveDirectory();
              ttApi.ui?.toast?.(r.msg);
              if (r.ok) {
                await flushPendingVktToLinkedDir();
                const exp = await exportNativeVktToLinkedDir(ttApi, { tag: 'auto', requestPerm: true, fallbackDownload: false });
                if (exp.ok) ttApi.ui?.toast?.(exp.msg);
              }
              await refreshDirStatus();
            }, { kind: 'primary' }),
            makeNativeBtn('Xuất .vkt vào /saves ngay', async () => {
              const r = await exportNativeVktToLinkedDir(ttApi, { tag: 'manual', requestPerm: true, fallbackDownload: false });
              if (!r.ok) {
                ttApi.ui?.toast?.('Quyền ghi /saves đã hết — hãy bấm "Chọn thư mục /saves (ghi ngầm)" 1 lần cho phiên này.');
              } else {
                ttApi.ui?.toast?.(r.msg);
              }
              await refreshDirStatus();
            }),
          );
        }
        vktBtns.append(
          makeNativeBtn('Tải tệp lưu chuẩn game (.vkt)', async () => {
            const r = await exportNativeVktToLinkedDir(ttApi, { tag: 'manual', requestPerm: false, fallbackDownload: true });
            ttApi.ui?.toast?.(r.msg);
          }, { kind: onElectron ? 'primary' : 'flat' }),
        );
        vktCard.append(vktBtns);
        box.append(vktCard);

        const bkCard = document.createElement('div');
        bkCard.className = 'qlth-card';
        const bh = document.createElement('div');
        bh.className = 'qlth-section-h';
        bh.textContent = 'Sao lưu nhanh trong trình duyệt & Đồng bộ Save';
        bkCard.append(bh);

        const btnRow = document.createElement('div');
        btnRow.className = 'qlth-row';
        btnRow.append(
          makeNativeBtn('Sao lưu nhanh vào máy', () => {
            const r = createLocalSaveBackup('Thủ công');
            ttApi.ui?.toast?.(r.msg);
            render();
          }, { kind: 'primary' }),
          makeNativeBtn('Tải bản sao lưu (.json)', () => {
            const r = downloadBackupFile();
            ttApi.ui?.toast?.(r.msg);
          }),
          makeNativeBtn('Đồng bộ Save với bản mod mới', () => {
            const r = repairCurrentSaveForUpdates(ttApi);
            ttApi.ui?.toast?.(r.msg);
          }),
        );
        bkCard.append(btnRow);

        const backups = listLocalBackups();
        if (backups.length) {
          for (let i = 0; i < backups.length; i++) {
            const b = backups[i];
            const row = document.createElement('div');
            row.className = 'qlth-backup-row';
            const lbl = document.createElement('span');
            lbl.textContent = `${b.label} (${b.keyCount} khóa)`;
            row.append(
              lbl,
              makeNativeBtn('Khôi phục', () => {
                const r = restoreLocalSaveBackup(i);
                ttApi.ui?.toast?.(r.msg);
              }),
            );
            bkCard.append(row);
          }
        } else {
          const empty = document.createElement('div');
          empty.className = 'qlth-sub';
          empty.textContent = 'Chưa có mốc sao lưu nhanh nào. Nên bấm Sao lưu trước khi cập nhật mod lớn.';
          bkCard.append(empty);
        }
        box.append(bkCard);

        const cfgCard = document.createElement('div');
        cfgCard.className = 'qlth-card';
        const ch = document.createElement('div');
        ch.className = 'qlth-section-h';
        ch.textContent = 'Xuất / Nhập toàn bộ cấu hình Mod (.json)';
        const csub = document.createElement('div');
        csub.className = 'qlth-sub';
        csub.textContent = 'Gom giao diện nền tối, công tắc mô-đun, cài đặt Gian Thương, Thiên Cơ và link cập nhật thành 1 tệp nhẹ để mang sang máy khác.';
        const cfgRow = document.createElement('div');
        cfgRow.className = 'qlth-row';
        cfgRow.append(
          makeNativeBtn('Xuất cấu hình (.json)', () => {
            const r = exportModConfigBundle();
            ttApi.ui?.toast?.(r.msg);
          }, { kind: 'primary' }),
          makeNativeBtn('Nhập cấu hình (.json)', () => {
            const inp = document.createElement('input');
            inp.type = 'file';
            inp.accept = '.json,application/json';
            inp.onchange = async () => {
              const file = inp.files?.[0];
              if (!file) return;
              const txt = await file.text();
              const r = importModConfigBundle(txt);
              ttApi.ui?.toast?.(r.msg);
              if (r.ok) render();
            };
            inp.click();
          }),
        );
        cfgCard.append(ch, csub, cfgRow);
        box.append(cfgCard);

        const errCard = document.createElement('div');
        errCard.className = 'qlth-card';
        const eh = document.createElement('div');
        eh.className = 'qlth-section-h';
        eh.textContent = `Nhật ký bắt lỗi trực tiếp (${capturedErrors.length})`;
        errCard.append(eh);
        errCard.append(makeNativeBtn('Tải nhật ký lỗi (.json)', () => {
          void downloadSessionLog().then((r) => ttApi.ui?.toast?.(r.msg));
        }, { kind: 'primary' }));
        if (!capturedErrors.length) {
          const ok = document.createElement('div');
          ok.className = 'qlth-ok-line';
          ok.textContent = 'Chưa ghi nhận lỗi nào trong phiên chơi này.';
          errCard.append(ok);
        } else {
          for (const er of capturedErrors.slice(0, 12)) {
            const item = document.createElement('div');
            item.className = 'qlth-err-item';
            item.textContent = `[${er.at}] ${er.mod} (${er.kind}): ${er.message}`;
            errCard.append(item);
          }
        }
        box.append(errCard);
      };

      render();
    }

    // 3. Thanh Cập nhật hàng loạt + Tự sắp xếp mod + Cài đặt & Backup ngay trong màn Cấu hình -> Mods!
    const upState = { busy: false, trackedCount: null, fileModCount: 0, lastCheck: null, updatedCount: 0, needsReload: false, showLinkPanel: false, statusText: '' };
    let barEl = null;

    const refreshCounts = async () => {
      try {
        const all = await readAllStoredMods();
        upState.trackedCount = all.filter((m) => m && m.source === 'url' && m.url).length;
        upState.fileModCount = all.filter((m) => m && m.source !== 'url').length;
        renderBar();
      } catch {}
    };

    const renderBar = () => {
      if (!barEl || !barEl.isConnected) return;
      const btnCheck = barEl.querySelector('.qlth-upd-check');
      const btnApply = barEl.querySelector('.qlth-upd-apply');
      const btnReload = barEl.querySelector('.qlth-upd-reload');
      const btnLink = barEl.querySelector('.qlth-upd-link');
      const sw = barEl.querySelector('.qlth-upd-sw');
      const st = barEl.querySelector('.qlth-upd-status');
      const detailBox = barEl.querySelector('.qlth-upd-details');
      const linkBox = barEl.querySelector('.qlth-upd-link-panel');
      const autoOn = isAutoUpdateEnabled();

      if (btnCheck) btnCheck.disabled = upState.busy;
      if (btnApply) {
        const n = upState.lastCheck?.outdated?.length || 0;
        btnApply.disabled = upState.busy || (upState.lastCheck !== null && n === 0);
        btnApply.className = `qlth-upd-btn qlth-upd-apply${n > 0 ? ' is-primary' : ''}`;
        btnApply.innerHTML = `${ICON_DOWNLOAD} <span>${n > 0 ? `Cập nhật tất cả (${n})` : 'Cập nhật tất cả'}</span>`;
      }
      if (btnReload) btnReload.hidden = !(upState.updatedCount > 0 || upState.needsReload);
      if (btnLink) {
        const totalManageable = (upState.fileModCount || 0) + (upState.trackedCount || 0);
        btnLink.hidden = totalManageable <= 0;
        btnLink.textContent = upState.showLinkPanel
          ? 'Ẩn gán / đổi link'
          : upState.fileModCount > 0
            ? `Gán / Đổi link (${upState.fileModCount} chưa gắn)`
            : 'Đổi link mod';
      }
      if (sw) sw.classList.toggle('on', autoOn);
      if (st) {
        st.textContent = upState.statusText || (upState.trackedCount !== null
          ? `Đang theo dõi ${upState.trackedCount} mod cài từ link${autoOn ? ' · Tự cập nhật bật' : ''}`
          : 'Quản lý cập nhật, Dark Mode, xung đột và backup save');
      }
      if (detailBox) {
        detailBox.replaceChildren();
        const chk = upState.lastCheck;
        const has = chk && (chk.outdated.length || chk.errors.length);
        detailBox.hidden = !has;
        if (has) {
          for (const it of chk.outdated) {
            const d = document.createElement('div');
            d.className = 'qlth-ok-line';
            d.textContent = `${it.record.name}: ${it.record.version || '?'} -> ${it.remoteVersion} ${formatBytes(it.downloadSize)}`;
            detailBox.append(d);
          }
          for (const er of chk.errors) {
            const d = document.createElement('div');
            d.className = 'qlth-warn-line';
            d.textContent = `${er.record.name}: ${er.message}`;
            detailBox.append(d);
          }
        }
      }
      if (linkBox) linkBox.hidden = !upState.showLinkPanel;
    };

    const runCheckAll = async () => {
      if (upState.busy) return;
      upState.busy = true;
      upState.statusText = 'Đang đọc danh sách mod cài từ link...';
      renderBar();
      try {
        const urlMods = await readUrlInstalledMods();
        upState.trackedCount = urlMods.length;
        upState.statusText = urlMods.length ? `Đang kiểm ${urlMods.length} mod cài từ link...` : 'Không có mod nào cài từ link.';
        renderBar();
        const res = await checkUrlModsForUpdates(urlMods);
        upState.lastCheck = res;
        upState.trackedCount = res.total;
        upState.statusText = res.outdated.length
          ? `Có ${res.outdated.length}/${res.total} mod có bản mới.`
          : res.errors.length
            ? `Đã kiểm ${res.total} mod (${res.errors.length} lỗi kết nối, xem chi tiết bên dưới).`
            : `Tất cả ${res.total} mod cài từ link đều đã mới nhất.`;
      } catch (e) {
        upState.statusText = `Lỗi kiểm tra: ${e?.message || e}`;
      } finally {
        upState.busy = false;
        renderBar();
      }
    };

    const runUpdateAll = async () => {
      if (upState.busy) return;
      createLocalSaveBackup('Trước khi cập nhật mod');
      upState.busy = true;
      upState.statusText = 'Đang kiểm và sao lưu save...';
      renderBar();
      try {
        const urlMods = await readUrlInstalledMods();
        const chk = upState.lastCheck?.outdated?.length ? upState.lastCheck : await checkUrlModsForUpdates(urlMods);
        upState.lastCheck = chk;
        upState.trackedCount = chk.total;
        let ok = 0;
        for (const item of chk.outdated || []) {
          upState.statusText = `Đang tải ${item.record.name} ${item.remoteVersion}...`;
          renderBar();
          await installUpdatedModRecord(item);
          ok += 1;
        }
        upState.updatedCount += ok;
        upState.lastCheck = { ...chk, outdated: [] };
        upState.statusText = ok > 0 ? `Đã cập nhật ${ok} mod (đã sao lưu save). Bấm Tải lại.` : `Tất cả ${chk.total} mod cài từ link đều đã mới nhất.`;
      } catch (e) {
        upState.statusText = `Lỗi cập nhật: ${e?.message || e}`;
      } finally {
        upState.busy = false;
        renderBar();
      }
    };

    const populateLinkPanel = async (panel) => {
      panel.replaceChildren();
      const all = await readAllStoredMods();
      const files = all.filter((m) => m && m.source !== 'url');
      const urlMods = all.filter((m) => m && m.source === 'url' && m.url);

      const buildSection = (titleText, list, isEdit) => {
        if (!list.length) return;
        const head = document.createElement('div');
        head.className = 'qlth-sub';
        head.style.fontWeight = '700';
        head.style.marginTop = panel.childElementCount ? '8px' : '2px';
        head.textContent = titleText;
        panel.append(head);
        for (const m of list) {
          const row = document.createElement('div');
          row.className = 'qlth-row';
          const nm = document.createElement('span');
          nm.style.minWidth = '160px';
          nm.textContent = `${m.name} (${m.version || '?'})`;
          const inp = document.createElement('input');
          inp.type = 'text';
          inp.placeholder = 'Dán link .zip hoặc .js mới...';
          inp.value = isEdit ? String(m.url || '') : '';
          inp.style.flex = '1';
          row.append(
            nm,
            inp,
            makeNativeBtn(isEdit ? 'Đổi link' : 'Lưu link', async () => {
              const nextUrl = inp.value.trim();
              if (!nextUrl) {
                tt.ui?.toast?.('Vui lòng dán link .zip hoặc .js hợp lệ.');
                return;
              }
              try {
                await attachUrlToInstalledMod(m.id, nextUrl);
                upState.lastCheck = null;
                upState.needsReload = true;
                upState.statusText = `Đã ${isEdit ? 'đổi' : 'gán'} link cho ${m.name}. Bấm Kiểm tất cả hoặc Tải lại.`;
                tt.ui?.toast?.(`Đã ${isEdit ? 'đổi' : 'gán'} link cập nhật cho ${m.name}.`);
                await refreshCounts();
                await populateLinkPanel(panel);
              } catch (e) {
                tt.ui?.toast?.(`Lỗi: ${e?.message || e}`);
              }
            }),
          );
          panel.append(row);
        }
      };

      buildSection('Mod chưa gắn link (gán link mới)', files, false);
      buildSection('Mod đã gắn link (đổi link mới khi link cũ lỗi / đổi host)', urlMods, true);
    };

    const runAutoSort = async () => {
      if (upState.busy) return;
      try {
        const stored = await readAllStoredMods();
        const res = autoSortInstalledMods(tt, stored);
        upState.statusText = res.msg;
        if (res.changed) upState.needsReload = true;
        renderBar();
        tt.ui?.toast?.(res.msg);
      } catch (e) {
        upState.statusText = `Lỗi tự sắp xếp: ${e?.message || e}`;
        renderBar();
      }
    };

    const injectModsBar = () => {
      const modMan = document.querySelector('.mod-man');
      if (!modMan || modMan.querySelector('.qlth-mods-bar')) return;

      const wrap = document.createElement('div');
      wrap.className = 'qlth-mods-bar';

      const row = document.createElement('div');
      row.className = 'qlth-mods-actions';

      const bCheck = document.createElement('button');
      bCheck.type = 'button';
      bCheck.className = 'qlth-upd-btn qlth-upd-check';
      bCheck.innerHTML = `${ICON_REFRESH} <span>Kiểm tất cả</span>`;
      bCheck.onclick = runCheckAll;

      const bApply = document.createElement('button');
      bApply.type = 'button';
      bApply.className = 'qlth-upd-btn qlth-upd-apply';
      bApply.innerHTML = `${ICON_DOWNLOAD} <span>Cập nhật tất cả</span>`;
      bApply.onclick = runUpdateAll;

      const bSort = document.createElement('button');
      bSort.type = 'button';
      bSort.className = 'qlth-upd-btn qlth-upd-sort';
      bSort.title = 'Tự động xếp thứ tự nạp mod chuẩn để tránh xung đột';
      bSort.innerHTML = `${ICON_SORT} <span>Tự sắp xếp</span>`;
      bSort.onclick = runAutoSort;

      const bLink = document.createElement('button');
      bLink.type = 'button';
      bLink.className = 'qlth-upd-btn qlth-upd-link';
      bLink.hidden = true;
      bLink.onclick = () => {
        upState.showLinkPanel = !upState.showLinkPanel;
        renderBar();
        if (upState.showLinkPanel) populateLinkPanel(linkPanel);
      };

      const bIntegr = document.createElement('button');
      bIntegr.type = 'button';
      bIntegr.className = 'qlth-upd-btn is-primary';
      bIntegr.innerHTML = `${ICON_SHIELD} <span>Cài đặt & Backup</span>`;
      bIntegr.onclick = () => openIntegratorModal('dark');

      const bReload = document.createElement('button');
      bReload.type = 'button';
      bReload.className = 'qlth-upd-btn is-primary qlth-upd-reload';
      bReload.textContent = 'Tải lại';
      bReload.hidden = true;
      bReload.onclick = () => location.reload();

      row.append(bCheck, bApply, bSort, bLink, bIntegr, bReload);

      const foot = document.createElement('div');
      foot.className = 'qlth-mods-foot';
      const statusEl = document.createElement('div');
      statusEl.className = 'qlth-sub qlth-upd-status';

      const swWrap = document.createElement('button');
      swWrap.type = 'button';
      swWrap.className = 'qlth-upd-sw-wrap';
      swWrap.innerHTML = '<span class="qlth-upd-sw"></span><span>Tự cập nhật</span>';
      swWrap.onclick = () => { setAutoUpdateEnabled(!isAutoUpdateEnabled()); renderBar(); };

      foot.append(statusEl, swWrap);

      const detailEl = document.createElement('div');
      detailEl.className = 'qlth-upd-details';
      detailEl.hidden = true;
      const linkPanel = document.createElement('div');
      linkPanel.className = 'qlth-upd-link-panel';
      linkPanel.hidden = true;

      wrap.append(row, foot, detailEl, linkPanel);
      const anchor = modMan.querySelector('.mod-hang-cu') || modMan.querySelector('.mod-man-dau') || modMan.firstElementChild;
      if (anchor) anchor.insertAdjacentElement('afterend', wrap);
      else modMan.prepend(wrap);
      barEl = wrap;
      refreshCounts();
    };

    // 1 MutationObserver siêu nhẹ: chỉ ghim lại CSS khi có <style>/<link> mới và bỏ qua toàn bộ thay đổi nhỏ trong Nhân vật
    let pendingPinStyles = false;
    const inspectMuts = (muts) => {
      if (_pinningStyles) return false;
      if (!Array.isArray(muts) || !muts.length) return false;
      let relevant = false;
      for (const m of muts) {
        if (m.type !== 'childList') continue;
        if (m.target instanceof Element && m.target.closest('.ui-trade, .ui-the-vat, .ui-hover-tip, .kalv-lore-tip, .tclc-tip')) continue;
        for (const nd of m.addedNodes) {
          if (nd.nodeType !== 1 || isOurStyleNode(nd)) continue;
          const tag = nd.tagName;
          if (tag === 'STYLE' || tag === 'LINK') { pendingPinStyles = true; relevant = true; continue; }
          const cl = nd.classList;
          if (cl && (cl.contains('ui-hover-tip') || cl.contains('tclc-tip') || cl.contains('htt-tip') || cl.contains('kalv-lore-tip'))) continue;
          relevant = true;
        }
        for (const nd of m.removedNodes) {
          if (nd.nodeType !== 1 || isOurStyleNode(nd)) continue;
          const cl = nd.classList;
          if (cl && (cl.contains('bnv') || cl.contains('hud-man'))) relevant = true;
        }
      }
      return relevant;
    };
    let tickTimer = null;
    const onTick = (forceScan = false) => {
      if (tickTimer !== null) return;
      tickTimer = setTimeout(() => {
        tickTimer = null;
        if (pendingPinStyles || forceScan) {
          pendingPinStyles = false;
          pinOurStylesLast(false);
        }
        if (document.querySelector('.mod-man')) injectModsBar();
        syncMainBadgesAndDom();
        if (forceScan) adjustOverlappingTopWidgets(true);
      }, 160);
    };
    const obs = new MutationObserver((muts) => {
      if (!inspectMuts(muts)) return;
      onTick(false);
    });
    obs.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', () => onTick(true));
    tt.subscribe?.(() => onTick(false));
    onTick(true);

    // Chuột phải để đóng bảng/hộp thoại như phím Esc (khi bật công tắc rightClickBack)
    if (typeof window !== 'undefined' && !window.__qlthRightClickBackBound) {
      window.__qlthRightClickBackBound = true;
      window.addEventListener('contextmenu', (ev) => {
        if (!prefs.rightClickBack) return;
        const t = ev.target;
        if (t instanceof Element && t.closest('input, textarea, select, [contenteditable="true"]')) return;
        const hasOverlay = Boolean(document.querySelector('.ui-filter-pop, .ui-modal-backdrop, .ui-modal, .kmsl-backdrop'));
        if (!hasOverlay) return;
        ev.preventDefault();
        const esc = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true, cancelable: true });
        window.dispatchEvent(esc);
        document.dispatchEvent(esc);
      }, true);
    }

    // Vá lỗi game gốc: khi đang mở thẻ xem vật phẩm (.bnv-the-noi) mà chuyển tab trong bảng Nhân vật,
    // phần tử neo bị gỡ khỏi DOM khiến thẻ nhảy lên góc (0, 0) -> tự gọi nút đóng của React để đóng gọn
    if (typeof window !== 'undefined' && !window.__qlthAutoCloseItemPopoverBound) {
      window.__qlthAutoCloseItemPopoverBound = true;
      document.addEventListener('click', (ev) => {
        const t = ev.target;
        if (!(t instanceof Element)) return;
        if (t.closest('.bnv-the-noi')) return;
        const tabBtn = t.closest('[role="tab"], .bnv-tabs button, .ui-tabs button, .bnv-nav button, .bnv-tab');
        if (!tabBtn) return;
        const closeBtn = document.querySelector('.bnv-the-noi .bnv-the-noi-dong');
        if (closeBtn instanceof HTMLElement) {
          try { closeBtn.click(); } catch {}
        }
      }, true);
    }

    // Tự động kiểm tra / cập nhật chạy ngầm 1 lần mỗi phiên
    if ((isAutoUpdateEnabled() || prefs.updateReminder !== false) && typeof sessionStorage !== 'undefined') {
      const sk = getSessionAutoKey();
      if (!sessionStorage.getItem(sk)) {
        sessionStorage.setItem(sk, '1');
        setTimeout(async () => {
          try {
            const urlMods = await readUrlInstalledMods();
            if (!urlMods.length) return;
            const chk = await checkUrlModsForUpdates(urlMods);
            if (!chk.outdated.length) return;
            if (isAutoUpdateEnabled()) {
              createLocalSaveBackup('Tự động trước khi cập nhật');
              let cnt = 0;
              for (const it of chk.outdated) {
                try { await installUpdatedModRecord(it); cnt += 1; } catch {}
              }
              if (cnt > 0) {
                tt.ui?.toast?.(`Đã tự cập nhật ${cnt} mod — tải lại game để áp dụng.`);
              } else if (prefs.updateReminder !== false) {
                const names = chk.outdated.map((x) => x.name || x.id).slice(0, 3).join(', ');
                tt.ui?.toast?.(`Có ${chk.outdated.length} mod có bản mới (${names}) — mở mục Mod để cập nhật.`);
              }
            } else if (prefs.updateReminder !== false) {
              const names = chk.outdated.map((x) => x.name || x.id).slice(0, 3).join(', ');
              tt.ui?.toast?.(`Có ${chk.outdated.length} mod có bản mới (${names}) — mở mục Mod để cập nhật.`);
            }
          } catch {}
        }, 3500);
      }
    }
  },
});
