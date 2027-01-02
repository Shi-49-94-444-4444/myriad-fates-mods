const __subModQueue = [];
// Sổ Thương Hội & Chênh Lệch Giá Vùng — 100% chỉ đọc, không khóa Tỉ thí
import {
  MOD_ID,
  analyzeMarkets,
  getMarketShell,
  getCachedFullRoutes,
  getCachedFastRoutes,
  startFullRouteScan,
  startBagScan,
  inspectCityShops,
  searchAllShops,
  peekSingleItemPrice,
  inspectSingleItemPrice,
  resolvePeakSellPrice,
  inspectCurrentPlaceMarket,
  estimateTravelYears,
  formatTravelTime,
} from './lib/market_engine.js';

function fmtLt(n) {
  return Math.round(Number(n) || 0).toLocaleString('vi-VN');
}
import {
  evaluatePrestigeHighlight,
  classifyShopTile,
} from './lib/tile_highlights.js';
import {
  buildOwnershipIndex,
  evaluateShopOwnership,
} from './lib/ownership.js';
import {
  createHoverSealRow,
  getSealTierId,
  matchesSealFilter,
  getSealFilterKey,
  onSealFilterChange,
} from '../khac_an_linh_van/main.js';

const ICON_SCALE_SVG =
  '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M12 3v17M7 20h10M4 7h16"/>' +
  '<path d="M6 7l-3 6h6l-3-6zM18 7l-3 6h6l-3-6z"/>' +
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
    // Trên màn hẹp (mobile bottom bar), tránh đè lên thanh dưới
    const barPos = getComputedStyle(bar).position;
    if (barPos === 'fixed') {
      group.classList.remove('is-inline', 'chi-an');
      group.classList.add('is-mobile-hidden');
      return;
    }
    group.classList.remove('is-mobile-hidden');
    // Đồng bộ chế độ thu gọn chỉ hiện biểu tượng (.chi-an) với thanh công cụ gốc của game
    const isCompact = bar.classList.contains('chi-an');
    group.classList.toggle('chi-an', isCompact);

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

const SINGLE_BUY_KINDS = new Set([
  'cong_phap', 'phap_khi', 'tru_vat', 'dung_cu',
  'phuong_tien', 'di_hoa', 'don_phuong', 'lenh_bai',
]);

