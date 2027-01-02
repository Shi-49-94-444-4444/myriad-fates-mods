const __subModQueue = [];
﻿// Thiên Đạo Chỉnh Sửa — Điểm vào chính & Giao diện 5 thẻ chuẩn ui.kit
import {
  MOD_ID,
  MULT_STEPS,
  FUNDS_MULT_STEPS,
  runtime,
  loadScope,
  saveScope,
  loadGlobalSettings,
  saveGlobalSettings,
  resolveActiveSettings,
  applyLiveBalance,
  computeBagParts,
  getCaveStorageUsage,
  getFamiliarBagUsage,
  checkStorageLockReason,
} from './lib/settings.js';
import { installBoot } from './lib/actions.js';

const BASE_CANH_GIOI = ['Phàm Nhân', 'Luyện Khí', 'Trúc Cơ', 'Kết Đan', 'Nguyên Anh', 'Hóa Thần'];
function getRealmNames(tt) {
  if (typeof window !== 'undefined' && typeof window.__tddtGetDynamicRealms === 'function') {
    const dyn = window.__tddtGetDynamicRealms(tt);
    if (Array.isArray(dyn) && dyn.length >= 6) return dyn.map((r) => r.ten);
  }
  const list = tt?.core?.['kernel/realms']?.CANH_GIOI || tt?.core?.['core/kernel/realms']?.CANH_GIOI || tt?.core?.['character/canh_gioi']?.CANH_GIOI;
  if (Array.isArray(list) && list.length >= 6) {
    return list.map((r, i) => (typeof r?.ten === 'string' && r.ten) || BASE_CANH_GIOI[i] || `Cảnh giới ${i}`);
  }
  return BASE_CANH_GIOI;
}
function getGradeOptions(tt, allItems) {
  const gradeOrder = tt?.core?.['character/gradeOrder'];
  const gradeMod = tt?.core?.['character/grades'];
  const phamMod = gradeOrder || gradeMod || tt?.core?.['character/pham'];
  const nums = [...new Set(allItems.map((x) => Number(x.pham_cap)).filter((n) => Number.isFinite(n) && n > 0))];
  nums.sort((a, b) => {
    const rank = (n) => phamMod?.gradeRank ? phamMod.gradeRank(n) : phamMod?.gradeRankOf ? phamMod.gradeRankOf({ pham_cap: n }) : (n === 8 ? 100 : n);
    const ra = rank(a);
    const rb = rank(b);
    return ra - rb;
  });
  return nums.map((n) => {
    let ten = `Phẩm ${n}`;
    try {
      const def = phamMod?.pham?.(n) || gradeMod?.gradeAt?.(n) || phamMod?.gradeAt?.(n);
      if (def?.ten) ten = `${def.ten} (${n})`;
    } catch {}
    return { value: String(n), label: ten };
  });
}
const TIEU_CG = ['Sơ kỳ', 'Trung kỳ', 'Hậu kỳ', 'Viên mãn'];
const PHAM_DP = [
  { value: 'ha', label: 'Hạ phẩm' },
  { value: 'trung', label: 'Trung phẩm' },
  { value: 'thuong', label: 'Thượng phẩm' },
  { value: 'hoan_my', label: 'Hoàn Mỹ' },
];
const CHI_SO = [
  ['can_cot', 'Căn cốt'],
  ['than_phap', 'Thân pháp'],
  ['than_thuc', 'Thần thức'],
  ['ngo_tinh', 'Ngộ tính'],
  ['khi_van', 'Khí vận'],
  ['dao_tam', 'Đạo tâm'],
];
const NGHE_INFO = [
  ['luyen_dan', 'Luyện đan'],
  ['che_phu', 'Chế phù'],
  ['luyen_bao', 'Luyện bảo'],
  ['tran_phap', 'Trận pháp'],
];
const BAC_NGHE = [
  { value: '-1', label: 'Chưa vào nghề' },
  { value: '0', label: 'Đồ (Bậc 1)' },
  { value: '1', label: 'Sư (Bậc 2)' },
  { value: '2', label: 'Đại sư (Bậc 3)' },
  { value: '3', label: 'Tông sư (Bậc 4)' },
];
const Y_CANH_LIST = [
  ['kim', 'Kim ý'], ['moc', 'Mộc ý'], ['thuy', 'Thủy ý'], ['hoa', 'Hỏa ý'], ['tho', 'Thổ ý'],
  ['loi', 'Lôi ý'], ['bang', 'Băng ý'], ['phong', 'Phong ý'], ['am', 'Ám ý'],
  ['kiem', 'Kiếm ý'], ['the', 'Thể ý'], ['sat', 'Sát ý'], ['tu_bi', 'Từ bi ý'],
  ['dao', 'Đao ý'], ['trong', 'Trọng binh ý'], ['am_khi', 'Ám khí ý'], ['ngu', 'Ngự linh ý'],
];
const DANH_PHAN_NPC = [
  { value: 'quen_biet', label: 'Quen biết' },
  { value: 'bang_huu', label: 'Bằng hữu' },
  { value: 'tri_ky', label: 'Tri kỷ' },
  { value: 'ket_nghia', label: 'Kết nghĩa' },
  { value: 'dao_lu', label: 'Đạo lữ' },
  { value: 'su_phu', label: 'Sư phụ' },
];
const TONG_CAP = [
  { value: '0', label: 'Tạp dịch' },
  { value: '1', label: 'Ngoại môn' },
  { value: '2', label: 'Nội môn' },
  { value: '3', label: 'Chân truyền' },
  { value: '4', label: 'Trưởng lão' },
];

const ICON_SLIDERS_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<line x1="4" y1="6" x2="20" y2="6"/><circle cx="9" cy="6" r="2.2" fill="var(--nen-hud, #f4ecda)"/>' +
  '<line x1="4" y1="12" x2="20" y2="12"/><circle cx="15" cy="12" r="2.2" fill="var(--nen-hud, #f4ecda)"/>' +
  '<line x1="4" y1="18" x2="20" y2="18"/><circle cx="11" cy="18" r="2.2" fill="var(--nen-hud, #f4ecda)"/>' +
  '</svg>';

function mountTopHudNavButton({ id, order, label, tip, iconSvg, isPrimary = false, onClick }) {
  if (typeof document === 'undefined' || !document.body) return;

  const findMainTopBar = () => {
    const hudPhai = document.querySelector('#hud .hud-phai');
    if (!hudPhai) return null;
    const bar = [...hudPhai.children].find(
      (el) => el.classList?.contains('hud-cong-cu') && !el.classList.contains('hud-status-nut'),
    );
    if (!bar) return null;
    const hasNv = [...bar.querySelectorAll('button')].some((b) =>
      (b.textContent || '').includes('Nhân vật'),
    );
    if (!hasNv) return null;
    return { hudPhai, bar };
  };

  const syncLayout = (hudPhai, bar, group) => {
    if (!hudPhai || !bar || !group) return;
    if (getComputedStyle(bar).position === 'fixed') {
      group.classList.remove('is-inline', 'chi-an');
      group.classList.add('is-mobile-hidden');
      return;
    }
    group.classList.remove('is-mobile-hidden');
    group.classList.toggle('chi-an', bar.classList.contains('chi-an'));

    const br = bar.getBoundingClientRect();
    const leftCol = document.querySelector('#hud .hud-trai');
    const lr = leftCol ? leftCol.getBoundingClientRect() : { right: 0, width: 0 };
    const prevInline = group.classList.contains('is-inline');
    group.classList.remove('is-inline');
    const gw = group.getBoundingClientRect().width || group.scrollWidth;
    const canInline = br.width > 0 && br.left - gw - 10 >= (lr.width > 0 ? lr.right : 0) + 14;
    if (canInline) {
      group.style.setProperty('--hud-native-w', `${Math.ceil(br.width)}px`);
      group.classList.add('is-inline');
    } else if (prevInline) {
      group.style.removeProperty('--hud-native-w');
    }
  };

  const inject = () => {
    const found = findMainTopBar();
    if (!found) {
      document.querySelectorAll('.hud-mod-nav-group').forEach((g) => g.remove());
      return;
    }
    const { hudPhai, bar } = found;

    let group = hudPhai.querySelector(':scope > .hud-mod-nav-group');
    if (!group) {
      group = document.createElement('div');
      group.className = 'hud-mod-nav-group';
      bar.insertAdjacentElement('afterend', group);
    }

    let btn = group.querySelector(`button[data-nav-id="${id}"]`);
    let added = false;
    if (!btn) {
      added = true;
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hud-mod-nav-btn' + (isPrimary ? ' is-primary-nav' : '');
      btn.dataset.navId = id;
      btn.dataset.navOrder = String(order);
      btn.title = tip || label;
      btn.setAttribute('aria-label', label);

      const icon = document.createElement('span');
      icon.className = 'icon';
      icon.innerHTML = iconSvg;
      const txt = document.createElement('span');
      txt.className = 'hud-mod-nav-lbl';
      txt.textContent = label;
      btn.append(icon, txt);
      btn.onclick = (ev) => {
        ev.stopPropagation();
        if (ev.detail > 0) btn.blur();
        onClick(btn);
      };

      const siblings = [...group.querySelectorAll('button[data-nav-order]')];
      const before = siblings.find((s) => Number(s.dataset.navOrder) > order);
      if (before) group.insertBefore(btn, before);
      else group.append(btn);
    }
    if (typeof ResizeObserver === 'function' && !bar.dataset.modNavRo) {
      bar.dataset.modNavRo = '1';
      const onResize = () => syncLayout(hudPhai, bar, group);
      const ro = new ResizeObserver(onResize);
      ro.observe(bar);
      const leftCol = document.querySelector('#hud .hud-trai');
      if (leftCol) ro.observe(leftCol);
      const classObs = new MutationObserver(onResize);
      classObs.observe(bar, { attributes: true, attributeFilter: ['class'] });
      window.addEventListener('resize', onResize);
    }
    if (added) syncLayout(hudPhai, bar, group);
  };

  if (typeof window !== 'undefined' && window.__tddtBus) {
    window.__tddtBus.onDom(`nav:${id}`, inject);
  } else {
    let queued = false;
    const schedule = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        inject();
      });
    };
    const obs = new MutationObserver(schedule);
    obs.observe(document.body, { childList: true, subtree: true });
    inject();
  }
}

let lastSeed = null;
let activeModId = MOD_ID;

