const __subModQueue = [];
// Vạn Kiếp Cẩm Nang — Sổ tay tra nhanh ngoại tuyến + Máy tính % Đột phá & Luyện chế 4 nghề (không khóa Tỉ thí)
import { WIKI_CATS } from './lib/wiki_data.js';
import {
  MOD_ID,
  loadAlertCfg,
  saveAlertCfg,
  collectAlerts,
  buildPersonalBrief,
  QUICK_SHEETS,
} from './lib/advisor.js';
import {
  CRAFT_PROFS,
  calcBreakthroughView,
  calcCraftingView,
  calcCraftExamView,
  calcItemUpgradeView,
  calcFamiliarRitualView,
  calcFireAndFamiliarView,
} from './lib/calculators.js';

let alertCfg = loadAlertCfg();
let pendingArticleId = null;
let pendingTab = null;

const KEY_UI_PREFS = `mod:${MOD_ID}:ui_prefs`;
function loadUiPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY_UI_PREFS) || 'null');
    if (raw && typeof raw === 'object') {
      return {
        activeTab: typeof raw.activeTab === 'string' ? raw.activeTab : 'kiep_nay',
        craftFilter: typeof raw.craftFilter === 'string' ? raw.craftFilter : 'all',
        craftVenueMode: typeof raw.craftVenueMode === 'string' ? raw.craftVenueMode : 'auto',
        activeCat: typeof raw.activeCat === 'string' ? raw.activeCat : 'all',
      };
    }
  } catch {}
  return { activeTab: 'kiep_nay', craftFilter: 'all', craftVenueMode: 'auto', activeCat: 'all' };
}
const uiPrefs = loadUiPrefs();
function saveUiPrefs() {
  try { localStorage.setItem(KEY_UI_PREFS, JSON.stringify(uiPrefs)); } catch {}
}

if (typeof window !== 'undefined') {
  window.__vkCamNangActive = true;
}

const ICON_BOOK_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 0 4 22V5.5z"/>' +
  '<path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5a2.5 2.5 0 0 1 2.5 2V5.5z"/>' +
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