__subModQueue.push({
  id: MOD_ID,
  boot(tt, mod) {
    // Gỡ trần mua tối đa 99 món/lần (Pci = 99) cho vật phẩm xếp chồng (linh dược, nguyên liệu, đan dược, phù lục, đặc sản...)
    // vẫn tôn trọng tồn kho, linh thạch/cống hiến hiện có, vật phẩm mua lẻ 1 món & hạn mức rút kho tông môn.
    try {
      mod.patch('core/encounter/shop/view', 'offerView', (goc) => (ctx, choice, view) => {
        const res = goc(ctx, choice, view);
        try {
          if (!res || res.lockedReason || res.maxQty !== 99) return res;
          if (res.treasuryStones) return res; // Giữ nguyên giới hạn rút kho tông môn để không vượt phạt
          const item = ctx?.content?.items?.get?.(res.itemId);
          if (!item || SINGLE_BUY_KINDS.has(item.loai)) return res;
          const perBuy = Math.max(1, Number(res.perBuy) || 1);
          const stockPacks = Math.floor((Number(res.stock) || 0) / perBuy);
          if (stockPacks <= 99) return res;

          const nv = ctx?.run?.nhanVat;
          const wallet = res.currency === 'cong_hien'
            ? (Number(nv?.congHien) || 0)
            : (Number(nv?.linhThach) || 0);
          const unitPrice = Number(res.unitPrice) || 0;
          if (unitPrice <= 0 || wallet <= 0) return res;

          const hardCap = Math.min(stockPacks, Math.floor(wallet / unitPrice), 99999);
          if (hardCap <= 99) return res;

          const quoteFn = tt.core?.['core/encounter/shop/trade']?.shopBuyQuote;
          let best = hardCap;
          if (typeof quoteFn === 'function') {
            if (quoteFn(ctx, res.index, best) > wallet) {
              let lo = 99;
              let hi = hardCap;
              while (lo < hi) {
                const mid = Math.ceil((lo + hi) / 2);
                if (quoteFn(ctx, res.index, mid) <= wallet) lo = mid;
                else hi = mid - 1;
              }
              best = lo;
            }
          }
          if (best > res.maxQty) {
            return { ...res, maxQty: best };
          }
        } catch {}
        return res;
      }, { expect: '24acb0b0' });
    } catch {}
  },
  ready(tt, mod) {
    if (typeof window !== 'undefined') {
      window.__tddtResolveBestSellPrice = (ttApi, itemId) => resolvePeakSellPrice(ttApi || tt, itemId);
    }
    // 1. Ô báo nhanh trên Dock (chỉ tính lại sau khi trạng thái ngừng đổi >= 220ms, không phụ thuộc viTri nên di chuyển không gây khựng)
    const getQuickKey = () => {
      const r = tt.state?.()?.run;
      if (!r) return '';
      return `${r.seed}|${Math.floor(Number(r.nam) || 1000)}|${r.vungDaMo?.length ?? 0}|${(r.nhanVat?.canhGioi ?? 0) >= 2 ? 1 : 0}`;
    };

    let dockEl = null;
    let lastDockKey = '__init__';
    let dockTimer = null;

    const refreshDock = () => {
      const key = getQuickKey();
      if (key === lastDockKey) return;
      lastDockKey = key;
      try {
        if (!key) {
          if (dockEl) dockEl.textContent = 'Chưa vào kiếp';
          dock.setValue('');
          return;
        }
        const res = analyzeMarkets(tt, { fullScan: false, skipBag: true });
        const top = res.routes.find((r) => r.fromReachable && r.toReachable) || res.routes[0];
        dock.setValue(top ? `+${top.profitPerUnit} LT` : `${res.glutAlerts.length} bão hòa`);
        if (dockEl) {
          dockEl.textContent = top
            ? `Lời nhất: ${top.itemName} (+${top.profitPerUnit} LT/món${top.toReachable ? '' : ' · chưa mở'})`
            : `${res.activeNews.length} tin biến động giá`;
        }
      } catch {}
    };

    const scheduleDockRefresh = () => {
      if (getQuickKey() === lastDockKey) return;
      if (dockTimer) clearTimeout(dockTimer);
      dockTimer = setTimeout(() => {
        dockTimer = null;
        if (typeof requestIdleCallback === 'function') {
          requestIdleCallback(() => refreshDock(), { timeout: 1200 });
        } else {
          refreshDock();
        }
      }, 500);
    };

    const dock = mod.ui.addDock({
      id: 'thuong_hoi_nhanh',
      title: 'Thương hội',
      mount(el) {
        dockEl = el;
        lastDockKey = '__force__';
        refreshDock();
        return () => {
          if (dockEl === el) dockEl = null;
        };
      },
    });

    tt.subscribe(scheduleDockRefresh);
    scheduleDockRefresh();

    // 2. Bảng chính 4 thẻ: mở từ nút Thương hội trên thanh đầu, góc Mod, Nhân vật -> Mod, nút Giá bán cạnh Dọn túi
    let marketModal = null;
    const setNavActive = (on) => {
      document.querySelectorAll('button[data-nav-id="so_thuong_hoi"]').forEach((b) => {
        b.classList.toggle('dang-mo', !!on);
      });
    };
    const openMarketModal = (defaultTab = 'routes', toggle = false, opts = null) => {
      if (toggle && marketModal) {
        try { marketModal.close(); } catch {}
        marketModal = null;
        setNavActive(false);
        return;
      }
      if (opts && typeof opts.shopQuery === 'string') {
        sharedUi.shopQuery = opts.shopQuery;
        sharedUi.expectedShopTypes = Array.isArray(opts.expectedShops) ? opts.expectedShops : [];
      } else if (defaultTab === 'shops') {
        sharedUi.expectedShopTypes = [];
      }
      try { marketModal?.close?.(); } catch {}
      const h = mod.ui.kit.modal({
        title: 'Sổ Thương Hội',
        size: 'lg',
        closeOnBackdrop: true,
        mount(el) {
          return mountMain(el, tt, { defaultTab });
        },
      });
      marketModal = h;
      setNavActive(true);
      h?.closed?.then?.(() => {
        if (marketModal === h) {
          marketModal = null;
          setNavActive(false);
          // Dọn sạch từ khóa tìm kiếm Tra tiệm khi thoát modal để lần mở sau không bị khựng vì tìm lại món cũ
          sharedUi.shopQuery = '';
          sharedUi.expectedShopTypes = [];
        }
      });
    };

    // Gắn nút Thương hội ngay sát bên trái nút Nhân vật trên thanh đầu trang chính
    mountTopHudNavButton({
      id: 'so_thuong_hoi',
      order: 50,
      label: 'Thương hội',
      tip: 'Sổ Thương Hội, tuyến buôn và Gian Thương',
      iconSvg: ICON_SCALE_SVG,
      isPrimary: true,
      onClick: () => openMarketModal(null, true),
    });

    mod.ui.addPanel({
      id: 'so_thuong_hoi_panel',
      title: 'Tuyến buôn & Tiệm',
      mount(el) {
        return mountMain(el, tt);
      },
    });

    // Nút Giá bán cạnh Dọn túi + thanh nút Sắp xếp 1 chạm / Lọc nhanh trong Tiệm + viền lấp lánh đồ xịn O(1) (< 1ms cho 300 món)
    if (typeof document !== 'undefined' && document.body) {
      const SHOP_SORT_BUTTONS = [
        { key: 'grade_desc', short: 'Bậc ↓', optionText: 'Bậc cao trước' },
        { key: 'grade_asc', short: 'Bậc ↑', optionText: 'Bậc thấp trước' },
        { key: 'kind', short: 'Loại', optionText: 'Loại' },
        { key: 'name', short: 'Tên', optionText: 'Tên' },
        { key: 'price_desc', short: 'Giá ↓', optionText: 'Giá cao trước' },
      ];

      let activeQuickFilter = ''; // '' | 'discount' | 'good_sell' | 'elite'
      let activeQuickFilterMode = '';

      const injectBagBtn = () => {
        const bagBar = document.querySelector('.bnv-tieu-de-tui-nut');
        if (!bagBar || bagBar.querySelector('.sth-bag-btn')) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-act btn-flat btn-xs bnv-don-nut sth-bag-btn';
        btn.textContent = 'Giá bán';
        btn.title = 'Xem thành nào mua đồ trong túi được giá cao nhất';
        btn.onclick = (ev) => {
          ev.stopPropagation();
          openMarketModal('bag');
        };
        bagBar.prepend(btn);
      };

      const detectShopTabMode = (tradeEl) => {
        const activeTab = tradeEl.querySelector('.ui-tabs [aria-selected="true"], .ui-tabs .dang-chon, .ui-tabs .is-active, .ui-tabs button[aria-pressed="true"]');
        const txt = (activeTab?.textContent || '').trim().toLowerCase();
        if (/^(bán|nộp)\b/.test(txt)) return 'sell';
        if (/^(mua lại|quyên|đặt hàng|dò hỏi|việc khác)/.test(txt)) return 'other';
        return 'buy';
      };

      const pickNativeSortOption = (nativeSelectBtn, targetOptionText) => {
        if (!nativeSelectBtn) return;
        document.body.classList.add('sth-picking-sort');
        let done = false;
        const cleanup = () => {
          if (done) return;
          done = true;
          document.body.classList.remove('sth-picking-sort');
          scheduleTileSync(true);
        };
        nativeSelectBtn.click();
        requestAnimationFrame(() => {
          const opts = [...document.querySelectorAll('[role="listbox"] [role="option"], .ui-option-list [role="option"]')];
          const hit = opts.find((o) => (o.textContent || '').trim() === targetOptionText);
          if (hit) {
            hit.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
          } else {
            nativeSelectBtn.click();
          }
          requestAnimationFrame(cleanup);
        });
        setTimeout(cleanup, 180);
      };

      const clearPrestigeIn = (container) => {
        if (!container) return;
        container.querySelectorAll('[data-sth-tier]').forEach((el) => {
          delete el.dataset.sthTier;
        });
        container.querySelectorAll('[data-sth-hidden]').forEach((el) => {
          delete el.dataset.sthHidden;
        });
        container.querySelectorAll('[data-sth-own-dim]').forEach((el) => {
          delete el.dataset.sthOwnDim;
        });
        container.querySelectorAll('.sth-own-tag').forEach((el) => el.remove());
      };

      const syncShopQuickBar = (tradeEl, mode, counts) => {
        const listWrap = tradeEl.querySelector('.ui-trade-content');
        let bar = tradeEl.querySelector(':scope .sth-shop-quickbar');
        const nativeSortBtn = tradeEl.querySelector('.ui-trade-filters > .ui-select');

        if (!listWrap || mode === 'other') {
          if (bar) bar.hidden = true;
          if (nativeSortBtn) nativeSortBtn.classList.remove('sth-sort-native-hidden');
          return;
        }

        if (nativeSortBtn) nativeSortBtn.classList.add('sth-sort-native-hidden');
        if (!bar) {
          bar = document.createElement('div');
          bar.className = 'sth-shop-quickbar';
          listWrap.parentElement?.insertBefore(bar, listWrap);
        }
        bar.hidden = false;

        const curSortLabel = (nativeSortBtn?.querySelector('.ui-select-label')?.textContent || nativeSortBtn?.textContent || '').trim();
        const barKey = `${mode}|${curSortLabel}|${activeQuickFilter}|${sharedUi.tileHighlights ? 1 : 0}|${counts.discount}|${counts.goodSell}|${counts.elite}|${counts.unowned}|${counts.surplus}`;
        if (bar.dataset.key === barKey) return;
        bar.dataset.key = barKey;
        bar.replaceChildren();

        // Nhóm 1: Tách dropdown Sắp xếp thành 5 nút bấm 1 chạm
        if (nativeSortBtn) {
          const sortGroup = document.createElement('div');
          sortGroup.className = 'sth-qgroup';
          const lbl = document.createElement('span');
          lbl.className = 'sth-qlabel';
          lbl.textContent = 'Xếp:';
          sortGroup.append(lbl);
          for (const opt of SHOP_SORT_BUTTONS) {
            const isOn = curSortLabel === opt.optionText;
            const b = document.createElement('button');
            b.type = 'button';
            b.className = `sth-qbtn${isOn ? ' is-on' : ''}`;
            b.dataset.sortKey = opt.key;
            b.textContent = opt.short;
            b.title = isOn ? `Đang xếp: ${opt.optionText} (bấm lại để bỏ xếp)` : `Sắp xếp theo: ${opt.optionText}`;
            b.onclick = (ev) => {
              ev.stopPropagation();
              pickNativeSortOption(nativeSortBtn, isOn ? 'Sắp xếp' : opt.optionText);
            };
            sortGroup.append(b);
          }
          bar.append(sortGroup);
        }

        // Nhóm 2: Nút lọc nhanh tức thì theo tab (O(1)) + công tắc Viền đồ xịn
        const filterGroup = document.createElement('div');
        filterGroup.className = 'sth-qgroup';
        const makeFilterBtn = (filterId, label, count, extraCls, tip) => {
          const isOn = activeQuickFilter === filterId;
          const b = document.createElement('button');
          b.type = 'button';
          b.className = `sth-qbtn ${extraCls}${isOn ? ' is-on' : ''}`;
          b.dataset.qfilter = filterId;
          b.textContent = `${label} (${count})`;
          b.title = tip;
          b.onclick = (ev) => {
            ev.stopPropagation();
            activeQuickFilter = isOn ? '' : filterId;
            activeQuickFilterMode = mode;
            scheduleTileSync(true);
          };
          return b;
        };

        if (mode === 'buy') {
          filterGroup.append(
            makeFilterBtn('discount', 'Giảm giá', counts.discount, 'is-deal', 'Chỉ hiện các món đang bán rẻ hơn thường tại tiệm này'),
            makeFilterBtn('unowned', 'Chưa có', counts.unowned, 'is-unowned', 'Chỉ hiện bí phương, đồ phổ, trang bị ô đơn và công pháp/pháp khí chưa học và chưa có trong túi hay kho'),
            makeFilterBtn('elite', 'Đồ xịn', counts.elite, 'is-elite', 'Chỉ hiện hàng hiếm, đan đột phá, dị hỏa và top bậc cảnh giới'),
          );
        } else if (mode === 'sell') {
          filterGroup.append(
            makeFilterBtn('good_sell', 'Giá tốt', counts.goodSell, 'is-good', 'Chỉ hiện món trong túi đang được tiệm này thu mua cao hơn thường'),
            makeFilterBtn('surplus', 'Đồ thừa', counts.surplus, 'is-surplus', 'Chỉ hiện bí phương đã học, tàn khôi đủ bản vẽ, trang bị yếu hơn món đang đeo và bản trùng dư (không chạm đồ khóa hay nguyên liệu)'),
            makeFilterBtn('elite', 'Đồ xịn', counts.elite, 'is-elite', 'Chỉ hiện đồ quý hiếm / top bậc trong túi'),
          );
        }

        const glowBtn = document.createElement('button');
        glowBtn.type = 'button';
        glowBtn.className = `sth-qbtn sth-hl-toggle${sharedUi.tileHighlights ? ' is-on' : ''}`;
        glowBtn.textContent = sharedUi.tileHighlights ? 'Viền Khắc Ấn: Bật' : 'Viền Khắc Ấn: Tắt';
        glowBtn.title = 'Bật hoặc tắt viền gradient phát sáng theo 10 bậc Khắc Ấn trên ô vật phẩm';
        glowBtn.onclick = (ev) => {
          ev.stopPropagation();
          updateSharedUi({ tileHighlights: !sharedUi.tileHighlights });
          scheduleTileSync(true);
        };
        filterGroup.append(glowBtn);
        bar.append(filterGroup);
      };

      let lastShopSig = '';
      let lastBagSig = '';
      const nameIndexCache = new WeakMap();

      const getNameIndex = (content) => {
        if (!content?.items) return new Map();
        const hit = nameIndexCache.get(content.items);
        if (hit) return hit;
        const m = new Map();
        const all = typeof content.items.values === 'function' ? [...content.items.values()] : Object.values(content.items);
        for (const it of all) {
          if (it?.id && it?.ten && !m.has(it.ten)) m.set(it.ten, it.id);
        }
        nameIndexCache.set(content.items, m);
        return m;
      };

      const syncTileHighlights = (force = false) => {
        const run = tt.state?.()?.run;
        if (!run?.nhanVat) return;
        const tradeEl = document.querySelector('.ui-trade');
        const bagEl = document.querySelector('.bnv-tui');
        if (!tradeEl && !bagEl) {
          lastShopSig = '';
          lastBagSig = '';
          activeQuickFilter = '';
          return;
        }

        const glowOn = sharedUi.tileHighlights !== false;

        // 1. Tiệm (Mua / Bán) — 100% O(1) đọc trực tiếp DOM + chỉ mục tĩnh (KHÔNG gọi shopView hay quét 572 điểm -> 300 món < 1ms!)
        if (tradeEl) {
          const mode = detectShopTabMode(tradeEl);
          if (activeQuickFilter && activeQuickFilterMode !== mode) {
            activeQuickFilter = '';
            activeQuickFilterMode = mode;
          }
          if (mode === 'other') {
            clearPrestigeIn(tradeEl);
            syncShopQuickBar(tradeEl, mode, { discount: 0, goodSell: 0, elite: 0, unowned: 0, surplus: 0 });
            lastShopSig = '';
          } else {
            const wraps = [...tradeEl.querySelectorAll('.ui-trade-list .ui-item-tile-wrap')];
            const nativeSortLbl = (tradeEl.querySelector('.ui-trade-filters > .ui-select .ui-select-label')?.textContent || '').trim();
            const firstLbl = wraps[0]?.querySelector('.ui-item-tile')?.getAttribute('aria-label') || '';
            const lastLbl = wraps[wraps.length - 1]?.querySelector('.ui-item-tile')?.getAttribute('aria-label') || '';
            const nv = run.nhanVat;
            const ownSig = `${Object.keys(nv.tuiDo || {}).length}|${nv.donPhuong?.length || 0}|${nv.puppetBlueprints?.length || 0}|${nv.kinhMach?.manh?.length || 0}|${Object.values(nv.trangBi || {}).join(',')}`;
            const sig = `${run.viTri}|${mode}|${wraps.length}|${firstLbl}|${lastLbl}|${nativeSortLbl}|${activeQuickFilter}|${glowOn ? 1 : 0}|${ownSig}`;
            if (force || sig !== lastShopSig) {
              lastShopSig = sig;
              const nameMap = getNameIndex(tt.content);
              const ownerIdx = buildOwnershipIndex(tt, run);
              // Map thêm tên các biến thể đang sở hữu (vd đồ đã khắc Linh Ấn / Đạo Vận / Thái Cổ Ấn)
              let variantNameMap = null;
              const vars = run.itemVariants;
              if (vars && Object.keys(vars).length) {
                variantNameMap = new Map();
                for (const [vid, rec] of Object.entries(vars)) {
                  const vName = rec?.ten || tt.content?.items?.get?.(vid)?.ten;
                  if (vName && !variantNameMap.has(vName)) variantNameMap.set(vName, vid);
                }
              }

              // Chỉ gọi shopView() ở tab Mua nếu thực sự có vật lạ phủ bụi (rất hiếm) để đọc trường hint
              let treasureHintIds = null;
              if (mode === 'buy' && wraps.some((w) => (w.querySelector('.ui-item-tile')?.getAttribute('aria-label') || '').includes('phủ bụi'))) {
                try {
                  const offers = tt.game?.shopView?.()?.offers || [];
                  treasureHintIds = new Set(offers.filter((o) => o?.treasure && o?.hint).map((o) => o.itemId));
                } catch {}
              }

              const counts = { discount: 0, goodSell: 0, elite: 0, unowned: 0, surplus: 0 };

              for (const wrap of wraps) {
                const tile = wrap.querySelector('.ui-item-tile[data-ui="item_tile"]');
                if (!tile) continue;
                const lbl = (tile.getAttribute('aria-label') || '').trim();
                const isFake = /\s*\((giả|fake)\)\s*$/i.test(lbl);
                let quality = 'mid';
                if (tile.querySelector('.item-quality.low') || /\s*\(hạng\s+Hạ\)\s*$/i.test(lbl)) quality = 'low';
                else if (tile.querySelector('.item-quality.high') || /\s*\(hạng\s+Thượng\)\s*$/i.test(lbl)) quality = 'high';
                const cleanLbl = lbl
                  .replace(/\s*\((hạng\s+Hạ|hạng\s+Thượng|giả|fake)\)\s*$/i, '')
                  .trim();
                const itemId = variantNameMap?.get(lbl) || nameMap.get(lbl) || variantNameMap?.get(cleanLbl) || nameMap.get(cleanLbl) || '';

                const isLocked = tile.classList.contains('is-locked');
                const isRare = Boolean(tile.querySelector('.ui-item-tile-mark'));
                const trendDown = Boolean(wrap.querySelector('.ui-price-trend.is-down'));
                const trendUp = Boolean(wrap.querySelector('.ui-price-trend.is-up'));
                const hasHint = Boolean(itemId && treasureHintIds?.has(itemId));

                const liveEntry = {
                  itemId,
                  fake: isFake,
                  quality,
                  rare: isRare,
                  treasure: hasHint,
                  hint: hasHint ? 'Linh khí ẩn giấu' : '',
                  trend: trendUp ? 'up' : (trendDown ? 'down' : undefined),
                  locked: mode === 'sell' && isLocked,
                  lockedReason: isLocked ? 'locked' : undefined,
                  lockCode: mode === 'buy' && isLocked && wrap.querySelector('.ui-price.is-short') ? 'short_funds' : undefined,
                };
                const info = itemId
                  ? classifyShopTile(tt, itemId, { mode, liveEntry, run })
                  : {
                      prestige: null,
                      isDiscount: Boolean(mode === 'buy' && trendDown && !isFake && (!isLocked || liveEntry.lockCode === 'short_funds')),
                      isGoodSell: Boolean(mode === 'sell' && trendUp && !isLocked),
                      isElite: false,
                    };
                const own = itemId && !isFake
                  ? evaluateShopOwnership(tt, itemId, ownerIdx, { mode, isLocked })
                  : { badge: null, isUnownedCandidate: false, isSurplusToSell: false };

                if (info.isDiscount) counts.discount += 1;
                if (info.isGoodSell) counts.goodSell += 1;
                if (info.isElite) counts.elite += 1;
                if (own.isUnownedCandidate) counts.unowned += 1;
                if (own.isSurplusToSell) counts.surplus += 1;

                const sealTier = itemId ? getSealTierId(tt, itemId) : '';
                if (glowOn && sealTier) tile.dataset.sthTier = sealTier;
                else delete tile.dataset.sthTier;

                // Gắn nhãn góc tránh trùng (Đã học / Đủ bản vẽ / Đang đeo / Đang lắp / Đã có / Thấp hơn) — TUYỆT ĐỐI không gắn lên đồ stack!
                let tagEl = tile.querySelector(':scope > .sth-own-tag');
                if (own.badge) {
                  if (!tagEl) {
                    tagEl = document.createElement('span');
                    tagEl.className = 'sth-own-tag';
                    tile.append(tagEl);
                  }
                  const wantCls = `sth-own-tag is-${own.badge.tone}`;
                  if (tagEl.className !== wantCls) tagEl.className = wantCls;
                  if (tagEl.textContent !== own.badge.label) tagEl.textContent = own.badge.label;
                  if (own.badge.dim) tile.dataset.sthOwnDim = '1';
                  else delete tile.dataset.sthOwnDim;
                } else {
                  if (tagEl) tagEl.remove();
                  delete tile.dataset.sthOwnDim;
                }

                const hide =
                  (activeQuickFilter === 'discount' && !info.isDiscount) ||
                  (activeQuickFilter === 'good_sell' && !info.isGoodSell) ||
                  (activeQuickFilter === 'elite' && !info.isElite) ||
                  (activeQuickFilter === 'unowned' && !own.isUnownedCandidate) ||
                  (activeQuickFilter === 'surplus' && !own.isSurplusToSell);
                if (hide) wrap.dataset.sthHidden = '1';
                else delete wrap.dataset.sthHidden;
              }
              syncShopQuickBar(tradeEl, mode, counts);
            }
          }
        }

        // 2. Túi đồ nhân vật (.bnv-tui) — 100% O(1), đọc đúng item từ React fiber (không bị lệch khi Sắp xếp / Lọc túi!)
        if (bagEl) {
          if (!glowOn) {
            clearPrestigeIn(bagEl);
            lastBagSig = '';
          } else {
            let cachedFiberKey = '';
            const readTileItemId = (tile) => {
              try {
                if (!cachedFiberKey || !(cachedFiberKey in tile)) {
                  cachedFiberKey = Object.keys(tile).find((k) => k.startsWith('__reactFiber')) || '';
                }
                let cur = cachedFiberKey ? tile[cachedFiberKey] : null;
                for (let hop = 0; hop < 4 && cur; hop++) {
                  const id = cur.memoizedProps?.it?.id;
                  if (typeof id === 'string' && id) return id;
                  cur = cur.return;
                }
              } catch {}
              return '';
            };

            const tiles = bagEl.querySelectorAll('[data-tui][data-ui="item_tile"]');
            const tileCount = tiles.length;
            const firstTile = tiles[0];
            const lastTile = tileCount ? tiles[tileCount - 1] : null;
            const firstId = firstTile ? readTileItemId(firstTile) : '';
            const lastId = lastTile ? readTileItemId(lastTile) : '';
            const xepSig = Array.isArray(run.nhanVat.xepTui) ? run.nhanVat.xepTui.length : 0;
            const bagCount = Object.keys(run.nhanVat.tuiDo || {}).length;
            const sealKey = getSealFilterKey();
            const sig = `${tileCount}|${firstId}|${lastId}|${xepSig}|${bagCount}|${sealKey}`;
            if (force || sig !== lastBagSig) {
              lastBagSig = sig;
              const filterActive = Boolean(getSealFilterKey());
              let slotItems = null;
              for (let i = 0; i < tileCount; i++) {
                const tile = tiles[i];
                let itemId = !force && tile.dataset.sthCachedId ? tile.dataset.sthCachedId : readTileItemId(tile);
                if (!itemId) {
                  if (!slotItems) {
                    slotItems = [];
                    try {
                      const tuiDoMod = tt.core?.['character/bag'] || tt.core?.['character/tui_do'];
                      if (tuiDoMod?.bayTui) slotItems = tuiDoMod.bayTui(run.nhanVat, tt.content) || [];
                      else if (tuiDoMod?.oTui) slotItems = tuiDoMod.oTui(run.nhanVat, tt.content) || [];
                    } catch {}
                  }
                  const idx = Number(tile.dataset.tui);
                  itemId = Number.isInteger(idx) ? slotItems[idx] : '';
                }
                if (!itemId) {
                  if (tile.dataset.sthTier) delete tile.dataset.sthTier;
                  if (tile.dataset.sthCachedId) delete tile.dataset.sthCachedId;
                  if (tile.dataset.kalvFilterHide) delete tile.dataset.kalvFilterHide;
                  continue;
                }
                let sealTier;
                if (tile.dataset.sthCachedId === itemId && !force) {
                  sealTier = tile.dataset.sthTier || '';
                } else {
                  sealTier = getSealTierId(tt, itemId);
                  tile.dataset.sthCachedId = itemId;
                  if (sealTier) {
                    if (tile.dataset.sthTier !== sealTier) tile.dataset.sthTier = sealTier;
                  } else if (tile.dataset.sthTier) {
                    delete tile.dataset.sthTier;
                  }
                }
                const shouldHide = filterActive && !matchesSealFilter(sealTier);
                if (shouldHide) {
                  if (tile.dataset.kalvFilterHide !== '1') tile.dataset.kalvFilterHide = '1';
                } else if (tile.dataset.kalvFilterHide) {
                  delete tile.dataset.kalvFilterHide;
                }
              }
            }
          }
        }
      };

      let queued = false;
      let forceNext = false;
      const scheduleTileSync = (force = false) => {
        if (force) forceNext = true;
        if (queued) return;
        queued = true;
        setTimeout(() => {
          requestAnimationFrame(() => {
            queued = false;
            const f = forceNext;
            forceNext = false;
            injectBagBtn();
            syncTileHighlights(f);
          });
        }, 45);
      };

      const runTileTick = () => {
        if (document.documentElement.classList.contains('kmsl-modal-open')) return;
        if (!document.querySelector('.ui-trade, .bnv-tui, .bnv-tieu-de-tui-nut')) return;
        scheduleTileSync(false);
      };
      if (typeof window !== 'undefined' && window.__tddtBus) {
        window.__tddtBus.onDom('sth:tiles', runTileTick, { pauseOnModal: true });
        window.__tddtBus.onState('sth:tiles', () => {
          if (document.querySelector('.ui-trade, .bnv-tui')) scheduleTileSync(false);
        });
      } else {
        const obs = new MutationObserver(runTileTick);
        obs.observe(document.body, { childList: true, subtree: true });
        tt.subscribe(() => {
          if (document.querySelector('.ui-trade, .bnv-tui')) scheduleTileSync(false);
        });
      }
      uiListeners.add(() => scheduleTileSync(true));
      onSealFilterChange(() => scheduleTileSync(true));
      scheduleTileSync(true);
    }

    // 3. Khung Vào Thành / Trấn (placeInfo): gạch đầu dòng rõ mũi tên lên (bán lời) / xuống (mua rẻ, ép giá)
    if (typeof window !== 'undefined') {
      window.__tddtOpenThuongHoi = openMarketModal;
      window.__tddtHubMounts = window.__tddtHubMounts || {};
      window.__tddtHubMounts.thuong_hoi = (el, defaultTab = 'routes') => mountMain(el, tt, { defaultTab });
    }
    mod.ui.addSlot('placeInfo', {
      id: 'thuong_hoi_place',
      title: 'Thương Hội · Giá vùng & Tiệm tại đây',
      mount(el, ttApi) {
        let cancelled = false;
        const runMount = () => {
          if (cancelled || !el.isConnected) return;
          const snap = inspectCurrentPlaceMarket(ttApi);
          const det = el.closest('details');
          if (!snap) {
            if (det) det.hidden = true;
            return;
          }
          if (det) det.hidden = false;
          el.replaceChildren();
          const kit = ttApi.ui.kit;
          const box = document.createElement('div');
          box.className = 'sth-inline-box';
          const list = document.createElement('div');
          list.className = 'sth-tip-list';

        if (snap.buyHere.length) {
          for (const r of snap.buyHere) {
            const shopPart = r.buyShopName
              ? ` ở ${r.buyShopName}${r.buyStockLeft !== null ? ` (${r.buyStockLeft > 0 ? `còn ${r.buyStockLeft}` : 'hết hàng'})` : ''}`
              : '';
            const tag = !r.toUnlocked ? 'chưa mở' : (r.toSeaBlock ? 'qua biển' : '');
            list.append(
              makeBulletRow({
                dir: 'down',
                tone: 'down',
                label: 'Mua lời tại đây:',
                text: `${r.itemName}${shopPart} (${r.buyPrice} LT) → bán ${r.toName} (+${r.profitPerUnit} LT/món)`,
                tag,
              }),
            );
          }
        } else if (snap.topGlobalRoute) {
          const r = snap.topGlobalRoute;
          const tag = !r.toUnlocked ? 'đích chưa mở' : '';
          list.append(
            makeBulletRow({
              dir: 'up',
              tone: 'up',
              label: 'Tuyến lời nhất:',
              text: `${r.itemName} (${r.fromName} → ${r.toName}, +${r.profitPerUnit} LT/món)`,
              tag,
            }),
          );
        }

        if (snap.sellHereBag.length) {
          list.append(
            makeBulletRow({
              dir: 'up',
              tone: 'up',
              label: 'Bán lời tại đây:',
              text: snap.sellHereBag.map((b) => `${b.itemName} (${b.bestPrice} LT)`).join(', '),
            }),
          );
        }
        if (snap.localGluts.length) {
          list.append(
            makeBulletRow({
              dir: 'down',
              tone: 'down',
              label: 'Đang ép giá (bán lỗ):',
              text: snap.localGluts.map((g) => g.groupKey).join(', '),
            }),
          );
        }
        if (snap.localShops.length) {
          const summary = snap.localShops
            .map((s) => `${s.shopName} (${s.items.filter((x) => x.stockLeft > 0).length}/${s.items.length} món)`)
            .join(' · ');
          list.append(
            makeBulletRow({
              dir: 'dot',
              tone: 'muted',
              label: 'Tiệm tại đây:',
              text: summary,
            }),
          );
        }
        box.append(list);

        const btnRow = document.createElement('div');
        btnRow.className = 'sth-row';
        btnRow.style.justifyContent = 'flex-start';
        btnRow.style.marginTop = '5px';
        btnRow.append(
          kit.button({
            text: 'Tra tiệm tại đây',
            kind: 'flat',
            size: 'xs',
            onClick: () => openMarketModal('shops'),
          }),
          kit.button({
            text: 'Xem sổ thương hội',
            kind: 'flat',
            size: 'xs',
            onClick: () => openMarketModal('routes'),
          }),
        );
        box.append(btnRow);
        el.append(box);
        };
        const t = setTimeout(runMount, 70);
        return () => { cancelled = true; clearTimeout(t); };
      },
    });

    // 4. Tooltip vật phẩm: hiện tức thì Khắc Ấn & Đồ quý (<0.1ms), tra giá vùng bất đồng bộ để không bao giờ giật/kẹt khi rê chuột nhanh
    const appendPriceRows = (list, info) => {
      if (!info) return;
      if (info.isLocalPeak) {
        list.append(makeBulletRow({ dir: 'up', tone: 'up', label: 'Tại đây:', text: `bán giá đỉnh ${info.localSell} LT (nên bán ở đây)` }));
      } else if (info.localBuyProfit >= 15) {
        list.append(makeBulletRow({ dir: 'down', tone: 'down', label: 'Tại đây:', text: `bán lỗ ${info.localSell} LT · mua lời +${info.localBuyProfit} LT nếu chở đi` }));
      } else if (info.localSell > 0 && info.extra >= 15) {
        list.append(makeBulletRow({ dir: 'down', tone: 'down', label: 'Tại đây:', text: `bán thấp ${info.localSell} LT (kém đỉnh −${info.extra} LT)` }));
      }

      if (!info.isLocalPeak) {
        const lockTag = !info.bestCityUnlocked ? 'chưa mở' : info.bestCitySeaBlock ? 'qua biển' : '';
        const fundsPart = info.bestShopFunds > 0 ? ` · vốn ${fmtLt(info.bestShopFunds)} LT` : '';
        list.append(makeBulletRow({
          dir: 'up',
          tone: 'up',
          label: 'Bán cao nhất:',
          text: `${info.bestCityName} — ${fmtLt(info.bestPrice)} LT${info.extra > 0 ? ` (+${fmtLt(info.extra)} LT)` : ''}${fundsPart}`,
          tag: lockTag,
        }));
      }

      if (!info.isLocalPeak && !info.bestCityReachable && info.openCityName) {
        const openFundsPart = info.openShopFunds > 0 ? ` · vốn ${fmtLt(info.openShopFunds)} LT` : '';
        list.append(makeBulletRow({
          dir: 'up',
          tone: 'open',
          label: 'Đã mở cao nhất:',
          text: `${info.openCityName} — ${fmtLt(info.openPrice)} LT${info.openExtra > 0 ? ` (+${fmtLt(info.openExtra)} LT)` : ''}${openFundsPart}`,
        }));
      }

      if (info.tribeCityName && info.tribePrice > info.bestPrice) {
        const tribeFundsPart = info.tribeShopFunds > 0 ? ` · vốn ${fmtLt(info.tribeShopFunds)} LT` : '';
        list.append(makeBulletRow({
          dir: 'up',
          tone: 'tribe',
          label: 'Bán yêu tộc:',
          text: `${info.tribeCityName} — ${fmtLt(info.tribePrice)} LT${info.tribeExtra > 0 ? ` (+${fmtLt(info.tribeExtra)} LT)` : ''}${tribeFundsPart}`,
          tag: info.tribeUnlocked ? '' : 'chưa mở',
        }));
      }

      if (info.bestBuyCityName && info.bestBuyProfit >= 15) {
        const buyTag = !info.bestBuyUnlocked ? 'chưa mở' : info.bestBuySeaBlock ? 'qua biển' : '';
        list.append(makeBulletRow({
          dir: 'down',
          tone: 'down',
          label: 'Mua rẻ nhất:',
          text: `${info.bestBuyCityName} — ${info.bestBuyPrice} LT (lời +${info.bestBuyProfit} LT)`,
          tag: buyTag,
        }));
      }
    };

    mod.ui.addSlot('itemTooltip', {
      id: 'thuong_hoi_item_tip',
      mount(el, ttApi, itemId) {
        let cancelled = false;
        let asyncTimer = 0;
        const run = ttApi.state?.()?.run;
        const peek = peekSingleItemPrice(ttApi, itemId);

        let prestigeRes = null;
        if (sharedUi.tileHighlights !== false) {
          try {
            let liveEntry = null;
            const hoveredTile = typeof document !== 'undefined'
              ? document.querySelector('.ui-trade-list .ui-item-tile:hover, .ui-trade-list .ui-item-tile[aria-pressed="true"]')
              : null;
            if (hoveredTile) {
              const isRare = Boolean(hoveredTile.querySelector('.ui-item-tile-mark'));
              const isDust = String(itemId || '').includes('vat_la_phu_bui');
              let hasHint = false;
              if (isDust) {
                try {
                  const off = (ttApi.game?.shopView?.()?.offers || []).find((e) => e?.itemId === itemId);
                  hasHint = Boolean(off?.treasure && off?.hint);
                } catch {}
              }
              liveEntry = { itemId, rare: isRare, treasure: hasHint, hint: hasHint ? 'Linh khí ẩn giấu' : '' };
            }
            prestigeRes = evaluatePrestigeHighlight(ttApi, itemId, { liveEntry, run });
          } catch {}
        }

        const inCard = Boolean(el.closest('.ui-the-vat, .bnv-tt'));
        const sealRow = !inCard ? createHoverSealRow(ttApi, itemId) : null;
        const filteredReasons = prestigeRes?.reasons?.length
          ? (sealRow ? prestigeRes.reasons.filter((r) => r !== 'Đã khắc Linh Vận đặc biệt') : prestigeRes.reasons)
          : [];

        const list = document.createElement('div');
        list.className = 'sth-tip-list sth-tip-line';
        if (sealRow) list.append(sealRow);
        if (filteredReasons.length) {
          list.append(makeBulletRow({
            dir: 'star',
            tone: prestigeRes.meta?.tone || 'gold',
            label: `Đồ quý (${prestigeRes.meta?.short || 'Hiếm'}):`,
            text: filteredReasons.join(' · '),
          }));
        }

        if (peek.hit) {
          appendPriceRows(list, peek.value);
          if (!list.childNodes.length) {
            if (el.parentElement) el.parentElement.hidden = true;
            return;
          }
          if (el.parentElement) el.parentElement.hidden = false;
          el.append(list);
          return;
        }

        // Chưa có trong cache -> hiện ngay Khắc Ấn / Đồ quý để không chặn hover, rồi điền giá vùng sau 45ms nếu chuột vẫn dừng trên món này
        if (list.childNodes.length) {
          if (el.parentElement) el.parentElement.hidden = false;
          el.append(list);
        } else if (el.parentElement) {
          el.parentElement.hidden = true;
        }

        asyncTimer = setTimeout(() => {
          asyncTimer = 0;
          if (cancelled || !el.isConnected) return;
          const info = inspectSingleItemPrice(ttApi, itemId);
          if (cancelled || !el.isConnected || !info) return;
          appendPriceRows(list, info);
          if (!list.isConnected) el.append(list);
          if (el.parentElement) el.parentElement.hidden = false;
        }, 45);

        return () => {
          cancelled = true;
          if (asyncTimer) clearTimeout(asyncTimer);
        };
      },
    });
  },
});

