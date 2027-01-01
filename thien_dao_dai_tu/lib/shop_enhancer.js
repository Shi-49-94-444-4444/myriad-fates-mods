// Nâng cấp UX trực tiếp ngay bên trong màn Tiệm (.ui-trade) & hộp thoại Bán nhanh gốc (.ui-bulk-sell):
// 1. Thanh đầu Tiệm: nút "Thương hội" (mở đè không cần tắt Tiệm) + "Dọn kho 1-click" + thanh "Đổi tiệm"
//    luôn đồng bộ focus (`.is-on`, `aria-current`) ngay tức thì khi chuyển giữa các tiệm trong cùng thành!
// 2. Ô nhập số lượng tích hợp THẲNG vào bộ đếm gốc của game ("− [ 1 ] +") ở cả Tiệm lẫn Bán nhanh gốc:
//    không còn thanh -10/+10/+100 nhảy loạn xạ, chỉ nhận chữ số, bấm −/+/Min/Tối đa luôn đúng tuyệt đối!
// 3. Tích hợp Gian Thương trực tiếp vào hộp thoại `Bán nhanh…` gốc (`.ui-bulk-sell`):
//    thanh chọn nhanh 4 chế độ Gian Thương + nút "Bán cao nhất (Gian Thương)" bán toàn bộ lô đang chọn theo giá đỉnh toàn bản đồ!
import {
  GIAN_THUONG_MODES,
  loadGianThuongCfg,
  saveGianThuongCfg,
  previewBulkSellPeak,
  executeBulkSellPeak,
} from './gian_thuong.js';

function isShopEncDef(enc) {
  if (!enc) return false;
  const choices = enc.lua_chon || enc.choices || [];
  return Boolean(
    enc.ke_hang ||
    enc.loai === 'cua_hang' ||
    enc.cua_hang ||
    enc.shop ||
    choices.some((c) => c && (c.mua || c.ban || c.doi || c.cua_hang || (Array.isArray(c.effects) && c.effects.some((e) => e && (e.mua !== undefined || e.ban !== undefined))))),
  );
}

export function getShopsInCurrentCity(tt) {
  try {
    const run = tt?.state?.()?.run;
    const slot = run?.active?.slot || run?.viTri;
    if (!slot || !tt?.content?.encounters) return [];
    const curEncId = run?.active?.id || '';

    const noi = typeof tt.game?.noiView === 'function' ? tt.game.noiView() : null;
    const hoatDong = Array.isArray(noi?.hoatDong) ? noi.hoatDong : [];
    const realShops = [];
    for (const hd of hoatDong) {
      if (!hd || hd.an) continue;
      const encId = hd.suKien || hd.encounter || hd.id;
      const enc = encId ? tt.content.encounters.get(encId) : null;
      if (!isShopEncDef(enc)) continue;
      realShops.push({
        actId: hd.id,
        id: encId,
        name: hd.ten || enc?.ten || encId,
        active: encId === curEncId,
        slot,
      });
    }
    return realShops.slice(0, 8);
  } catch {
    return [];
  }
}

export function switchCityShop(tt, shop) {
  if (!shop?.actId && !shop?.id) return false;
  try {
    if (typeof tt.game?.leaveShop === 'function') tt.game.leaveShop();
  } catch {}
  try {
    if (typeof tt.game?.chooseActivity === 'function' && shop.actId) {
      tt.game.chooseActivity(shop.actId);
      return true;
    }
    const placeMod = tt.core?.['world/place'] || tt.core?.['core/world/place'];
    const ctx = tt.game?.readCtx?.({ live: true });
    if (placeMod?.runActivity && ctx && shop.actId) {
      placeMod.runActivity(ctx, shop.slot, shop.actId);
      try { tt.game?.store?.setState?.((s) => ({ ...s })); } catch {}
      return true;
    }
  } catch {}
  return false;
}