function stripVi(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

__subModQueue.push({
  id: MOD_ID,
  ready(tt, mod) {
    let activeModal = null;
    const setNavActive = (on) => {
      document.querySelectorAll('button[data-nav-id="van_kiep_cam_nang"]').forEach((b) => {
        b.classList.toggle('dang-mo', !!on);
      });
    };
    const openHandbookModal = (tabId = null, articleId = null, toggle = false) => {
      if (toggle && activeModal) {
        try { activeModal.close(); } catch {}
        activeModal = null;
        setNavActive(false);
        return;
      }
      pendingTab = tabId;
      pendingArticleId = articleId;
      try { activeModal?.close?.(); } catch {}
      const h = mod.ui.kit.modal({
        title: 'Vạn Kiếp Cẩm Nang',
        size: 'lg',
        closeOnBackdrop: true,
        mount(el) { return mountHandbookPanel(el, tt); },
      });
      activeModal = h;
      setNavActive(true);
      h?.closed?.then?.(() => {
        if (activeModal === h) {
          activeModal = null;
          setNavActive(false);
        }
      });
    };

    const openHandbook = (tabId = null, articleId = null) => {
      openHandbookModal(tabId, articleId, false);
    };

    mountTopHudNavButton({
      id: 'van_kiep_cam_nang',
      order: 20,
      label: 'Cẩm nang',
      tip: 'Vạn Kiếp Cẩm Nang & Đồ Giám: sổ tay, tra đồ theo cảnh giới, nhắc hớ và tính %',
      iconSvg: ICON_BOOK_SVG,
      onClick: () => openHandbookModal(null, null, true),
    });
    if (typeof window !== 'undefined') window.__tddtOpenCamNang = (tabId = null, articleId = null) => openHandbookModal(tabId, articleId, false);

    mod.ui.addPanel({
      id: 'cam_nang',
      title: 'Sổ tay & Tính %',
      mount(el) {
        return mountHandbookPanel(el, tt);
      },
    });

    // Dòng nhắc hớ gọn ở cuối khối Chỉ số nhân vật
    mod.ui.addSlot('characterStats', {
      id: 'nhac_ho_nv',
      mount(el) {
        const draw = () => {
          el.replaceChildren();
          const list = collectAlerts(tt, alertCfg).filter((a) => ['dot_pha', 'kinh_mach', 'di_hoa', 'tam_ma_tong'].includes(a.cat));
          if (!list.length) return;
          const top = list[0];
          const bar = document.createElement('div');
          bar.className = 'vkcn-inline-banner';
          const txt = document.createElement('span');
          txt.textContent = `${top.title}${list.length > 1 ? ` (+${list.length - 1})` : ''}`;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn-act btn-flat btn-xs vkcn-inline-btn';
          btn.textContent = 'Cẩm nang';
          btn.onclick = () => openHandbook('tra_nhanh', top.article || null);
          bar.append(txt, btn);
          el.append(bar);
        };
        draw();
        return tt.subscribe(draw);
      },
    });

    // Gắn nút mở nhanh ngay trên màn Luyện chế, Đột phá, Dị hỏa, Ngự linh (chỉ đọc DOM, không mod.patch)
    attachContextualObserver(tt, openHandbook);
  },
});

function attachContextualObserver(tt, openHandbook) {
  if (typeof document === 'undefined' || !document.body) return;
  const MARK = 'vkcn-ctx-tip';

  const makeBanner = (label, btnText, tabId, articleId = null) => {
    const bar = document.createElement('div');
    bar.className = `vkcn-inline-banner ${MARK}`;
    const txt = document.createElement('span');
    txt.textContent = label;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-act btn-flat btn-xs vkcn-inline-btn';
    btn.textContent = btnText;
    btn.onclick = (ev) => {
      ev.stopPropagation();
      openHandbook(tabId, articleId);
    };
    bar.append(txt, btn);
    return bar;
  };

  const detectCraftBannerText = (craftPane) => {
    const dlg = craftPane.closest('.ui-modal, .hud-popup, [role="dialog"]') || craftPane.parentElement;
    const headTxt = (dlg?.querySelector('h1, h2, .ui-modal-title, .ui-tabs [aria-selected="true"]')?.textContent || '').toLowerCase();
    const hoaTxt = (craftPane.querySelector('.lc-hoa, .lc-dd-hoa')?.textContent || '').toLowerCase();
    if (headTxt.includes('chế phù') || headTxt.includes('phù') || hoaTxt.includes('vẽ') || hoaTxt.includes('bút')) {
      return 'Xem tỉ lệ thành công, phản phệ và hạng Thượng theo 3 mức vẽ phù';
    }
    if (headTxt.includes('trận') || hoaTxt.includes('khắc trận') || hoaTxt.includes('bày trận')) {
      return 'Xem tỉ lệ thành công, hỏng trận và hạng Thượng theo 3 mức khắc trận';
    }
    if (headTxt.includes('luyện bảo') || headTxt.includes('luyện khí')) {
      return 'Xem tỉ lệ thành công, hỏng nặng và hạng Thượng theo 3 mức rèn lửa';
    }
    return 'Xem tỉ lệ thành công, hỏng nặng và hạng Thượng theo 3 mức lửa';
  };

  const attachBestCatalystBtn = (craftPane) => {
    const dl = craftPane.querySelector('.lc-lieu');
    if (!dl) return;
    const dts = [...dl.querySelectorAll('dt')];
    const danDt = dts.find((d) => (d.textContent || '').trim().toLowerCase().includes('dẫn dược'));
    if (!danDt) return;
    const dd = danDt.nextElementSibling;
    if (!dd || dd.tagName !== 'DD') return;
    const selBtn = dd.querySelector('button.ui-select');
    if (!selBtn) {
      dd.querySelector('.vkcn-auto-dan-btn')?.remove();
      return;
    }
    if (dd.querySelector('.vkcn-auto-dan-btn')) return;

    dd.style.display = 'flex';
    dd.style.alignItems = 'center';
    dd.style.gap = '6px';
    dd.style.flexWrap = 'wrap';
    selBtn.style.flex = '1 1 160px';

    const autoBtn = document.createElement('button');
    autoBtn.type = 'button';
    autoBtn.className = 'btn-act btn-flat btn-xs vkcn-auto-dan-btn';
    autoBtn.textContent = 'Chọn hợp nhất';
    autoBtn.title = 'Tự quét túi và chọn dẫn dược cùng hệ (giảm hỏng) hoặc tương sinh (tăng ra hạng Trung), bỏ qua đồ khắc hệ';
    autoBtn.onclick = (ev) => {
      ev.stopPropagation();
      // Mở danh sách thả xuống gốc của game rồi chọn đúng mục tối ưu nhất theo nhãn quan hệ thật của 0.3.5n
      selBtn.click();
      requestAnimationFrame(() => {
        const menus = [...document.querySelectorAll('.ui-select-menu, .ui-popup [role="listbox"], [role="listbox"]')];
        const menu = menus[menus.length - 1];
        if (!menu) return;
        const opts = [...menu.querySelectorAll('[role="option"], button')];
        if (!opts.length) return;

        let bestEl = null;
        let bestScore = -999;
        let noneEl = null;
        for (const opt of opts) {
          const tx = (opt.textContent || '').trim();
          const low = tx.toLowerCase();
          if (low.includes('không dùng') || tx === '—' || !tx) {
            noneEl = opt;
            continue;
          }
          if (low.includes('khắc hệ') || low.includes('không có tác dụng')) continue;
          let score = 0;
          if (low.includes('cùng hệ')) score = 100;
          else if (low.includes('hạng hạ thành trung') || low.includes('tương sinh') || low.includes('hợp hệ')) score = 60;
          else score = 10;
          if (score > bestScore) {
            bestScore = score;
            bestEl = opt;
          }
        }
        if (bestEl && bestScore > 0) {
          const pickedLabel = (bestEl.textContent || '').trim();
          bestEl.click();
          tt.ui?.toast?.(`Đã chọn dẫn dược hợp nhất: ${pickedLabel}`);
        } else if (noneEl) {
          noneEl.click();
          tt.ui?.toast?.('Không có dẫn dược hợp hệ trong túi — giữ "không dùng" để tránh tăng tỉ lệ hỏng.');
        } else {
          selBtn.click();
          tt.ui?.toast?.('Trong túi hiện không có dẫn dược hợp hệ cho món này.');
        }
      });
    };
    dd.append(autoBtn);
  };

  const scan = () => {
    const craftPane = document.querySelector('.lc-than');
    const dpAnchor = document.querySelector('.dp-tabs, .dp-nguon');
    const famPane = document.querySelector('.ui-familiar .fam-views, .ui-familiar');
    const firePane = document.querySelector('.bm-ds');
    if (!craftPane && !dpAnchor && !famPane && !firePane) return;

    const alerts = collectAlerts(tt, alertCfg);

    // 1. Màn Luyện chế (.lc-than) — tự đổi câu theo đúng nghề (không báo "lửa" ở Chế phù / Trận pháp) + nút Chọn hợp nhất cho Dẫn dược
    if (craftPane && craftPane.parentElement) {
      const wantLabel = detectCraftBannerText(craftPane);
      const existing = craftPane.parentElement.querySelector(`.${MARK}`);
      if (!existing) {
        const bar = makeBanner(wantLabel, 'Tính %', 'tinh_pct');
        craftPane.parentElement.insertBefore(bar, craftPane);
      } else {
        const span = existing.querySelector('span');
        if (span && span.textContent !== wantLabel) span.textContent = wantLabel;
      }
      attachBestCatalystBtn(craftPane);
    }

    // 2. Màn Đột phá (.dp-tabs / .dp-nguon — bỏ qua nếu đang nằm bên trong màn Luyện chế .lc-than)
    const inCraftModal = dpAnchor?.closest('.ui-modal, .hud-popup, [role="dialog"]')?.querySelector('.lc-than');
    if (dpAnchor && !inCraftModal && dpAnchor.parentElement && !dpAnchor.parentElement.querySelector(`.${MARK}`)) {
      const a = alerts.find((x) => x.cat === 'dot_pha');
      const label = a ? `${a.title} — ${a.text}` : 'Xem tỉ lệ đột phá và xác suất ra phẩm trước khi xung kích';
      dpAnchor.parentElement.insertBefore(makeBanner(label, 'Tính %', 'tinh_pct', a?.article || null), dpAnchor);
    }

    // 3. Màn Ngự linh (.ui-familiar)
    if (famPane && !famPane.querySelector(`.${MARK}`)) {
      const a = alerts.find((x) => x.cat === 'ngu_linh');
      if (a) famPane.prepend(makeBanner(`${a.title} — ${a.text}`, 'Xem mẹo', 'tra_nhanh', a.article || null));
    }

    // 4. Màn Dị hỏa (.bm-ds)
    if (firePane && !firePane.querySelector(`.${MARK}`)) {
      const a = alerts.find((x) => x.cat === 'di_hoa');
      if (a) firePane.prepend(makeBanner(`${a.title} — ${a.text}`, 'Xem mẹo', 'tra_nhanh', a.article || null));
    }
  };

  if (typeof window !== 'undefined' && window.__tddtBus) {
    window.__tddtBus.onDom('vkcn:ctx', scan, { pauseOnModal: true });
  } else {
    let queued = false;
    const obs = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        scan();
      });
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }
}