function makeBulletRow({ dir = 'dot', tone = 'muted', label = '', text = '', tag = '' }) {
  const row = document.createElement('div');
  row.className = `sth-tip-row is-${tone}`;

  const arrow = document.createElement('span');
  arrow.className = 'sth-arrow';
  arrow.setAttribute('aria-hidden', 'true');
  arrow.textContent = dir === 'up' ? '▲' : dir === 'down' ? '▼' : dir === 'star' ? '★' : '•';

  const body = document.createElement('span');
  body.className = 'sth-tip-body';
  if (label) {
    const k = document.createElement('span');
    k.className = 'sth-tip-k';
    k.textContent = label + ' ';
    body.append(k);
  }
  body.append(document.createTextNode(text));
  if (tag) {
    body.append(document.createTextNode(' '));
    const tg = document.createElement('span');
    tg.className = 'sth-tip-tag';
    tg.textContent = tag;
    body.append(tg);
  }

  row.append(arrow, body);
  return row;
}

function makeStatusBadge(unlocked, seaBlock) {
  if (!unlocked) {
    const b = document.createElement('span');
    b.className = 'sth-badge is-locked';
    b.textContent = 'Chưa mở bản đồ';
    return b;
  }
  if (seaBlock) {
    const b = document.createElement('span');
    b.className = 'sth-badge is-sea';
    b.textContent = 'Chưa vượt biển';
    b.title = seaBlock;
    return b;
  }
  return null;
}

