
const __subModQueue = [];
// Kinh Mạch Sách Lược v1.4.3 — native kinh lộ theo pháp khí, strict realm, cache mod-aware, compact UI
import {
  MAIN_GOALS,
  SEARCH_DEPTHS,
  PATH_OPTIONS,
  FAMILIAR_SPLASH_OPTIONS,
  TAG_GROUPS_BY_GOAL,
  getTagGroupsForGoal,
  getAllChipsForGoal,
  getChipLabel,
  getMinRealmOptions,
  countPoolByTags,
  countSplashUnlockers,
} from './lib/build_catalog.js';
import {
  MOD_ID,
  GOALS,
  evaluateLayout,
  startOptimizationSearch,
  applyLayoutSafe,
  getSeedLoadouts,
  saveSeedLoadouts,
} from './lib/solver.js';
import {
  WHEN_OPTIONS,
  RECALL_OPTIONS,
  HEAL_BELOW_OPTIONS,
  SPIRIT_BELOW_OPTIONS,
  SHIELD_BELOW_OPTIONS,
  GRADE_CAP_OPTIONS,
  TRIGGER_OPTIONS,
  ATTACK_TALISMAN_OPTIONS,
  readCombatAutoConfig,
  writeCombatAutoConfig,
  getPlayerCombatSkills,
  suggestSkillPriority,
  snapshotAutoForLoadout,
  restoreAutoFromLoadout,
  summarizeCombatAuto,
} from './lib/combat_auto.js';

__subModQueue.push({
  id: MOD_ID,
  ready(tt, mod) {
    gridContextRunGetter = () => tt.state?.()?.run;
    gridContextToast = (msg) => tt.ui.toast(msg);
    syncGridLockClasses();
    let activeModal = null;
    const openModal = (defaultTab = 'goi_y') => {
      try { activeModal?.close?.(); } catch {}
      document.documentElement.classList.add('kmsl-modal-open');
      const h = mod.ui.kit.modal({
        title: 'Kinh Mạch Sách Lược',
        size: 'lg',
        closeOnBackdrop: true,
        mount(el) {
          return mountUi(el, tt, { defaultTab });
        },
      });
      activeModal = h;
      h?.closed?.then?.(() => {
        if (activeModal === h) {
          activeModal = null;
          document.documentElement.classList.remove('kmsl-modal-open');
        }
      });
    };

    mod.ui.addPanel({
      id: 'sach_luoc_panel',
      title: 'Gợi ý, Bộ trận & Tự chiến',
      mount(el) {
        return mountUi(el, tt);
      },
    });
    if (typeof window !== 'undefined') {
      window.__tddtOpenKinhMach = (defaultTab = 'goi_y') => openModal(defaultTab);
    }

    if (typeof document !== 'undefined' && document.body) {
      const inject = () => {
        syncGridLockClasses();
        const anchor = document.querySelector('.km-hien-thi-nut, .km-dan-nut');
        const bar = anchor?.parentElement;
        if (!bar) return;
        const helpBtn = bar.querySelector('.ui-help-nut');

        const mkBtn = (text, tab, tip) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn-act btn-flat btn-xs km-dan-nut kmsl-km-btn';
          b.textContent = text;
          b.title = tip;
          b.onclick = (ev) => {
            ev.stopPropagation();
            openModal(tab);
          };
          return b;
        };

        if (!bar.querySelector('.kmsl-km-btn')) {
          const b1 = mkBtn('Gợi ý', 'goi_y', 'Tối ưu và so sánh cách xếp kinh mạch theo mục tiêu, hệ, phái và ngự linh');
          const b2 = mkBtn('Bộ trận', 'bo_tran', 'Lưu và đổi nhanh bộ kinh mạch kèm cài đặt tự chiến');
          const b3 = mkBtn('Tự chiến', 'tu_chien', 'Cài đặt tự chiến đấu và thứ tự ưu tiên chiêu theo lưới kinh mạch');
          if (helpBtn) {
            bar.insertBefore(b1, helpBtn);
            bar.insertBefore(b2, helpBtn);
            bar.insertBefore(b3, helpBtn);
          } else {
            bar.append(b1, b2, b3);
          }
        }
        if (!bar.querySelector('.kmsl-clear-lock-btn')) {
          const clear = document.createElement('button');
          clear.type = 'button';
          clear.className = 'btn-act btn-flat btn-xs km-dan-nut kmsl-clear-lock-btn';
          clear.textContent = 'Clear khóa';
          clear.title = 'Xóa toàn bộ khóa layout KMSL trên lưới hiện tại';
          clear.onclick = (ev) => {
            ev.stopPropagation();
            for (const stop of gridContextStopSearches) stop();
            savedLockModes.clear();
            syncGridLockClasses();
            for (const render of gridContextRenders) render();
          };
          if (helpBtn) bar.insertBefore(clear, helpBtn);
          else bar.append(clear);
        }
      };

      if (typeof window !== 'undefined' && window.__tddtBus) {
        window.__tddtBus.onDom('kmsl:kmBtns', inject, { pauseOnModal: true });
      } else {
        let queued = false;
        const obs = new MutationObserver((mutations) => {
          const relevant = mutations.some((mutation) => {
            const nodes = [...mutation.addedNodes, ...mutation.removedNodes];
            return nodes.some((node) => {
              if (!(node instanceof Element)) return true;
              return !node.matches('.kmsl-grid-lock-badge') &&
                !node.closest('.kmsl-grid-lock-badge');
            });
          });
          if (!relevant) return;
          if (queued) return;
          queued = true;
          requestAnimationFrame(() => { queued = false; inject(); });
        });
        obs.observe(document.body, { childList: true, subtree: true });
        inject();
      }
    }
  },
});

const KEY_KMSL_PREFS = `mod:${MOD_ID}:ui_prefs`;
function loadKmslPrefs() {
  const defaults = {
    goal: 'cong',
    tagsByGoal: { cong: [], thu: [], tu_luyen: [], can_bang: [] },
    splashSlots: [],
    allowChinh: true,
    allowTa: true,
    minRealm: -1,
    realmPolicy: 'prefer',
    balanceSpirit: true,
    depth: 'deep',
    saveAutoWithLoadout: true,
    applyAutoWithLoadout: true,
  };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY_KMSL_PREFS) || 'null');
    if (raw && typeof raw === 'object') {
      const validGoal = MAIN_GOALS.some((g) => g.value === raw.goal) ? raw.goal : defaults.goal;
      const validDepth = SEARCH_DEPTHS.some((d) => d.value === raw.depth) ? raw.depth : defaults.depth;
      const tagsByGoal = { ...defaults.tagsByGoal };
      if (raw.tagsByGoal && typeof raw.tagsByGoal === 'object') {
        for (const g of MAIN_GOALS) {
          if (Array.isArray(raw.tagsByGoal[g.value])) {
            tagsByGoal[g.value] = [...new Set(raw.tagsByGoal[g.value].filter((x) => typeof x === 'string'))];
          }
        }
      }
      const validSplash = new Set(FAMILIAR_SPLASH_OPTIONS.map((x) => x.kind));
      const splashSlots = Array.isArray(raw.splashSlots)
        ? [...new Set(raw.splashSlots.filter((k) => validSplash.has(k)))]
        : [];
      return {
        goal: validGoal,
        tagsByGoal,
        splashSlots,
        allowChinh: raw.allowChinh !== false,
        allowTa: raw.allowTa !== false,
        minRealm: Number.isFinite(Number(raw.minRealm)) ? Number(raw.minRealm) : -1,
        realmPolicy: raw.realmPolicy === 'strict' ? 'strict' : 'prefer',
        balanceSpirit: raw.balanceSpirit !== false,
        depth: validDepth,
        saveAutoWithLoadout: raw.saveAutoWithLoadout !== false,
        applyAutoWithLoadout: raw.applyAutoWithLoadout !== false,
      };
    }
  } catch {}
  return defaults;
}
const savedPrefs = loadKmslPrefs();
function persistKmslPrefs() {
  try { localStorage.setItem(KEY_KMSL_PREFS, JSON.stringify(savedPrefs)); } catch {}
}

let savedLockSeed = null;
const savedLockModes = new Map();
const gridContextNvGetters = new Set();
const gridContextStopSearches = new Set();
const gridContextRenders = new Set();
const gridContextToasts = new Set();
let gridContextRunGetter = null;
let gridContextToast = null;

function syncGridLockClasses() {
  if (typeof document === 'undefined') return;
  for (const badge of document.querySelectorAll('.kmsl-grid-lock-badge')) badge.remove();
  const cellsByIndex = new Map();
  for (const cell of document.querySelectorAll('[data-manh]')) {
    const idx = Number(cell.dataset.manh);
    if (!Number.isInteger(idx) || idx < 0) continue;
    const list = cellsByIndex.get(idx);
    if (list) list.push(cell);
    else cellsByIndex.set(idx, [cell]);
  }
  for (const [idx, mode] of savedLockModes.entries()) {
    const cells = cellsByIndex.get(idx);
    if (!cells.length) continue;
    let cell = cells[0];
    let top = Infinity;
    let left = Infinity;
    for (const candidate of cells) {
      const rect = candidate.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      if (rect.top < top - 0.5 || (Math.abs(rect.top - top) <= 0.5 && rect.left < left)) {
        cell = candidate;
        top = rect.top;
        left = rect.left;
      }
    }
    const badge = document.createElement('span');
    badge.className = `kmsl-grid-lock-badge ${mode === 1 ? 'is-item' : mode === 2 ? 'is-position' : 'is-exact'}`;
    badge.textContent = 'L';
    badge.title = mode === 1
      ? 'KMSL: khóa món, cho phép đổi vị trí/xoay'
      : mode === 2
        ? 'KMSL: khóa món + vị trí, cho phép đổi xoay'
        : 'KMSL: khóa hết = món + vị trí + xoay';
    cell.style.position = 'relative';
    cell.append(badge);
  }
}