function mountHandbookPanel(el, tt) {
  const kit = tt.ui.kit;
  const root = document.createElement('div');
  root.className = 'vkcn-root';
  el.append(root);

  let activeTab = pendingTab || (pendingArticleId ? 'tra_nhanh' : uiPrefs.activeTab || 'kiep_nay');
  pendingTab = null;

  const render = () => {
    root.replaceChildren();
    const extraTabs = (typeof window !== 'undefined' && Array.isArray(window.__vkCamNangExtraTabs))
      ? window.__vkCamNangExtraTabs
          .filter((t) => t && t.id && typeof t.mount === 'function')
          .map((t) => ({ id: t.id, title: t.title || t.id, mount: (b) => t.mount(b, tt) }))
      : [];
    const doGiamTab = extraTabs.find((t) => t.id === 'do_giam');
    const otherExtraTabs = extraTabs.filter((t) => t.id !== 'do_giam');
    const allTabs = [
      { id: 'kiep_nay', title: 'Kiếp này', mount: (b) => renderKiepNay(b, tt, (aid) => { pendingArticleId = aid; activeTab = 'tra_nhanh'; uiPrefs.activeTab = 'tra_nhanh'; saveUiPrefs(); render(); }) },
      ...(doGiamTab ? [doGiamTab] : []),
      { id: 'tinh_pct', title: 'Tính %', mount: (b) => renderTinhPct(b, tt) },
      { id: 'tra_nhanh', title: 'Tra nhanh', mount: (b) => renderTraNhanh(b, tt) },
      { id: 'bang_meo', title: 'Bảng mẹo', mount: (b) => renderBangMeo(b, tt) },
      ...otherExtraTabs,
    ];
    if (!allTabs.some((t) => t.id === activeTab)) activeTab = 'kiep_nay';
    root.append(
      kit.tabs({
        value: activeTab,
        variant: 'underline',
        onChange: (id) => {
          activeTab = id;
          uiPrefs.activeTab = id;
          saveUiPrefs();
        },
        tabs: allTabs,
      }),
    );
  };

  render();
  return () => {};
}