const KEY_UI_PREFS = `mod:${MOD_ID}:ui_prefs`;

function loadUiPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY_UI_PREFS) || 'null');
    if (raw && typeof raw === 'object') {
      return {
        onlyUnlocked: !!raw.onlyUnlocked,
        includeTribes: !!raw.includeTribes,
        tileHighlights: raw.tileHighlights !== false,
        routeKind: typeof raw.routeKind === 'string' ? raw.routeKind : 'all',
        routeSort: typeof raw.routeSort === 'string' ? raw.routeSort : 'profit',
        bagSort: typeof raw.bagSort === 'string' ? raw.bagSort : 'real_profit',
        activeTab: typeof raw.activeTab === 'string' ? raw.activeTab : 'routes',
      };
    }
  } catch {}
  return { onlyUnlocked: false, includeTribes: false, tileHighlights: true, routeKind: 'all', routeSort: 'profit', bagSort: 'real_profit', activeTab: 'routes' };
}

const sharedUi = {
  ...loadUiPrefs(),
  shopQuery: '',
  selectedCitySlot: '',
  selectedShopEncId: '',
};
const uiListeners = new Set();

function saveUiPrefs() {
  try {
    localStorage.setItem(
      KEY_UI_PREFS,
      JSON.stringify({
        onlyUnlocked: !!sharedUi.onlyUnlocked,
        includeTribes: !!sharedUi.includeTribes,
        tileHighlights: sharedUi.tileHighlights !== false,
        routeKind: sharedUi.routeKind || 'all',
        routeSort: sharedUi.routeSort || 'profit',
        bagSort: sharedUi.bagSort || 'real_profit',
        activeTab: sharedUi.activeTab || 'routes',
      }),
    );
  } catch {}
}

function updateSharedUi(patch) {
  let changed = false;
  for (const [k, v] of Object.entries(patch)) {
    if (sharedUi[k] !== v) {
      sharedUi[k] = v;
      changed = true;
    }
  }
  if (!changed) return;
  saveUiPrefs();
  for (const fn of [...uiListeners]) {
    try { fn(); } catch {}
  }
}

function getRoutesForState(data, uiState) {
  const byMode = data.routesByMode;
  if (byMode) {
    if (uiState.includeTribes) {
      return uiState.onlyUnlocked ? (byMode.anyOpen || []) : (byMode.anyAll || []);
    }
    return uiState.onlyUnlocked ? (byMode.humanOpen || []) : (byMode.humanAll || []);
  }
  return uiState.onlyUnlocked
    ? data.routes.filter((r) => r.fromReachable && r.toReachable)
    : data.routes;
}

function mountMain(el, tt, opts = {}) {
  const kit = tt.ui.kit;
  const root = document.createElement('div');
  root.className = 'sth-root';
  el.append(root);

  if (opts.defaultTab) {
    sharedUi.activeTab = opts.defaultTab;
    saveUiPrefs();
  }

  let cancelRouteScan = null;
  let cancelBagScan = null;
  let scanState = { scanning: false, pct: 0 };
  let bagState = { loaded: false, scanning: false, partial: false, pct: 0, items: [] };
  let summaryNoteEl = null;
  let bagStatusEl = null;
  let bagContainerEl = null;

  const stopRouteScanOnly = () => {
    try { cancelRouteScan?.(); } catch {}
    cancelRouteScan = null;
  };
  const stopScans = () => {
    stopRouteScanOnly();
    try { cancelBagScan?.(); } catch {}
    cancelBagScan = null;
  };

  const render = () => {
    // Chỉ dừng quét tuyến buôn cũ khi vẽ lại (KHÔNG hủy cancelBagScan đang quét dở tab Túi đồ!)
    stopRouteScanOnly();
    summaryNoteEl = null;
    root.replaceChildren();
    if (!tt.state?.()?.run) {
      root.append(kit.empty({ text: 'Hãy vào một kiếp để tra cứu giá vùng và hàng trong tiệm.' }));
      return;
    }

    // Mở bảng tức thì (< 15ms): chỉ dựng khung < 1ms + lấy ngay cache 572 điểm (nếu đã sẵn) hoặc quét ngầm 6ms/lượt sau khi vẽ!
    const shell = getMarketShell(tt);
    const cachedFull = getCachedFullRoutes(tt);
    const cachedFast = cachedFull ? null : getCachedFastRoutes(tt);
    const data = cachedFull
      ? {
          ...shell,
          routesByMode: cachedFull.routesByMode,
          routes: cachedFull.routesByMode.humanAll,
          stats: { ...shell.stats, scannedItems: cachedFull.scannedItems },
          isFullReady: true,
        }
      : cachedFast
        ? {
            ...shell,
            routesByMode: cachedFast,
            routes: cachedFast.humanAll || [],
            isFullReady: false,
          }
        : { ...shell, isFullReady: false };

    if (bagState.loaded) {
      data.bagOpportunities = bagState.items;
    }

    const cityPool = sharedUi.includeTribes ? data.cities : data.cities.filter((c) => !c.isTribe);
    if (!sharedUi.selectedCitySlot || !cityPool.some((c) => c.slot === sharedUi.selectedCitySlot)) {
      sharedUi.selectedCitySlot = (data.currentCity && (!data.currentCity.isTribe || sharedUi.includeTribes) ? data.currentCity.slot : '')
        || cityPool.find((c) => c.reachable)?.slot
        || cityPool[0]?.slot
        || '';
    }
    const activeRoutes = getRoutesForState(data, sharedUi);
    const allPoolRoutes = sharedUi.includeTribes
      ? (data.routesByMode?.anyAll || data.routes)
      : (data.routesByMode?.humanAll || data.routes);
    const routesTabTitle = !data.isFullReady && allPoolRoutes.length === 0
      ? 'Tuyến buôn (...)'
      : sharedUi.onlyUnlocked && activeRoutes.length !== allPoolRoutes.length
        ? `Tuyến buôn (${activeRoutes.length}/${allPoolRoutes.length})`
        : `Tuyến buôn (${activeRoutes.length})`;

    const bagTabTitle = bagState.scanning && !bagState.loaded
      ? `Túi đồ (${bagState.pct || 0}%)`
      : bagState.loaded
        ? (sharedUi.onlyUnlocked
            ? (() => {
                const openBagCount = bagState.items.filter((b) =>
                  sharedUi.includeTribes
                    ? (b.tribeCityReachable || b.openTribeSlot || b.bestCityReachable || b.openCitySlot)
                    : (b.bestCityReachable || b.openCitySlot),
                ).length;
                return openBagCount !== bagState.items.length ? `Túi đồ (${openBagCount}/${bagState.items.length})` : `Túi đồ (${bagState.items.length})`;
              })()
            : `Túi đồ (${bagState.items.length})`)
        : 'Túi đồ';

    const extraMarketTabs = (typeof window !== 'undefined' && Array.isArray(window.__tddtThuongHoiExtraTabs))
      ? window.__tddtThuongHoiExtraTabs
          .filter((t) => t && t.id && typeof t.mount === 'function')
          .map((t) => ({ id: t.id, title: t.title || t.id, mount: (b) => t.mount(b, tt) }))
      : [];
    const allMarketTabs = [
      {
        id: 'routes',
        title: routesTabTitle,
        mount: (b) => {
          summaryNoteEl = renderRoutes(b, tt, data, sharedUi, scanState);
        },
      },
      { id: 'shops', title: 'Tra tiệm', mount: (b) => renderShops(b, tt, data, sharedUi) },
      {
        id: 'bag',
        title: bagTabTitle,
        mount: (b) => {
          bagContainerEl = b;
          if (!bagState.loaded) {
            const statusEl = makeMutedNote(bagState.scanning ? `Đang quét túi đồ tại các thành lớn (${bagState.pct || 0}%)...` : 'Đang quét túi đồ tại các thành lớn...');
            bagStatusEl = statusEl;
            b.append(statusEl);
            if (!bagState.scanning) {
              bagState = { ...bagState, scanning: true, pct: 0 };
              cancelBagScan = startBagScan(
                tt,
                (items) => {
                  cancelBagScan = null;
                  bagState = { loaded: true, scanning: false, partial: false, pct: 100, items };
                  if (sharedUi.activeTab === 'bag') {
                    render();
                  } else if (bagContainerEl && bagContainerEl.isConnected) {
                    bagContainerEl.replaceChildren();
                    renderBag(bagContainerEl, tt, { ...data, bagOpportunities: items }, sharedUi);
                  }
                },
                (pct) => {
                  bagState.pct = pct;
                  if (bagStatusEl && bagStatusEl.isConnected) {
                    bagStatusEl.textContent = `Đang quét túi đồ tại các thành lớn (${pct}%)...`;
                  }
                },
                (partialItems, pct) => {
                  bagState = { loaded: true, scanning: true, partial: true, pct: pct || 15, items: partialItems || [] };
                  if (bagContainerEl && bagContainerEl.isConnected) {
                    bagContainerEl.replaceChildren();
                    const bar = makeMutedNote(`Đang quét tiếp phần còn lại trong túi (${bagState.pct}%)...`);
                    bagStatusEl = bar;
                    bagContainerEl.append(bar);
                    renderBag(bagContainerEl, tt, { ...data, bagOpportunities: bagState.items }, sharedUi);
                  }
                },
              );
            }
            return;
          }
          if (bagState.scanning && bagState.partial) {
            const bar = makeMutedNote(`Đang quét tiếp phần còn lại trong túi (${bagState.pct || 0}%)...`);
            bagStatusEl = bar;
            b.append(bar);
          }
          renderBag(b, tt, { ...data, bagOpportunities: bagState.items }, sharedUi);
        },
      },
      ...extraMarketTabs,
      { id: 'news', title: `Biến động (${data.activeNews.length + data.glutAlerts.length})`, mount: (b) => renderNews(b, tt, data) },
    ];
    if (!allMarketTabs.some((t) => t.id === sharedUi.activeTab)) sharedUi.activeTab = 'routes';

    root.append(
      kit.tabs({
        value: sharedUi.activeTab,
        variant: 'underline',
        onChange: (id) => {
          sharedUi.activeTab = id;
          saveUiPrefs();
        },
        tabs: allMarketTabs,
      }),
    );

    // Nếu cache 572 điểm chưa sẵn (lần mở đầu tiên trong năm mới), chạy quét ngầm từng lát cắt 6ms sau khi bảng vẽ xong!
    if (!cachedFull) {
      scanState = { scanning: true, pct: scanState.pct || 0 };
      cancelRouteScan = startFullRouteScan(
        tt,
        (pct) => {
          scanState.pct = pct;
          if (summaryNoteEl && summaryNoteEl.isConnected) {
            summaryNoteEl.textContent = `Đang quét đủ ${data.stats.totalCities} điểm (${pct}%)...`;
          }
        },
        () => {
          scanState = { scanning: false, pct: 100 };
          render();
        },
      );
    }
  };
  uiListeners.add(render);
  render();
  return () => {
    stopScans();
    uiListeners.delete(render);
  };
}