__subModQueue.push({
  id: MOD_ID,
  boot(tt, mod) {
    if (mod?.id) activeModId = mod.id;
    installBoot(tt, mod);
  },
  ready(tt, mod) {
    if (mod?.id) activeModId = mod.id;
    const syncWithRun = () => {
      try {
        const run = tt.state()?.run;
        const seed = run?.seed || null;
        if (seed !== lastSeed) {
          lastSeed = seed;
          const next = resolveActiveSettings(run);
          applyLiveBalance(tt, next);
        }
      } catch {}
    };
    syncWithRun();
    tt.subscribe(syncWithRun);
    tt.on('runStart', () => {
      lastSeed = null;
      syncWithRun();
    });

    let wideModal = null;
    const openWideModal = () => {
      try { wideModal?.close?.(); } catch {}
      document.documentElement.classList.add('kmsl-modal-open');
      const handle = mod.ui.kit.modal({
        title: 'Thiên Đạo Chỉnh Sửa',
        size: 'lg',
        closeOnBackdrop: true,
        mount(el) {
          return mountPanel(el, tt, { inModal: true, openWideModal });
        },
      });
      wideModal = handle;
      handle?.closed?.then?.(() => {
        if (wideModal === handle) {
          wideModal = null;
          document.documentElement.classList.remove('kmsl-modal-open');
        }
      });
    };

    let tienIchModal = null;
    const setTienIchNavActive = (on) => {
      document.querySelectorAll('button[data-nav-id="thien_dao_tien_ich"]').forEach((b) => {
        b.classList.toggle('dang-mo', !!on);
      });
    };
    const openTienIchModal = (defaultTab = 'tien_ich', toggle = true) => {
      if (toggle && tienIchModal) {
        try { tienIchModal.close(); } catch {}
        tienIchModal = null;
        setTienIchNavActive(false);
        return;
      }
      try { tienIchModal?.close?.(); } catch {}
      const handle = mod.ui.kit.modal({
        title: 'Tiện ích',
        size: 'lg',
        closeOnBackdrop: true,
        mount(el) {
          const extra = (typeof window !== 'undefined' && Array.isArray(window.__tddtTienIchExtraTabs))
            ? window.__tddtTienIchExtraTabs.filter((t) => t && t.id && typeof t.mount === 'function')
            : [];
          if (!extra.length) return renderTabTienIch(el, tt);
          const wrap = document.createElement('div');
          wrap.className = 'tdcs-root';
          el.append(wrap);
          const tabs = [
            { id: 'tien_ich', title: 'Tiện ích', mount: (b) => renderTabTienIch(b, tt) },
            ...extra.map((t) => ({ id: t.id, title: t.title || t.id, mount: (b) => t.mount(b, tt) })),
          ];
          const initTab = tabs.some((t) => t.id === defaultTab) ? defaultTab : 'tien_ich';
          wrap.append(tt.ui.kit.tabs({ value: initTab, variant: 'underline', tabs }));
          return () => {};
        },
      });
      tienIchModal = handle;
      setTienIchNavActive(true);
      handle?.closed?.then?.(() => {
        if (tienIchModal === handle) {
          tienIchModal = null;
          setTienIchNavActive(false);
        }
      });
    };

    // Nút Tiện ích được mở qua Hub overlay (Mô-đun đã tách sang nav riêng)
    if (typeof window !== 'undefined') {
      window.__tddtOpenTienIch = (tabId = 'tien_ich') => openTienIchModal(tabId, false);
      window.__tddtHubMounts = window.__tddtHubMounts || {};
      window.__tddtHubMounts.tien_ich = (el) => renderTabTienIch(el, tt);
    }

    mod.ui.addPanel({
      id: 'chinh_sua',
      title: 'Bảng chỉnh nhanh',
      mount(el) {
        return mountPanel(el, tt, { inModal: false, openWideModal });
      },
    });

    // Gắn nút Chỉnh nhanh đúng kiểu nút chuẩn .btn-act.btn-flat.btn-sm ngang hàng nút Gọn
    if (typeof document !== 'undefined' && document.body) {
      const inject = () => {
        const bagBar = document.querySelector('.bnv-tieu-de-tui-nut');
        const dlg = bagBar?.closest('.ui-modal, [role="dialog"], .hud-popup') || document.body;
        if (!dlg || dlg.querySelector('.tdcs-char-btn')) return;
        const gonBtn = [...dlg.querySelectorAll('button')].find((b) => {
          const t = (b.textContent || '').trim();
          return t === 'Gọn' || t === 'Đủ';
        });
        if (!gonBtn?.parentElement) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-act btn-flat btn-sm tdcs-char-btn';
        btn.textContent = 'Chỉnh nhanh';
        btn.title = 'Mở Thiên Đạo Chỉnh Sửa';
        btn.onclick = (ev) => {
          ev.stopPropagation();
          openWideModal();
        };
        gonBtn.parentElement.insertBefore(btn, gonBtn);
      };
      if (typeof window !== 'undefined' && window.__tddtBus) {
        window.__tddtBus.onDom('tdcs:charBtn', inject, { pauseOnModal: true });
      } else {
        let queued = false;
        const obs = new MutationObserver(() => {
          if (queued) return;
          queued = true;
          requestAnimationFrame(() => { queued = false; inject(); });
        });
        obs.observe(document.body, { childList: true, subtree: true });
        inject();
      }
    }

    // Gắn nút chỉnh nhanh ngay trên thẻ chi tiết NPC (màn Nhân mạch & nơi chốn)
    mod.ui.addSlot('npcCard', {
      id: 'thien_dao_npc_quick',
      title: 'Thiên Đạo · Chỉnh nhanh',
      mount(el, ttApi, npcId) {
        const npc = ttApi.state?.()?.run?.npc?.[npcId];
        if (!npc) {
          if (el.parentElement) el.parentElement.hidden = true;
          return;
        }
        if (el.parentElement) el.parentElement.hidden = false;
        const kit = wrapFastKit(ttApi.ui.kit);
        const bar = document.createElement('div');
        bar.className = 'tdcs-row';
        bar.append(
          kit.button({ text: 'Hảo cảm 100', kind: 'flat', size: 'xs', onClick: () => callAct(ttApi, 'npc_op', { op: 'set_affinity', id: npcId, val: 100 }, `Hảo cảm ${npc.ten} → 100`) }),
          kit.button({ text: '+200 Thọ', kind: 'flat', size: 'xs', onClick: () => callAct(ttApi, 'npc_op', { op: 'add_lifespan', id: npcId, years: 200 }, `+200 năm thọ cho ${npc.ten}`) }),
          kit.button({ text: npc.song ? 'Chữa thương' : 'Hồi sinh', kind: 'flat', size: 'xs', onClick: () => callAct(ttApi, 'npc_op', { op: 'heal_revive', id: npcId }, `Đã chữa thương / hồi sinh ${npc.ten}`) }),
          kit.button({ text: 'Xóa thù', kind: 'flat', size: 'xs', onClick: () => callAct(ttApi, 'npc_op', { op: 'clear_grudge', id: npcId }, `Đã hóa giải thù hận với ${npc.ten}`) }),
        );
        el.append(bar);
      },
    });
  },
});

function callAct(tt, name, args, okMsg) {
  try {
    tt.game.modAction(activeModId, name, args || {});
    if (okMsg) tt.ui.toast(okMsg);
    return true;
  } catch (e) {
    tt.ui.toast(`Lỗi thao tác: ${e?.message || e}`);
    return false;
  }
}

function persistSettings(tt, nextCfg, scope) {
  applyLiveBalance(tt, nextCfg);
  if (scope === 'global') {
    saveGlobalSettings(nextCfg);
    if (tt.state()?.run) {
      // Xóa ghi đè riêng trong save hiện tại để đồng bộ theo mặc định toàn cục
      callAct(tt, 'save_run_cfg', { cfg: null });
    }
  } else if (tt.state()?.run) {
    callAct(tt, 'save_run_cfg', { cfg: { ...nextCfg } });
  } else {
    saveGlobalSettings(nextCfg);
  }
}

function wrapFastKit(rawKit) {
  if (!rawKit) return rawKit;
  return new Proxy(rawKit, {
    get(target, prop) {
      if (prop === 'button') {
        return (opts = {}) => {
          const b = document.createElement('button');
          b.type = 'button';
          const kind = opts.kind === 'primary' || opts.kind === 'chinh'
            ? 'btn-primary nut-chinh'
            : opts.kind === 'danger'
              ? 'btn-danger'
              : 'btn-flat';
          const sz = opts.size === 'sm' ? 'btn-sm' : opts.size === 'md' ? '' : 'btn-xs';
          b.className = `btn-act ${kind}${sz ? ` ${sz}` : ''}`;
          b.textContent = String(opts.text ?? '');
          if (opts.disabled) b.disabled = true;
          if (opts.title) b.title = String(opts.title);
          if (typeof opts.onClick === 'function') b.onclick = opts.onClick;
          return b;
        };
      }
      if (prop === 'text') {
        return (arg) => {
          const opts = typeof arg === 'string' ? { text: arg } : (arg || {});
          const el = document.createElement(opts.variant === 'heading' || opts.block ? 'div' : 'span');
          el.textContent = String(opts.text ?? '');
          if (opts.variant === 'heading') {
            el.style.fontWeight = '700';
            el.style.fontSize = 'calc(14px * var(--co-chu, 1))';
            el.style.color = 'var(--ui-ink, #2b2b2b)';
          } else if (opts.variant === 'muted') {
            el.className = 'tdcs-usage-tag';
          }
          if (opts.bold) el.style.fontWeight = '700';
          if (opts.size === 'sm') el.style.fontSize = 'calc(12px * var(--co-chu, 1))';
          return el;
        };
      }
      const v = target[prop];
      return typeof v === 'function' ? v.bind(target) : v;
    },
  });
}