// =========================================================================
// TAB 1: LỘ TRÌNH KIẾP NÀY & NHẮC HỚ
// =========================================================================
function renderKiepNay(box, tt, openArticle) {
  const kit = tt.ui.kit;
  const wrap = document.createElement('div');
  wrap.className = 'vkcn-root';
  box.append(wrap);

  const brief = buildPersonalBrief(tt);
  if (!brief) {
    wrap.append(kit.empty({ text: 'Vào một kiếp để xem gợi ý lộ trình và các lưu ý cho nhân vật hiện tại.' }));
  } else {
    const card = document.createElement('div');
    card.className = 'vkcn-card';
    card.append(
      kit.text({ text: `${brief.ten} — ${brief.canhGioi}`, variant: 'heading' }),
      kit.row({ label: 'Linh căn', value: `${brief.linhCan} · ${brief.heText}` }),
      kit.row({ label: 'Thể chất', value: brief.theChat }),
      kit.text({ text: `Hướng chơi hợp hệ: ${brief.buildHint}`, size: 'sm', block: true }),
      kit.text({ text: `Trọng tâm ${brief.canhGioi}: ${brief.roadmap.mucTieu}`, bold: true, size: 'sm', block: true }),
    );
    for (const line of brief.roadmap.viecNenLam) {
      const p = document.createElement('div');
      p.className = 'vkcn-p';
      p.textContent = `• ${line}`;
      card.append(p);
    }
    wrap.append(card);

    const alerts = collectAlerts(tt, alertCfg);
    const alertCard = document.createElement('div');
    alertCard.className = 'vkcn-card';
    alertCard.append(kit.text({ text: `Lưu ý hiện tại (${alerts.length})`, variant: 'heading' }));
    if (!alerts.length) {
      const ok = document.createElement('div');
      ok.className = 'vkcn-alert is-good';
      ok.textContent = 'Chưa thấy lỗi hay điểm dễ hớ nào ở thời điểm hiện tại.';
      alertCard.append(ok);
    } else {
      for (const a of alerts) {
        const div = document.createElement('div');
        div.className = `vkcn-alert ${a.tone === 'gold' ? 'is-gold' : ''}`;
        const hd = document.createElement('div');
        hd.className = 'vkcn-alert-head';
        const t = document.createElement('span');
        t.textContent = a.title;
        hd.append(t);
        if (a.article) {
          const lnk = document.createElement('button');
          lnk.type = 'button';
          lnk.className = 'btn-act btn-flat btn-xs vkcn-inline-btn';
          lnk.textContent = 'Xem bài';
          lnk.onclick = () => openArticle(a.article);
          hd.append(lnk);
        }
        const body = document.createElement('div');
        body.textContent = a.text;
        div.append(hd, body);
        alertCard.append(div);
      }
    }
    wrap.append(alertCard);
  }

  const cfgCard = document.createElement('div');
  cfgCard.className = 'vkcn-card';
  cfgCard.append(kit.text({ text: 'Bật tắt nhắc nhở', variant: 'heading' }));
  const items = [
    ['dot_pha', 'Đột phá (Ý cảnh Dị Anh, Đan Thượng phẩm, Tâm ma, Đạo chướng)'],
    ['kinh_mach', 'Kinh mạch (Điểm nghịch, Đứt mạch, Vượt trần Đan điền)'],
    ['di_hoa', 'Dị hỏa (Chưa luyện hóa, Hỏa độc cao)'],
    ['ngu_linh', 'Ngự linh (Hóa hình Nguyên Anh, Cổ trùng đói)'],
    ['tam_ma_tong', 'Tâm ma cao & Bảo vật mượn tông môn'],
  ];
  for (const [key, label] of items) {
    cfgCard.append(
      kit.toggle({
        label,
        checked: !!alertCfg[key],
        onChange: (on) => {
          alertCfg = { ...alertCfg, [key]: on };
          saveAlertCfg(alertCfg);
        },
      }),
    );
  }
  wrap.append(cfgCard);
}