function makeHeadingEl(text) {
  const h = document.createElement('div');
  h.className = 'sth-section-h';
  h.textContent = text;
  return h;
}

function makeMutedNote(text) {
  const p = document.createElement('div');
  p.className = 'sth-muted-note';
  p.textContent = text;
  return p;
}

function makeNativeBtn(label, onClick, { disabled = false, title = '', extraClass = '' } = {}) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `btn-act btn-flat btn-xs${extraClass ? ` ${extraClass}` : ''}`;
  btn.textContent = label;
  btn.disabled = !!disabled;
  if (title) btn.title = title;
  btn.onclick = (ev) => {
    ev.stopPropagation();
    if (!btn.disabled) onClick?.(ev);
  };
  return btn;
}

function makeTravelBtn(tt, slot, label, disabledReason = '') {
  const run = tt?.state?.()?.run;
  const curSlot = run?.viTri || '';
  const isHere = Boolean(slot && curSlot && slot === curSlot);
  const years = !isHere && slot ? estimateTravelYears(tt, slot) : 0;
  const compactTime = isHere ? 'Tại chỗ' : (years > 0 ? formatTravelTime(years, { compact: true }) : '');
  const fullTime = isHere ? 'đang đứng tại đây' : (years > 0 ? formatTravelTime(years, { compact: false }) : '');
  const destName = (() => {
    try { return tt.game?.env?.world?.info?.(slot)?.ten || slot; } catch { return slot; }
  })();
  const dist = (() => {
    try {
      if (!curSlot || !slot || curSlot === slot) return 0;
      return Math.round(tt.game?.env?.world?.distance?.(curSlot, slot) || 0);
    } catch { return 0; }
  })();

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn-act btn-flat btn-xs sth-travel-btn';
  btn.disabled = Boolean(disabledReason || isHere);

  const lblSpan = document.createElement('span');
  lblSpan.className = 'sth-travel-lbl';
  lblSpan.textContent = isHere ? 'Tại chỗ' : label;
  btn.append(lblSpan);

  if (!isHere && compactTime) {
    const tSpan = document.createElement('span');
    const toneCls = years >= 1 ? ' is-long' : years >= 0.5 ? ' is-med' : '';
    tSpan.className = `sth-travel-time${toneCls}`;
    tSpan.textContent = compactTime;
    btn.append(tSpan);
  }

  btn.title = disabledReason
    ? `${disabledReason}${fullTime ? ` (${fullTime})` : ''}`
    : isHere
      ? 'Đang đứng ngay tại điểm này'
      : `Đi tới ${destName}${dist ? ` (${fmtLt(dist)} dặm)` : ''}${fullTime ? ` · tốn ${fullTime}` : ''}`;

  const doTravel = () => {
    try {
      tt.game.travelTo(slot);
      tt.ui.toast(`Đang khởi hành tới ${destName}${fullTime ? ` (${fullTime})` : ''}`);
    } catch (e) {
      tt.ui.toast(`Chưa thể đi ngay: ${e?.message || e}`);
    }
  };

  const doShowOnMap = () => {
    try {
      if (typeof tt?.ui?.showOnMap === 'function') {
        tt.ui.showOnMap(slot);
        tt.ui.toast(`Đã chỉ vị trí ${destName} trên bản đồ — bạn có thể tự dùng phù hoặc đi tới.`);
        return;
      }
      tt.ui.toast(`Không mở được chỉ đường tới ${destName}.`);
    } catch (e) {
      tt.ui.toast(`Chưa thể chỉ đường: ${e?.message || e}`);
    }
  };

  const findTeleportOption = () => {
    try {
      const tp = tt?.core?.['world/teleport'];
      const st = tt?.state?.();
      const bag = st?.run?.nhanVat?.tuiDo;
      if (!tp || !bag || !tt?.content?.items) return { reachable: null, totalInBag: 0, blockReason: null };
      const list = typeof tp.teleportTalismansInBag === 'function'
        ? tp.teleportTalismansInBag(bag, tt.content.items)
        : [];
      if (!Array.isArray(list) || !list.length) return { reachable: null, totalInBag: 0, blockReason: null };
      let firstReason = null;
      for (const item of list) {
        const reason = tt.game.read((ctx) =>
          typeof tp.destinationBlocked === 'function'
            ? tp.destinationBlocked(ctx, slot, { kind: 'talisman', item: item.id }, ctx.run.viTri)
            : null,
        );
        if (!reason) return { reachable: item, totalInBag: list.length, blockReason: null };
        if (!firstReason) firstReason = reason;
      }
      return { reachable: null, totalInBag: list.length, blockReason: firstReason };
    } catch {
      return { reachable: null, totalInBag: 0, blockReason: null };
    }
  };

  const doTeleport = (talisman) => {
    try {
      const tp = tt?.core?.['world/teleport'];
      if (!tp?.teleportTo) {
        tt.ui.toast('Bản game hiện tại chưa hỗ trợ dịch chuyển trực tiếp.');
        return;
      }
      tt.game.act((ctx) => tp.teleportTo(ctx, slot, { source: { kind: 'talisman', item: talisman.id } }));
      tt.ui.toast(`Đã dùng ${talisman.ten} truyền tống tới ${destName}!`);
    } catch (e) {
      tt.ui.toast(`Chưa thể dùng phù: ${e?.message || e}`);
    }
  };

  btn.onclick = (ev) => {
    ev.stopPropagation();
    if (btn.disabled) return;
    const tpInfo = findTeleportOption();
    // Mở hộp chọn cách di chuyển (Chỉ đường / Dùng phù / Đi bộ) khi đi xa (>= 3 tháng) hoặc khi đang có phù truyền tống trong túi
    if ((years >= 0.25 || tpInfo.reachable) && typeof tt?.ui?.kit?.modal === 'function') {
      const buttons = [{ text: 'Ở lại', kind: 'flat' }];
      if (typeof tt?.ui?.showOnMap === 'function') {
        buttons.push({ text: 'Chỉ đường', kind: 'flat', onClick: () => doShowOnMap() });
      }
      if (tpInfo.reachable) {
        buttons.push({
          text: `Dùng ${tpInfo.reachable.ten} (×${tpInfo.reachable.count})`,
          kind: 'primary',
          onClick: () => doTeleport(tpInfo.reachable),
        });
      }
      buttons.push({
        text: compactTime ? `Đi bộ (${compactTime})` : 'Khởi hành',
        kind: tpInfo.reachable ? 'flat' : 'primary',
        onClick: () => doTravel(),
      });

      tt.ui.kit.modal({
        title: years >= 0.5 ? 'Xác nhận đi xa' : 'Chọn cách di chuyển',
        size: 'sm',
        closeOnBackdrop: true,
        mount(el) {
          const p = document.createElement('div');
          p.className = 'sth-confirm-body';
          p.textContent = `Đi bộ tới ${destName}${dist ? ` (${fmtLt(dist)} dặm)` : ''} sẽ tốn ${fullTime || 'ít'} tuổi thọ. Bạn có thể bấm Chỉ đường để tự dùng phù / trận, hoặc chọn đi ngay bên dưới.`;
          el.append(p);
          if (!tpInfo.reachable && tpInfo.totalInBag > 0 && tpInfo.blockReason) {
            const note = document.createElement('div');
            note.className = 'sth-muted';
            note.style.marginTop = '6px';
            note.style.fontSize = '0.9em';
            note.textContent = `Phù truyền tống trong túi chưa dùng thẳng được: ${tpInfo.blockReason}.`;
            el.append(note);
          }
        },
        buttons,
      });
      return;
    }
    doTravel();
  };
  return btn;
}

const ROUTE_CAT_BUCKETS = [
  { id: 'all', label: 'Tất cả', match: () => true },
  { id: 'dac_san', label: 'Hàng buôn', match: (r) => r.kind === 'dac_san' },
  { id: 'yeu_tai', label: 'Yêu tài', match: (r) => r.kind === 'yeu_tai' },
  { id: 'dan_duoc', label: 'Đan dược', match: (r) => r.kind === 'dan_duoc' },
  { id: 'linh_duoc', label: 'Linh dược', match: (r) => r.kind === 'linh_duoc' },
  { id: 'other', label: 'Khác', match: (r) => !['dac_san', 'yeu_tai', 'dan_duoc', 'linh_duoc'].includes(r.kind) },
];