if (typeof document !== 'undefined') {
  const style = document.createElement('style');
  style.id = 'kmsl-grid-lock-style';
  style.textContent = `
.kmsl-grid-lock-badge {
  position:absolute!important;
  z-index:2147483647!important;
  width:10px!important;
  height:10px!important;
  padding:0!important;
  display:flex!important;
  align-items:center!important;
  justify-content:center!important;
  border:1px solid rgba(255,255,255,.95)!important;
  border-radius:50%!important;
  box-shadow:0 0 0 0.5px rgba(255,255,255,.85), 0 0 1px rgba(0,0,0,.7)!important;
  color:#fff!important;
  font-size:7px!important;
  font-weight:900!important;
  line-height:1!important;
  text-shadow:0 0 1px #000!important;
  pointer-events:none!important;
  top:3px!important;
  left:3px!important;
}
.kmsl-grid-lock-badge.is-item { background:#187a3a!important; }
.kmsl-grid-lock-badge.is-position { background:#b51f1f!important; }
.kmsl-grid-lock-badge.is-exact { background:#7028a8!important; }
`;
  document.head.append(style);
}

if (typeof document !== 'undefined') {
  let lastGridRightClick = null;
  const handleGridRightClick = (ev) => {
    if (ev.type === 'pointerdown' && ev.button !== 2) return;
    const target = ev.target;
    const pieceEl = target instanceof Element ? target.closest('[data-manh]') : null;
    if (!pieceEl) return;
    const idx = Number(pieceEl.dataset.manh);
    if (!Number.isInteger(idx) || idx < 0) return;
    const now = performance.now();
    if (ev.type === 'contextmenu' && lastGridRightClick &&
      lastGridRightClick.idx === idx && now - lastGridRightClick.time < 500) return;
    lastGridRightClick = { idx, time: now };
    const run = gridContextRunGetter?.();
    const getNv = [...gridContextNvGetters].at(-1);
    const nv = run?.nhanVat || getNv?.();
    const curSeed = run?.seed ?? null;
    if (curSeed !== savedLockSeed) {
      savedLockSeed = curSeed;
      savedLockModes.clear();
      syncGridLockClasses();
    }
    const m = nv?.kinhMach?.manh?.[idx];
    if (!m?.item) return;

    ev.preventDefault();
    ev.stopPropagation();
    const mode = savedLockModes.get(idx) || 0;
    const next = ev.shiftKey ? 0 : mode >= 3 ? 0 : mode + 1;
    if (next) savedLockModes.set(idx, next);
    else savedLockModes.delete(idx);
    syncGridLockClasses();
    for (const stop of gridContextStopSearches) stop();
    for (const render of gridContextRenders) render();
  };
  document.addEventListener('pointerdown', handleGridRightClick, true);
  document.addEventListener('contextmenu', handleGridRightClick, true);
}

function fmtNum(n) {
  return Math.round(Number(n) || 0).toLocaleString('vi-VN');
}

function makeSectionHeading(text) {
  const h = document.createElement('div');
  h.className = 'kmsl-section-h';
  h.textContent = text;
  return h;
}

function makeNativeCheck(label, checked, onChange, title = '') {
  const wrap = document.createElement('label');
  wrap.className = 'kmsl-check';
  if (title) wrap.title = title;
  const inp = document.createElement('input');
  inp.type = 'checkbox';
  inp.checked = !!checked;
  inp.onchange = () => onChange(inp.checked);
  const txt = document.createElement('span');
  txt.textContent = label;
  wrap.append(inp, txt);
  return wrap;
}

function makeNativeSelect(options, value, onChange, cls = 'kmsl-select') {
  const sel = document.createElement('select');
  sel.className = cls;
  for (const opt of options) {
    const o = document.createElement('option');
    o.value = String(opt.value);
    o.textContent = opt.label;
    if (String(opt.value) === String(value)) o.selected = true;
    sel.append(o);
  }
  sel.onchange = () => onChange(sel.value);
  return sel;
}

function makeNativeBtn(text, onClick, { kind = 'flat', disabled = false, title = '', extraCls = '' } = {}) {
  const b = document.createElement('button');
  b.type = 'button';
  const kindCls = kind === 'primary' ? 'btn-primary nut-chinh' : `btn-${kind}`;
  b.className = `btn-act ${kindCls} btn-xs${extraCls ? ` ${extraCls}` : ''}`;
  b.textContent = text;
  b.disabled = !!disabled;
  if (title) b.title = title;
  b.onclick = (ev) => {
    ev.stopPropagation();
    if (!b.disabled) onClick?.(ev);
  };
  return b;
}