// =========================================================================
// TAB 2: MÁY TÍNH % TRỰC TIẾP (ĐỘT PHÁ · LUYỆN CHẾ 4 NGHỀ · DỊ HỎA / NGỰ LINH)
// =========================================================================
function renderTinhPct(box, tt) {
  const kit = tt.ui.kit;
  const wrap = document.createElement('div');
  wrap.className = 'vkcn-root';
  box.append(wrap);

  let craftFilter = uiPrefs.craftFilter || 'all';
  let craftVenueMode = uiPrefs.craftVenueMode || 'auto';

  const pctToneClass = (pct, prefix) => (pct >= 75 ? `${prefix}hi` : pct >= 40 ? `${prefix}mid` : `${prefix}lo`);
  const kpiToneClass = (pct) => (pct >= 75 ? 'is-high' : pct >= 40 ? 'is-mid' : 'is-low');

  const draw = () => {
    wrap.replaceChildren();
    try {
      if (!tt.state?.()?.run?.nhanVat) {
        wrap.append(kit.empty({ text: 'Vào một kiếp để tính tỉ lệ Đột phá và Luyện chế theo đúng chỉ số nhân vật.' }));
        return;
      }

      // 1. Đột phá cảnh giới kế tiếp
      const bt = calcBreakthroughView(tt);
      const btCard = document.createElement('div');
      btCard.className = 'vkcn-card';
      btCard.append(kit.text({ text: bt.available ? `Đột phá lên ${bt.nextRealmName}` : 'Đột phá cảnh giới', variant: 'heading' }));
      if (!bt.available) {
        btCard.append(kit.text({ text: bt.reason || 'Không có dữ liệu.', variant: 'muted', size: 'sm' }));
      } else {
        const kpi = document.createElement('div');
        kpi.className = 'vkcn-kpi-grid';
        const addKpi = (lbl, pctNum, sub) => {
          const cell = document.createElement('div');
          cell.className = `vkcn-kpi${pctNum >= 90 ? ' is-elite' : ''}`;
          cell.innerHTML = `<div class="vkcn-kpi-lbl">${lbl}</div><div class="vkcn-kpi-val ${kpiToneClass(pctNum)}">${pctNum}%</div>${sub ? `<div class="vkcn-kpi-sub">${sub}</div>` : ''}`;
          kpi.append(cell);
        };
        addKpi('Xung kích trần', bt.basePct, 'Chưa dùng đan');
        addKpi(
          'Dùng đan sẵn trong túi',
          bt.withPillsPct,
          bt.withPillsNames.length ? bt.withPillsNames.join(' + ') : 'Túi chưa có đan đột phá',
        );
        if (bt.withSiteRentPct > bt.withPillsPct) {
          addKpi('Thêm mượn linh mạch', bt.withSiteRentPct, 'Linh khí cao nhất');
        }
        btCard.append(kpi);

        const g = bt.withPillsGrades || bt.baseGrades;
        if (g && bt.nextRealm >= 2) {
          const gl = document.createElement('div');
          gl.className = 'vkcn-p';
          gl.textContent = `Khả năng ra phẩm (nếu thành): Hoàn Mỹ ${g.hoan_my}% · Thượng ${g.thuong}% · Trung ${g.trung}% · Hạ ${g.ha}%`;
          btCard.append(gl);
        }
        if (bt.blockReason) {
          const blk = document.createElement('div');
          blk.className = 'vkcn-alert';
          blk.textContent = `Đang bị chặn: ${bt.blockReason}`;
          btCard.append(blk);
        }
        if (bt.baseSources.length) {
          const det = document.createElement('div');
          det.className = 'vkcn-p';
          det.style.opacity = '0.88';
          det.textContent = 'Chi tiết nguồn tỉ lệ trần: ' + bt.baseSources.map((s) => `${s.label} (${s.pct >= 0 ? '+' : ''}${s.pct}%)`).join(' · ');
          btCard.append(det);
        }
      }
      wrap.append(btCard);

      // 2. Luyện chế 4 nghề (Đan · Phù · Bảo · Trận)
      const cr = calcCraftingView(tt, craftFilter, craftVenueMode);
      const crCard = document.createElement('div');
      crCard.className = 'vkcn-card';
      crCard.append(kit.text({ text: 'Luyện chế 4 nghề', variant: 'heading' }));

      if (cr.available) {
        const venueBar = document.createElement('div');
        venueBar.className = 'vkcn-venue-bar';
        const vTxt = document.createElement('span');
        const vName = cr.venue?.ten || 'Tự luyện';
        const vBonus = Number(cr.venue?.diem) ? ` (${cr.venue.diem > 0 ? '+' : ''}${cr.venue.diem} điểm lò)` : '';
        const vFurnace = cr.venue?.lo ? ` · Lò cấp ${cr.venue.lo}` : '';
        vTxt.textContent = `Tính theo: ${vName}${vBonus}${vFurnace} · Chưa cộng phụ liệu vượt phẩm & dẫn dược`;
        venueBar.append(vTxt);

        if (cr.canUseSectRooms || cr.venueSource === 'open') {
          const vBtns = document.createElement('div');
          vBtns.className = 'vkcn-cat-bar';
          const modes = [
            { id: 'auto', label: cr.venueSource === 'open' ? 'Lò đang mở' : 'Tại chỗ' },
            ...(cr.canUseSectRooms
              ? [
                  { id: 'dan_phong', label: 'Đan phòng' },
                  { id: 'khi_phong', label: 'Khí phòng' },
                ]
              : []),
          ];
          for (const m of modes) {
            const vb = document.createElement('button');
            vb.type = 'button';
            vb.className = 'vkcn-chip' + (craftVenueMode === m.id ? ' is-on' : '');
            vb.textContent = m.label;
            vb.onclick = () => {
              craftVenueMode = m.id;
              uiPrefs.craftVenueMode = m.id;
              saveUiPrefs();
              draw();
            };
            vBtns.append(vb);
          }
          venueBar.append(vBtns);
        }
        crCard.append(venueBar);

        const pRow = document.createElement('div');
        pRow.className = 'vkcn-cat-bar';
        for (const p of cr.profs) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'vkcn-chip' + (craftFilter === p.id ? ' is-on' : '');
          const paceWarn = p.rank >= 0 && !p.keepsPace ? ' (!)' : '';
          b.textContent = `${p.name}: ${p.rankName}${p.insights ? ` · ${p.insights} tâm đắc` : ''}${paceWarn}`;
          b.onclick = () => {
            craftFilter = craftFilter === p.id ? 'all' : p.id;
            uiPrefs.craftFilter = craftFilter;
            saveUiPrefs();
            draw();
          };
          pRow.append(b);
        }
        crCard.append(pRow);

        const lagging = cr.profs.filter((p) => p.rank >= 0 && !p.keepsPace);
        if (lagging.length) {
          const warn = document.createElement('div');
          warn.className = 'vkcn-alert is-gold';
          warn.textContent = `Nghề chưa kịp cảnh giới (${lagging.map((p) => p.name).join(', ')}): nên thi lên bậc trước khi đột phá để không mất suất chọn Tâm đắc nghề.`;
          crCard.append(warn);
        }

        if (!cr.recipes.length) {
          crCard.append(kit.text({ text: 'Chưa thuộc bí phương nào trong nhóm nghề đang chọn.', variant: 'muted', size: 'sm' }));
        } else {
          const fireLabels = {
            luyen_dan: ['Văn hỏa', 'Trung hỏa', 'Vũ hỏa'],
            che_phu: ['Chậm bút', 'Thường bút', 'Một hơi'],
            luyen_bao: ['Nung lâu', 'Tôi rèn', 'Huyết luyện'],
            tran_phap: ['Khắc chậm', 'Khắc đều', 'Khắc gấp'],
          }[craftFilter] || ['Mức nhẹ', 'Mức vừa', 'Mức mạnh'];

          const tbl = document.createElement('table');
          tbl.className = 'vkcn-table';
          tbl.innerHTML = `<thead><tr><th>Bí phương</th><th>${fireLabels[0]}</th><th>${fireLabels[1]}</th><th>${fireLabels[2]}</th><th>Sẵn</th></tr></thead>`;
          const tb = document.createElement('tbody');
          for (const r of cr.recipes.slice(0, 14)) {
            const tr = document.createElement('tr');
            const fmtFire = (f) => {
              if (!f) return '—';
              const tone = pctToneClass(f.successPct, 'vkcn-pct-');
              const detail = `${f.thuongPct > 0 ? `Thượng ${f.thuongPct}%` : `Trung ${f.trungPct}%`}${f.heavyFailPct > 0 ? ` · nổ ${f.heavyFailPct}%` : ''}`;
              return `<span class="${tone}">${f.successPct}%</span> <span class="vkcn-sub-meta">(${detail})</span>`;
            };
            tr.innerHTML = `<td><strong>${r.name}</strong><div class="vkcn-sub-meta">${r.profName}${r.canHigh ? '' : ' · chưa mở Thượng'}</div></td>`
              + `<td>${fmtFire(r.fires[0])}</td>`
              + `<td>${fmtFire(r.fires[1])}</td>`
              + `<td>${fmtFire(r.fires[2])}</td>`
              + `<td>${r.maxBatch > 0 ? `${r.maxBatch} mẻ` : 'Thiếu'}</td>`;
            tb.append(tr);
          }
          tbl.append(tb);
          const tw = document.createElement('div');
          tw.style.overflowX = 'auto';
          tw.append(tbl);
          crCard.append(tw);
        }
      }
      wrap.append(crCard);

      // 3. Khảo hạch thăng bậc 4 nghề (Đan sư · Phù sư · Khí sư · Trận sư)
      const ex = calcCraftExamView(tt);
      if (ex.available && ex.rows.length) {
        const exCard = document.createElement('div');
        exCard.className = 'vkcn-card';
        exCard.append(kit.text({ text: 'Khảo hạch thăng bậc 4 nghề (Đan · Phù · Khí · Trận)', variant: 'heading' }));
        const tbl = document.createElement('table');
        tbl.className = 'vkcn-table';
        tbl.innerHTML = '<thead><tr><th>Nghề & Bậc</th><th>Điều kiện & Thành tích chắc đỗ</th><th>Tỉ lệ đỗ (3 mức lửa)</th></tr></thead>';
        const tb = document.createElement('tbody');
        for (const r of ex.rows) {
          const tr = document.createElement('tr');
          let condHtml = '';
          let oddsHtml = '';
          if (r.rank < 0) {
            condHtml = `<div class="vkcn-sub-meta">Chưa vào nghề. ${r.hint}</div>`;
            oddsHtml = '<span class="vkcn-sub-meta">Chưa nhập môn</span>';
          } else if (r.isMax) {
            condHtml = '<span class="vkcn-pct-hi">Đã đạt bậc tối đa</span>';
            oddsHtml = '—';
          } else {
            const parts = [];
            if (r.feat) {
              parts.push(
                r.feat.done
                  ? `<span class="vkcn-pct-hi">Đủ thành tích chắc đỗ 100% (${r.feat.have}/${r.feat.need} mẻ Thượng)</span>`
                  : `Thành tích chắc đỗ: ${r.feat.have}/${r.feat.need} mẻ Thượng`,
              );
            }
            if (r.feeLt > 0) parts.push(`Lệ phí: ${r.feeLt.toLocaleString('vi-VN')} LT${r.feeCh > 0 ? ` hoặc ${r.feeCh} cống hiến` : ''}`);
            if (r.blockers.length) {
              parts.push(`<span class="vkcn-pct-lo">Còn thiếu: ${r.blockers.join('; ')}</span>`);
            } else {
              parts.push('<span class="vkcn-pct-hi">Đủ điều kiện dự thi</span>');
            }
            parts.push(`<span class="vkcn-sub-meta">${r.hint}</span>`);
            condHtml = parts.join('<br>');

            if (r.oddsByFire.length) {
              oddsHtml = r.oddsByFire
                .map((f) => {
                  const tone = pctToneClass(f.passPct, 'vkcn-pct-');
                  return `${f.label}: <span class="${tone}">${f.passPct}%</span>${f.heavyFailPct > 0 ? ` <span class="vkcn-sub-meta">(nổ ${f.heavyFailPct}%)</span>` : ''}`;
                })
                .join('<br>');
            } else {
              oddsHtml = '<span class="vkcn-sub-meta">Chưa đủ dữ liệu</span>';
            }
          }
          tr.innerHTML = `<td><strong>${r.name}</strong><div class="vkcn-sub-meta">${r.rankName}${r.rank >= 0 && !r.isMax ? ` → ${r.nextRankName}` : ''}</div></td><td>${condHtml}</td><td>${oddsHtml}</td>`;
          tb.append(tr);
        }
        tbl.append(tb);
        const tw = document.createElement('div');
        tw.style.overflowX = 'auto';
        tw.append(tbl);
        exCard.append(tw);
        wrap.append(exCard);
      }

      // 4. Tế luyện / Nâng cấp pháp khí & mở ô túi trữ vật
      const up = calcItemUpgradeView(tt);
      if (up.available && up.items.length) {
        const upCard = document.createElement('div');
        upCard.className = 'vkcn-card';
        upCard.append(kit.text({ text: 'Nâng cấp pháp khí & túi trữ vật trong túi', variant: 'heading' }));
        const tbl = document.createElement('table');
        tbl.className = 'vkcn-table';
        tbl.innerHTML = '<thead><tr><th>Vật phẩm</th><th>Bước nâng</th><th>Tỉ lệ</th><th>Nguyên liệu / Thuê thợ</th></tr></thead>';
        const tb = document.createElement('tbody');
        for (const it of up.items) {
          const tr = document.createElement('tr');
          const tone = pctToneClass(it.chancePct, 'vkcn-pct-');
          const costParts = [];
          if (it.matNeed > 0) costParts.push(`Nguyên liệu ~${it.matNeed.toLocaleString('vi-VN')} LT`);
          if (it.smithFee > 0) costParts.push(`Thuê thợ ${it.smithFee.toLocaleString('vi-VN')} LT`);
          if (it.selfBlock) costParts.push(`Tự làm: ${it.selfBlock}`);
          tr.innerHTML = `<td><strong>${it.name}</strong></td><td>${it.stepLabel}</td><td><span class="${tone}">${it.chancePct}%</span></td><td><span class="vkcn-sub-meta">${costParts.join(' · ') || 'Đủ điều kiện'}</span></td>`;
          tb.append(tr);
        }
        tbl.append(tb);
        const tw = document.createElement('div');
        tw.style.overflowX = 'auto';
        tw.append(tbl);
        upCard.append(tw);
        wrap.append(upCard);
      }

      // 5. Nghi thức Ngự linh (Luyện khôi / Ấp trứng / Luyện thi / Phục chế bản vẽ)
      const rit = calcFamiliarRitualView(tt);
      if (rit.available && rit.items.length) {
        const ritCard = document.createElement('div');
        ritCard.className = 'vkcn-card';
        ritCard.append(kit.text({ text: 'Nghi thức Ngự linh sẵn nguyên liệu trong túi', variant: 'heading' }));
        const tbl = document.createElement('table');
        tbl.className = 'vkcn-table';
        tbl.innerHTML = '<thead><tr><th>Nghi thức & Chủ liệu</th><th>Kết quả</th><th>Tư chất cao</th><th>Thời gian / Phí</th></tr></thead>';
        const tb = document.createElement('tbody');
        for (const it of rit.items) {
          const tr = document.createElement('tr');
          const pctHtml = it.isBlueprint
            ? '<span class="vkcn-pct-hi">Mở bản vẽ mới</span>'
            : (it.topPct !== null ? `<span class="${pctToneClass(it.topPct, 'vkcn-pct-')}">${it.topPct}%</span>` : '—');
          const costTxt = [it.years !== null ? `${it.years} năm` : '', it.cost !== null && it.cost > 0 ? `${it.cost.toLocaleString('vi-VN')} LT` : ''].filter(Boolean).join(' · ');
          tr.innerHTML = `<td><strong>${it.ritualName}</strong><div class="vkcn-sub-meta">${it.mainName}</div></td><td>${it.outName}</td><td>${pctHtml}</td><td><span class="vkcn-sub-meta">${costTxt || '—'}</span></td>`;
          tb.append(tr);
        }
        tbl.append(tb);
        const tw = document.createElement('div');
        tw.style.overflowX = 'auto';
        tw.append(tbl);
        ritCard.append(tw);
        wrap.append(ritCard);
      }

      // 6. Dị hỏa & Ngự linh
      const ff = calcFireAndFamiliarView(tt);
      if (ff.fire || ff.familiars.length) {
        const ffCard = document.createElement('div');
        ffCard.className = 'vkcn-card';
        ffCard.append(kit.text({ text: 'Dị hỏa & Ngự linh', variant: 'heading' }));
        if (ff.fire) {
          const p = document.createElement('div');
          p.className = 'vkcn-p';
          const status = ff.fire.refined
            ? 'Đã luyện hóa'
            : `Chưa luyện hóa${ff.fire.refineChancePct !== null ? ` (tỉ lệ dự kiến ${ff.fire.refineChancePct}%)` : ''}`;
          const terrain = ff.fire.placeMatch ? ' · Địa hình hợp hệ lửa' : '';
          p.textContent = `Dị hỏa (${ff.fire.equipped ? 'đang đeo' : 'trong túi'}): ${ff.fire.name} · ${status}${terrain} · Hỏa độc: ${ff.fire.toxin}`;
          ffCard.append(p);
        }
        for (const f of ff.familiars.slice(0, 6)) {
          const p = document.createElement('div');
          p.className = 'vkcn-p';
          p.textContent = `${f.name} (tầng ${f.realm})${f.swarm !== null ? ` · độ no đàn ${f.swarm}%` : ''}${f.needsTransform ? ` · Cần Hóa hình Nguyên Anh${f.transformBlock ? ` (${f.transformBlock})` : ' (đủ điều kiện)'}` : ''}`;
          ffCard.append(p);
        }
        wrap.append(ffCard);
      }
    } catch (err) {
      wrap.append(kit.text({ text: `Chưa tính được dữ liệu lúc này: ${err?.message || err}`, variant: 'muted', size: 'sm' }));
    }
  };

  draw();
}