function renderRoutes(box, tt, data, uiState, scanState = null) {
  const kit = tt.ui.kit;
  const card = document.createElement('div');
  card.className = 'sth-card';

  const pool = getRoutesForState(data, uiState);

  const head = document.createElement('div');
  head.className = 'sth-ctrl-bar';
  const toggles = document.createElement('div');
  toggles.className = 'sth-toggle-group';
  toggles.append(
    kit.toggle({
      label: 'Chỉ nơi đã mở',
      checked: uiState.onlyUnlocked,
      onChange: (on) => updateSharedUi({ onlyUnlocked: on }),
    }),
    kit.toggle({
      label: 'Gồm yêu tộc',
      checked: uiState.includeTribes,
      onChange: (on) => updateSharedUi({ includeTribes: on }),
    }),
    kit.toggle({
      label: 'Viền tiệm/túi',
      checked: uiState.tileHighlights !== false,
      onChange: (on) => updateSharedUi({ tileHighlights: on }),
    }),
  );
  head.append(makeHeadingEl('Tuyến buôn mua đáy bán trần'), toggles);

  const subBar = document.createElement('div');
  subBar.className = 'sth-ctrl-bar';
  const stats = data.stats || { totalCities: data.cities.length, humanCities: data.cities.length, tribeCities: 0 };
  const note = document.createElement('div');
  note.className = 'sth-summary-note';
  note.textContent = !data.isFullReady
    ? `Đang quét đủ ${stats.totalCities} điểm (${scanState?.pct || 0}%)...`
    : uiState.includeTribes
      ? `Quét đủ ${stats.totalCities} điểm (${stats.humanCities} nhân tộc · ${stats.tribeCities} yêu tộc)`
      : `Quét đủ ${stats.humanCities} thành/trấn/thôn nhân tộc (bật "Gồm yêu tộc" để thêm ${stats.tribeCities} sào huyệt)`;

  const sortSel = kit.select({
    prefix: 'Xếp',
    value: uiState.routeSort || 'profit',
    options: [
      { value: 'profit', label: 'Lời / món' },
      { value: 'margin', label: '% Lời' },
      { value: 'funds', label: 'Vốn nơi bán cao' },
      { value: 'time', label: 'Đi nhanh nhất' },
      { value: 'dist', label: 'Lời / 100 dặm' },
    ],
    onChange: (v) => updateSharedUi({ routeSort: v || 'profit' }),
  });
  subBar.append(note, sortSel);

  // Thanh lọc nhóm hàng (chỉ hiện các nhóm đang có tuyến)
  const catBar = document.createElement('div');
  catBar.className = 'sth-shop-chips';
  const activeBucket = ROUTE_CAT_BUCKETS.some((b) => b.id === uiState.routeKind) ? uiState.routeKind : 'all';
  for (const b of ROUTE_CAT_BUCKETS) {
    const cnt = pool.filter(b.match).length;
    if (b.id !== 'all' && cnt === 0) continue;
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `sth-shop-chip${activeBucket === b.id ? ' is-on' : ''}`;
    chip.textContent = `${b.label} (${cnt})`;
    chip.onclick = () => updateSharedUi({ routeKind: b.id });
    catBar.append(chip);
  }

  const body = document.createElement('div');
  const bucketDef = ROUTE_CAT_BUCKETS.find((b) => b.id === activeBucket) || ROUTE_CAT_BUCKETS[0];
  let visible = pool.filter(bucketDef.match);
  if (visible.length === 0 && activeBucket !== 'all' && pool.length > 0) {
    visible = pool.slice();
  } else {
    visible = visible.slice();
  }

  if (uiState.routeSort === 'margin') {
    visible.sort((a, b) => b.marginPct - a.marginPct || b.profitPerUnit - a.profitPerUnit);
  } else if (uiState.routeSort === 'funds') {
    visible.sort((a, b) => (b.sellShopFunds || 0) - (a.sellShopFunds || 0) || b.profitPerUnit - a.profitPerUnit);
  } else if (uiState.routeSort === 'time') {
    const timeCache = new Map();
    const totalTimeOf = (r) => {
      const k = `${r.fromSlot}|${r.toSlot}`;
      if (timeCache.has(k)) return timeCache.get(k);
      const t = estimateTravelYears(tt, r.fromSlot) + estimateTravelYears(tt, r.toSlot, r.fromSlot);
      timeCache.set(k, t);
      return t;
    };
    visible.sort((a, b) => totalTimeOf(a) - totalTimeOf(b) || b.profitPerUnit - a.profitPerUnit);
  } else if (uiState.routeSort === 'dist') {
    visible.sort((a, b) => b.profitPer100Dist - a.profitPer100Dist || b.profitPerUnit - a.profitPerUnit);
  } else {
    visible.sort((a, b) => b.profitPerUnit - a.profitPerUnit || (b.sellShopFunds || 0) - (a.sellShopFunds || 0));
  }

  if (!visible.length) {
    body.append(
      makeMutedNote(
        !data.isFullReady
          ? 'Đang quét giá toàn bản đồ (572 điểm), kết quả sẽ tự hiện ngay sau giây lát...'
          : uiState.onlyUnlocked
            ? 'Trong các điểm đã mở chưa có cặp mua – bán nào sinh lời. Tắt "Chỉ nơi đã mở" hoặc mở thêm bản đồ để xem thêm.'
            : 'Chưa có tuyến chênh lệch giá dương nào lúc này.',
      ),
    );
  } else {
    const PAGE_SIZE = 24;
    let shownCount = PAGE_SIZE;
    const list = document.createElement('div');
    list.className = 'sth-list';

    const appendRow = (r) => {
      const blocked = !r.fromReachable || !r.toReachable;
      const isHotDeal = r.marginPct >= 100 || r.profitPerUnit >= 500;
      const rowCls = blocked
        ? 'is-warn'
        : r.involvesTribe
          ? 'is-tribe'
          : isHotDeal
            ? 'is-hot'
            : 'is-good';
      const row = document.createElement('div');
      row.className = `sth-entry ${rowCls}`;
      const left = document.createElement('div');
      left.className = 'sth-info';

      const title = document.createElement('div');
      title.className = 'sth-title-line';
      const nm = document.createElement('strong');
      nm.textContent = r.itemName;
      const pr = document.createElement('span');
      pr.className = 'sth-profit';
      pr.textContent = `+${r.profitPerUnit} LT/món (+${r.marginPct}%)`;
      title.append(nm, pr);

      if (r.kindLabel) {
        const kb = document.createElement('span');
        kb.className = 'sth-badge is-kind';
        kb.textContent = r.kindLabel;
        title.append(kb);
      }
      if (isHotDeal) {
        const hb = document.createElement('span');
        hb.className = 'sth-badge is-hot-deal';
        hb.textContent = 'Lời lớn';
        title.append(hb);
      }
      if (r.involvesTribe) {
        const tb = document.createElement('span');
        tb.className = 'sth-badge is-tribe';
        tb.textContent = r.fromTribe && r.toTribe ? 'Yêu tộc ↔ Yêu tộc' : (r.fromTribe ? 'Mua yêu tộc' : 'Bán yêu tộc');
        title.append(tb);
      }

      if (!r.fromUnlocked) {
        const b = document.createElement('span');
        b.className = 'sth-badge is-locked';
        b.textContent = 'Nơi mua chưa mở';
        title.append(b);
      } else if (r.fromSeaBlock) {
        const b = document.createElement('span');
        b.className = 'sth-badge is-sea';
        b.textContent = 'Nơi mua bên kia biển';
        b.title = r.fromSeaBlock;
        title.append(b);
      }
      if (!r.toUnlocked) {
        const b = document.createElement('span');
        b.className = 'sth-badge is-locked';
        b.textContent = 'Nơi bán chưa mở';
        title.append(b);
      } else if (r.toSeaBlock) {
        const b = document.createElement('span');
        b.className = 'sth-badge is-sea';
        b.textContent = 'Nơi bán bên kia biển';
        b.title = r.toSeaBlock;
        title.append(b);
      }

      const shopPart = r.buyShopName
        ? ` · ${r.buyShopName}${r.buyStockLeft !== null ? (r.buyStockLeft > 0 ? ` (còn ${r.buyStockLeft})` : ` (hết hàng${r.buyRestockYears ? `, +${r.buyRestockYears} năm` : ''})`) : ''}`
        : '';
      const legYears = estimateTravelYears(tt, r.toSlot, r.fromSlot);
      const legTimePart = legYears > 0 ? ` (${formatTravelTime(legYears, { compact: true })})` : '';
      const sellShopPart = r.sellShopName ? ` · ${r.sellShopName}` : '';
      const sellFundsPart = r.sellShopFunds > 0
        ? ` · Vốn ${fmtLt(r.sellShopFunds)} LT${r.sellMaxUnits > 0 ? ` (thu tối đa ${r.sellMaxUnits} món)` : ''}`
        : '';

      if (r.sellShopFunds > 0) {
        const fb = document.createElement('span');
        fb.className = `sth-badge ${r.sellShopFunds >= 6000 ? 'is-funds' : 'is-funds-low'}`;
        fb.textContent = `Vốn ${fmtLt(r.sellShopFunds)} LT`;
        title.append(fb);
      }

      const details = document.createElement('div');
      details.className = 'sth-tip-list sth-card-bullets';
      details.append(
        makeBulletRow({
          dir: 'down',
          tone: 'down',
          label: 'Mua đáy:',
          text: `${r.fromName}${shopPart} — ${fmtLt(r.buyPrice)} LT`,
        }),
        makeBulletRow({
          dir: 'up',
          tone: r.toTribe ? 'tribe' : 'up',
          label: r.toTribe ? 'Bán yêu tộc:' : 'Bán trần:',
          text: `${r.toName}${sellShopPart} — ${fmtLt(r.sellPrice)} LT${sellFundsPart} · ${fmtLt(r.dist)} dặm${legTimePart}`,
        }),
      );
      if (!r.toReachable && r.altOpenToName) {
        const altFunds = r.altOpenShopFunds > 0 ? ` · Vốn ${fmtLt(r.altOpenShopFunds)} LT` : '';
        details.append(
          makeBulletRow({
            dir: 'up',
            tone: 'open',
            label: 'Bán đã mở:',
            text: `${r.altOpenToName} — ${fmtLt(r.altOpenSellPrice)} LT (lời +${fmtLt(r.altOpenSellPrice - r.buyPrice)} LT/món${altFunds})`,
          }),
        );
      }
      left.append(title, details);

      const acts = document.createElement('div');
      acts.className = 'sth-acts';
      const buyReason = !r.fromUnlocked ? 'Chưa mở bản đồ tới nơi mua' : (r.fromSeaBlock || '');
      const sellReason = !r.toUnlocked ? 'Chưa mở bản đồ tới nơi bán' : (r.toSeaBlock || '');
      acts.append(
        makeTravelBtn(tt, r.fromSlot, 'Đi mua', buyReason),
        makeTravelBtn(
          tt,
          r.toReachable ? r.toSlot : (r.altOpenToSlot || r.toSlot),
          r.toReachable ? 'Đi bán' : (r.altOpenToSlot ? 'Bán gần' : 'Đi bán'),
          r.toReachable ? '' : (r.altOpenToSlot ? '' : sellReason),
        ),
      );
      row.append(left, acts);
      list.append(row);
    };

    for (let i = 0; i < Math.min(shownCount, visible.length); i++) appendRow(visible[i]);

    if (visible.length > shownCount) {
      const moreBtn = makeNativeBtn(
        `Xem thêm (${visible.length - shownCount} tuyến)`,
        () => {
          const nextEnd = Math.min(shownCount + PAGE_SIZE, visible.length);
          moreBtn.remove();
          for (let i = shownCount; i < nextEnd; i++) appendRow(visible[i]);
          shownCount = nextEnd;
          if (shownCount < visible.length) {
            moreBtn.textContent = `Xem thêm (${visible.length - shownCount} tuyến)`;
            list.append(moreBtn);
          }
        },
      );
      moreBtn.style.alignSelf = 'center';
      list.append(moreBtn);
    }
    body.append(list);
  }

  card.append(head, subBar, catBar, body);
  box.append(card);
  return note;
}