function mountUi(el, tt, opts = {}) {
  const kit = tt.ui.kit;
  const root = document.createElement('div');
  root.className = 'kmsl-root';
  el.append(root);

  let activeTab = opts.defaultTab || 'goi_y';
  const curSeed = tt.state?.()?.run?.seed || null;
  if (curSeed !== savedLockSeed) {
    savedLockSeed = curSeed;
    savedLockModes.clear();
    syncGridLockClasses();
  }
  const lockModes = savedLockModes;
  const getNv = () => tt.state?.()?.run?.nhanVat;
  const toast = (msg) => tt.ui.toast(msg);
  gridContextNvGetters.add(getNv);
  gridContextToasts.add(toast);
  gridContextRunGetter = () => tt.state?.()?.run;
  gridContextToast = (msg) => tt.ui.toast(msg);
  syncGridLockClasses();

  let lastResult = null;
  let activeSearch = null;
  let liveProgress = null;
  let liveDom = null;
  let showPillAdv = false;
  let showTalismanAdv = false;

  const stopRunningSearch = () => {
    if (activeSearch) {
      try { activeSearch.cancel(); } catch {}
      activeSearch = null;
    }
    liveProgress = null;
    liveDom = null;
  };

  const getCurrentConfig = (nv) => {
    const goal = savedPrefs.goal;
    const validIds = new Set(getAllChipsForGoal(goal).map((c) => c.id));
    const tags = (savedPrefs.tagsByGoal[goal] || []).filter((id) => validIds.has(id));
    const curRealm = Math.max(0, Number(nv?.canhGioi) || 0);
    const minRealm = savedPrefs.minRealm > curRealm ? -1 : savedPrefs.minRealm;
    return {
      goal,
      tags,
      splashSlots: [...(savedPrefs.splashSlots || [])],
      allowChinh: savedPrefs.allowChinh,
      allowTa: savedPrefs.allowTa,
      minRealm,
      realmPolicy: savedPrefs.realmPolicy,
      balanceSpirit: savedPrefs.balanceSpirit !== false,
      depth: savedPrefs.depth,
    };
  };

  let lastLivePaintAt = 0;
  const updateLiveDom = () => {
    if (!liveDom || !liveProgress) return;
    const now = performance.now();
    if (now - lastLivePaintAt < 50) return;
    lastLivePaintAt = now;
    const isUnlimited = !Number.isFinite(liveProgress.targetEvals);
    const pct = isUnlimited
      ? 18 + ((liveProgress.evalCount % 3000) / 3000) * 82
      : Math.min(99, Math.max(4, Math.round((liveProgress.evalCount / Math.max(1, liveProgress.targetEvals)) * 100)));
    liveDom.countEl.textContent = fmtNum(liveProgress.evalCount);
    liveDom.phaseEl.textContent = `${liveProgress.phaseLabel} · ${(liveProgress.elapsedMs / 1000).toFixed(1)} giây`;
    const gain = Math.round((liveProgress.bestScore - liveProgress.beforeScore) * 10) / 10;
    liveDom.scoreEl.textContent = gain > 0
      ? `Điểm tốt nhất: ${fmtNum(liveProgress.bestScore)} (+${fmtNum(gain)})`
      : `Điểm tốt nhất: ${fmtNum(liveProgress.bestScore)}`;
    liveDom.fillEl.style.transform = `scaleX(${pct / 100})`;
  };

  const captureScrolls = () => {
    const saved = [];
    let cur = root;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (cur.scrollTop > 0 || cur.scrollHeight > cur.clientHeight + 2) {
        saved.push([cur, cur.scrollTop]);
      }
      cur = cur.parentElement;
    }
    return saved;
  };

  const restoreScrolls = (saved) => {
    for (const [node, top] of saved) {
      if (node.scrollTop !== top) node.scrollTop = top;
    }
  };

  const tabHosts = { goi_y: null, bo_tran: null, tu_chien: null };
  let tabsMounted = false;
  let lastHadRun = null;

  // Bộ đệm chỉ số & đếm túi để mỗi cú bấm nút chỉ mất < 1ms (không chạy lại tinhKinhMach/taoBenTa trên từng click!)
  let cachedCurMetKey = '';
  let cachedCurMet = null;
  let cachedPoolRootKey = '';
  const poolCountsCache = new Map();
  let cachedSplashKey = '';
  let cachedSplashCounts = null;

  const findScrollParent = () => {
    let cur = root;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (cur.scrollTop > 0 || cur.scrollHeight > cur.clientHeight + 2) return cur;
      cur = cur.parentElement;
    }
    return null;
  };

  const renderActiveTabInPlace = (anchorSelector = '') => {
    const host = tabHosts[activeTab];
    if (!host || !host.isConnected) return false;
    const scrolls = captureScrolls();
    const scroller = findScrollParent();
    const prevAnchorEl = anchorSelector ? host.querySelector(anchorSelector) : null;
    const prevAnchorTop = prevAnchorEl ? prevAnchorEl.getBoundingClientRect().top : null;
    const prevH = host.offsetHeight;
    if (prevH > 0) host.style.minHeight = `${prevH}px`;
    liveDom = null;
    host.replaceChildren();
    if (activeTab === 'goi_y') renderCompareTab(host);
    else if (activeTab === 'bo_tran') renderLoadoutTab(host);
    else if (activeTab === 'tu_chien') renderAutoCombatTab(host);
    host.style.minHeight = '';

    restoreScrolls(scrolls);
    if (scroller && prevAnchorTop !== null && anchorSelector) {
      const nextEl = host.querySelector(anchorSelector);
      if (nextEl) {
        const delta = nextEl.getBoundingClientRect().top - prevAnchorTop;
        if (Math.abs(delta) > 0.5) scroller.scrollTop += delta;
      }
    }
    return true;
  };

  const render = (anchorSelector = '') => {
    const run = tt.state?.()?.run;
    const hasRun = Boolean(run?.nhanVat);
    if (!hasRun) {
      tabsMounted = false;
      lastHadRun = false;
      liveDom = null;
      root.replaceChildren(
        kit.empty({ text: 'Hãy vào một kiếp để tối ưu kinh mạch, lưu bộ trận và chỉnh tự chiến đấu.' }),
      );
      return;
    }

    if (tabsMounted && lastHadRun && renderActiveTabInPlace(anchorSelector)) {
      return;
    }

    const scrolls = captureScrolls();
    liveDom = null;
    tabsMounted = true;
    lastHadRun = true;
    tabHosts.goi_y = null;
    tabHosts.bo_tran = null;
    tabHosts.tu_chien = null;
    root.replaceChildren();

    const mountTabHost = (id, b) => {
      const host = document.createElement('div');
      host.className = 'kmsl-tab-host';
      tabHosts[id] = host;
      b.append(host);
      if (id === 'goi_y') renderCompareTab(host);
      else if (id === 'bo_tran') renderLoadoutTab(host);
      else if (id === 'tu_chien') renderAutoCombatTab(host);
    };
    gridContextRenders.add(render);
    gridContextStopSearches.add(stopRunningSearch);

    root.append(
      kit.tabs({
        value: activeTab,
        variant: 'underline',
        onChange: (id) => {
          if (id !== 'goi_y' && activeSearch) stopRunningSearch();
          activeTab = id;
        },
        tabs: [
          { id: 'goi_y', title: 'Gợi ý', mount: (b) => mountTabHost('goi_y', b) },
          { id: 'bo_tran', title: 'Bộ trận', mount: (b) => mountTabHost('bo_tran', b) },
          { id: 'tu_chien', title: 'Tự chiến', mount: (b) => mountTabHost('tu_chien', b) },
        ],
      }),
    );
    restoreScrolls(scrolls);
  };

  // =========================================================================
  // TAB 1: TỐI ƯU TỔ HỢP & SO SÁNH HƠN–THUA (NÚT BẤM 1 CHẠM + ĐẾM PHÉP TÍNH)
  // =========================================================================
  function renderCompareTab(box) {
    const wrap = document.createElement('div');
    wrap.className = 'kmsl-root';
    box.append(wrap);

    const run = tt.state?.()?.run;
    const nv = run?.nhanVat;
    if (!nv) return;

    const cfg = getCurrentConfig(nv);
    const curManh = nv.kinhMach?.manh || [];
    const manhKey = curManh.map((m) => `${m.item}@${m.x},${m.y},${m.xoay || 0}`).join(';');
    // Native tinhKinhMach phụ thuộc cả trạng thái ô thông/tắc, huyệt và số lượng từng vật phẩm.
    // Chỉ đếm số key túi như trước làm cache stale khi thay số lượng/đổi trạng thái ô.
    const bagKey = Object.entries(nv.tuiDo || {}).sort(([a], [b]) => a.localeCompare(b)).map(([id, count]) => `${id}:${count}`).join('|');
    const meridianStateKey = JSON.stringify([
      nv.kinhMach?.trangThai, nv.kinhMach?.huyetThem, nv.kinhMach?.cho,
      nv.kinhMach?.mastery, nv.kinhMach?.wornYears,
    ]);
    // Native fit/route and mod hooks also read constitution, natal, grade/mastery and character traits.
    const characterStateKey = JSON.stringify([
      nv.theChat, nv.linhCan, nv.phamChat, nv.natal, nv.natalRunes, nv.dacTinh, nv.tuChat,
    ]);
    const metKey = `${run.seed}|${manhKey}|${meridianStateKey}|${bagKey}|${nv.canhGioi || 0}|${nv.tieuCanhGioi || 0}|${characterStateKey}`;
    if (metKey !== cachedCurMetKey) {
      cachedCurMetKey = metKey;
      cachedCurMet = evaluateLayout(tt, nv, curManh);
    }
    const curMet = cachedCurMet;

    // --- KHỐI 1: LƯỚI HIỆN TẠI & KHÓA MẢNH ---
    const curCard = document.createElement('div');
    curCard.className = 'kmsl-card';
    const curHead = document.createElement('div');
    curHead.className = 'kmsl-row-between';
    curHead.append(makeSectionHeading('Lưới hiện tại'));
    if (curMet && curMet.spiritDemand > 0) {
      const spPill = document.createElement('span');
      spPill.className = `kmsl-pill is-sp-${curMet.spiritStatus}`;
      spPill.textContent = `Linh lực: ${curMet.linhLuc}/${curMet.spiritDemand} · ${curMet.spiritLabel}`;
      curHead.append(spPill);
    }
    curCard.append(curHead);

    const metLine = document.createElement('div');
    metLine.className = 'kmsl-sub';
    metLine.textContent = curMet
      ? `Thông mạch: ${curMet.connectedCount}/${curMet.totalCount} · Pháp khí thông: ${curMet.connectedArtifactCount} · Kinh lộ TB ×${curMet.kinhLoAvg.toFixed(2)} · Nghịch: ${curMet.diemNghich} · Chiêu mạnh nhất: ${curMet.maxAtk} · Pháp lực: ${curMet.spellPower}${curMet.spellCap ? ` (trần ${curMet.spellCap})` : ''} · Tốc độ tu: +${curMet.tocDoTu}%`
      : 'Chưa đọc được số liệu kinh mạch.';
    curCard.append(metLine);
    if (curMet?.kinhLoRoutes?.length) {
      const routeDetails = document.createElement('details');
      routeDetails.className = 'kmsl-route-details';
      const routeSummary = document.createElement('summary');
      routeSummary.textContent = 'Xem kinh lộ từng pháp khí';
      const routeList = document.createElement('ul');
      for (const route of curMet.kinhLoRoutes) {
        const li = document.createElement('li');
        li.textContent = `${route.item} · ×${Number(route.factor).toFixed(2)} · ${route.path.length ? route.path.join(' → ') : 'đan điền / tuyến trực tiếp'}`;
        routeList.append(li);
      }
      routeDetails.append(routeSummary, routeList);
      curCard.append(routeDetails);
    }

    wrap.append(curCard);

    // --- KHỐI 2: TIÊU CHÍ TỐI ƯU (HOÀN TOÀN BẰNG NÚT BẤM 1 CHẠM, LƯU TRẠNG THÁI) ---
    const ctrlCard = document.createElement('div');
    ctrlCard.className = 'kmsl-card';
    ctrlCard.append(makeSectionHeading('Hướng tối ưu'));

    // Hàng 1: 4 nút mục tiêu chính (Giao chiến / Phòng thủ / Tu luyện / Cân bằng)
    const goalRow = document.createElement('div');
    goalRow.className = 'kmsl-seg-row';
    goalRow.setAttribute('role', 'group');
    goalRow.setAttribute('aria-label', 'Mục tiêu tối ưu');
    for (const g of MAIN_GOALS) {
      const isOn = cfg.goal === g.value;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `kmsl-goal-btn${isOn ? ' is-on' : ''}`;
      b.dataset.goal = g.value;
      b.textContent = g.label;
      b.title = g.hint;
      b.setAttribute('aria-pressed', String(isOn));
      b.onclick = () => {
        if (activeSearch) stopRunningSearch();
        savedPrefs.goal = g.value;
        persistKmslPrefs();
        lastResult = null;
        render(`.kmsl-goal-btn[data-goal="${g.value}"]`);
      };
      goalRow.append(b);
    }
    ctrlCard.append(goalRow);

    const goalInfo = MAIN_GOALS.find((g) => g.value === cfg.goal);
    const gh = document.createElement('div');
    gh.className = 'kmsl-sub kmsl-goal-hint';
    gh.textContent = goalInfo?.hint || '';
    ctrlCard.append(gh);

    // Hàng 2: 2 nút Đường tu (Chính đạo / Tà đạo — bật 1 hoặc cả 2) + Ngưỡng cảnh giới tối thiểu
    const filterGrid = document.createElement('div');
    filterGrid.className = 'kmsl-filter-bar';

    const pathBox = document.createElement('div');
    pathBox.className = 'kmsl-inline-group';
    pathBox.setAttribute('role', 'group');
    pathBox.setAttribute('aria-label', 'Lọc đường tu');
    const pathLbl = document.createElement('span');
    pathLbl.className = 'kmsl-group-lbl';
    pathLbl.textContent = 'Đường tu:';
    pathBox.append(pathLbl);
    for (const po of PATH_OPTIONS) {
      const isOn = po.value === 'chinh' ? cfg.allowChinh : cfg.allowTa;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `kmsl-opt-btn${isOn ? ' is-on' : ''}`;
      b.dataset.path = po.value;
      b.textContent = po.label;
      b.title = po.hint;
      b.setAttribute('aria-pressed', String(isOn));
      b.onclick = () => {
        if (activeSearch) stopRunningSearch();
        if (po.value === 'chinh') savedPrefs.allowChinh = !savedPrefs.allowChinh;
        else savedPrefs.allowTa = !savedPrefs.allowTa;
        persistKmslPrefs();
        lastResult = null;
        render(`.kmsl-opt-btn[data-path="${po.value}"]`);
      };
      pathBox.append(b);
    }
    const pathNote = document.createElement('span');
    pathNote.className = 'kmsl-tiny-note';
    pathNote.textContent = cfg.allowChinh && cfg.allowTa
      ? 'Đang cho trộn cả 2'
      : cfg.allowChinh
        ? 'Chỉ dùng Chính đạo'
        : cfg.allowTa
          ? 'Chỉ dùng Tà đạo'
          : 'Không lọc (cho trộn)';
    pathBox.append(pathNote);
    filterGrid.append(pathBox);

    const realmBox = document.createElement('div');
    realmBox.className = 'kmsl-inline-group';
    realmBox.setAttribute('role', 'group');
    realmBox.setAttribute('aria-label', 'Ngưỡng cảnh giới vật phẩm');
    const realmLbl = document.createElement('span');
    realmLbl.className = 'kmsl-group-lbl';
    realmLbl.textContent = 'Cảnh giới đồ:';
    realmBox.append(realmLbl);
    for (const ro of getMinRealmOptions(tt, nv)) {
      const isOn = cfg.minRealm === ro.value;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `kmsl-opt-btn${isOn ? ' is-on' : ''}`;
      b.dataset.minRealm = String(ro.value);
      b.textContent = ro.label;
      b.title = ro.value < 0
        ? 'Cho phép chắp vá mọi bậc đồ miễn tổng điểm cao nhất'
        : `Ưu tiên đồ từ ${ro.label}, chỉ chắp đồ thấp hơn khi thiếu mảnh nối mạch`;
      b.setAttribute('aria-pressed', String(isOn));
      b.onclick = () => {
        if (activeSearch) stopRunningSearch();
        savedPrefs.minRealm = ro.value;
        persistKmslPrefs();
        lastResult = null;
        render(`.kmsl-opt-btn[data-min-realm="${ro.value}"]`);
      };
      realmBox.append(b);
    }
    const strictRealmBtn = document.createElement('button');
    strictRealmBtn.type = 'button';
    strictRealmBtn.className = `kmsl-opt-btn${cfg.realmPolicy === 'strict' ? ' is-on' : ''}`;
    strictRealmBtn.textContent = cfg.realmPolicy === 'strict' ? 'Khóa bậc' : 'Ưu tiên mềm';
    strictRealmBtn.title = cfg.realmPolicy === 'strict'
      ? 'Loại hẳn đồ dưới ngưỡng cảnh giới; có thể bỏ qua pháp khí nghịch thiên phẩm thấp.'
      : 'Chỉ giảm nhẹ điểm đồ dưới ngưỡng. Mặc định này vẫn cho pháp khí nghịch thiên hoặc món có chỉ số tốt cạnh tranh.';
    strictRealmBtn.setAttribute('aria-pressed', String(cfg.realmPolicy === 'strict'));
    strictRealmBtn.onclick = () => {
      if (activeSearch) stopRunningSearch();
      savedPrefs.realmPolicy = cfg.realmPolicy === 'strict' ? 'prefer' : 'strict';
      persistKmslPrefs();
      lastResult = null;
      render();
    };
    realmBox.append(strictRealmBtn);
    filterGrid.append(realmBox);

    // Hàng phụ: Mở kèm 1 slot Ngự linh (chỉ gắn 1 tâm pháp lấy ô, phần lưới còn lại dồn cho build chính)
    const splashKey = `${run.seed}|${manhKey}|${bagKey}|${cfg.allowChinh ? 1 : 0}|${cfg.allowTa ? 1 : 0}`;
    if (splashKey !== cachedSplashKey) {
      cachedSplashKey = splashKey;
      cachedSplashCounts = countSplashUnlockers(tt, nv, { allowChinh: cfg.allowChinh, allowTa: cfg.allowTa });
    }
    const splashCounts = cachedSplashCounts;
    const splashSet = new Set(cfg.splashSlots);
    const splashBox = document.createElement('div');
    splashBox.className = 'kmsl-inline-group';
    splashBox.setAttribute('role', 'group');
    splashBox.setAttribute('aria-label', 'Mở thêm ô Ngự linh');
    const splashLbl = document.createElement('span');
    splashLbl.className = 'kmsl-group-lbl';
    splashLbl.textContent = 'Mở kèm 1 ô Ngự linh:';
    splashBox.append(splashLbl);
    for (const sp of FAMILIAR_SPLASH_OPTIONS) {
      const isOn = splashSet.has(sp.kind);
      const cnt = splashCounts[sp.kind] || 0;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `kmsl-opt-btn${isOn ? ' is-on' : ''}${cnt === 0 && !isOn ? ' is-empty' : ''}`;
      b.dataset.splashKind = sp.kind;
      b.textContent = `${sp.label} (${cnt})`;
      b.title = sp.hint;
      b.setAttribute('aria-pressed', String(isOn));
      b.onclick = () => {
        if (activeSearch) stopRunningSearch();
        if (isOn) savedPrefs.splashSlots = (savedPrefs.splashSlots || []).filter((k) => k !== sp.kind);
        else savedPrefs.splashSlots = [...(savedPrefs.splashSlots || []), sp.kind];
        persistKmslPrefs();
        lastResult = null;
        render(`.kmsl-opt-btn[data-splash-kind="${sp.kind}"]`);
      };
      splashBox.append(b);
    }
    filterGrid.append(splashBox);
    ctrlCard.append(filterGrid);

    // Hàng 3: Danh sách đầy đủ các thẻ ưu tiên theo nhóm (bấm chọn có đánh số thứ tự ưu tiên #1 -> #2 -> #3)
    if (splashKey !== cachedPoolRootKey) {
      cachedPoolRootKey = splashKey;
      poolCountsCache.clear();
    }
    const poolKey = `${cfg.goal}|${cfg.minRealm}`;
    let poolCounts = poolCountsCache.get(poolKey);
    if (!poolCounts) {
      poolCounts = countPoolByTags(tt, nv, {
        goal: cfg.goal,
        allowChinh: cfg.allowChinh,
        allowTa: cfg.allowTa,
        minRealm: cfg.minRealm,
      }).counts;
      poolCountsCache.set(poolKey, poolCounts);
    }
    const groups = getTagGroupsForGoal(tt, cfg.goal);
    const tagRankMap = new Map(cfg.tags.map((id, i) => [id, i + 1]));

    const tagSection = document.createElement('div');
    tagSection.className = 'kmsl-tag-section';
    const tagHead = document.createElement('div');
    tagHead.className = 'kmsl-row-between kmsl-tag-head';
    const tagHint = document.createElement('span');
    tagHint.className = 'kmsl-sub';
    tagHint.textContent = cfg.tags.length >= 2
      ? `Thứ tự ưu tiên #1 → #${cfg.tags.length} (bấm ◀/▶ đổi bậc):`
      : cfg.tags.length === 1
        ? 'Thứ tự ưu tiên #1 (chọn thêm để xếp #2):'
        : 'Chọn hướng ưu tiên (có thể chọn nhiều):';
    const clearBtn = makeNativeBtn(
      'Bỏ chọn hết',
      () => {
        if (activeSearch) stopRunningSearch();
        savedPrefs.tagsByGoal[cfg.goal] = [];
        persistKmslPrefs();
        lastResult = null;
        render('.kmsl-clear-tags-btn');
      },
      { disabled: !cfg.tags.length, extraCls: 'kmsl-clear-tags-btn' },
    );
    tagHead.append(tagHint, clearBtn);
    tagSection.append(tagHead);

    // Luôn giữ sẵn khung thanh thứ tự ưu tiên cố định chiều cao để khi chọn/bỏ thẻ không bao giờ đẩy nhảy các nút bên dưới!
    const orderBar = document.createElement('div');
    orderBar.className = `kmsl-priority-strip${cfg.tags.length ? '' : ' is-empty'}`;
    if (!cfg.tags.length) {
      const ph = document.createElement('span');
      ph.className = 'kmsl-sub';
      ph.textContent = 'Chưa chọn hướng nào (mặc định tự tính tối ưu nhất theo toàn bộ đồ đang có).';
      orderBar.append(ph);
    } else {
      cfg.tags.forEach((tagId, idx) => {
        const pill = document.createElement('span');
        pill.className = 'kmsl-pri-pill';
        const num = document.createElement('span');
        num.className = 'kmsl-pri-num';
        num.textContent = `#${idx + 1}`;
        const nm = document.createElement('span');
        nm.textContent = getChipLabel(tagId);
        pill.append(num, nm);

        const moveTag = (delta) => {
          const next = [...cfg.tags];
          const to = idx + delta;
          if (to < 0 || to >= next.length) return;
          const [m] = next.splice(idx, 1);
          next.splice(to, 0, m);
          savedPrefs.tagsByGoal[cfg.goal] = next;
          persistKmslPrefs();
          lastResult = null;
          render('.kmsl-priority-strip');
        };

        if (cfg.tags.length > 1) {
          const leftB = document.createElement('button');
          leftB.type = 'button';
          leftB.className = 'kmsl-pri-act';
          leftB.textContent = '◀';
          leftB.title = 'Tăng mức ưu tiên';
          leftB.setAttribute('aria-label', `Tăng mức ưu tiên cho ${getChipLabel(tagId)}`);
          leftB.disabled = idx === 0;
          leftB.onclick = (e) => { e.stopPropagation(); moveTag(-1); };

          const rightB = document.createElement('button');
          rightB.type = 'button';
          rightB.className = 'kmsl-pri-act';
          rightB.textContent = '▶';
          rightB.title = 'Giảm mức ưu tiên';
          rightB.setAttribute('aria-label', `Giảm mức ưu tiên cho ${getChipLabel(tagId)}`);
          rightB.disabled = idx === cfg.tags.length - 1;
          rightB.onclick = (e) => { e.stopPropagation(); moveTag(1); };
          pill.append(leftB, rightB);
        }

        const rmB = document.createElement('button');
        rmB.type = 'button';
        rmB.className = 'kmsl-pri-act';
        rmB.textContent = '×';
        rmB.title = 'Bỏ tiêu chí này';
        rmB.setAttribute('aria-label', `Bỏ tiêu chí ${getChipLabel(tagId)}`);
        rmB.onclick = (e) => {
          e.stopPropagation();
          savedPrefs.tagsByGoal[cfg.goal] = cfg.tags.filter((x) => x !== tagId);
          persistKmslPrefs();
          lastResult = null;
          render('.kmsl-priority-strip');
        };
        pill.append(rmB);
        orderBar.append(pill);
      });
    }
    tagSection.append(orderBar);

    for (const grp of groups) {
      const grpEl = document.createElement('div');
      grpEl.className = 'kmsl-tag-group';
      const gLbl = document.createElement('div');
      gLbl.className = 'kmsl-tag-group-lbl';
      gLbl.textContent = grp.title;
      const gRow = document.createElement('div');
      gRow.className = 'kmsl-tag-row';
      gRow.setAttribute('role', 'group');
      gRow.setAttribute('aria-label', grp.title);

      for (const ch of grp.chips) {
        const rankNum = tagRankMap.get(ch.id) || 0;
        const isOn = rankNum > 0;
        const cnt = poolCounts[ch.id] || 0;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `kmsl-tag-btn${isOn ? ' is-on' : ''}${cnt === 0 && !isOn ? ' is-empty' : ''}`;
        b.dataset.tagId = ch.id;
        b.setAttribute('aria-pressed', String(isOn));
        b.title = cnt > 0
          ? `${ch.label}: đang có ${cnt} món phù hợp${isOn ? ` (đang ở ưu tiên #${rankNum})` : ''}`
          : `${ch.label}: hiện chưa có món khớp trong ngưỡng lọc (nếu vẫn chọn sẽ ưu tiên nếu có, còn lại tự chắp món mạnh nhất)`;

        if (isOn) {
          const rk = document.createElement('span');
          rk.className = 'kmsl-tag-rank';
          rk.textContent = `#${rankNum}`;
          b.append(rk);
        }
        if (ch.elem) {
          const dot = document.createElement('span');
          dot.className = 'kmsl-elem-dot';
          dot.style.background = `var(--he-${ch.elem}, #8c7a62)`;
          b.append(dot);
        }
        const txt = document.createElement('span');
        txt.textContent = ch.label;
        const badge = document.createElement('span');
        badge.className = 'kmsl-tag-cnt';
        badge.textContent = String(cnt);
        b.append(txt, badge);

        b.onclick = () => {
          if (activeSearch) stopRunningSearch();
          const curList = savedPrefs.tagsByGoal[cfg.goal] || [];
          if (isOn) {
            savedPrefs.tagsByGoal[cfg.goal] = curList.filter((x) => x !== ch.id);
          } else {
            savedPrefs.tagsByGoal[cfg.goal] = [...curList, ch.id];
          }
          persistKmslPrefs();
          lastResult = null;
          render(`.kmsl-tag-btn[data-tag-id="${ch.id}"]`);
        };
        gRow.append(b);
      }

      grpEl.append(gLbl, gRow);
      tagSection.append(grpEl);
    }
    ctrlCard.append(tagSection);

    const scoreNote = document.createElement('div');
    scoreNote.className = 'kmsl-sub kmsl-score-note';
    scoreNote.textContent = 'Điểm dùng để xếp hạng build; engine game tính chỉ số, nhưng mod không mô phỏng kẻ địch cụ thể hay bảo đảm thắng.';
    ctrlCard.append(scoreNote);

    // Hàng 4: Cụm nút cố định bề rộng Cân đối LL / Dồn full công + Độ sâu + Nút chạy tối ưu (0px nhảy dòng khi bấm!)
    const runBar = document.createElement('div');
    runBar.className = 'kmsl-run-bar';

    const leftControls = document.createElement('div');
    leftControls.className = 'kmsl-row';

    const spGroup = document.createElement('div');
    spGroup.className = 'kmsl-inline-group';
    spGroup.setAttribute('role', 'group');
    spGroup.setAttribute('aria-label', 'Ưu tiên cân bằng linh lực');
    const spLbl = document.createElement('span');
    spLbl.className = 'kmsl-group-lbl';
    spLbl.textContent = 'Linh lực:';
    spGroup.append(spLbl);

    const isCultOnly = cfg.goal === 'tu_luyen';
    for (const opt of [
      { val: true, text: 'Cân đối Hồi/Dùng', tip: 'Mix Tâm pháp đảm bảo Linh lực hồi/hiệp đủ xoay chiêu' },
      { val: false, text: 'Dồn full công', tip: 'Bỏ qua phạt thiếu Linh lực để dồn sát thương tối đa' },
    ]) {
      const isOn = !isCultOnly && cfg.balanceSpirit === opt.val;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `kmsl-opt-btn kmsl-spirit-toggle${isOn ? (opt.val ? ' is-on' : ' is-burst') : ''}`;
      b.dataset.balanceSpirit = opt.val ? '1' : '0';
      b.textContent = opt.text;
      b.title = isCultOnly ? 'Chỉ áp dụng cho Giao chiến, Phòng thủ và Cân bằng' : opt.tip;
      b.setAttribute('aria-pressed', String(isOn));
      b.disabled = Boolean(activeSearch) || isCultOnly;
      b.onclick = () => {
        if (savedPrefs.balanceSpirit === opt.val) return;
        savedPrefs.balanceSpirit = opt.val;
        persistKmslPrefs();
        lastResult = null;
        render(`.kmsl-spirit-toggle[data-balance-spirit="${opt.val ? '1' : '0'}"]`);
      };
      spGroup.append(b);
    }
    leftControls.append(spGroup);

    const depthGroup = document.createElement('div');
    depthGroup.className = 'kmsl-inline-group';
    depthGroup.setAttribute('role', 'group');
    depthGroup.setAttribute('aria-label', 'Độ sâu tìm kiếm');
    const dLbl = document.createElement('span');
    dLbl.className = 'kmsl-group-lbl';
    dLbl.textContent = 'Độ sâu:';
    depthGroup.append(dLbl);
    for (const dp of SEARCH_DEPTHS) {
      const isOn = cfg.depth === dp.value;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `kmsl-opt-btn${isOn ? ' is-on' : ''}`;
      b.dataset.depth = dp.value;
      b.textContent = dp.label;
      b.title = dp.hint;
      b.setAttribute('aria-pressed', String(isOn));
      b.disabled = Boolean(activeSearch);
      b.onclick = () => {
        savedPrefs.depth = dp.value;
        persistKmslPrefs();
        render(`.kmsl-opt-btn[data-depth="${dp.value}"]`);
      };
      depthGroup.append(b);
    }
    leftControls.append(depthGroup);

    const startSearch = () => {
      stopRunningSearch();
      lastResult = null;
      const runCfg = getCurrentConfig(nv);
      const depthDef = SEARCH_DEPTHS.find((d) => d.value === runCfg.depth) || SEARCH_DEPTHS[1];
      liveProgress = {
        evalCount: 0,
        targetEvals: depthDef.maxEvals,
        phaseLabel: 'Đang chuẩn bị tập mảnh...',
        bestScore: 0,
        beforeScore: 0,
        elapsedMs: 0,
      };
      const exactLockedIndices = new Set(
        [...lockModes.entries()].filter(([, mode]) => mode === 3).map(([idx]) => idx),
      );
      activeSearch = startOptimizationSearch(tt, nv, runCfg, exactLockedIndices, {
        lockModes,
        onProgress(prog) {
          liveProgress = prog;
          updateLiveDom();
        },
        onDone(res) {
          activeSearch = null;
          liveProgress = null;
          liveDom = null;
          lastResult = res;
          if (!res) tt.ui.toast('Chưa tính được gợi ý lúc này.');
          render();
        },
      });
      render();
    };

    const runAct = makeNativeBtn(
      activeSearch ? 'Đang tối ưu...' : 'Tính tối ưu & So sánh',
      startSearch,
      { kind: 'primary', disabled: Boolean(activeSearch), extraCls: 'kmsl-run-btn' },
    );

    runBar.append(leftControls, runAct);
    ctrlCard.append(runBar);

    if (activeSearch && liveProgress) {
      const liveBox = document.createElement('div');
      liveBox.className = 'kmsl-live-run';

      const topRow = document.createElement('div');
      topRow.className = 'kmsl-row-between';

      const counterWrap = document.createElement('div');
      counterWrap.className = 'kmsl-live-counter';
      const prefix = document.createElement('span');
      prefix.textContent = 'Đang tính toán: ';
      const countEl = document.createElement('strong');
      countEl.className = 'kmsl-live-num';
      countEl.textContent = fmtNum(liveProgress.evalCount);
      const suffix = document.createElement('span');
      suffix.textContent = ' phép tính';
      counterWrap.append(prefix, countEl, suffix);

      const stopBtn = makeNativeBtn('Dừng & lấy kết quả này', () => {
        activeSearch?.stopAndFinish?.();
      });

      topRow.append(counterWrap, stopBtn);

      const track = document.createElement('div');
      track.className = 'kmsl-progress-track';
      const fillEl = document.createElement('div');
      fillEl.className = 'kmsl-progress-fill';
      track.append(fillEl);

      const metaRow = document.createElement('div');
      metaRow.className = 'kmsl-row-between kmsl-sub';
      const phaseEl = document.createElement('span');
      const scoreEl = document.createElement('span');
      metaRow.append(phaseEl, scoreEl);

      liveBox.append(topRow, track, metaRow);
      ctrlCard.append(liveBox);
      liveDom = { countEl, phaseEl, scoreEl, fillEl };
      updateLiveDom();
    }

    wrap.append(ctrlCard);

    // --- KHỐI 3: BẢNG SO SÁNH CHỈ SỐ & CHỐT SỐ PHÉP TÍNH ---
    if (lastResult && lastResult.after && lastResult.before) {
      const cmpCard = document.createElement('div');
      cmpCard.className = 'kmsl-card';

      const cmpHead = document.createElement('div');
      cmpHead.className = 'kmsl-row-between';
      cmpHead.append(makeSectionHeading('So sánh chỉ số'));

      const evalBadge = document.createElement('span');
      evalBadge.className = 'kmsl-eval-badge';
      evalBadge.textContent = `Đã chạy ${fmtNum(lastResult.evalCount)} phép tính (${(lastResult.elapsedMs / 1000).toFixed(2)} giây)`;
      cmpHead.append(evalBadge);
      cmpCard.append(cmpHead);

      const { before: b, after: a } = lastResult;

      // Hàng thẻ trạng thái nhanh (Linh lực, Bộ đồ, Combo, Khớp tiêu chí)
      const pillRow = document.createElement('div');
      pillRow.className = 'kmsl-meta-pills';
      if (a.spiritDemand > 0) {
        const sp = document.createElement('span');
        sp.className = `kmsl-pill is-sp-${a.spiritStatus}`;
        sp.textContent = `Linh lực: ${a.linhLuc}/${a.spiritDemand} · ${a.spiritLabel}`;
        pillRow.append(sp);
      }
      if (lastResult.config?.tags?.length) {
        const mt = document.createElement('span');
        mt.className = 'kmsl-pill is-match';
        mt.textContent = `Khớp tiêu chí: ${a.matchedPieceCount} mảnh (${a.coveredTagCount}/${lastResult.config.tags.length} hướng)`;
        pillRow.append(mt);
      }
      if (lastResult.config?.splashSlots?.length) {
        const sp = document.createElement('span');
        const unlocked = a.splashUnlocked || [];
        sp.className = `kmsl-pill ${unlocked.length >= lastResult.config.splashSlots.length ? 'is-sp-du' : 'is-sp-thieu'}`;
        sp.textContent = `Mở ô Ngự linh: ${unlocked.length}/${lastResult.config.splashSlots.length}`;
        pillRow.append(sp);
      }
      for (const sName of a.activeSetNames || []) {
        const sp = document.createElement('span');
        sp.className = 'kmsl-pill is-set';
        sp.textContent = `Bộ: ${sName}`;
        pillRow.append(sp);
      }
      if (a.comboNames?.length) {
        const cp = document.createElement('span');
        cp.className = 'kmsl-pill is-combo';
        cp.textContent = `Combo: ${a.comboNames.join(', ')}`;
        pillRow.append(cp);
      }
      if (pillRow.children.length) cmpCard.append(pillRow);
      if (a.kinhLoRoutes?.length) {
        const details = document.createElement('details');
        details.className = 'kmsl-route-details';
        const summary = document.createElement('summary');
        summary.textContent = 'Lộ tuyến pháp khí trong phương án mới';
        const list = document.createElement('ul');
        for (const route of a.kinhLoRoutes) {
          const li = document.createElement('li');
          li.textContent = `${route.item} · ×${Number(route.factor).toFixed(2)} · ${route.path.length ? route.path.join(' → ') : 'đan điền / tuyến trực tiếp'}`;
          list.append(li);
        }
        details.append(summary, list);
        cmpCard.append(details);
      }

      const fmtDiff = (oldV, newV, suffix = '', lowerIsBetter = false) => {
        const d = Math.round((newV - oldV) * 10) / 10;
        if (d === 0) return { cls: 'kmsl-eq', txt: '—' };
        const good = lowerIsBetter ? d < 0 : d > 0;
        return {
          cls: good ? 'kmsl-up' : 'kmsl-down',
          txt: `${d > 0 ? '+' : ''}${d}${suffix}`,
        };
      };

      const rows = [
        ['Pháp khí thông', b.connectedArtifactCount, a.connectedArtifactCount, '', false],
        ['Kinh lộ trung bình', b.kinhLoAvg, a.kinhLoAvg, '×', false],
        ['Chiêu mạnh nhất', b.maxAtk, a.maxAtk, '', false],
        ['Tổng 3 chiêu đầu', b.sumTopAtk, a.sumTopAtk, '', false],
        ['Pháp lực', b.spellPower, a.spellPower, '', false],
        ['Linh lực / hiệp', b.linhLuc, a.linhLuc, '', false],
        ['Đủ linh lực xoay chiêu', b.spiritCoverage, a.spiritCoverage, '%', false],
        ['Khí huyết tối đa', b.maxHp, a.maxHp, '', false],
        ['Hộ thể', b.hoThe, a.hoThe, '%', false],
        ['Tốc độ tu', b.tocDoTu, a.tocDoTu, '%', false],
        ['Đột phá', b.dotPha, a.dotPha, '%', false],
      ];

      if (b.khangTamMa || a.khangTamMa) rows.push(['Kháng tâm ma', b.khangTamMa, a.khangTamMa, '%', false]);
      if (b.chiSo.than_thuc || a.chiSo.than_thuc) rows.push(['Thần thức (từ lưới)', b.chiSo.than_thuc, a.chiSo.than_thuc, '', false]);
      if (b.anTuc || a.anTuc) rows.push(['Ẩn tức', b.anTuc, a.anTuc, '', false]);
      if (b.setScore || a.setScore || b.comboCount || a.comboCount) {
        rows.push(['Bộ đồ + Combo', b.setScore + b.comboCount, a.setScore + a.comboCount, '', false]);
      }
      if (lastResult.config?.tags?.length) {
        rows.push(['Mảnh khớp tiêu chí', b.matchedPieceCount, a.matchedPieceCount, '', false]);
      }
      rows.push(
        ['Huyệt vị + Tương sinh', b.acupointHits + b.generators, a.acupointHits + a.generators, '', false],
        ['Điểm nghịch', b.diemNghich, a.diemNghich, '', true],
        ['Mảnh thông mạch', b.connectedCount, a.connectedCount, '', false],
      );

      const tbl = document.createElement('table');
      tbl.className = 'kmsl-table';
      tbl.innerHTML = '<thead><tr><th>Chỉ số</th><th class="num">Đang xếp</th><th class="num">Tối ưu mới</th><th class="num">Chênh lệch</th></tr></thead>';
      const tbody = document.createElement('tbody');
      for (const [label, ov, nv2, suf, lowGood] of rows) {
        const df = fmtDiff(ov, nv2, suf, lowGood);
        const tr = document.createElement('tr');
        tr.innerHTML = `<td>${label}</td><td class="num">${ov}${suf}</td><td class="num">${nv2}${suf}</td><td class="num ${df.cls}">${df.txt}</td>`;
        tbody.append(tr);
      }
      tbl.append(tbody);
      cmpCard.append(tbl);

      const diffBox = document.createElement('div');
      diffBox.className = 'kmsl-diff-box';
      const nameOf = (id) => tt.content?.items?.get?.(id)?.ten || id;
      const lines = [];
      if (lastResult.added.length) {
        lines.push(`Đặt thêm từ túi: ${lastResult.added.map((x) => `${nameOf(x.id)}${x.count > 1 ? ` ×${x.count}` : ''}`).join(', ')}`);
      }
      if (lastResult.removed.length) {
        lines.push(`Tháo về túi: ${lastResult.removed.map((x) => `${nameOf(x.id)}${x.count > 1 ? ` ×${x.count}` : ''}`).join(', ')}`);
      }
      if (!lines.length) {
        lines.push(
          lastResult.afterScore > lastResult.beforeScore + 0.5
            ? 'Giữ nguyên danh sách món, xoay và dời lại vị trí ăn nhiều Huyệt vị / Tương sinh hơn.'
            : 'Lưới hiện tại đã là cấu hình tốt nhất trong không gian tìm kiếm này.',
        );
      }
      diffBox.textContent = lines.join(' · ');
      cmpCard.append(diffBox);

      const actRow = document.createElement('div');
      actRow.className = 'kmsl-row';
      actRow.append(
        makeNativeBtn(
          'Áp dụng',
          () => {
            const r = applyLayoutSafe(tt, lastResult.manh);
            tt.ui.toast(r.msg);
            lastResult = null;
            lockModes.clear();
            syncGridLockClasses();
            render();
          },
          { kind: 'primary' },
        ),
        makeNativeBtn('Không đổi', () => {
          lastResult = null;
          render();
        }),
      );
      cmpCard.append(actRow);
      wrap.append(cmpCard);
    }
  }

  // =========================================================================
  // TAB 2: SỔ BỘ TRẬN CÁ NHÂN (LƯU & ĐỔI NHANH KÈM CÀI ĐẶT TỰ CHIẾN)
  // =========================================================================
  function renderLoadoutTab(box) {
    const wrap = document.createElement('div');
    wrap.className = 'kmsl-root';
    box.append(wrap);

    const run = tt.state?.()?.run;
    const nv = run?.nhanVat;
    if (!nv) return;

    const saveCard = document.createElement('div');
    saveCard.className = 'kmsl-card';
    saveCard.append(makeSectionHeading('Lưu bộ hiện tại'));

    let newTitle = '';
    const saveRow = document.createElement('div');
    saveRow.className = 'kmsl-row';
    const inp = kit.input({
      placeholder: 'Tên bộ trận (vd: Kiếm Lôi, Bế quan, Luyện thú)…',
      onChange: (v) => { newTitle = v; },
    });
    inp.style.flex = '1';
    saveRow.append(
      inp,
      makeNativeBtn(
        'Lưu bộ',
        () => {
          const cur = (nv.kinhMach?.manh || []).map((m) => ({ item: m.item, x: m.x, y: m.y, xoay: m.xoay }));
          if (!cur.length) {
            tt.ui.toast('Lưới kinh mạch đang trống.');
            return;
          }
          const list = getSeedLoadouts(run.seed);
          const name = (newTitle || '').trim() || `Bộ trận #${list.length + 1}`;
          const met = evaluateLayout(tt, nv, cur);
          let combatAuto = null;
          if (savedPrefs.saveAutoWithLoadout) {
            const autoCfg = readCombatAutoConfig(tt);
            const { skills } = getPlayerCombatSkills(tt, autoCfg);
            combatAuto = snapshotAutoForLoadout(autoCfg, skills.map((s) => s.id));
          }
          list.unshift({
            name,
            pieces: cur,
            summary: met ? `${cur.length} mảnh · Chiêu ${met.maxAtk} · Tu +${met.tocDoTu}% · Nghịch ${met.diemNghich}` : `${cur.length} mảnh`,
            ...(combatAuto ? { combatAuto } : {}),
          });
          saveSeedLoadouts(run.seed, list.slice(0, 30));
          tt.ui.toast(combatAuto ? `Đã lưu bộ "${name}" kèm cài đặt Tự chiến.` : `Đã lưu bộ "${name}".`);
          render();
        },
        { kind: 'primary' },
      ),
    );
    saveCard.append(
      saveRow,
      makeNativeCheck(
        'Lưu kèm cài đặt Tự chiến và thứ tự ưu tiên chiêu hiện tại',
        savedPrefs.saveAutoWithLoadout,
        (on) => { savedPrefs.saveAutoWithLoadout = on; persistKmslPrefs(); },
      ),
    );
    wrap.append(saveCard);

    const listCard = document.createElement('div');
    listCard.className = 'kmsl-card';
    const saved = getSeedLoadouts(run.seed);
    const listHead = document.createElement('div');
    listHead.className = 'kmsl-row-between';
    listHead.append(
      makeSectionHeading(`Bộ đã lưu (${saved.length})`),
      makeNativeCheck(
        'Đổi kèm Tự chiến',
        savedPrefs.applyAutoWithLoadout,
        (on) => { savedPrefs.applyAutoWithLoadout = on; persistKmslPrefs(); },
        'Tự áp dụng cài đặt tự chiến đấu đã lưu cùng bộ trận khi bấm Dùng',
      ),
    );
    listCard.append(listHead);

    if (!saved.length) {
      const emptyNote = document.createElement('div');
      emptyNote.className = 'kmsl-sub';
      emptyNote.textContent = 'Chưa lưu bộ nào. Xếp xong lưới và thứ tự chiêu rồi bấm Lưu bộ.';
      listCard.append(emptyNote);
    } else {
      saved.forEach((ld, idx) => {
        const item = document.createElement('div');
        item.className = 'kmsl-loadout-item';

        const left = document.createElement('div');
        left.className = 'kmsl-loadout-info';
        const t = document.createElement('div');
        t.style.fontWeight = '700';
        t.textContent = ld.name;
        const sub = document.createElement('div');
        sub.className = 'kmsl-sub';
        sub.textContent = ld.summary || `${ld.pieces?.length || 0} mảnh`;
        left.append(t, sub);

        if (ld.combatAuto) {
          const autoLine = document.createElement('div');
          autoLine.className = 'kmsl-auto-tag';
          autoLine.textContent = summarizeCombatAuto(ld.combatAuto);
          left.append(autoLine);
        }

        const acts = document.createElement('div');
        acts.className = 'kmsl-row';
        acts.append(
          makeNativeBtn('Dùng', () => {
            const r = applyLayoutSafe(tt, ld.pieces || []);
            let msg = r.msg;
            if (r.ok && ld.combatAuto && savedPrefs.applyAutoWithLoadout) {
              const ar = restoreAutoFromLoadout(tt, ld.combatAuto);
              if (ar.ok) msg += ' Đã đồng bộ cài đặt Tự chiến.';
            }
            tt.ui.toast(msg);
            render();
          }),
          makeNativeBtn(
            'Xóa',
            () => {
              const cur = getSeedLoadouts(run.seed);
              cur.splice(idx, 1);
              saveSeedLoadouts(run.seed, cur);
              render();
            },
            { kind: 'danger' },
          ),
        );
        item.append(left, acts);
        listCard.append(item);
      });
    }
    wrap.append(listCard);
  }

  // =========================================================================
  // TAB 3: CÀI ĐẶT TỰ CHIẾN ĐẤU & ƯU TIÊN CHIÊU (ĐỒNG BỘ TRỰC TIẾP VỚI GAME)
  // =========================================================================
  function renderAutoCombatTab(box) {
    const wrap = document.createElement('div');
    wrap.className = 'kmsl-root';
    box.append(wrap);

    const cfg = readCombatAutoConfig(tt);
    const { skills, isDemonPath } = getPlayerCombatSkills(tt, cfg);
    const updateCfg = (patch) => {
      writeCombatAutoConfig(tt, { ...readCombatAutoConfig(tt), ...patch });
      render();
    };

    const optCard = document.createElement('div');
    optCard.className = 'kmsl-card';
    const optHead = document.createElement('div');
    optHead.className = 'kmsl-row-between';
    optHead.append(
      makeSectionHeading('Cài đặt tự chiến đấu'),
      makeNativeCheck('Bật Auto sẵn', cfg.enabled, (on) => updateCfg({ enabled: on }), 'Bật sẵn chế độ Tự chiến đấu khi bước vào trận'),
    );
    optCard.append(optHead);

    const grid = document.createElement('div');
    grid.className = 'kmsl-auto-grid';
    grid.append(
      makeNativeCheck('Tự kết lượt', cfg.autoEndTurn, (on) => updateCfg({ autoEndTurn: on }), 'Tự kết lượt sau khi dùng hết chiêu phù hợp và đánh thường'),
      makeNativeCheck('Chồng thuẫn', cfg.stackShields, (on) => updateCfg({ stackShields: on }), 'Vẫn dựng thêm thuẫn khi bị nhắm dù đang có thuẫn'),
      makeNativeCheck('Dùng Chân Nguyên Kích', cfg.useInnate, (on) => updateCfg({ useInnate: on }), 'Tắt để Auto bỏ qua chiêu bẩm sinh, hết chiêu chính thì đánh thường'),
      makeNativeCheck('Khống chế chỉ dùng khi trói được', cfg.controlOnlyWhenBinding, (on) => updateCfg({ controlOnlyWhenBinding: on }), 'Chỉ ra chiêu khống chế khi mục tiêu có thể bị trói'),
    );
    if (isDemonPath) {
      grid.append(
        makeNativeCheck('Không nạp ma niệm vượt Trần khống ma', cfg.noDemonOverCap, (on) => updateCfg({ noDemonOverCap: on })),
      );
    }
    optCard.append(grid);

    const consumables = document.createElement('div');
    consumables.className = 'kmsl-auto-stack';

    const pillRow = document.createElement('div');
    pillRow.className = 'kmsl-row-between';
    pillRow.append(
      makeNativeCheck('Dùng đan', cfg.usePills, (on) => updateCfg({ usePills: on })),
      makeNativeBtn(showPillAdv ? 'Ẩn mức đan' : 'Mức dùng đan', () => { showPillAdv = !showPillAdv; render(); }),
    );
    consumables.append(pillRow);

    if (showPillAdv) {
      const adv = document.createElement('div');
      adv.className = 'kmsl-adv-grid';
      const pr = cfg.pillRules;
      const addAdvRow = (lbl, sel) => {
        const r = document.createElement('div');
        r.className = 'kmsl-adv-row';
        const s = document.createElement('span');
        s.textContent = lbl;
        r.append(s, sel);
        adv.append(r);
      };
      addAdvRow('Hồi khí huyết khi dưới', makeNativeSelect(HEAL_BELOW_OPTIONS, pr.healBelow, (v) => updateCfg({ pillRules: { ...pr, healBelow: Number(v) } })));
      addAdvRow('Hồi linh lực khi dưới', makeNativeSelect(SPIRIT_BELOW_OPTIONS, pr.spiritBelow, (v) => updateCfg({ pillRules: { ...pr, spiritBelow: Number(v) } })));
      addAdvRow('Phẩm đan tối đa', makeNativeSelect(GRADE_CAP_OPTIONS, pr.maxGrade, (v) => updateCfg({ pillRules: { ...pr, maxGrade: Number(v) } })));
      addAdvRow('Đan bộc phát khi gặp', makeNativeSelect(TRIGGER_OPTIONS, pr.burstOn, (v) => updateCfg({ pillRules: { ...pr, burstOn: v } })));
      consumables.append(adv);
    }

    const talRow = document.createElement('div');
    talRow.className = 'kmsl-row-between';
    talRow.append(
      makeNativeCheck('Dùng phù', cfg.useTalismans, (on) => updateCfg({ useTalismans: on })),
      makeNativeBtn(showTalismanAdv ? 'Ẩn mức phù' : 'Mức dùng phù', () => { showTalismanAdv = !showTalismanAdv; render(); }),
    );
    consumables.append(talRow);

    if (showTalismanAdv) {
      const adv = document.createElement('div');
      adv.className = 'kmsl-adv-grid';
      const tr = cfg.talismanRules;
      const addAdvRow = (lbl, sel) => {
        const r = document.createElement('div');
        r.className = 'kmsl-adv-row';
        const s = document.createElement('span');
        s.textContent = lbl;
        r.append(s, sel);
        adv.append(r);
      };
      addAdvRow('Dựng thuẫn khi khí huyết dưới', makeNativeSelect(SHIELD_BELOW_OPTIONS, tr.shieldBelow, (v) => updateCfg({ talismanRules: { ...tr, shieldBelow: Number(v) } })));
      addAdvRow('Phẩm phù tối đa', makeNativeSelect(GRADE_CAP_OPTIONS, tr.maxGrade, (v) => updateCfg({ talismanRules: { ...tr, maxGrade: Number(v) } })));
      addAdvRow('Phù khống chế khi gặp', makeNativeSelect(TRIGGER_OPTIONS, tr.controlOn, (v) => updateCfg({ talismanRules: { ...tr, controlOn: v } })));
      addAdvRow('Phù công khi gặp', makeNativeSelect(ATTACK_TALISMAN_OPTIONS, tr.attackOn, (v) => updateCfg({ talismanRules: { ...tr, attackOn: v } })));
      consumables.append(adv);
    }

    const recRow = document.createElement('div');
    recRow.className = 'kmsl-row-between';
    const recLbl = document.createElement('span');
    recLbl.textContent = 'Thu ngự linh khi khí huyết dưới';
    recRow.append(
      recLbl,
      makeNativeSelect(RECALL_OPTIONS, cfg.recallFamiliarBelow, (v) => updateCfg({ recallFamiliarBelow: Number(v) })),
    );
    consumables.append(recRow);
    optCard.append(consumables);
    wrap.append(optCard);

    const priCard = document.createElement('div');
    priCard.className = 'kmsl-card';
    const priHead = document.createElement('div');
    priHead.className = 'kmsl-row-between';
    const priTitle = document.createElement('div');
    priTitle.className = 'kmsl-row';
    priTitle.append(makeSectionHeading('Ưu tiên chiêu'));
    const statusBadge = document.createElement('span');
    statusBadge.className = 'kmsl-sub';
    statusBadge.textContent = cfg.skillPriority.length ? 'Đã xếp' : 'Auto tự chọn';
    priTitle.append(statusBadge);

    const priActs = document.createElement('div');
    priActs.className = 'kmsl-row';
    const goalLabel = GOALS.find((g) => g.value === savedPrefs.goal)?.label || 'Cân bằng';
    priActs.append(
      makeNativeBtn(
        `Xếp theo ${goalLabel}`,
        () => {
          const order = suggestSkillPriority(skills, savedPrefs.goal);
          updateCfg({ skillPriority: order });
          tt.ui.toast(`Đã xếp ${order.length} chiêu theo hướng ${goalLabel}.`);
        },
        { disabled: skills.length <= 1, title: 'Tự xếp thứ tự ưu tiên chiêu theo mục tiêu đang chọn ở thẻ Gợi ý' },
      ),
      makeNativeBtn(
        'Auto tự chọn',
        () => {
          updateCfg({ skillPriority: [] });
          tt.ui.toast('Đã trả về chế độ Auto tự chọn chiêu theo hiệu quả.');
        },
        { disabled: !cfg.skillPriority.length },
      ),
    );
    priHead.append(priTitle, priActs);
    priCard.append(priHead);

    if (!skills.length) {
      const noSk = document.createElement('div');
      noSk.className = 'kmsl-sub';
      noSk.textContent = 'Chưa có chiêu thức nào trên lưới Kinh Mạch.';
      priCard.append(noSk);
    } else {
      const list = document.createElement('div');
      list.className = 'kmsl-skill-list';
      const disabledSet = new Set(cfg.disabledSkills || []);
      const curOrder = skills.map((s) => s.id);

      const moveSkill = (fromIdx, toIdx) => {
        if (toIdx < 0 || toIdx >= curOrder.length || fromIdx === toIdx) return;
        const next = [...curOrder];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        updateCfg({ skillPriority: next });
      };

      skills.forEach((sk, idx) => {
        const isDisabled = disabledSet.has(sk.id);
        const row = document.createElement('div');
        row.className = `kmsl-skill-card${isDisabled ? ' is-off' : ''}`;
        row.style.setProperty('--kmsl-elem', `var(--he-${sk.primaryElem}, #7a1f1a)`);

        const chk = document.createElement('input');
        chk.type = 'checkbox';
        chk.className = 'kmsl-skill-chk';
        chk.checked = !isDisabled;
        chk.title = isDisabled ? 'Đang tắt chiêu này trong Auto' : 'Auto được phép dùng chiêu này';
        chk.onchange = () => {
          const curDis = new Set(readCombatAutoConfig(tt).disabledSkills || []);
          if (chk.checked) curDis.delete(sk.id);
          else curDis.add(sk.id);
          updateCfg({ disabledSkills: [...curDis] });
        };

        const rank = document.createElement('span');
        rank.className = 'kmsl-skill-rank';
        rank.textContent = String(idx + 1);

        const iconBox = document.createElement('span');
        iconBox.className = 'kmsl-skill-icon';
        if (sk.glyphUrl) {
          const img = document.createElement('img');
          img.src = sk.glyphUrl;
          img.alt = '';
          img.decoding = 'async';
          if (sk.glyphFlip) img.style.transform = 'scaleX(-1)';
          iconBox.append(img);
        } else {
          iconBox.textContent = sk.dangLabel.slice(0, 1);
        }

        const info = document.createElement('div');
        info.className = 'kmsl-skill-info';
        const nm = document.createElement('div');
        nm.className = 'kmsl-skill-name';
        nm.textContent = sk.ten;
        const meta = document.createElement('div');
        meta.className = 'kmsl-skill-meta';
        const metaParts = [sk.dangLabel, sk.heLabel, `${sk.phi} LL`];
        if (sk.uy > 0) metaParts.push(`Uy ${sk.uy}`);
        if (sk.hoi > 0) metaParts.push(`Hồi ${sk.hoi}`);
        meta.textContent = metaParts.join(' · ');
        info.append(nm, meta);

        const whenSel = makeNativeSelect(
          WHEN_OPTIONS,
          cfg.skillWhen?.[sk.id] || '',
          (v) => {
            const nextWhen = { ...(readCombatAutoConfig(tt).skillWhen || {}) };
            if (v) nextWhen[sk.id] = v;
            else delete nextWhen[sk.id];
            updateCfg({ skillWhen: nextWhen });
          },
          'kmsl-select kmsl-when-sel',
        );

        const moveActs = document.createElement('div');
        moveActs.className = 'kmsl-move-btns';
        moveActs.append(
          makeNativeBtn('▲', () => moveSkill(idx, idx - 1), { disabled: idx === 0, title: 'Đưa lên trước', extraCls: 'kmsl-ord-btn' }),
          makeNativeBtn('▼', () => moveSkill(idx, idx + 1), { disabled: idx === skills.length - 1, title: 'Đưa xuống sau', extraCls: 'kmsl-ord-btn' }),
        );

        row.append(chk, rank, iconBox, info, whenSel, moveActs);
        list.append(row);
      });
      priCard.append(list);
    }

    const syncHint = document.createElement('div');
    syncHint.className = 'kmsl-sub';
    syncHint.textContent = 'Mọi thay đổi ở đây đồng bộ trực tiếp với Cài đặt tự chiến đấu trong trận và tự lưu kèm khi bạn tạo Bộ trận.';
    priCard.append(syncHint);
    wrap.append(priCard);
  }

  render();
  return () => {
    stopRunningSearch();
    gridContextNvGetters.delete(getNv);
    gridContextToasts.delete(toast);
    gridContextRenders.delete(render);
    gridContextStopSearches.delete(stopRunningSearch);
  };
}

export const subMod = __subModQueue[0] || null;
