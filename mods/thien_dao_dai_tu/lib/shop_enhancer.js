// Nâng cấp UX trực tiếp ngay bên trong màn Tiệm (.ui-trade):
// 1. Nút "Thương hội" nằm ngay trên thanh đầu Tiệm -> bấm mở Sổ Thương Hội ĐÈ LÊN TRÊN Tiệm (z-index cao hơn) mà KHÔNG cần tắt Tiệm!
// 2. Nút "Dọn kho 1-click" + thanh chuyển nhanh giữa tất cả các tiệm trong cùng thành ngay trên đầu Tiệm!
// 3. Thanh chọn số lượng nhanh (-10, +10, +100, ô nhập số chính xác O(1)) ngay dưới hàng "Số lượng" của `.ui-trade-detail-controls`!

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

    // Ưu tiên đọc đúng danh sách tiện ích / cửa tiệm THẬT có mặt tại thành hiện tại qua `tt.game.noiView()`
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

/**
 * Chèn thanh công cụ mở nhanh Thương Hội + chuyển tiệm trong thành + nút số lượng -10/+10/+100/gõ tay vào `.ui-trade`.
 */
export function enhanceActiveShopDom(tt, { onOpenMarket, onOpenAutoSell }) {
  if (typeof document === 'undefined') return;
  const tradeEl = document.querySelector('.ui-trade');
  if (!tradeEl) return;

  // 1. Thanh đầu Tiệm: nút "Thương hội" (mở đè không cần tắt Tiệm!) + "Dọn kho 1-click" + thanh chuyển nhanh các tiệm trong thành
  const headerAnchor = tradeEl.querySelector('.ui-shop-facts, .ui-trade-filters, .ui-trade-content') || tradeEl.firstElementChild;
  if (headerAnchor && !tradeEl.querySelector('.tddt-shop-top-bar')) {
    const bar = document.createElement('div');
    bar.className = 'tddt-shop-top-bar';

    const left = document.createElement('div');
    left.className = 'tddt-shop-nav-group';

    const mkBtn = (text, cls, onClick, tip = '') => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `tddt-shop-btn ${cls}`;
      b.textContent = text;
      if (tip) b.title = tip;
      b.onclick = (e) => { e.stopPropagation(); onClick(); };
      return b;
    };

    left.append(
      mkBtn('Thương hội', 'tddt-inshop-market-btn', () => onOpenMarket?.(), 'Mở Sổ Thương Hội đè ngay trên Tiệm mà không cần tắt Tiệm'),
      mkBtn('Dọn kho 1-click', 'tddt-inshop-autosell-btn', () => onOpenAutoSell?.(), 'Bán nhanh đồ dưới cảnh giới / hàng buôn theo giá đỉnh'),
    );

    const shops = getShopsInCurrentCity(tt);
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
          `tddt-city-shop-btn${sh.active ? ' is-on' : ''}`,
          () => {
            if (sh.active) return;
            const ok = switchCityShop(tt, sh);
            if (!ok) tt.ui?.toast?.(`Hãy rời tiệm và vào ${sh.name} tại thành này.`);
          },
          sh.active ? `Đang mở: ${sh.name}` : `Chuyển sang ${sh.name}`,
        );
        if (sh.active) sb.setAttribute('aria-current', 'page');
        left.append(sb);
      }
    }

    bar.append(left);
    headerAnchor.parentElement.insertBefore(bar, headerAnchor);
  }

  // 2. Bộ nút số lượng nhanh (-10, +10, +100, ô nhập số cụ thể) ngay dưới `.ui-trade-quantity`
  const qtyRow = tradeEl.querySelector('.ui-trade-quantity');
  const detailCtrl = qtyRow?.parentElement || tradeEl.querySelector('.ui-trade-detail-controls');
  if (qtyRow && detailCtrl && !detailCtrl.querySelector('.tddt-qty-quick')) {
    const boDem = qtyRow.querySelector('.bo-dem') || qtyRow;
    const qBar = document.createElement('div');
    qBar.className = 'tddt-qty-quick';

    const setQty = (deltaOrTarget, exact = false) => {
      const sp = findStepperProps(boDem);
      if (sp) {
        const minV = Number.isFinite(sp.min) ? sp.min : 1;
        const maxV = Number.isFinite(sp.max) ? sp.max : 9999;
        const next = exact ? deltaOrTarget : sp.value + deltaOrTarget;
        sp.onChange(Math.max(minV, Math.min(maxV, Math.floor(next))));
        return;
      }
      // Dự phòng nếu không đọc được React fiber
      const btns = [...boDem.querySelectorAll('button')];
      const minusBtn = btns.find((b) => /^[-−]$/.test(b.textContent?.trim() || ''));
      const plusBtn = btns.find((b) => /^\+$/.test(b.textContent?.trim() || ''));
      const minBtn = btns.find((b) => /^min$/i.test(b.textContent?.trim() || ''));
      if (exact) {
        if (minBtn && !minBtn.disabled) minBtn.click();
        else if (minusBtn) for (let i = 0; i < 200 && !minusBtn.disabled; i++) minusBtn.click();
        if (plusBtn) for (let i = 0; i < Math.min(999, Math.max(0, deltaOrTarget - 1)) && !plusBtn.disabled; i++) plusBtn.click();
      } else {
        const b = deltaOrTarget >= 0 ? plusBtn : minusBtn;
        if (b) for (let i = 0; i < Math.abs(deltaOrTarget) && !b.disabled; i++) b.click();
      }
    };

    const mkQ = (lbl, fn, extra = '') => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `tddt-qty-btn${extra ? ` ${extra}` : ''}`;
      b.textContent = lbl;
      b.onclick = (e) => { e.stopPropagation(); fn(); };
      return b;
    };

    const numInp = document.createElement('input');
    numInp.type = 'number';
    numInp.min = '1';
    numInp.placeholder = 'Số';
    numInp.className = 'tddt-qty-input';
    numInp.title = 'Nhập số lượng chính xác rồi nhấn Enter hoặc bấm Đặt';

    const applyExact = () => {
      const v = Math.max(1, Math.floor(Number(numInp.value) || 0));
      if (v > 0) setQty(v, true);
    };
    numInp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); applyExact(); } };

    qBar.append(
      mkQ('-10', () => setQty(-10)),
      mkQ('+10', () => setQty(10)),
      mkQ('+100', () => setQty(100)),
      numInp,
      mkQ('Đặt', applyExact, 'is-apply'),
    );
    qtyRow.insertAdjacentElement('afterend', qBar);
  }
}