// =========================================================================
// TAB 2: TRA TIỆM (SOI CHI TIẾT TỪNG TIỆM & TÌM ĐỒ TRÊN TOÀN BẢN ĐỒ)
// =========================================================================
function renderShops(box, tt, data, uiState) {
  const kit = tt.ui.kit;
  const wrap = document.createElement('div');
  wrap.className = 'sth-root';
  box.append(wrap);

  const ctrlCard = document.createElement('div');
  ctrlCard.className = 'sth-card';

  const topHead = document.createElement('div');
  topHead.className = 'sth-ctrl-bar';
  const toggles = document.createElement('div');
  toggles.className = 'sth-toggle-group';
  toggles.append(
    kit.toggle({
      label: 'Chỉ nơi đã mở',
      checked: uiState.onlyUnlocked,
      onChange: (on) => updateSharedUi({ onlyUnlocked: on }),
    }),
    kit.toggle({
      label: 'Gồm yêu tộc',
      checked: uiState.includeTribes,
      onChange: (on) => updateSharedUi({ includeTribes: on }),
    }),
    kit.toggle({
      label: 'Viền tiệm/túi',
      checked: uiState.tileHighlights !== false,
      onChange: (on) => updateSharedUi({ tileHighlights: on }),
    }),
  );
  topHead.append(makeHeadingEl('Tra hàng trong từng tiệm'), toggles);

  const searchInp = kit.input({
    addonBefore: 'Tìm vật phẩm',
    placeholder: 'Nhập tên món đồ cần tìm trên toàn bản đồ (vd: Trúc Cơ Đan, linh dược, phù)...',
    value: uiState.shopQuery,
    onChange: (v) => {
      uiState.shopQuery = v;
      uiState.expectedShopTypes = [];
      syncModeBar();
      drawResults();
    },
  });
  searchInp.style.width = '100%';

  const cityPool = uiState.includeTribes ? data.cities : data.cities.filter((c) => !c.isTribe);
  const cityOpts = cityPool.map((c) => {
    const tag = (c.isTribe ? ' [Yêu tộc]' : '') + (!c.unlocked ? ' [Chưa mở]' : c.seaBlock ? ' [Qua biển]' : '');
    const fTxt = c.maxFunds > 0 ? ` · Vốn ${fmtLt(c.maxFunds)} LT` : '';
    return {
      value: c.slot,
      label: `${c.name}${c.slot === data.currentCity?.slot ? ' (Đang đứng)' : ''}${tag}`,
      hint: `${c.nationName}${fTxt}`,
    };
  });
  const cityRow = document.createElement('div');
  cityRow.style.width = '100%';
  const cityCb = kit.combobox({
    placeholder: 'Hoặc chọn một thành / trấn để xem tất cả các tiệm tại đó...',
    value: uiState.selectedCitySlot,
    options: cityOpts,
    onChange: (v) => {
      if (v) {
        uiState.selectedCitySlot = v;
        uiState.shopQuery = '';
        uiState.expectedShopTypes = [];
        searchInp.update?.({ value: '' });
        syncModeBar();
        drawResults();
      }
    },
  });
  cityCb.style.width = '100%';
  cityRow.append(cityCb);

  const activeQueryBar = document.createElement('div');
  activeQueryBar.className = 'sth-ctrl-bar';
  const activeQueryNote = document.createElement('span');
  activeQueryNote.className = 'sth-summary-note';
  const clearQueryBtn = kit.button({
    text: 'Xóa tìm · Xem theo thành',
    kind: 'flat',
    size: 'xs',
    onClick: () => {
      uiState.shopQuery = '';
      uiState.expectedShopTypes = [];
      searchInp.update?.({ value: '' });
      syncModeBar();
      drawResults();
    },
  });
  activeQueryBar.append(activeQueryNote, clearQueryBtn);

  const syncModeBar = () => {
    const q = (uiState.shopQuery || '').trim();
    cityRow.hidden = Boolean(q);
    activeQueryBar.hidden = !q;
    if (q) {
      activeQueryNote.textContent = `Đang tìm vật phẩm "${q}" trong mọi tiệm trên bản đồ (xóa ô tìm để duyệt từng thành).`;
    }
  };

  ctrlCard.append(topHead, searchInp, cityRow, activeQueryBar);
  wrap.append(ctrlCard);
  syncModeBar();

  const outBox = document.createElement('div');
  outBox.className = 'sth-root';
  wrap.append(outBox);

  const drawResults = () => {
    outBox.replaceChildren();
    const q = (uiState.shopQuery || '').trim();

    if (q) {
      const hits = searchAllShops(tt, q, { onlyUnlocked: uiState.onlyUnlocked, includeTribes: uiState.includeTribes });
      const resCard = document.createElement('div');
      resCard.className = 'sth-card';
      resCard.append(makeHeadingEl(`Kết quả tìm "${q}" (${hits.length} quầy)`));
      if (!hits.length) {
        const allHits = (uiState.onlyUnlocked || !uiState.includeTribes)
          ? searchAllShops(tt, q, { onlyUnlocked: false, includeTribes: true })
          : [];
        if (allHits.length > 0) {
          const row = document.createElement('div');
          row.className = 'sth-ctrl-bar';
          row.append(
            makeMutedNote(`Không thấy "${q}" ở vùng đang lọc, nhưng có ${allHits.length} quầy ở vùng chưa mở / yêu tộc.`),
            kit.button({
              text: `Hiện cả ${allHits.length} quầy`,
              kind: 'primary',
              size: 'xs',
              onClick: () => updateSharedUi({ onlyUnlocked: false, includeTribes: true }),
            }),
          );
          resCard.append(row);
        } else if (Array.isArray(uiState.expectedShopTypes) && uiState.expectedShopTypes.length > 0) {
          resCard.append(
            makeMutedNote(
              `Năm nay chưa có quầy nào trên bản đồ ngẫu nhiên bày bán "${q}". Nhóm tiệm có thể lên kệ món này: ${uiState.expectedShopTypes.join(', ')} (đợi sang năm làm mới kệ hoặc kiểm tra thành lớn hơn).`,
            ),
          );
        } else {
          resCard.append(makeMutedNote(`Năm nay chưa có tiệm nào trên bản đồ đang bày bán "${q}" (món này có thể chờ đợt lên kệ khác, hoặc chỉ có từ Đấu giá / Chuỗi sự kiện / Bí cảnh / Đánh quái).`));
        }
      } else {
        const list = document.createElement('div');
        list.className = 'sth-list';
        for (const h of hits) {
          const row = document.createElement('div');
          row.className = `sth-entry ${h.stockLeft <= 0 ? '' : h.isTribe ? 'is-tribe' : h.reachable ? 'is-good' : 'is-warn'}`;
          const left = document.createElement('div');
          left.className = 'sth-info';

          const t = document.createElement('div');
          t.className = 'sth-title-line';
          const nm = document.createElement('strong');
          nm.textContent = h.itemName;
          const stockTag = document.createElement('span');
          stockTag.className = h.stockLeft > 0 ? 'sth-profit' : 'sth-badge is-sold';
          stockTag.textContent = h.stockLeft > 0
            ? `Còn ${h.stockLeft}`
            : `Hết hàng${h.restockYears ? ` (+${h.restockYears} năm)` : ''}`;
          t.append(nm, stockTag);
          if (h.isTribe) {
            const tb = document.createElement('span');
            tb.className = 'sth-badge is-tribe';
            tb.textContent = 'Yêu tộc';
            t.append(tb);
          }
          const lockBadge = makeStatusBadge(h.unlocked, h.seaBlock);
          if (lockBadge) t.append(lockBadge);

          const m = document.createElement('div');
          m.className = 'sth-meta';
          m.textContent = `${h.shopName} · ${h.cityName} · Giá ${h.buyPrice} LT · ${h.kindLabel}`;
          left.append(t, m);

          const acts = document.createElement('div');
          acts.className = 'sth-acts';
          const dis = !h.unlocked ? 'Chưa mở bản đồ' : (h.seaBlock || '');
          acts.append(makeTravelBtn(tt, h.citySlot, 'Đi tới', dis));
          row.append(left, acts);
          list.append(row);
        }
        resCard.append(list);
      }
      outBox.append(resCard);
      return;
    }

    const city = cityPool.find((c) => c.slot === uiState.selectedCitySlot);
    if (!city) {
      outBox.append(makeMutedNote('Chọn một thành ở trên hoặc gõ tên vật phẩm để tra nhanh.'));
      return;
    }

    const headerCard = document.createElement('div');
    headerCard.className = 'sth-card';
    const hRow = document.createElement('div');
    hRow.className = 'sth-row';
    const titleWrap = document.createElement('div');
    titleWrap.className = 'sth-title-line';
    titleWrap.append(makeHeadingEl(`${city.name} (${city.nationName})`));
    if (city.isTribe) {
      const tb = document.createElement('span');
      tb.className = 'sth-badge is-tribe';
      tb.textContent = 'Yêu tộc';
      titleWrap.append(tb);
    }
    const badge = makeStatusBadge(city.unlocked, city.seaBlock);
    if (badge) titleWrap.append(badge);
    hRow.append(titleWrap);
    if (city.slot !== data.currentCity?.slot) {
      hRow.append(makeTravelBtn(tt, city.slot, 'Đi tới', !city.unlocked ? 'Chưa mở bản đồ' : (city.seaBlock || '')));
    }
    headerCard.append(hRow);

    const shops = inspectCityShops(tt, city.slot);
    if (!shops.length) {
      headerCard.append(makeMutedNote('Thành này hiện không có quầy cố định nào mở bán.'));
      outBox.append(headerCard);
      return;
    }

    if (uiState.selectedShopEncId && !shops.some((s) => s.encId === uiState.selectedShopEncId)) {
      uiState.selectedShopEncId = '';
    }

    if (shops.length > 1) {
      const chipBar = document.createElement('div');
      chipBar.className = 'sth-shop-chips';
      const addChip = (label, encId) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `sth-shop-chip${(uiState.selectedShopEncId || '') === encId ? ' is-on' : ''}`;
        b.textContent = label;
        b.onclick = () => {
          uiState.selectedShopEncId = encId;
          drawResults();
        };
        chipBar.append(b);
      };
      addChip(`Tất cả (${shops.length} tiệm)`, '');
      for (const sh of shops) {
        const inStock = sh.items.filter((x) => x.stockLeft > 0).length;
        addChip(`${sh.shopName} (${inStock})`, sh.encId);
      }
      headerCard.append(chipBar);
    }

    const shownShops = uiState.selectedShopEncId
      ? shops.filter((s) => s.encId === uiState.selectedShopEncId)
      : shops;

    for (const sh of shownShops) {
      const shBlock = document.createElement('div');
      shBlock.className = 'sth-shop-block';
      const shHead = document.createElement('div');
      shHead.className = 'sth-shop-head';
      const inStock = sh.items.filter((x) => x.stockLeft > 0).length;
      const fundsStr = sh.shopFunds > 0 ? ` · Vốn thu mua ${fmtLt(sh.shopFunds)} LT` : '';
      shHead.textContent = `${sh.shopName}${fundsStr} (${inStock}/${sh.items.length} món còn hàng)`;
      shBlock.append(shHead);

      const tbl = document.createElement('table');
      tbl.className = 'sth-table';
      tbl.innerHTML = '<thead><tr><th>Vật phẩm</th><th>Loại</th><th class="num">Giá mua</th><th class="num">Tồn kho</th></tr></thead>';
      const tbody = document.createElement('tbody');
      for (const it of sh.items) {
        const tr = document.createElement('tr');
        if (it.stockLeft <= 0) tr.className = 'is-sold';
        const tdName = document.createElement('td');
        tdName.textContent = it.itemName;
        const tdKind = document.createElement('td');
        tdKind.textContent = it.kindLabel;
        const tdPrice = document.createElement('td');
        tdPrice.className = 'num';
        tdPrice.textContent = `${it.buyPrice} LT`;
        const tdStock = document.createElement('td');
        tdStock.className = `num ${it.stockLeft > 0 ? 'sth-profit' : 'sth-sold-txt'}`;
        tdStock.textContent = it.stockLeft > 0
          ? `Còn ${it.stockLeft}`
          : `Hết${it.restockYears ? ` (+${it.restockYears}n)` : ''}`;
        tr.append(tdName, tdKind, tdPrice, tdStock);
        tbody.append(tr);
      }
      tbl.append(tbody);
      shBlock.append(tbl);
      headerCard.append(shBlock);
    }
    outBox.append(headerCard);
  };

  drawResults();
}