function findStepperProps(boDemEl) {
  if (!boDemEl) return null;
  const fk = Object.keys(boDemEl).find((k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$'));
  if (!fk) return null;
  let cur = boDemEl[fk];
  for (let i = 0; i < 6 && cur; i++) {
    const p = cur.memoizedProps;
    if (p && typeof p.onChange === 'function' && typeof p.value === 'number' && typeof p.max === 'number') {
      return p;
    }
    cur = cur.return;
  }
  return null;
}

const digitsOf = (s) => String(s ?? '').replace(/\D+/g, '');

function attachQtyInput(boDem) {
  if (!boDem || boDem.dataset.tddtQtyBound === '1') {
    boDem?.__tddtSync?.();
    return;
  }
  const valueEl = boDem.querySelector(':scope > b');
  if (!valueEl) return;
  boDem.dataset.tddtQtyBound = '1';

  const inp = document.createElement('input');
  inp.type = 'text';
  inp.inputMode = 'numeric';
  inp.pattern = '[0-9]*';
  inp.autocomplete = 'off';
  inp.spellcheck = false;
  inp.className = 'tddt-qty-input';
  inp.setAttribute('aria-label', 'Số lượng');
  inp.title = 'Gõ số lượng trực tiếp (chỉ nhập số)';

  const readShown = () => {
    const sp = findStepperProps(boDem);
    if (sp && Number.isFinite(sp.value)) return sp.value;
    const raw = digitsOf(valueEl.textContent);
    return raw ? Number(raw) : 1;
  };

  const syncFromGame = (force = false) => {
    if (!force && document.activeElement === inp) return;
    const shown = String(readShown());
    if (inp.value !== shown) inp.value = shown;
  };

  const commitValue = (rawStr, { clampEmpty = false } = {}) => {
    const sp = findStepperProps(boDem);
    if (!sp) {
      if (clampEmpty) syncFromGame(true);
      return;
    }
    const minV = Number.isFinite(sp.min) ? sp.min : 1;
    const maxV = Number.isFinite(sp.max) ? sp.max : 9999;
    const digits = digitsOf(rawStr);
    if (!digits) {
      if (clampEmpty) {
        if (sp.value !== minV) sp.onChange(minV);
        inp.value = String(minV);
      }
      return;
    }
    const parsed = Math.floor(Number(digits));
    const next = Math.max(minV, Math.min(maxV, Number.isFinite(parsed) ? parsed : minV));
    if (next !== sp.value) sp.onChange(next);
    if (clampEmpty || parsed > maxV) inp.value = String(next);
  };

  // Chặn tuyệt đối ký tự không phải chữ số (e, +, -, ., chữ cái...)
  inp.addEventListener('beforeinput', (e) => {
    if (e.data && /\D/.test(e.data)) e.preventDefault();
  });

  // Cập nhật trực tiếp khi đang gõ (giá tổng đổi theo ngay tức thì, bấm −/+ ngay sau đó vẫn đúng số!)
  inp.addEventListener('input', () => {
    const clean = digitsOf(inp.value).slice(0, 7);
    if (clean !== inp.value) inp.value = clean;
    if (clean !== '') commitValue(clean, { clampEmpty: false });
  });

  inp.addEventListener('keydown', (e) => {
    e.stopPropagation(); // không lọt phím số / mũi tên sang phím tắt của màn Tiệm
    if (e.key === 'Enter') {
      e.preventDefault();
      commitValue(inp.value, { clampEmpty: true });
      inp.blur();
    } else if (e.key === 'Escape') {
      syncFromGame(true);
      inp.blur();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const sp = findStepperProps(boDem);
      const minV = Number.isFinite(sp?.min) ? sp.min : 1;
      const maxV = Number.isFinite(sp?.max) ? sp.max : 9999;
      const step = Number.isFinite(sp?.step) ? sp.step : 1;
      const cur = Number.isFinite(sp?.value) ? sp.value : readShown();
      const next = Math.max(minV, Math.min(maxV, cur + (e.key === 'ArrowUp' ? step : -step)));
      if (sp && next !== sp.value) sp.onChange(next);
      inp.value = String(next);
    }
  });

  inp.addEventListener('focus', () => {
    syncFromGame(true);
    inp.select();
  });
  inp.addEventListener('blur', () => {
    commitValue(inp.value, { clampEmpty: true });
    syncFromGame(true);
  });
  inp.addEventListener('click', (e) => e.stopPropagation());

  // Nếu người chơi đang focus trong ô nhập mà bấm thẳng nút Min / − / + / Tối đa:
  // nhả focus TRƯỚC khi nút xử lý để `syncFromGame` không bao giờ kẹt hay ghi đè ngược số cũ!
  boDem.addEventListener('pointerdown', (e) => {
    if (e.target !== inp && document.activeElement === inp) {
      commitValue(inp.value, { clampEmpty: true });
      inp.blur();
    }
  }, true);
  boDem.addEventListener('click', (e) => {
    if (e.target !== inp) queueMicrotask(() => syncFromGame(true));
  });

  valueEl.insertAdjacentElement('afterend', inp);
  boDem.classList.add('tddt-has-qty-input');
  boDem.__tddtSync = () => syncFromGame(false);
  syncFromGame(true);

  try {
    new MutationObserver(() => syncFromGame(false)).observe(valueEl, { childList: true, characterData: true, subtree: true });
  } catch {}
}

function syncShopTopBarActive(bar, tt) {
  if (!bar) return;
  const curEncId = tt?.state?.()?.run?.active?.id || '';
  bar.querySelectorAll('.tddt-city-shop-btn').forEach((btn) => {
    const isCur = Boolean(curEncId && btn.dataset.shopId === curEncId);
    btn.classList.toggle('is-on', isCur);
    if (isCur) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
    btn.title = isCur ? `Đang mở: ${btn.textContent}` : `Chuyển sang ${btn.textContent}`;
  });
}

function enhanceBulkSellDialog(tt, { gianThuongOn = true } = {}) {
  const bulkEl = document.querySelector('.ui-bulk-sell');
  if (!bulkEl) return;

  // 1. Gắn ô nhập số trực tiếp cho mọi bộ đếm `.bo-dem` trong hộp thoại Bán nhanh gốc
  bulkEl.querySelectorAll('.bo-dem').forEach((bd) => attachQtyInput(bd));

  if (!gianThuongOn) return;

  // 2. Thanh chọn nhanh 4 chế độ Gian Thương ngay trên đầu thân hộp thoại Bán nhanh gốc
  const bodyEl = bulkEl.querySelector('.ui-bulk-sell-body') || bulkEl.querySelector('.ui-modal-body');
  if (bodyEl && !bulkEl.querySelector('.tddt-bulk-gt-bar')) {
    const gtBar = document.createElement('div');
    gtBar.className = 'tddt-bulk-gt-bar';
    const lbl = document.createElement('span');
    lbl.className = 'tddt-shop-sep';
    lbl.textContent = 'Gian Thương:';
    gtBar.append(lbl);

    const refreshModeBtns = () => {
      const curMode = loadGianThuongCfg().mode;
      gtBar.querySelectorAll('button[data-gt-mode]').forEach((b) => {
        b.classList.toggle('is-on', b.dataset.gtMode === curMode);
      });
    };

    for (const m of GIAN_THUONG_MODES) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tddt-shop-btn tddt-bulk-gt-mode';
      b.dataset.gtMode = m.id;
      b.textContent = m.label;
      b.title = m.hint;
      b.onclick = (e) => {
        e.stopPropagation();
        saveGianThuongCfg({ mode: m.id });
        refreshModeBtns();
        try { tt.game?.store?.setState?.((s) => ({ ...s })); } catch {}
        tt.ui?.toast?.(`Gian Thương: ${m.label}`);
      };
      gtBar.append(b);
    }
    refreshModeBtns();
    bodyEl.parentElement.insertBefore(gtBar, bodyEl);
  } else if (bulkEl.querySelector('.tddt-bulk-gt-bar')) {
    const curMode = loadGianThuongCfg().mode;
    bulkEl.querySelectorAll('.tddt-bulk-gt-bar button[data-gt-mode]').forEach((b) => {
      b.classList.toggle('is-on', b.dataset.gtMode === curMode);
    });
  }

  // 3. Nút "Bán cao nhất (Gian Thương)" đặt ngay cạnh nút Bán gốc trong footer của `BulkSellDialog`
  const footerEl = bulkEl.querySelector('.ui-modal-footer');
  if (!footerEl) return;

  // Bỏ qua nếu là bảo khố tông môn nộp lấy cống hiến (không phải bán lấy linh thạch)
  const titleText = bulkEl.querySelector('.ui-modal-header h1, h1')?.textContent || '';
  if (/Nộp nhanh/i.test(titleText)) return;

  let keepToggle = footerEl.querySelector('.tddt-bulk-keep-bt');
  if (!keepToggle) {
    keepToggle = document.createElement('label');
    keepToggle.className = 'tddt-bulk-keep-bt';
    keepToggle.style.cssText = 'display:inline-flex;align-items:center;gap:5px;font-size:12px;margin-right:auto;cursor:pointer;user-select:none;';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = loadGianThuongCfg().protectBreakthrough !== false;
    cb.onchange = () => {
      saveGianThuongCfg({ protectBreakthrough: cb.checked });
      enhanceBulkSellDialog(tt, { gianThuongOn });
    };
    const txt = document.createElement('span');
    txt.textContent = 'Giữ đồ đột phá';
    keepToggle.append(cb, txt);
    keepToggle.title = 'Tự động chừa lại đan đột phá, dị hỏa, bản mệnh và kỳ vật khi bấm Bán cao nhất.';
    footerEl.prepend(keepToggle);
  } else {
    const cb = keepToggle.querySelector('input[type="checkbox"]');
    if (cb) cb.checked = loadGianThuongCfg().protectBreakthrough !== false;
  }

  let peakBtn = footerEl.querySelector('.tddt-bulk-peak-btn');
  if (!peakBtn) {
    peakBtn = document.createElement('button');
    peakBtn.type = 'button';
    peakBtn.className = 'btn-act btn-primary tddt-bulk-peak-btn';
    peakBtn.onclick = (e) => {
      e.stopPropagation();
      if (peakBtn.disabled) return;
      const r = executeBulkSellPeak(tt);
      tt.ui?.toast?.(r.msg);
      if (r.ok) {
        // Đóng hộp thoại Bán nhanh gọn gàng (bấm nút Hủy / Đóng của chính modal)
        const closeBtn = bulkEl.querySelector('.ui-modal-close') || [...footerEl.querySelectorAll('button')].find((b) => /^Hủy$/i.test(b.textContent?.trim() || ''));
        closeBtn?.click?.();
      }
    };
    footerEl.append(peakBtn);
  }

  const prev = previewBulkSellPeak(tt);
  const keptNote = prev.protectedBreakthroughCount > 0 ? ` (đã giữ ${prev.protectedBreakthroughCount} món đột phá)` : '';
  peakBtn.disabled = prev.totalQty <= 0;
  peakBtn.textContent = prev.totalQty > 0
    ? `Bán cao nhất (${prev.totalQty}) · +${prev.totalEarned.toLocaleString('vi-VN')} LT`
    : 'Bán cao nhất (Gian Thương)';
  peakBtn.title = prev.totalQty > 0
    ? `Bán ${prev.totalQty} món đang chọn theo giá cao nhất trên bản đồ${keptNote}` +
      (prev.extraGain > 0 ? ` — lời thêm +${prev.extraGain.toLocaleString('vi-VN')} LT so với tiệm này.` : '.')
    : (prev.protectedBreakthroughCount > 0
      ? `Đã giữ lại ${prev.protectedBreakthroughCount} món đột phá; không còn món nào khác để bán.`
      : 'Chọn ít nhất 1 vật phẩm trong danh sách để bán theo giá cao nhất.');
}

/**
 * Chèn thanh công cụ mở nhanh Thương Hội + Đổi tiệm (đồng bộ focus tức thì) + ô nhập số trực tiếp trong `.bo-dem`
 * + tích hợp Gian Thương vào hộp thoại `Bán nhanh…` gốc của game.
 */
export function enhanceActiveShopDom(tt, { onOpenMarket, onOpenAutoSell, gianThuongOn = true } = {}) {
  if (typeof document === 'undefined') return;

  // Luôn dọn mọi thanh nút -10/+10/+100 cũ nếu còn sót
  document.querySelectorAll('.tddt-qty-quick').forEach((el) => el.remove());

  // Tích hợp vào hộp thoại Bán nhanh gốc (`.ui-bulk-sell`) nếu đang mở
  enhanceBulkSellDialog(tt, { gianThuongOn });

  const tradeEl = document.querySelector('.ui-trade');
  if (!tradeEl) return;

  // 1. Thanh đầu Tiệm: xây lại khi chưa có HOẶC khi đổi thành/danh sách tiệm thay đổi; LUÔN cập nhật focus `.is-on`!
  const headerAnchor = tradeEl.querySelector('.ui-shop-facts, .ui-trade-filters, .ui-trade-content') || tradeEl.firstElementChild;
  const run = tt?.state?.()?.run;
  const curSlot = run?.active?.slot || run?.viTri || '';
  const shops = getShopsInCurrentCity(tt);
  const shopSig = `${curSlot}|${shops.map((s) => `${s.actId}:${s.id}`).join(',')}`;

  let bar = tradeEl.querySelector('.tddt-shop-top-bar');
  if (headerAnchor && (!bar || bar.dataset.shopSig !== shopSig)) {
    if (bar) bar.remove();
    bar = document.createElement('div');
    bar.className = 'tddt-shop-top-bar';
    bar.dataset.shopSig = shopSig;

    const left = document.createElement('div');
    left.className = 'tddt-shop-nav-group';

    const mkBtn = (text, cls, onClick, tip = '') => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `tddt-shop-btn ${cls}`;
      b.textContent = text;
      if (tip) b.title = tip;
      b.onclick = (e) => {
        e.stopPropagation();
        if (e.detail > 0) b.blur();
        onClick(b);
      };
      return b;
    };

    left.append(
      mkBtn('Thương hội', 'tddt-inshop-market-btn', () => onOpenMarket?.(), 'Mở Sổ Thương Hội đè ngay trên Tiệm mà không cần tắt Tiệm'),
      mkBtn('Dọn kho 1-click', 'tddt-inshop-autosell-btn', () => onOpenAutoSell?.(), 'Bán nhanh đồ dưới cảnh giới / hàng buôn theo giá đỉnh'),
    );

    if (shops.length > 1) {
      const div = document.createElement('span');
      div.className = 'tddt-shop-divider';
      div.setAttribute('aria-hidden', 'true');
      const sep = document.createElement('span');
      sep.className = 'tddt-shop-sep';
      sep.textContent = 'Đổi tiệm:';
      left.append(div, sep);
      for (const sh of shops) {
        const sb = mkBtn(
          sh.name,
          'tddt-city-shop-btn',
          () => {
            const liveEncId = tt?.state?.()?.run?.active?.id || '';
            if (liveEncId === sh.id) return;
            const ok = switchCityShop(tt, sh);
            if (!ok) {
              tt.ui?.toast?.(`Hãy rời tiệm và vào ${sh.name} tại thành này.`);
              return;
            }
            // Cập nhật focus ngay tức thì (không chờ React/MutationObserver nhịp sau!)
            syncShopTopBarActive(bar, tt);
            queueMicrotask(() => syncShopTopBarActive(bar, tt));
            setTimeout(() => {
              const liveBar = document.querySelector('.ui-trade .tddt-shop-top-bar');
              syncShopTopBarActive(liveBar || bar, tt);
            }, 40);
          },
          `Chuyển sang ${sh.name}`,
        );
        sb.dataset.shopId = sh.id;
        sb.dataset.actId = sh.actId || '';
        left.append(sb);
      }
    }

    bar.append(left);
    headerAnchor.parentElement.insertBefore(bar, headerAnchor);
  }
  // Luôn đồng bộ trạng thái đang chọn `.is-on` trên thanh Đổi tiệm mỗi nhịp!
  syncShopTopBarActive(bar, tt);

  // 2. Ô nhập số lượng tích hợp thẳng vào bộ đếm gốc "− [ 1 ] +" của màn Tiệm
  const boDem = tradeEl.querySelector('.ui-trade-quantity .bo-dem');
  if (boDem) attachQtyInput(boDem);
}