// =========================================================================
// TAB 3: TRA NHANH 24 BÀI HƯỚNG DẪN NGOẠI TUYẾN
// =========================================================================
function renderTraNhanh(box, tt) {
  const kit = tt.ui.kit;
  const wrap = document.createElement('div');
  wrap.className = 'vkcn-root';
  box.append(wrap);

  let activeCat = 'all';
  let query = '';

  const searchInp = kit.input({
    placeholder: 'Tìm không dấu (vd: di anh, dot pha, di hoa, tam dac, hoa hinh)…',
    prefix: 'search',
    onChange: (v) => {
      query = v || '';
      pendingArticleId = null;
      drawList();
    },
  });
  wrap.append(searchInp);

  const catBar = document.createElement('div');
  catBar.className = 'vkcn-cat-bar';
  const listEl = document.createElement('div');
  listEl.className = 'vkcn-article-list';

  const drawCats = () => {
    catBar.replaceChildren();
    const cats = [{ id: 'all', name: 'Tất cả' }, ...WIKI_CATS];
    for (const c of cats) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'vkcn-chip' + (activeCat === c.id ? ' is-on' : '');
      b.textContent = c.name;
      b.onclick = () => {
        activeCat = c.id;
        pendingArticleId = null;
        drawCats();
        drawList();
      };
      catBar.append(b);
    }
  };

  const drawList = () => {
    listEl.replaceChildren();
    const q = stripVi(query.trim());
    const pool = WIKI_CATS.filter((c) => activeCat === 'all' || c.id === activeCat).flatMap((c) => c.articles);

    let shown = 0;
    for (const art of pool) {
      const hay = stripVi(art.title + ' ' + (art.intro || []).join(' ') + ' ' + (art.subs || []).map((s) => s.t + ' ' + s.p.join(' ')).join(' '));
      if (q && !hay.includes(q)) continue;
      shown++;
      const isOpen = pendingArticleId === art.id || (q.length >= 2 && shown <= 2);
      listEl.append(
        kit.collapse({
          title: art.title,
          summary: `${art.subs?.length || 0} mục`,
          variant: 'card',
          open: isOpen,
          mount: (body) => {
            for (const line of art.intro || []) {
              const p = document.createElement('div');
              p.className = 'vkcn-p';
              p.textContent = line;
              body.append(p);
            }
            for (const sub of art.subs || []) {
              if (q && !stripVi(sub.t + ' ' + sub.p.join(' ')).includes(q) && !stripVi(art.title).includes(q)) continue;
              const h = document.createElement('div');
              h.className = 'vkcn-sub-h';
              h.textContent = sub.t;
              body.append(h);
              for (const line of sub.p || []) {
                const p = document.createElement('div');
                p.className = 'vkcn-p';
                p.textContent = line;
                body.append(p);
              }
            }
          },
        }),
      );
    }
    if (!shown) {
      listEl.append(kit.empty({ text: 'Không có mục nào khớp từ khóa.' }));
    }
  };

  drawCats();
  drawList();
  wrap.append(catBar, listEl);
}

// =========================================================================
// TAB 4: BẢNG TRA CỨU NHANH
// =========================================================================
function renderBangMeo(box, tt) {
  const kit = tt.ui.kit;
  const wrap = document.createElement('div');
  wrap.className = 'vkcn-root';
  box.append(wrap);

  for (const sheet of QUICK_SHEETS) {
    const card = document.createElement('div');
    card.className = 'vkcn-card';
    card.append(kit.text({ text: sheet.title, variant: 'heading' }));
    const tbl = document.createElement('table');
    tbl.className = 'vkcn-table';
    const thead = document.createElement('thead');
    const hr = document.createElement('tr');
    for (const h of sheet.headers) {
      const th = document.createElement('th');
      th.textContent = h;
      hr.append(th);
    }
    thead.append(hr);
    const tbody = document.createElement('tbody');
    for (const r of sheet.rows) {
      const tr = document.createElement('tr');
      for (const cell of r) {
        const td = document.createElement('td');
        td.textContent = cell;
        tr.append(td);
      }
      tbody.append(tr);
    }
    tbl.append(thead, tbody);
    card.append(tbl);
    wrap.append(card);
  }
}

export const subMod = __subModQueue[0] || null;