function renderBag(box, tt, data, uiState) {
  const kit = tt.ui.kit;
  const card = document.createElement('div');
  card.className = 'sth-card';

  const resolveBagTarget = (b, sortMode) => {
    const preferRich = sortMode === 'funds';
    if (uiState.onlyUnlocked) {
      if (preferRich && b.openRichCitySlot) {
        return {
          slot: b.openRichCitySlot,
          name: b.openRichCityName,
          shopName: b.openRichShopName,
          funds: b.openRichShopFunds || 0,
          canSellQty: b.openRichCanSellQty || 0,
          price: b.openRichPrice,
          extra: b.openRichExtraTotal,
          unlocked: true,
          seaBlock: '',
          isTribe: false,
        };
      }
      if (uiState.includeTribes && b.openTribeSlot && b.openTribeExtraTotal > b.openExtraTotal) {
        return {
          slot: b.openTribeSlot,
          name: b.openTribeName,
          shopName: b.openTribeShopName,
          funds: b.openTribeShopFunds || 0,
          canSellQty: b.openTribeCanSellQty || 0,
          price: b.openTribePrice,
          extra: b.openTribeExtraTotal,
          unlocked: true,
          seaBlock: '',
          isTribe: true,
        };
      }
      if (b.openCitySlot) {
        return {
          slot: b.openCitySlot,
          name: b.openCityName,
          shopName: b.openShopName,
          funds: b.openShopFunds || 0,
          canSellQty: b.openCanSellQty || 0,
          price: b.openPrice,
          extra: b.openExtraTotal,
          unlocked: true,
          seaBlock: '',
          isTribe: false,
        };
      }
      return null;
    }

    if (preferRich && b.richCitySlot) {
      return {
        slot: b.richCitySlot,
        name: b.richCityName,
        shopName: b.richShopName,
        funds: b.richShopFunds || 0,
        canSellQty: b.richCanSellQty || 0,
        price: b.richPrice,
        extra: b.richExtraTotal,
        unlocked: b.richCityUnlocked,
        seaBlock: b.richCitySeaBlock,
        isTribe: false,
      };
    }

    if (uiState.includeTribes && b.tribeCitySlot && b.tribeExtraTotal > b.extraTotal) {
      return {
        slot: b.tribeCitySlot,
        name: b.tribeCityName,
        shopName: b.tribeShopName,
        funds: b.tribeShopFunds || 0,
        canSellQty: b.tribeCanSellQty || 0,
        price: b.tribePrice,
        extra: b.tribeExtraTotal,
        unlocked: b.tribeCityUnlocked,
        seaBlock: b.tribeCitySeaBlock,
        isTribe: true,
      };
    }

    return {
      slot: b.bestCitySlot,
      name: b.bestCityName,
      shopName: b.bestShopName,
      funds: b.bestShopFunds || 0,
      canSellQty: b.bestCanSellQty || 0,
      price: b.bestPrice,
      extra: b.extraTotal,
      unlocked: b.bestCityUnlocked,
      seaBlock: b.bestCitySeaBlock,
      isTribe: false,
    };
  };

  const body = document.createElement('div');
  const drawList = () => {
    body.replaceChildren();
    const sortMode = uiState.bagSort || 'real_profit';
    const enriched = [];
    for (const b of data.bagOpportunities) {
      const t = resolveBagTarget(b, sortMode);
      if (!t || !t.slot) continue;
      enriched.push({ b, t });
    }

    if (!enriched.length) {
      if (data.bagOpportunities.length > 0 && (uiState.onlyUnlocked || !uiState.includeTribes)) {
        const row = document.createElement('div');
        row.className = 'sth-ctrl-bar';
        row.append(
          makeMutedNote(`Có ${data.bagOpportunities.length} món trong túi bán được lời hơn ở vùng chưa mở / yêu tộc.`),
          kit.button({
            text: `Hiện cả ${data.bagOpportunities.length} món`,
            kind: 'primary',
            size: 'xs',
            onClick: () => updateSharedUi({ onlyUnlocked: false, includeTribes: true }),
          }),
        );
        body.append(row);
      } else {
        body.append(makeMutedNote('Trong túi hiện chưa có vật phẩm bán lời thêm tại các tiệm (đồ đang đeo / mảnh kinh mạch / vật phẩm không bán được sẽ tự ẩn).'));
      }
      return;
    }

    if (sortMode === 'funds') {
      enriched.sort((a, b) => (b.t.funds || 0) - (a.t.funds || 0) || b.t.extra - a.t.extra || b.t.price - a.t.price);
    } else if (sortMode === 'unit_price') {
      enriched.sort((a, b) => b.t.price - a.t.price || (b.t.funds || 0) - (a.t.funds || 0));
    } else if (sortMode === 'time') {
      const tc = new Map();
      const tOf = (slot) => {
        if (!tc.has(slot)) tc.set(slot, estimateTravelYears(tt, slot));
        return tc.get(slot);
      };
      enriched.sort((a, b) => tOf(a.t.slot) - tOf(b.t.slot) || b.t.extra - a.t.extra);
    } else if (sortMode === 'qty') {
      enriched.sort((a, b) => b.b.qty - a.b.qty || b.t.extra - a.t.extra);
    } else {
      enriched.sort((a, b) => b.t.extra - a.t.extra || (b.t.funds || 0) - (a.t.funds || 0) || b.t.price - a.t.price);
    }

    const PAGE_SIZE = 24;
    let shownCount = PAGE_SIZE;
    const list = document.createElement('div');
    list.className = 'sth-list';

    const appendBagRow = ({ b, t: tgt }) => {
      const row = document.createElement('div');
      row.className = `sth-entry ${!tgt.unlocked || tgt.seaBlock ? 'is-warn' : tgt.isTribe ? 'is-tribe' : tgt.extra > 0 ? 'is-good' : ''}`;
      const left = document.createElement('div');
      left.className = 'sth-info';

      const title = document.createElement('div');
      title.className = 'sth-title-line';
      const nm = document.createElement('strong');
      nm.textContent = `${b.itemName} ×${b.qty}`;
      title.append(nm);
      if (tgt.funds > 0) {
        const fb = document.createElement('span');
        fb.className = `sth-badge ${tgt.funds >= 6000 ? 'is-funds' : 'is-funds-low'}`;
        fb.textContent = `Vốn ${fmtLt(tgt.funds)} LT`;
        title.append(fb);
      }
      if (tgt.isTribe) {
        const tb = document.createElement('span');
        tb.className = 'sth-badge is-tribe';
        tb.textContent = 'Yêu tộc';
        title.append(tb);
      }
      const lockBadge = makeStatusBadge(tgt.unlocked, tgt.seaBlock);
      if (lockBadge) title.append(lockBadge);

      const details = document.createElement('div');
      details.className = 'sth-tip-list sth-card-bullets';
      const isHerePeak = tgt.price <= b.localSell + 2;
      if (b.localSell > 0) {
        details.append(
          makeBulletRow({
            dir: isHerePeak ? 'up' : 'down',
            tone: isHerePeak ? 'up' : 'down',
            label: 'Tại chỗ:',
            text: isHerePeak
              ? `${fmtLt(b.localSell)} LT/món (đang ở giá đỉnh)`
              : `${fmtLt(b.localSell)} LT/món (bán thấp −${fmtLt(tgt.price - b.localSell)} LT/món)`,
          }),
        );
      }
      if (!isHerePeak) {
        const shopTxt = tgt.shopName ? ` · ${tgt.shopName}` : '';
        const capTxt = tgt.canSellQty > 0
          ? (tgt.canSellQty >= b.qty
              ? `đủ vốn thu cả lô${tgt.extra > 0 ? `, lời +${fmtLt(tgt.extra)} LT` : ''}`
              : `thu tối đa ${tgt.canSellQty}/${b.qty} món${tgt.extra > 0 ? `, lời thực +${fmtLt(tgt.extra)} LT` : ''}`)
          : '';
        details.append(
          makeBulletRow({
            dir: 'up',
            tone: tgt.isTribe ? 'tribe' : 'up',
            label: tgt.isTribe ? 'Bán yêu tộc:' : (sortMode === 'funds' ? 'Tiệm vốn lớn:' : 'Bán tốt nhất:'),
            text: `${tgt.name}${shopTxt} — ${fmtLt(tgt.price)} LT/món${capTxt ? ` (${capTxt})` : ''}`,
          }),
        );
      }

      const openFallbackSlot = (uiState.includeTribes && b.openTribeSlot && b.openTribeExtraTotal > b.openExtraTotal) ? b.openTribeSlot : b.openCitySlot;
      const openFallbackName = (uiState.includeTribes && b.openTribeSlot && b.openTribeExtraTotal > b.openExtraTotal) ? b.openTribeName : b.openCityName;
      const openFallbackPrice = (uiState.includeTribes && b.openTribeSlot && b.openTribeExtraTotal > b.openExtraTotal) ? b.openTribePrice : b.openPrice;
      const openFallbackFunds = (uiState.includeTribes && b.openTribeSlot && b.openTribeExtraTotal > b.openExtraTotal) ? b.openTribeShopFunds : b.openShopFunds;
      const openFallbackExtra = (uiState.includeTribes && b.openTribeSlot && b.openTribeExtraTotal > b.openExtraTotal) ? b.openTribeExtraTotal : b.openExtraTotal;

      if (!uiState.onlyUnlocked && (!tgt.unlocked || tgt.seaBlock) && openFallbackName && openFallbackSlot !== tgt.slot) {
        details.append(
          makeBulletRow({
            dir: 'up',
            tone: 'open',
            label: 'Đã mở tốt nhất:',
            text: `${openFallbackName} — ${fmtLt(openFallbackPrice)} LT/món${openFallbackFunds ? ` · Vốn ${fmtLt(openFallbackFunds)} LT` : ''}${openFallbackExtra > 0 ? ` (+${fmtLt(openFallbackExtra)} LT)` : ''}`,
          }),
        );
      }
      left.append(title, details);

      const acts = document.createElement('div');
      acts.className = 'sth-acts';
      const dis = !tgt.unlocked ? 'Chưa mở bản đồ' : (tgt.seaBlock || '');
      acts.append(
        makeTravelBtn(tt, tgt.slot, 'Đi bán', dis),
        ...(!uiState.onlyUnlocked && (!tgt.unlocked || tgt.seaBlock) && openFallbackSlot && openFallbackSlot !== tgt.slot
          ? [makeTravelBtn(tt, openFallbackSlot, 'Bán gần')]
          : []),
      );
      row.append(left, acts);
      list.append(row);
    };

    for (let i = 0; i < Math.min(shownCount, enriched.length); i++) appendBagRow(enriched[i]);
    if (enriched.length > shownCount) {
      const moreBtn = makeNativeBtn(
        `Xem thêm (${enriched.length - shownCount} món)`,
        () => {
          const nextEnd = Math.min(shownCount + PAGE_SIZE, enriched.length);
          moreBtn.remove();
          for (let i = shownCount; i < nextEnd; i++) appendBagRow(enriched[i]);
          shownCount = nextEnd;
          if (shownCount < enriched.length) {
            moreBtn.textContent = `Xem thêm (${enriched.length - shownCount} món)`;
            list.append(moreBtn);
          }
        },
      );
      moreBtn.style.alignSelf = 'center';
      list.append(moreBtn);
    }
    body.append(list);
  };

  const head = document.createElement('div');
  head.className = 'sth-ctrl-bar';
  const toggles = document.createElement('div');
  toggles.className = 'sth-toggle-group';
  toggles.append(
    kit.toggle({
      label: 'Chỉ nơi đã mở',
      checked: uiState.onlyUnlocked,
      onChange: (on) => updateSharedUi({ onlyUnlocked: on }),
    }),
    kit.toggle({
      label: 'Gồm yêu tộc',
      checked: uiState.includeTribes,
      onChange: (on) => updateSharedUi({ includeTribes: on }),
    }),
    kit.toggle({
      label: 'Viền tiệm/túi',
      checked: uiState.tileHighlights !== false,
      onChange: (on) => updateSharedUi({ tileHighlights: on }),
    }),
  );
  head.append(makeHeadingEl('Nơi bán đồ trong túi'), toggles);

  const subBar = document.createElement('div');
  subBar.className = 'sth-ctrl-bar';
  const subNote = document.createElement('div');
  subNote.className = 'sth-summary-note';
  subNote.textContent = 'Chỉ gợi ý tiệm còn đủ vốn thu mua và trừ đúng hệ số trái nghề.';
  const bagSortSel = kit.select({
    prefix: 'Xếp',
    value: uiState.bagSort || 'real_profit',
    options: [
      { value: 'real_profit', label: 'Lời thực bán' },
      { value: 'funds', label: 'Vốn tiệm cao nhất' },
      { value: 'unit_price', label: 'Giá / món cao nhất' },
      { value: 'time', label: 'Đi nhanh nhất' },
      { value: 'qty', label: 'Số lượng nhiều' },
    ],
    onChange: (v) => updateSharedUi({ bagSort: v || 'real_profit' }),
  });
  subBar.append(subNote, bagSortSel);

  card.append(head, subBar, body);
  drawList();
  box.append(card);
}

function renderNews(box, tt, data) {
  const kit = tt.ui.kit;
  const wrap = document.createElement('div');
  wrap.className = 'sth-root';

  const c1 = document.createElement('div');
  c1.className = 'sth-card';
  c1.append(makeHeadingEl('Biến động theo thế cục'));
  if (!data.activeNews.length) {
    c1.append(makeMutedNote('Chưa ghi nhận biến động giá đặc biệt nào từ thế cục.'));
  } else {
    for (const n of data.activeNews) {
      const row = document.createElement('div');
      row.className = 'sth-entry is-warn';
      const left = document.createElement('div');
      left.className = 'sth-info';
      const t = document.createElement('div');
      t.className = 'sth-title-line';
      const nm = document.createElement('strong');
      nm.textContent = n.nation;
      t.append(nm);
      if (n.unlocked === false) {
        const b = document.createElement('span');
        b.className = 'sth-badge is-locked';
        b.textContent = 'Chưa mở bản đồ';
        t.append(b);
      }
      const m = document.createElement('div');
      m.className = 'sth-meta';
      m.textContent = n.text;
      left.append(t, m);
      row.append(left);
      if (n.slot) {
        const acts = document.createElement('div');
        acts.className = 'sth-acts';
        acts.append(makeTravelBtn(tt, n.slot, 'Xem vùng', n.unlocked === false ? 'Chưa mở bản đồ' : ''));
        row.append(acts);
      }
      c1.append(row);
    }
  }
  wrap.append(c1);

  const c2 = document.createElement('div');
  c2.className = 'sth-card';
  c2.append(makeHeadingEl('Vùng đang ép giá'));
  if (!data.glutAlerts.length) {
    c2.append(makeMutedNote('Thị trường khắp nơi hiện chưa có vùng nào bị ép giá nặng do xả hàng.'));
  } else {
    for (const g of data.glutAlerts) {
      const row = document.createElement('div');
      row.className = 'sth-entry is-hot';
      const left = document.createElement('div');
      left.className = 'sth-info';
      const t = document.createElement('strong');
      t.textContent = `${g.placeName} · Nhóm ${g.groupKey}`;
      const m = document.createElement('div');
      m.className = 'sth-meta';
      m.textContent = `Mức ngập hàng hiện tại: ${g.level} (nên đem nhóm hàng này sang thành khác bán).`;
      left.append(t, m);
      row.append(left);
      c2.append(row);
    }
  }
  wrap.append(c2);
  box.append(wrap);
}

export const subMod = __subModQueue[0] || null;