function mountPanel(el, tt, opts = {}) {
  const kit = wrapFastKit(tt.ui.kit);
  const root = document.createElement('div');
  root.className = 'tdcs-root';
  el.append(root);

  let activeTab = 'tien_ich';
  const render = () => {
    root.replaceChildren();
    const st = tt.state();
    const run = st?.run;
    if (!run) {
      root.append(
        kit.empty({
          text: 'Chưa có kiếp nào đang mở. Hãy bắt đầu hoặc tải một kiếp để dùng Thiên Đạo Chỉnh Sửa (muốn chỉnh lúc khởi đầu, mở bảng Tạo Hóa Thiên Sinh).',
        }),
      );
      return;
    }

    if (!opts.inModal && typeof opts.openWideModal === 'function') {
      const topBar = document.createElement('div');
      topBar.className = 'tdcs-row-between';
      topBar.append(
        kit.text({ text: 'Mở khung lớn để xem rộng hơn:', variant: 'muted', size: 'sm' }),
        kit.button({ text: 'Mở khung rộng', kind: 'flat', size: 'xs', onClick: () => opts.openWideModal() }),
      );
      root.append(topBar);
    }

    const extraPanelTabs = (typeof window !== 'undefined' && Array.isArray(window.__tddtTienIchExtraTabs))
      ? window.__tddtTienIchExtraTabs
          .filter((t) => t && t.id && typeof t.mount === 'function')
          .map((t) => ({ id: t.id, title: t.title || t.id, mount: (b) => t.mount(b, tt) }))
      : [];
    const panelTabs = [
      { id: 'tien_ich', title: 'Tiện ích', mount: (b) => renderTabTienIch(b, tt) },
      { id: 'nhan_vat', title: 'Nhân vật', mount: (b) => renderTabNhanVat(b, tt) },
      { id: 'bao_kho', title: 'Bảo khố', mount: (b) => renderTabBaoKho(b, tt) },
      { id: 'dao_van', title: 'Đạo vận', mount: (b) => renderTabDaoVan(b, tt) },
      { id: 'the_gioi', title: 'Thế giới', mount: (b) => renderTabTheGioi(b, tt) },
      ...extraPanelTabs,
    ];
    if (!panelTabs.some((t) => t.id === activeTab)) activeTab = 'tien_ich';

    root.append(
      kit.tabs({
        value: activeTab,
        variant: 'underline',
        onChange: (id) => { activeTab = id; },
        tabs: panelTabs,
      }),
    );
  };

  render();
  const unsub = tt.subscribe(() => {
    // Chỉ vẽ lại khi chuyển từ không có kiếp sang có kiếp hoặc ngược lại
    const hasRun = !!tt.state()?.run;
    if (root.dataset.hasRun !== String(hasRun)) {
      root.dataset.hasRun = String(hasRun);
      render();
    }
  });
  root.dataset.hasRun = String(!!tt.state()?.run);
  return unsub;
}

// Helpers DOM nhẹ thay kit.text (tránh tạo hàng chục React portal gây dựng giao diện giật cục từng dòng!)
function makeTdcsHeading(text) {
  const el = document.createElement('div');
  el.style.fontWeight = '700';
  el.style.fontSize = 'calc(14px * var(--co-chu, 1))';
  el.style.color = 'var(--ui-ink, #2b2b2b)';
  el.textContent = text;
  return el;
}
function makeTdcsMuted(text) {
  const el = document.createElement('div');
  el.className = 'tdcs-usage-tag';
  el.textContent = text;
  return el;
}

// =========================================================================
// TAB 1: TIỆN ÍCH (CƯỚC LỰC · 5 LOẠI TÚI/KHO CÓ KHÓA CỨNG · RƠI ĐỒ 2 TRỤC)
// =========================================================================
function renderTabTienIch(box, tt) {
  const kit = wrapFastKit(tt.ui.kit);
  const wrap = document.createElement('div');
  wrap.className = 'tdcs-root';
  box.append(wrap);

  let scope = loadScope();

  const draw = () => {
    wrap.replaceChildren();
    const run = tt.state()?.run;
    if (!run) {
      wrap.append(
        kit.empty({
          text: 'Chưa có kiếp nào đang mở. Vào kiếp để tùy chỉnh tốc độ đi đường, sức chứa túi/kho, hàng tiệm và đồ rơi.',
        }),
      );
      return;
    }
    const cfg = runtime.cfg;

    // Thanh chọn phạm vi lưu
    const scopeBar = document.createElement('div');
    scopeBar.className = 'tdcs-scope-bar';
    const scopeLbl = document.createElement('span');
    scopeLbl.style.fontWeight = '700';
    scopeLbl.style.fontSize = 'calc(12.5px * var(--co-chu, 1))';
    scopeLbl.textContent = 'Áp dụng thiết lập cho:';
    scopeBar.append(
      scopeLbl,
      kit.segmented({
        size: 'xs',
        value: scope,
        options: [
          { value: 'run', label: 'Riêng kiếp này' },
          { value: 'global', label: 'Mọi kiếp' },
        ],
        onChange: (v) => {
          scope = v;
          saveScope(v);
          persistSettings(tt, runtime.cfg, scope);
          tt.ui.toast(v === 'global' ? 'Đã lưu làm mặc định cho mọi kiếp' : 'Đang lưu riêng cho kiếp hiện tại');
          draw();
        },
      }),
    );
    wrap.append(scopeBar);

    const makeMultRow = ({ label, desc, field, usageText, lockChecker }) => {
      const row = document.createElement('div');
      row.className = 'tdcs-mult-row';

      const left = document.createElement('div');
      left.style.flex = '1';
      const title = document.createElement('div');
      title.style.fontWeight = '600';
      title.textContent = label;
      left.append(title);
      if (usageText) {
        const u = document.createElement('div');
        u.className = 'tdcs-usage-tag';
        u.textContent = usageText;
        left.append(u);
      }
      if (desc) {
        const d = document.createElement('div');
        d.className = 'tdcs-usage-tag';
        d.textContent = desc;
        left.append(d);
      }

      const btns = document.createElement('div');
      btns.className = 'tdcs-mult-btns';
      const cur = cfg[field] || 1;
      let lockReasonAny = '';

      for (const step of MULT_STEPS) {
        const b = document.createElement('button');
        b.type = 'button';
        const reason = lockChecker ? lockChecker(step) : '';
        if (reason && !lockReasonAny) lockReasonAny = reason;
        b.className = 'tdcs-mbtn' + (cur === step ? ' is-on' : '') + (reason ? ' is-locked' : '');
        b.textContent = `×${step}`;
        if (reason) {
          b.disabled = true;
          b.title = reason;
        }
        b.onclick = () => {
          if (reason) {
            tt.ui.toast(reason);
            return;
          }
          const next = { ...runtime.cfg, [field]: step };
          persistSettings(tt, next, scope);
          tt.ui.toast(`${label}: ×${step}`);
          draw();
        };
        btns.append(b);
      }

      row.append(left, btns);
      if (lockReasonAny) {
        const note = document.createElement('div');
        note.className = 'tdcs-lock-note';
        note.style.width = '100%';
        note.textContent = `Đã khóa mức thấp hơn: ${lockReasonAny}`;
        row.append(note);
      }
      return row;
    };

    // 1. Tốc độ di chuyển
    const c1 = document.createElement('div');
    c1.className = 'tdcs-card';
    c1.append(makeTdcsHeading('Tốc độ di chuyển'));
    c1.append(
      makeMultRow({
        label: 'Tốc độ đi đường',
        desc: 'Rút ngắn thời gian đi lại trên bản đồ theo bội số đang chọn.',
        field: 'travelMult',
      }),
    );
    wrap.append(c1);

    // 2. Sức chứa túi đồ & kho
    const meta = tt.state?.()?.meta || null;
    const parts = computeBagParts(run.nhanVat, tt.content, cfg);
    const cave = getCaveStorageUsage(run, meta);
    const fam = getFamiliarBagUsage(run);

    const c2 = document.createElement('div');
    c2.className = 'tdcs-card';
    c2.append(
      makeTdcsHeading('Sức chứa túi & kho'),
      makeTdcsMuted(`Túi đang dùng ${parts.used} / ${parts.total} ô. Các mức thấp hơn số ô đang chứa đồ sẽ tự khóa để tránh mất đồ.`),
    );

    const lockFn = (field) => (step) => checkStorageLockReason(run, tt.content, field, step, meta);
    const caveUsageText = cave.hasPortable && cave.mapCaveCount > 0
      ? `${cave.mapCaveCount} động phủ bản đồ + Động Phủ Luân Hồi · nhiều nhất ${cave.maxUsed} / ${cave.cap} ô`
      : cave.hasPortable
        ? `Động Phủ Luân Hồi: ${cave.portableUsed} / ${cave.portableCap} ô (nền ${cave.baseCap})`
        : cave.mapCaveCount > 0
          ? `${cave.mapCaveCount} động phủ · nhiều nhất ${cave.maxUsed} / ${cave.cap} ô`
          : `Chưa có động phủ (dự kiến ${cave.baseCap} ô)`;
    c2.append(
      makeMultRow({
        label: 'Túi nhân vật',
        usageText: `${parts.baseSlots} ô (gốc ${runtime.baseBal?.SUC_CHUA_GOC ?? 40} × ${cfg.bagBaseMult})`,
        field: 'bagBaseMult',
        lockChecker: lockFn('bagBaseMult'),
      }),
      makeMultRow({
        label: 'Túi / nhẫn trữ vật',
        usageText: parts.ringBase > 0 ? `${parts.ringSlots} ô (gốc ${parts.ringBase} × ${cfg.bagRingMult})` : 'Chưa đeo túi hoặc nhẫn trữ vật',
        field: 'bagRingMult',
        lockChecker: lockFn('bagRingMult'),
      }),
      makeMultRow({
        label: 'Phương tiện / tọa kỵ',
        usageText: parts.vehBase > 0 ? `${parts.vehSlots} ô (gốc ${parts.vehBase} × ${cfg.bagVehicleMult})` : 'Chưa có phương tiện cộng ô túi',
        field: 'bagVehicleMult',
        lockChecker: lockFn('bagVehicleMult'),
      }),
      makeMultRow({
        label: 'Kho Động phủ',
        usageText: caveUsageText,
        field: 'caveStorageMult',
        lockChecker: lockFn('caveStorageMult'),
      }),
      makeMultRow({
        label: 'Ngự Linh Đại',
        usageText: `Đang chứa ${fam.used} / ${fam.cap} linh thú`,
        field: 'familiarBagMult',
        lockChecker: lockFn('familiarBagMult'),
      }),
    );
    wrap.append(c2);

    // 2b. Kho Thông Minh & Túi Đồ Ma Pháp
    const cMagic = document.createElement('div');
    cMagic.className = 'tdcs-card';
    cMagic.append(
      makeTdcsHeading('Linh Khố & Pháp Tắc Không Gian'),
      kit.toggle({
        label: 'Hiện nút "Cất nhanh NL" trong mọi Kho Động Phủ',
        checked: cfg.quickDepositBtn !== false,
        onChange: (on) => {
          const next = { ...runtime.cfg, quickDepositBtn: on };
          applyLiveBalance(tt, next);
          persistSettings(tt, next, scope);
          tt.ui.toast(on ? 'Đã bật nút Cất nhanh nguyên liệu trong Kho' : 'Đã tắt nút Cất nhanh trong Kho');
          draw();
        },
      }),
      makeTdcsMuted('Thêm nút cất nhanh toàn bộ nguyên liệu, linh dược, yêu tài, yêu đan, trận văn, bộ phận khôi lỗi vào kho (tự né đồ khóa & đồ đang đeo).'),
      kit.toggle({
        label: 'Pháp Tắc Không Gian — Cách không thủ vật khi luyện chế',
        checked: !!cfg.magicCraftFromStorage,
        onChange: (on) => {
          const next = { ...runtime.cfg, magicCraftFromStorage: on };
          applyLiveBalance(tt, next);
          persistSettings(tt, next, scope);
          tt.ui.toast(on ? 'Đã bật Pháp Tắc Không Gian (cách không lấy nguyên liệu từ mọi Kho Động Phủ)' : 'Đã tắt Pháp Tắc Không Gian');
          draw();
        },
      }),
      makeTdcsMuted('Khi Luyện đan / phù / trận / bảo, game tự dùng đồ trong túi trước, thiếu mới rút chính xác từ Động Phủ Luân Hồi & động phủ bản đồ (không đụng Kho Tông Môn).'),
      kit.toggle({
        label: 'Không bán đồ trong kho (chống xung đột Bán nhanh / Thương hội)',
        checked: cfg.noSellFromStorage !== false,
        onChange: (on) => {
          const next = { ...runtime.cfg, noSellFromStorage: on };
          applyLiveBalance(tt, next);
          persistSettings(tt, next, scope);
          tt.ui.toast(on ? 'Đã bật bảo vệ: Bán nhanh & Thương hội không đụng đồ trong kho' : 'Đã tắt bảo vệ: Dọn kho một chạm có thể bán cả đồ trong kho');
          draw();
        },
      }),
      makeTdcsMuted('Mặc định BẬT để bảo vệ toàn bộ vật phẩm đã cất trong các kho động phủ. Chỉ tắt nếu bạn muốn Dọn Kho 1-Click (Gian Thương) dọn cả đồ trong kho.'),
    );
    wrap.append(cMagic);

    // 3. Hàng bán & vốn thu mua tại tiệm
    const cShop = document.createElement('div');
    cShop.className = 'tdcs-card';
    const curFundsMult = Math.max(1, Number(cfg.shopFundsMult) || 1);
    const fundsRow = document.createElement('div');
    fundsRow.className = 'tdcs-mult-row';
    const fundsLeft = document.createElement('div');
    fundsLeft.style.flex = '1';
    const fundsTitle = document.createElement('div');
    fundsTitle.style.fontWeight = '600';
    fundsTitle.textContent = 'Vốn tiệm thu mua';
    const fundsPreview = document.createElement('div');
    fundsPreview.className = 'tdcs-usage-tag';
    fundsPreview.textContent = curFundsMult >= 10000
      ? 'Mọi tiệm đều đủ vốn thu mua lô lớn (x10.000 vốn gốc)'
      : `Trấn ${(1000 * curFundsMult).toLocaleString('vi-VN')} · Thành ${(6000 * curFundsMult).toLocaleString('vi-VN')} · Kinh đô ${(20000 * curFundsMult).toLocaleString('vi-VN')} LT`;
    fundsLeft.append(fundsTitle, fundsPreview);
    const fundsBtns = document.createElement('div');
    fundsBtns.className = 'tdcs-mult-btns';
    for (const opt of FUNDS_MULT_STEPS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tdcs-mbtn' + (curFundsMult === opt.value ? ' is-on' : '');
      b.textContent = opt.label;
      b.onclick = () => {
        const next = { ...runtime.cfg, shopFundsMult: opt.value };
        persistSettings(tt, next, scope);
        tt.ui.toast(`Vốn tiệm thu mua: ${opt.label}`);
        draw();
      };
      fundsBtns.append(b);
    }
    fundsRow.append(fundsLeft, fundsBtns);

    cShop.append(
      makeTdcsHeading('Hàng bán & Vốn tiệm'),
      makeMultRow({
        label: 'Số lượng hàng mỗi đợt',
        desc: 'Nhân số lượng đặc sản, linh dược, nguyên liệu, yêu tài, đan và phù bán ở tiệm (vũ khí, công pháp, đan đột phá và bảo vật vẫn giữ ×1).',
        field: 'shopStockMult',
      }),
      fundsRow,
      kit.toggle({
        label: 'Cộng dồn hàng tiệm qua các đợt nhập',
        checked: !!cfg.shopStockStack,
        onChange: (on) => {
          const next = { ...runtime.cfg, shopStockStack: on };
          applyLiveBalance(tt, next);
          persistSettings(tt, next, scope);
          tt.ui.toast(on ? 'Đã bật cộng dồn hàng tiệm vô hạn' : 'Đã tắt cộng dồn hàng tiệm');
          draw();
        },
      }),
      makeTdcsMuted('Khi bật, hàng chưa mua ở các đợt trước sẽ cộng dồn sang đợt mới thay vì xóa về mức cũ (áp dụng cho hàng xếp chồng an toàn).'),
    );
    wrap.append(cShop);

    // 4. Đồ rơi mọi nguồn
    const c3 = document.createElement('div');
    c3.className = 'tdcs-card';
    c3.append(
      makeTdcsHeading('Đồ rơi & Thu hoạch'),
      makeMultRow({
        label: 'Số lượng đồ rơi',
        desc: 'Nhân nguyên liệu, yêu tài, yêu đan, linh dược, đan dược, phù lục và đặc sản nhận từ đánh quái, đánh tu sĩ, khám phá, bí cảnh và thu hoạch (vũ khí, công pháp, bảo vật giữ ×1).',
        field: 'lootQtyMult',
      }),
      makeMultRow({
        label: 'Tỉ lệ đồ hiếm & trứng thú',
        desc: 'Nhân tỉ lệ rơi đồ phẩm cao, đồ hạng Thượng và trứng thú (tối đa 100%).',
        field: 'lootQualMult',
      }),
    );

    const base = runtime.baseBal;
    const rm = cfg.lootQualMult || 1;
    const tbl = document.createElement('table');
    tbl.className = 'tdcs-preview-table';
    const pct = (v, cap = 1) => {
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0) return '—';
      return `${Math.min(cap * 100, Math.round(Math.min(cap, n) * 1000) / 10)}%`;
    };
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

    const rareArr = Array.isArray(base?.RARE_DROP_CHANCE) ? base.RARE_DROP_CHANCE : [];
    const jp = base?.LOOT_JACKPOT_CHANCE || {};
    const eh = base?.ENEMY_HIGH_ITEM || {};
    const bp = base?.BEAST_PART_DROP || {};
    const eg = base?.EGG_DROP_CHANCE || {};

    const groups = [
      {
        title: 'Phẩm cấp đồ rơi (Game gốc)',
        rows: [
          ['Đồ Địa phẩm', pct(rareArr[3]), pct((rareArr[3] || 0) * rm)],
          ['Đồ Thiên phẩm', pct(rareArr[4]), pct((rareArr[4] || 0) * rm)],
          ['Đồ Tiên phẩm', pct(rareArr[5]), pct((rareArr[5] || 0) * rm)],
          ['Đồ Thần phẩm', pct(rareArr[6]), pct((rareArr[6] || 0) * rm)],
          ['Đồ Thánh phẩm', pct(rareArr[7]), pct((rareArr[7] || 0) * rm)],
        ],
      },
      {
        title: 'Đồ ngon, Đồ hạng Thượng, Yêu tài & Trứng thú (Game gốc)',
        rows: [
          ['Đồ ngon từ Địch thường', pct(jp.thuong), pct((jp.thuong || 0) * rm, 0.95)],
          ['Đồ ngon từ Tinh anh', pct(jp.tinh_anh), pct((jp.tinh_anh || 0) * rm, 0.95)],
          ['Đồ ngon từ Boss', pct(jp.boss), pct((jp.boss || 0) * rm, 0.95)],
          ['Nhảy thêm 1 bậc phẩm chất', pct(base?.LOOT_JACKPOT_UP_CHANCE), pct((base?.LOOT_JACKPOT_UP_CHANCE || 0) * rm, 0.9)],
          ['Tinh anh mang đồ hạng Thượng', pct(eh.elite), pct((eh.elite || 0) * rm)],
          ['Boss mang đồ hạng Thượng', pct(eh.boss), pct((eh.boss || 0) * rm)],
          ['Yêu tài (Yêu thú thường)', pct(bp.thuong), pct((bp.thuong || 0) * rm)],
          ['Yêu tài (Yêu thú Tinh anh)', pct(bp.tinh_anh), pct((bp.tinh_anh || 0) * rm)],
          ['Trứng thú (Thường)', pct(eg.thuong), pct((eg.thuong || 0) * rm, 0.95)],
          ['Trứng thú (Tinh anh)', pct(eg.tinh_anh), pct((eg.tinh_anh || 0) * rm, 0.95)],
          ['Trứng thú (Boss)', pct(eg.boss), pct((eg.boss || 0) * rm, 0.95)],
          ['Trứng Thần thú', pct(eg.than_thu), pct((eg.than_thu || 0) * rm, 0.95)],
        ],
      },
    ];

    // Nhóm 3: Các mod khác (kiểm tra sống động & ràng buộc an toàn khi tắt mod hoặc mod lỗi)
    const modRows = [];
    try {
      const kalvSnap = typeof window !== 'undefined' ? window.__kalvRuntime?.getSnapshot?.() : null;
      if (kalvSnap && kalvSnap.active) {
        const kr = Math.max(0, Math.min(100, Number(kalvSnap.rate) || 0));
        const enemyKr = kalvSnap.applyEnemy ? Math.min(65, Math.round(kr * 0.8)) : 0;
        modRows.push([
          'Khắc Ấn · Đồ rơi & Kệ tiệm',
          '25%',
          `${kr}% · ${kalvSnap.applyShop ? 'Kệ tiệm: Bật' : 'Kệ tiệm: Tắt'}`,
        ]);
        modRows.push([
          'Khắc Ấn · Đối thủ mang ấn',
          '20%',
          kalvSnap.applyEnemy ? `${enemyKr}% (tỉ lệ rớt đồng bộ)` : 'Đang tắt',
        ]);
      } else {
        modRows.push(['Khắc Ấn Linh Vận', '—', 'Đã tắt hoặc không hoạt động']);
      }
    } catch {
      modRows.push(['Khắc Ấn Linh Vận', '—', 'Lỗi tải (tự bỏ qua an toàn)']);
    }

    try {
      const OWN_IDS = new Set(['thien_dao_dai_tu', 'quan_ly_tich_hop_mod', 'thien_dao_chinh_sua', 'khac_an_linh_van']);
      const loadedMods = Array.isArray(tt?.mods) ? tt.mods : [];
      const contentExternal = [];
      const helperExternal = [];
      const brokenExternal = [];
      const seenIds = new Set();

      // Quét nội dung thực tế (vật phẩm, kẻ địch, sự kiện, bảng rơi) để phân biệt Mod mở rộng nội dung với Mod hỗ trợ giao diện
      const contentKeysSample = [];
      try {
        for (const mapName of ['items', 'enemies', 'encounters', 'lootTables']) {
          const mp = tt?.content?.[mapName];
          if (mp && typeof mp.keys === 'function') {
            for (const k of mp.keys()) contentKeysSample.push(String(k));
          }
        }
      } catch {}
      const HELPER_MOD_RE = /(cat|assistant|meo|pathfinder|chi_duong|cam_nang|guide|atlas|hoa_do|son_ha|map|hud|ui|theme|tooltip|helper|wiki|codex|viewer)/i;
      const isContentExpansionMod = (m, mid, mName) => {
        if (Array.isArray(m?.overrides) && m.overrides.length > 0) return true;
        if (m?.contentKeys) return true;
        const slug = mid.toLowerCase().replace(/[^a-z0-9_]/g, '');
        if (slug.length >= 3) {
          const dotToken = `.${slug}.`;
          const prefixToken = `${slug}_`;
          const slashToken = `${slug}:`;
          for (const key of contentKeysSample) {
            const lk = key.toLowerCase();
            if (lk.includes(dotToken) || lk.includes(prefixToken) || lk.includes(slashToken)) return true;
          }
        }
        // Fallback nếu mod mở rộng không đặt tiền tố trùng ID (như Hồng Trần Tiên): loại trừ mod hỗ trợ giao diện rõ ràng
        if (HELPER_MOD_RE.test(`${mid} ${mName}`)) return false;
        // Nếu nằm trong run.mods của save (chỉ ghi mod tác động quy tắc/nội dung)
        const runModsArr = Array.isArray(run?.mods) ? run.mods : [];
        if (runModsArr.some((x) => String(typeof x === 'string' ? x : x?.id || '').trim() === mid)) return true;
        return false;
      };

      for (const m of loadedMods) {
        const mid = String(m?.id || m?.info?.id || '').trim();
        if (!mid || OWN_IDS.has(mid) || seenIds.has(mid)) continue;
        seenIds.add(mid);
        const mName = String(m?.name || m?.info?.name || mid);
        const isErr = Boolean(m?.error || m?.failed || m?.status === 'error');
        const isOff = m?.enabled === false || m?.disabled === true;
        if (isErr || isOff) {
          brokenExternal.push({ id: mid, name: mName, reason: isErr ? 'Mod lỗi' : 'Đã tắt' });
        } else if (isContentExpansionMod(m, mid, mName)) {
          contentExternal.push({ id: mid, name: mName });
        } else {
          helperExternal.push({ id: mid, name: mName });
        }
      }

      // Kiểm tra thêm mod mở rộng từng dùng trong save hiện tại nhưng giờ đã tắt
      const runMods = Array.isArray(run?.mods) ? run.mods : [];
      for (const rmId of runMods) {
        const mid = String(typeof rmId === 'string' ? rmId : rmId?.id || '').trim();
        if (!mid || OWN_IDS.has(mid) || seenIds.has(mid)) continue;
        seenIds.add(mid);
        brokenExternal.push({ id: mid, name: mid, reason: 'Đã tắt' });
      }

      for (const ext of contentExternal) {
        modRows.push([
          `Mod mở rộng · ${ext.name}`,
          'Theo bảng gốc',
          `Hưởng ×${rm} (tối đa 100%)`,
        ]);
      }
      if (helperExternal.length) {
        modRows.push([
          `Mod hỗ trợ / giao diện (${helperExternal.length} mod)`,
          '—',
          'Không thêm bảng rơi đồ (không áp dụng)',
        ]);
      }
      for (const brk of brokenExternal) {
        modRows.push([
          `Mod ngoài · ${brk.name}`,
          '—',
          `${brk.reason} (tự bỏ qua an toàn)`,
        ]);
      }
      if (!contentExternal.length && !helperExternal.length && !brokenExternal.length) {
        modRows.push(['Mod mở rộng ngoài', '—', 'Không phát hiện mod ngoài đang bật']);
      }
    } catch {
      modRows.push(['Mod mở rộng ngoài', '—', 'Tự bỏ qua an toàn']);
    }

    groups.push({
      title: 'Tỉ lệ Mod đang bật (tự động bỏ qua nếu tắt / lỗi)',
      rows: modRows,
    });

    const bodyHtml = groups
      .map(
        (g) =>
          `<tr class="tdcs-preview-group"><td colspan="3"><strong>${esc(g.title)}</strong></td></tr>` +
          g.rows.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td><td><strong>${esc(c)}</strong></td></tr>`).join(''),
      )
      .join('');

    tbl.innerHTML =
      '<thead><tr><th>Loại đồ / Nguồn</th><th>Mặc định</th><th>Đang chọn (×' + rm + ')</th></tr></thead><tbody>' +
      bodyHtml +
      '</tbody>';
    const tblWrap = document.createElement('div');
    tblWrap.className = 'tdcs-table-wrap';
    tblWrap.append(tbl);
    c3.append(tblWrap);
    wrap.append(c3);
  };

  draw();
}

// =========================================================================
// TAB 2: NHÂN VẬT, TU LUYỆN, 6 CHỈ SỐ, KINH MẠCH & TÀI NGUYÊN
// =========================================================================
function renderTabNhanVat(box, tt) {
  const kit = wrapFastKit(tt.ui.kit);
  const wrap = document.createElement('div');
  wrap.className = 'tdcs-root';
  box.append(wrap);

  const draw = () => {
    wrap.replaceChildren();
    const st = tt.state();
    const run = st?.run;
    if (!run) return;
    const nv = run.nhanVat;

    // 1. Cảnh giới, Tu vi & Thao tác nhanh
    const CANH_GIOI = getRealmNames(tt);
    const c1 = document.createElement('div');
    c1.className = 'tdcs-card';
    c1.append(
      kit.text({
        text: `Tu luyện & Đột phá (${CANH_GIOI[nv.canhGioi] || nv.canhGioi}${nv.canhGioi > 0 ? ` ${TIEU_CG[nv.tieuCanhGioi] || ''}` : ''})`,
        variant: 'heading',
      }),
    );

    const quickRow = document.createElement('div');
    quickRow.className = 'tdcs-row';
    quickRow.append(
      kit.button({ text: 'Đầy tu vi', kind: 'primary', size: 'xs', onClick: () => { callAct(tt, 'nv_tu_vi', { op: 'fill_tuvi' }, 'Đã nạp đầy Tu vi'); draw(); } }),
      kit.button({ text: 'Phá bình cảnh', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'nv_tu_vi', { op: 'clear_bottleneck' }, 'Đã phá Bình cảnh & Đạo chướng'); draw(); } }),
      kit.button({ text: 'Mở ô ngộ đạo', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'nv_tu_vi', { op: 'grant_enlightenment' }, 'Đã mở 1 ô Ngộ đạo'); draw(); } }),
      kit.button({ text: 'Đầy lịch luyện', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'nv_tu_vi', { op: 'full_lich_luyen' }, 'Đã đầy Lịch luyện'); draw(); } }),
      kit.button({ text: 'Hồi thương', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'nv_tu_vi', { op: 'heal' }, 'Đã hồi lành thương thế'); draw(); } }),
      kit.button({ text: 'Xóa tâm ma', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'nv_tu_vi', { op: 'clear_demon' }, 'Đã xóa Tâm ma'); draw(); } }),
      kit.button({ text: 'Xóa kháng dược', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'nv_tu_vi', { op: 'clear_drugs' }, 'Đã xóa Kháng dược & Hỏa độc'); draw(); } }),
    );
    c1.append(quickRow);

    let selCg = nv.canhGioi;
    let selTcg = nv.tieuCanhGioi;
    let selPham = nv.phamChat?.[nv.canhGioi] || 'hoan_my';
    const realmRow = document.createElement('div');
    realmRow.className = 'tdcs-row';
    realmRow.append(
      kit.select({
        size: 'xs',
        value: String(selCg),
        options: CANH_GIOI.map((t, i) => ({ value: String(i), label: t })),
        onChange: (v) => { selCg = Number(v) || 0; },
      }),
      kit.select({
        size: 'xs',
        value: String(selTcg),
        options: TIEU_CG.map((t, i) => ({ value: String(i), label: t })),
        onChange: (v) => { selTcg = Number(v) || 0; },
      }),
      kit.select({
        size: 'xs',
        value: selPham,
        options: PHAM_DP,
        onChange: (v) => { selPham = v; },
      }),
      kit.button({
        text: 'Đặt cảnh giới',
        kind: 'secondary',
        size: 'xs',
        onClick: () => {
          callAct(tt, 'nv_tu_vi', { op: 'set_realm', canhGioi: selCg, tieuCanhGioi: selTcg, pham: selPham }, `Đã đặt ${CANH_GIOI[selCg]}`);
          draw();
        },
      }),
    );
    c1.append(realmRow);
    wrap.append(c1);

    // 2. Tài nguyên & Thọ nguyên
    const c2 = document.createElement('div');
    c2.className = 'tdcs-card';
    c2.append(kit.text({ text: `Tài nguyên (${nv.linhThach} linh thạch · ${nv.congHien} cống hiến · ${st.meta?.diemLuanHoi ?? 0} luân hồi)`, variant: 'heading' }));

    const curRow = document.createElement('div');
    curRow.className = 'tdcs-row';
    for (const amt of [1000, 10000, 100000]) {
      curRow.append(
        kit.button({
          text: `+${amt.toLocaleString('vi-VN')} Linh thạch`,
          kind: 'flat',
          size: 'xs',
          onClick: () => { callAct(tt, 'nv_stats', { op: 'add_stones', delta: amt }, `+${amt} linh thạch`); draw(); },
        }),
      );
    }
    curRow.append(
      kit.button({ text: '+1.000 Cống hiến', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'nv_stats', { op: 'set_merit', val: (nv.congHien || 0) + 1000 }, '+1.000 cống hiến'); draw(); } }),
      kit.button({ text: '+500 Điểm Luân hồi', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'nv_stats', { op: 'add_rebirth', delta: 500 }, '+500 điểm Luân hồi'); draw(); } }),
      kit.button({ text: '+100 năm Thọ', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'nv_stats', { op: 'add_lifespan', years: 100, clearLost: true }, '+100 năm thọ nguyên'); draw(); } }),
    );
    c2.append(curRow);
    wrap.append(c2);

    // 3. Lục Đại Chỉ Số
    const c3 = document.createElement('div');
    c3.className = 'tdcs-card';
    const c3Head = document.createElement('div');
    c3Head.className = 'tdcs-row-between';
    c3Head.append(kit.text({ text: 'Chỉ số nhân vật', variant: 'heading' }));
    const c3Btns = document.createElement('div');
    c3Btns.className = 'tdcs-row';
    for (const d of [5, 10, 50]) {
      c3Btns.append(
        kit.button({
          text: `+${d} tất cả`,
          kind: 'flat',
          size: 'xs',
          onClick: () => { callAct(tt, 'nv_stats', { op: 'add_all_stats', delta: d }, `Đã cộng +${d} cho 6 chỉ số`); draw(); },
        }),
      );
    }
    c3Head.append(c3Btns);
    c3.append(c3Head);

    const sGrid = document.createElement('div');
    sGrid.className = 'tdcs-stat-grid';
    for (const [key, label] of CHI_SO) {
      const cell = document.createElement('div');
      cell.className = 'tdcs-stat-cell';
      const lbl = document.createElement('span');
      lbl.className = 'tdcs-stat-lbl';
      lbl.textContent = label;
      let val = nv.chiSo?.[key] ?? 0;
      const ctrl = document.createElement('div');
      ctrl.className = 'tdcs-stat-ctrl';
      const inp = kit.input({
        type: 'number',
        size: 'xs',
        min: 0,
        max: 9999,
        value: val,
        onChange: (v) => { val = Number(v); },
        onEnter: (v) => { callAct(tt, 'nv_stats', { op: 'set_stat', key, val: Number(v) }, `${label} → ${v}`); draw(); },
      });
      inp.style.flex = '1 1 0';
      inp.style.minWidth = '0';
      const ok = kit.button({
        text: 'Đặt',
        kind: 'flat',
        size: 'xs',
        onClick: () => { callAct(tt, 'nv_stats', { op: 'set_stat', key, val }, `${label} → ${val}`); draw(); },
      });
      ok.style.flex = 'none';
      ctrl.append(inp, ok);
      cell.append(lbl, ctrl);
      sGrid.append(cell);
    }
    c3.append(sGrid);
    wrap.append(c3);

    // 4. Linh căn, Thể chất & Kinh mạch
    const c4 = document.createElement('div');
    c4.className = 'tdcs-card';
    c4.append(kit.text({ text: 'Linh căn, thể chất & kinh mạch', variant: 'heading' }));

    const kmBtns = document.createElement('div');
    kmBtns.className = 'tdcs-row';
    kmBtns.append(
      kit.button({ text: 'Mở hết kinh mạch', kind: 'flat', size: 'xs', onClick: () => callAct(tt, 'nv_root_body', { op: 'km_open_all' }, 'Đã mở toàn bộ vùng kinh mạch') }),
      kit.button({ text: 'Tẩy ô xám', kind: 'flat', size: 'xs', onClick: () => callAct(tt, 'nv_root_body', { op: 'km_clear_grey' }, 'Đã tẩy sạch ô xám theo hệ linh căn') }),
      kit.button({ text: 'Thông ô tắc', kind: 'flat', size: 'xs', onClick: () => callAct(tt, 'nv_root_body', { op: 'km_unblock' }, 'Đã thông sạch toàn bộ ô tắc') }),
      kit.button({ text: '+1 huyệt linh khí', kind: 'flat', size: 'xs', onClick: () => callAct(tt, 'nv_root_body', { op: 'km_add_acupoint', count: 1 }, 'Đã khắc thêm 1 huyệt linh khí') }),
    );
    c4.append(kmBtns);

    // Đổi Linh căn nhanh
    const lcRow = document.createElement('div');
    lcRow.className = 'tdcs-row';
    let pickLcPham = nv.linhCan?.pham || 'thien';
    let pickLcHe = nv.linhCan?.he?.[0] || 'kim';
    lcRow.append(
      kit.select({
        size: 'xs',
        prefix: 'Linh căn',
        value: pickLcPham,
        options: [...(tt.content.linhCan?.values?.() || [])].map((x) => ({ value: x.id.replace(/^linh_can\./, ''), label: x.ten })),
        onChange: (v) => { pickLcPham = v; },
      }),
      kit.select({
        size: 'xs',
        prefix: 'Hệ chính',
        value: pickLcHe,
        options: [
          { value: 'kim', label: 'Kim' }, { value: 'moc', label: 'Mộc' }, { value: 'thuy', label: 'Thủy' },
          { value: 'hoa', label: 'Hỏa' }, { value: 'tho', label: 'Thổ' },
          { value: 'loi', label: 'Lôi (biến dị)' }, { value: 'bang', label: 'Băng (biến dị)' },
          { value: 'phong', label: 'Phong (biến dị)' }, { value: 'am', label: 'Ám (biến dị)' },
        ],
        onChange: (v) => { pickLcHe = v; },
      }),
      kit.button({
        text: 'Đổi Linh căn',
        kind: 'secondary',
        size: 'xs',
        onClick: () => {
          const all5 = ['kim', 'moc', 'thuy', 'hoa', 'tho'];
          const kmCore = tt.core?.['character/meridians'] || tt.core?.['character/kinh_mach'];
          let he = [pickLcHe];
          if (pickLcPham === 'vo' || pickLcPham === 'phe') he = [];
          else if (pickLcPham === 'ngu_hanh') he = all5;
          else if (pickLcPham === 'bien_di') {
            const mut = ['loi', 'bang', 'phong', 'am'].includes(pickLcHe) ? pickLcHe : 'loi';
            he = [mut];
          } else if (pickLcPham === 'song') {
            const first = all5.includes(pickLcHe) ? pickLcHe : 'kim';
            he = [first, all5.find((x) => x !== first)];
          } else if (pickLcPham === 'tap') {
            const first = all5.includes(pickLcHe) ? pickLcHe : 'kim';
            he = [first, ...all5.filter((x) => x !== first).slice(0, 2)];
          } else {
            he = [all5.includes(pickLcHe) ? pickLcHe : 'kim'];
          }
          callAct(tt, 'nv_root_body', { op: 'set_linh_can', pham: pickLcPham, he, recolor: true }, 'Đã đổi Linh căn & tô lại màu kinh mạch');
          draw();
        },
      }),
    );
    c4.append(lcRow);

    // Đổi Thể chất nhanh
    const tcRow = document.createElement('div');
    tcRow.className = 'tdcs-row';
    let pickTc = nv.theChat;
    const tcCb = kit.combobox({
      placeholder: 'Chọn Thể chất / Huyết mạch mới…',
      value: pickTc,
      options: [...(tt.content.theChat?.values?.() || [])].map((x) => ({ value: x.id, label: x.ten })),
      onChange: (v) => { pickTc = v; },
    });
    tcCb.style.flex = '1 1 180px';
    tcCb.style.minWidth = '0';
    tcRow.append(
      tcCb,
      kit.button({
        text: 'Đổi Thể chất (giữ đồ)',
        kind: 'secondary',
        size: 'xs',
        onClick: () => {
          if (!pickTc) return;
          callAct(tt, 'nv_root_body', { op: 'set_the_chat', id: pickTc, rebuild: true }, 'Đã đổi Thể chất (mảnh cũ đã cất về túi)');
          draw();
        },
      }),
    );
    c4.append(tcRow);
    wrap.append(c4);
  };

  draw();
}

// =========================================================================
// TAB 3: BẢO KHỐ (LẤY VẬT PHẨM HẠ/TRUNG/THƯỢNG) & TỨ ĐẠI NGHỀ
// =========================================================================
function renderTabBaoKho(box, tt) {
  const kit = wrapFastKit(tt.ui.kit);
  const content = tt.content;
  const wrap = document.createElement('div');
  wrap.className = 'tdcs-root';
  box.append(wrap);

  // 1. Lấy Vật Phẩm
  const c1 = document.createElement('div');
  c1.className = 'tdcs-card';
  c1.append(kit.text({ text: 'Lấy vật phẩm', variant: 'heading' }));

  const allItems = [...(content.items?.values?.() || [])].filter((x) => x && x.id && x.ten);
  const kinds = [...new Set(allItems.map((x) => x.loai).filter(Boolean))].sort();
  const KIND_LABEL = {
    cong_phap: 'Công pháp', phap_khi: 'Pháp khí', dan_duoc: 'Đan dược', phu_luc: 'Phù lục',
    nguyen_lieu: 'Nguyên liệu', linh_duoc: 'Linh dược', yeu_tai: 'Yêu tài', don_phuong: 'Bí phương',
    tru_vat: 'Trữ vật', phuong_tien: 'Phương tiện', dung_cu: 'Dụng cụ', di_hoa: 'Dị hỏa',
    trung_thu: 'Trứng thú', tran_ban: 'Trận bàn', tran_van: 'Trận văn', puppet_part: 'Bộ phận khôi lỗi',
    lenh_bai: 'Lệnh bài', dac_san: 'Hàng buôn', khac: 'Khác',
  };

  let filterKind = '';
  let filterGrade = '';
  let pickedItem = '';
  let pickedQuality = '';
  let pickedQty = 1;

  const pickerSlot = document.createElement('div');
  const rebuildPicker = () => {
    pickerSlot.replaceChildren();
    const list = allItems
      .filter((x) => (!filterKind || x.loai === filterKind) && (!filterGrade || String(x.pham_cap || '') === filterGrade))
      .map((x) => ({
        value: x.id,
        label: `${x.ten}${x.pham_cap ? ` · Phẩm ${x.pham_cap}` : ''}`,
        hint: KIND_LABEL[x.loai] || x.loai || '',
      }));
    const cb = kit.combobox({
      placeholder: `Gõ tên vật phẩm không dấu (${list.length} món)…`,
      options: list,
      onChange: (v) => { pickedItem = v || ''; },
    });
    cb.style.width = '100%';
    pickerSlot.append(cb);
  };

  const filterRow = document.createElement('div');
  filterRow.className = 'tdcs-row';
  filterRow.append(
    kit.select({
      size: 'xs',
      value: '',
      options: [{ value: '', label: 'Mọi loại vật' }, ...kinds.map((k) => ({ value: k, label: KIND_LABEL[k] || k }))],
      onChange: (v) => { filterKind = v; rebuildPicker(); },
    }),
    kit.select({
      size: 'xs',
      value: '',
      options: [
        { value: '', label: 'Mọi phẩm' },
        ...getGradeOptions(tt, allItems),
      ],
      onChange: (v) => { filterGrade = v; rebuildPicker(); },
    }),
    kit.select({
      size: 'xs',
      value: '',
      options: [
        { value: '', label: 'Món gốc' },
        { value: 'low', label: 'Hạng Hạ' },
        { value: 'mid', label: 'Hạng Trung' },
        { value: 'high', label: 'Hạng Thượng' },
      ],
      onChange: (v) => { pickedQuality = v; },
    }),
  );

  const actRow = document.createElement('div');
  actRow.className = 'tdcs-row';
  const qtyInp = kit.input({
    type: 'number',
    size: 'sm',
    min: 1,
    max: 9999,
    value: 1,
    addonBefore: 'Số lượng',
    onChange: (v) => { pickedQty = Math.max(1, Math.min(9999, Math.round(Number(v) || 1))); },
  });
  qtyInp.style.width = '135px';
  actRow.append(
    qtyInp,
    kit.button({
      text: 'Thêm vào túi',
      kind: 'primary',
      size: 'sm',
      onClick: () => {
        if (!pickedItem) { tt.ui.toast('Hãy chọn 1 vật phẩm trước'); return; }
        const name = content.items?.get?.(pickedItem)?.ten || pickedItem;
        callAct(tt, 'give_item', { id: pickedItem, qty: pickedQty, quality: pickedQuality }, `Đã thêm ${name} ×${pickedQty}`);
      },
    }),
  );

  rebuildPicker();
  c1.append(filterRow, pickerSlot, actRow);
  wrap.append(c1);

  // 2. Tứ Đại Nghề
  const c2 = document.createElement('div');
  c2.className = 'tdcs-card';
  const drawCraft = () => {
    c2.replaceChildren();
    const nv = tt.state()?.run?.nhanVat;
    if (!nv) return;
    const head = document.createElement('div');
    head.className = 'tdcs-row-between';
    head.append(kit.text({ text: 'Nghề & Bí phương', variant: 'heading' }));
    const headBtns = document.createElement('div');
    headBtns.className = 'tdcs-row';
    headBtns.append(
      kit.button({ text: 'Học hết bí phương', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'craft_op', { op: 'learn_all_recipes' }, 'Đã học toàn bộ Bí phương'); drawCraft(); } }),
      kit.button({ text: 'Học hết bản vẽ', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'craft_op', { op: 'learn_all_blueprints' }, 'Đã học toàn bộ bản vẽ Khôi lỗi'); drawCraft(); } }),
    );
    head.append(headBtns);
    c2.append(head);

    for (const [id, label] of NGHE_INFO) {
      const cur = nv.nghe?.[id];
      const row = document.createElement('div');
      row.className = 'tdcs-mult-row';
      const info = document.createElement('span');
      info.textContent = `${label} · ${cur ? `Kinh nghiệm ${cur.kinhNghiem || 0} · Tâm đắc chờ ${cur.insightsOwed || 0}` : 'Chưa vào nghề'}`;
      const ctrl = document.createElement('div');
      ctrl.className = 'tdcs-row';
      ctrl.append(
        kit.select({
          size: 'xs',
          value: String(cur ? cur.bac : -1),
          options: BAC_NGHE,
          onChange: (v) => { callAct(tt, 'craft_op', { op: 'set_rank', nghe: id, bac: Number(v) }, `Đã đặt bậc ${label}`); drawCraft(); },
        }),
        kit.button({
          text: '+1 Tâm đắc',
          kind: 'flat',
          size: 'xs',
          onClick: () => { callAct(tt, 'craft_op', { op: 'add_insight', nghe: id, count: 1 }, `+1 Tâm đắc ${label}`); drawCraft(); },
        }),
        kit.button({
          text: 'Học hết nghề này',
          kind: 'flat',
          size: 'xs',
          onClick: () => { callAct(tt, 'craft_op', { op: 'learn_all_recipes', nghe: id }, `Đã học hết bí phương ${label}`); drawCraft(); },
        }),
      );
      row.append(info, ctrl);
      c2.append(row);
    }
  };
  drawCraft();
  wrap.append(c2);
}

// =========================================================================
// TAB 4: CÔNG TẮC ĐẠO LUẬT · Ý CẢNH · BẢN MỆNH · DỊ HỎA · NGỰ LINH
// =========================================================================
function renderTabDaoVan(box, tt) {
  const kit = wrapFastKit(tt.ui.kit);
  const wrap = document.createElement('div');
  wrap.className = 'tdcs-root';
  box.append(wrap);

  const scope = loadScope();
  const draw = () => {
    wrap.replaceChildren();
    const run = tt.state()?.run;
    if (!run) return;
    const nv = run.nhanVat;
    const cfg = runtime.cfg;

    // 1. Công tắc Đạo Luật
    const c1 = document.createElement('div');
    c1.className = 'tdcs-card';
    c1.append(kit.text({ text: 'Tùy chọn nhanh', variant: 'heading' }));
    const tGrid = document.createElement('div');
    tGrid.className = 'tdcs-grid-2';

    const toggleCfg = (label, key) =>
      kit.toggle({
        label,
        checked: !!cfg[key],
        onChange: (on) => {
          persistSettings(tt, { ...runtime.cfg, [key]: on }, scope);
          tt.ui.toast(`${label}: ${on ? 'Bật' : 'Tắt'}`);
        },
      });

    tGrid.append(
      toggleCfg('Đột phá thành công 100%', 'breakthrough100'),
      toggleCfg('Chế tạo 100% Hạng Thượng', 'craftTop100'),
      toggleCfg('Bất tử (địch đánh 0 sát thương)', 'godMode'),
      toggleCfg('Không kháng dược & không giới hạn đan', 'noDrugResist'),
      toggleCfg('Dịch chuyển mọi nơi 0 năm', 'zeroYearTravel'),
      toggleCfg('Mở toàn bộ sương mù bản đồ', 'fullFog'),
      kit.toggle({
        label: 'Miễn lệ phí vào thành / sơn môn',
        checked: !!run.noGateFees,
        onChange: (on) => callAct(tt, 'world_op', { op: 'toggle_gate_fees', on }, on ? 'Đã miễn lệ phí vào thành' : 'Đã bật lại lệ phí'),
      }),
      kit.toggle({
        label: 'Mở giới hạn Ngự linh (bỏ thần thức)',
        checked: !!nv.devOpenSlots,
        onChange: (on) => callAct(tt, 'familiar_op', { op: 'toggle_dev_slots', on }, on ? 'Đã mở rộng ô Ngự linh' : 'Đã tắt mở ô Ngự linh'),
      }),
    );
    c1.append(tGrid);

    const dmgRow = document.createElement('div');
    dmgRow.className = 'tdcs-row';
    dmgRow.append(
      kit.text({ text: 'Nhân sát thương gây ra:', size: 'sm', bold: true }),
      kit.segmented({
        size: 'xs',
        value: String(cfg.dmgMult || 1),
        options: [1, 2, 5, 10, 50].map((m) => ({ value: String(m), label: `×${m}` })),
        onChange: (v) => {
          persistSettings(tt, { ...runtime.cfg, dmgMult: Number(v) || 1 }, scope);
          tt.ui.toast(`Sát thương gây ra: ×${v}`);
        },
      }),
    );
    c1.append(dmgRow);
    wrap.append(c1);

    // 2. Ý cảnh & Bản mệnh pháp bảo
    const c2 = document.createElement('div');
    c2.className = 'tdcs-card';
    c2.append(kit.text({ text: 'Ý cảnh & Bản mệnh', variant: 'heading' }));

    let pickIntent = 'kiem';
    let intentPts = 300;
    const iRow = document.createElement('div');
    iRow.className = 'tdcs-row';
    const intentInp = kit.input({
      type: 'number',
      size: 'xs',
      min: 0,
      max: 9999,
      value: intentPts,
      onChange: (v) => { intentPts = Number(v) || 0; },
    });
    intentInp.style.width = '90px';
    intentInp.style.flex = 'none';
    iRow.append(
      kit.select({
        size: 'xs',
        value: pickIntent,
        options: Y_CANH_LIST.map(([v, l]) => ({ value: v, label: `${l} (${nv.intentPoints?.[v] || 0})` })),
        onChange: (v) => { pickIntent = v; },
      }),
      intentInp,
      kit.button({ text: 'Đặt điểm', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'intent_op', { op: 'set_pts', key: pickIntent, val: intentPts }, 'Đã đặt điểm Ý cảnh'); draw(); } }),
      kit.button({ text: 'Đầy mọi ý cảnh', kind: 'secondary', size: 'xs', onClick: () => { callAct(tt, 'intent_op', { op: 'max_all' }, 'Đã nạp 1000 điểm cho mọi Ý cảnh'); draw(); } }),
    );
    c2.append(iRow);

    const nRow = document.createElement('div');
    nRow.className = 'tdcs-row';
    nRow.append(
      kit.button({ text: 'Mở văn cấp 3', kind: 'flat', size: 'xs', onClick: () => callAct(tt, 'natal_op', { op: 'all_runes_max', level: 2 }, 'Đã mở toàn bộ Văn cấp 3 vào kho') }),
      kit.button({ text: 'Mở văn cấp 5', kind: 'flat', size: 'xs', onClick: () => callAct(tt, 'natal_op', { op: 'all_runes_max', level: 4 }, 'Đã mở toàn bộ Văn cấp 5 tối đa vào kho') }),
    );
    if (nv.natal) {
      nRow.append(
        kit.button({ text: '+5000 tâm huyết', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'natal_op', { op: 'set_exp', exp: (nv.natal.exp || 0) + 5000 }, '+5000 tâm huyết Bản mệnh'); draw(); } }),
        kit.button({ text: 'Nâng phẩm +1', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'natal_op', { op: 'set_grade', grade: (nv.natal.grade || 1) + 1 }, 'Đã nâng phẩm Bản mệnh'); draw(); } }),
        kit.button({ text: 'Sửa bản mệnh', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'natal_op', { op: 'mend' }, 'Đã tu phục Bản mệnh'); draw(); } }),
      );
    } else {
      nRow.append(kit.text({ text: '(Chưa tế luyện Bản mệnh pháp bảo)', variant: 'muted', size: 'sm' }));
    }
    c2.append(nRow);
    wrap.append(c2);

    // 3. Dị Hỏa
    const c3 = document.createElement('div');
    c3.className = 'tdcs-card';
    c3.append(kit.text({ text: `Dị hỏa${nv.fire ? ` (${tt.content.items?.get?.(nv.fire.id)?.ten || nv.fire.id} · tầng ${nv.fire.tier})` : ''}`, variant: 'heading' }));
    const fires = [...(tt.content.items?.values?.() || [])].filter((x) => x.loai === 'di_hoa');
    let pickFire = nv.fire?.id || fires[0]?.id || '';
    const fRow = document.createElement('div');
    fRow.className = 'tdcs-row';
    fRow.append(
      kit.select({
        size: 'xs',
        value: pickFire,
        options: fires.map((f) => ({ value: f.id, label: `${f.ten} (Phẩm ${f.pham_cap || '?'})` })),
        onChange: (v) => { pickFire = v; },
      }),
      kit.button({ text: 'Nhận & luyện hóa', kind: 'flat', size: 'xs', onClick: () => { if (pickFire) { callAct(tt, 'fire_op', { op: 'grant_fire', id: pickFire, tier: 5 }, 'Đã nhận và luyện hóa Dị hỏa'); draw(); } } }),
      kit.button({ text: 'Tăng tầng +1', kind: 'flat', size: 'xs', disabled: !nv.fire, onClick: () => { callAct(tt, 'fire_op', { op: 'upgrade_fire', delta: 1 }, 'Đã tăng tầng Dị hỏa'); draw(); } }),
      kit.button({ text: 'Xóa hỏa độc', kind: 'flat', size: 'xs', onClick: () => callAct(tt, 'fire_op', { op: 'clear_toxin' }, 'Đã xóa sạch Hỏa độc') }),
    );
    c3.append(fRow);
    wrap.append(c3);

    // 4. Ngự Linh / Linh Thú
    const c4 = document.createElement('div');
    c4.className = 'tdcs-card';
    const fams = nv.familiars || [];
    c4.append(kit.text({ text: `Ngự linh (${fams.length} con · ${nv.rituals?.length || 0} đang ấp)`, variant: 'heading' }));
    if (nv.rituals?.length) {
      c4.append(
        kit.button({ text: 'Xong hết nghi thức', kind: 'primary', size: 'xs', onClick: () => { callAct(tt, 'familiar_op', { op: 'finish_rituals' }, 'Các nghi thức đã sẵn sàng thu hoạch'); draw(); } }),
      );
    }
    if (fams.length) {
      const famRealms = getRealmNames(tt);
      let pickFam = fams[0].id;
      const famSel = kit.select({
        size: 'xs',
        value: pickFam,
        options: fams.map((f) => ({
          value: f.id,
          label: `${f.name || tt.content.enemies?.get?.(f.template)?.ten || f.template} · ${famRealms[f.realm] || f.realm} · Tư chất ${f.aptitude}${f.transformed ? ' (Hóa hình)' : ''}`,
        })),
        onChange: (v) => { pickFam = v; },
      });
      const famActs = document.createElement('div');
      famActs.className = 'tdcs-row';
      famActs.append(
        kit.button({ text: 'Đầy tu vi', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'familiar_op', { op: 'full_exp', id: pickFam }, 'Đã nạp đầy tu vi linh thú'); draw(); } }),
        kit.button({ text: 'Tư chất 6', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'familiar_op', { op: 'set_aptitude', id: pickFam, aptitude: 6 }, 'Đã nâng lên Thánh Huyết'); draw(); } }),
        kit.button({ text: 'Thân thiết 100', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'familiar_op', { op: 'max_bond', id: pickFam }, 'Đã đạt thân thiết 100'); draw(); } }),
        kit.button({ text: 'Đổi hóa hình', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'familiar_op', { op: 'toggle_transform', id: pickFam }, 'Đã đổi trạng thái Hóa Hình'); draw(); } }),
        kit.button({ text: 'Hồi phục', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'familiar_op', { op: 'heal', id: pickFam }, 'Đã hồi phục linh thú'); draw(); } }),
      );
      c4.append(famSel, famActs);
    } else {
      c4.append(kit.text({ text: 'Chưa có linh thú / khôi lỗi / cổ trùng nào.', variant: 'muted', size: 'sm' }));
    }
    wrap.append(c4);
  };

  draw();
}

// =========================================================================
// TAB 5: TÔNG MÔN, NHÂN MẠCH (NPC) & THẾ GIỚI / BÍ CẢNH
// =========================================================================
function renderTabTheGioi(box, tt) {
  const kit = wrapFastKit(tt.ui.kit);
  const wrap = document.createElement('div');
  wrap.className = 'tdcs-root';
  box.append(wrap);

  const world = tt.game?.env?.world;
  const allSlots = Array.isArray(world?.slots)
    ? world.slots.map((s) => (typeof s === 'string' ? s : s?.id)).filter(Boolean)
    : [];
  const slotList = allSlots
    .map((sid) => ({ sid, info: world?.info?.(sid) }))
    .filter((x) => x.info?.ten);

  const draw = () => {
    wrap.replaceChildren();
    const run = tt.state()?.run;
    if (!run) return;

    // 1. Tông môn & Danh vọng
    const c1 = document.createElement('div');
    c1.className = 'tdcs-card';
    const tmName = run.tongMon?.slot ? world?.info?.(run.tongMon.slot)?.ten || run.tongMon.slot : 'Tán tu';
    c1.append(kit.text({ text: `Tông môn (${tmName})`, variant: 'heading' }));

    const sectSlots = slotList.filter((x) => ['mon_phai', 'tong_mon', 'dai_tong_mon'].includes(x.info.loai));
    let pickSect = run.tongMon?.slot || sectSlots[0]?.sid || '';
    let pickRank = String(run.tongMon?.capBac ?? 4);
    const sRow = document.createElement('div');
    sRow.className = 'tdcs-row';
    sRow.append(
      kit.combobox({
        placeholder: 'Chọn Tông môn…',
        value: pickSect,
        options: sectSlots.map((x) => ({ value: x.sid, label: x.info.ten })),
        onChange: (v) => { pickSect = v; },
      }),
      kit.select({
        size: 'xs',
        value: pickRank,
        options: TONG_CAP,
        onChange: (v) => { pickRank = v; },
      }),
      kit.button({ text: 'Đặt tông môn', kind: 'flat', size: 'xs', onClick: () => { if (pickSect) { callAct(tt, 'sect_op', { op: 'join_sect', slot: pickSect, rank: Number(pickRank) }, 'Đã cập nhật Tông môn'); draw(); } } }),
      kit.button({ text: 'Rời tông', kind: 'ghost', size: 'xs', disabled: !run.tongMon, onClick: () => { callAct(tt, 'sect_op', { op: 'leave_sect' }, 'Đã rời khỏi Tông môn'); draw(); } }),
    );
    const fRow = document.createElement('div');
    fRow.className = 'tdcs-row';
    fRow.append(
      kit.button({ text: '+60 danh vọng', kind: 'flat', size: 'xs', onClick: () => callAct(tt, 'sect_op', { op: 'boost_fame', val: 60 }, 'Đã tăng +60 danh vọng') }),
      kit.button({ text: 'Xóa truy nã', kind: 'flat', size: 'xs', onClick: () => callAct(tt, 'sect_op', { op: 'clear_wanted' }, 'Đã xóa toàn bộ lệnh truy nã & cấm cửa') }),
    );
    c1.append(sRow, fRow);
    wrap.append(c1);

    // 2. Nhân mạch (NPC)
    const c2 = document.createElement('div');
    c2.className = 'tdcs-card';
    const npcs = Object.entries(run.npc || {});
    c2.append(kit.text({ text: `Nhân mạch (${npcs.length} người)`, variant: 'heading' }));

    if (npcs.length) {
      const npcRealms = getRealmNames(tt);
      let pickNpc = npcs[0][0];
      let npcRole = 'bang_huu';
      let npcRealm = 3;
      const npcCb = kit.combobox({
        placeholder: 'Gõ tên NPC / Cha mẹ / Đạo lữ…',
        value: pickNpc,
        options: npcs.map(([id, n]) => ({
          value: id,
          label: `${n.ten}${n.song ? '' : ' (Đã mất)'} · ${npcRealms[n.canhGioi] || n.canhGioi} · Hảo cảm ${n.haoCam}`,
        })),
        onChange: (v) => { pickNpc = v; },
      });
      npcCb.style.width = '100%';

      const nRow1 = document.createElement('div');
      nRow1.className = 'tdcs-row';
      nRow1.append(
        kit.button({ text: 'Hảo cảm 100', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'npc_op', { op: 'set_affinity', id: pickNpc, val: 100 }, 'Hảo cảm → 100'); draw(); } }),
        kit.button({ text: '+200 năm thọ', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'npc_op', { op: 'add_lifespan', id: pickNpc, years: 200 }, '+200 năm thọ nguyên cho NPC'); draw(); } }),
        kit.button({ text: 'Chữa / Hồi sinh', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'npc_op', { op: 'heal_revive', id: pickNpc }, 'Đã chữa thương / hồi sinh NPC'); draw(); } }),
        kit.button({ text: 'Xóa thù', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'npc_op', { op: 'clear_grudge', id: pickNpc }, 'Đã xóa thù hận với NPC này'); draw(); } }),
      );
      const nRow2 = document.createElement('div');
      nRow2.className = 'tdcs-row';
      nRow2.append(
        kit.select({ size: 'xs', value: npcRole, options: DANH_PHAN_NPC, onChange: (v) => { npcRole = v; } }),
        kit.button({ text: 'Đặt danh phận', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'npc_op', { op: 'set_role', id: pickNpc, role: npcRole }, 'Đã đổi danh phận NPC'); draw(); } }),
        kit.select({ size: 'xs', value: String(npcRealm), options: npcRealms.map((t, i) => ({ value: String(i), label: t })), onChange: (v) => { npcRealm = Number(v) || 0; } }),
        kit.button({ text: 'Đặt cảnh giới', kind: 'flat', size: 'xs', onClick: () => { callAct(tt, 'npc_op', { op: 'set_realm', id: pickNpc, realm: npcRealm, stage: 1 }, 'Đã đặt cảnh giới NPC'); draw(); } }),
      );
      c2.append(npcCb, nRow1, nRow2);
    } else {
      c2.append(kit.text({ text: 'Chưa quen ai trong kiếp này.', variant: 'muted', size: 'sm' }));
    }
    wrap.append(c2);

    // 3. Thế giới & Bí cảnh
    const c3 = document.createElement('div');
    c3.className = 'tdcs-card';
    c3.append(kit.text({ text: 'Bản đồ & Dịch chuyển', variant: 'heading' }));

    let pickDest = '';
    const tpRow = document.createElement('div');
    tpRow.className = 'tdcs-row';
    const destCb = kit.combobox({
      placeholder: 'Gõ tên địa danh muốn dịch chuyển tới…',
      options: slotList.map((x) => ({ value: x.sid, label: `${x.info.ten} (${x.info.loai})` })),
      onChange: (v) => { pickDest = v || ''; },
    });
    destCb.style.flex = '1';
    tpRow.append(
      destCb,
      kit.button({
        text: 'Dịch chuyển',
        kind: 'primary',
        size: 'sm',
        onClick: () => {
          if (!pickDest) { tt.ui.toast('Hãy chọn địa danh trước'); return; }
          callAct(tt, 'world_op', { op: 'teleport', slot: pickDest }, `Đã tới ${world?.info?.(pickDest)?.ten || pickDest}`);
        },
      }),
    );

    const wBtns = document.createElement('div');
    wBtns.className = 'tdcs-row';
    wBtns.append(
      kit.button({ text: 'Mở sáng bản đồ', kind: 'flat', size: 'xs', onClick: () => callAct(tt, 'world_op', { op: 'reveal_map' }, 'Đã mở sáng toàn bộ địa danh & sương mù') }),
      kit.button({ text: 'Xóa hồi chiêu bí cảnh', kind: 'flat', size: 'xs', onClick: () => callAct(tt, 'world_op', { op: 'reset_realms_cd' }, 'Đã xóa hồi chiêu Bí cảnh') }),
      kit.button({ text: 'Đầy tích lũy trứng thú', kind: 'flat', size: 'xs', onClick: () => callAct(tt, 'world_op', { op: 'set_pity', group: 'saint_egg', val: 100 }, 'Đã nạp tích lũy Trứng Thánh Thú lên 100') }),
    );
    c3.append(tpRow, wBtns);
    wrap.append(c3);
  };

  draw();
}


export const subMod = __subModQueue[0] || null;
