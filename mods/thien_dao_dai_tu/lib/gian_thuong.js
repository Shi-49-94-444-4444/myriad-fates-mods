// 4 Chế Độ Gian Thương + Tính Giá Bán Lô Thực Tế + Auto Bán / Dọn Kho 1-Click Kiểu B
// Khớp chính xác công thức `core/world/phong_tho` (giaBan, daBanTai) & `core/encounter/shop/trade` (shopSell) của 0.3.5n
import { commitStateSync } from './runtime_bus.js';

export const KEY_GT_CFG = 'mod:thien_dao_dai_tu:gian_thuong';

export const GIAN_THUONG_MODES = Object.freeze([
  { id: 'default', label: 'Mặc định', hint: 'Giữ nguyên cơ chế tụt giá khi bán số lượng lớn của game.' },
  { id: 'lock_price', label: 'Khóa giá cố định', hint: 'Giá bán không bao giờ tụt dù bán bao nhiêu món.' },
  { id: 'lock_cap', label: 'Khóa giá + Định mức/tiệm', hint: 'Giữ giá cố định nhưng giới hạn bán tối đa N món tại mỗi tiệm.' },
  { id: 'delayed_drop', label: 'Bán N món mới hạ giá', hint: 'N món đầu giữ trọn giá đỉnh, bán vượt N món mới bắt đầu tụt giá.' },
]);

export function loadGianThuongCfg() {
  const defaults = {
    mode: 'default',
    capPerShop: 100,
    dropThreshold: 20,
    stopDropPct: 25,
    remoteAutoSellBelowGap: 2,
  };
  try {
    if (typeof localStorage === 'undefined') return defaults;
    const raw = JSON.parse(localStorage.getItem(KEY_GT_CFG) || 'null');
    if (raw && typeof raw === 'object') {
      const validMode = GIAN_THUONG_MODES.some((m) => m.id === raw.mode) ? raw.mode : 'default';
      return {
        mode: validMode,
        capPerShop: Math.max(1, Math.min(99999, Math.floor(Number(raw.capPerShop) || 100))),
        dropThreshold: Math.max(1, Math.min(9999, Math.floor(Number(raw.dropThreshold) || 20))),
        stopDropPct: Math.max(5, Math.min(90, Math.floor(Number(raw.stopDropPct) || 25))),
        remoteAutoSellBelowGap: Math.max(1, Math.min(5, Math.floor(Number(raw.remoteAutoSellBelowGap) || 2))),
      };
    }
  } catch {}
  return defaults;
}

export function saveGianThuongCfg(patch) {
  const next = { ...loadGianThuongCfg(), ...(patch || {}) };
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY_GT_CFG, JSON.stringify(next));
  } catch {}
  return next;
}

/**
 * Hệ số đặc sản sau khi xét độ bão hòa bán (khớp công thức `rne` của 0.3.5n).
 */
export function computeUnitSellFactor({ mode = 'default', specialtyMult = 1, prevGlut = 0, offset = 0, threshold = 20, decayDiv = 10 }) {
  if (specialtyMult <= 1) return specialtyMult;
  if (mode === 'lock_price' || mode === 'lock_cap') {
    return specialtyMult;
  }
  const rawTotalSold = Math.max(0, Number(prevGlut) || 0) + Math.max(0, Number(offset) || 0);
  const effSold = mode === 'delayed_drop' ? Math.max(0, rawTotalSold - Math.max(0, Number(threshold) || 0)) : rawTotalSold;
  if (effSold <= 0) return specialtyMult;
  return 1 + (specialtyMult - 1) / (1 + effSold / Math.max(1, Number(decayDiv) || 10));
}

/**
 * Mô phỏng chính xác tổng linh thạch thu được khi bán `qty` món theo 1 trong 4 chế độ Gian Thương.
 */
export function simulateBulkSellTotal({ mode = 'default', qty = 1, basePrice = 10, specialtyMult = 1, prevGlut = 0, threshold = 20, decayDiv = 10 }) {
  const n = Math.max(0, Math.floor(Number(qty) || 0));
  let total = 0;
  let firstUnit = 0;
  let lastUnit = 0;
  for (let i = 0; i < n; i++) {
    const f = computeUnitSellFactor({ mode, specialtyMult, prevGlut, offset: i, threshold, decayDiv });
    const unit = Math.max(1, Math.round(basePrice * f));
    if (i === 0) firstUnit = unit;
    lastUnit = unit;
    total += unit;
  }
  const dropPct = firstUnit > 0 ? Math.max(0, Math.round((1 - lastUnit / firstUnit) * 100)) : 0;
  return { total, firstUnit, lastUnit, avgUnit: n > 0 ? Math.round(total / n) : 0, dropPct };
}

/**
 * Kiểm tra định mức bán mỗi tiệm cho chế độ `lock_cap`.
 */
export function checkCapAllowance({ mode = 'default', capPerShop = 100, soldAlready = 0, wantQty = 1 }) {
  if (mode !== 'lock_cap') return { allowed: true, remaining: Infinity };
  const cap = Math.max(1, Math.floor(Number(capPerShop) || 100));
  const used = Math.max(0, Math.floor(Number(soldAlready) || 0));
  const remaining = Math.max(0, cap - used);
  const want = Math.max(1, Math.floor(Number(wantQty) || 1));
  return {
    allowed: want <= remaining,
    remaining,
    cap,
    reason: want > remaining
      ? `Đã chạm định mức khóa giá (${used}/${cap} món tại tiệm này). Hãy đổi tiệm hoặc sang thành khác.`
      : '',
  };
}

/**
 * Gắn patch Gian Thương trực tiếp vào đúng ranh giới `core/world/phong_tho` + `core/encounter/shop/trade`.
 * Khi mode === 'default' sẽ trả về nguyên bản `orig(...)` 100%.
 */
export function installGianThuongPatches(mod, getEnabled) {
  const soldLedgerBySeed = new Map();
  const ledgerKey = (ctx, itemId) => {
    const seed = ctx?.run?.seed || 'default';
    const slot = ctx?.run?.active?.slot || ctx?.run?.viTri || '';
    const enc = ctx?.run?.active?.id || 'shop';
    const yr = Math.floor(Number(ctx?.run?.nam) || 0);
    return `${seed}|${yr}|${slot}|${enc}|${itemId}`;
  };

  try {
    mod.patch('core/world/phong_tho', 'daBanTai', (orig) => function patchedDaBanTai(ctx, itemId) {
      const raw = orig.call(this, ctx, itemId);
      if (!getEnabled()) return raw;
      const cfg = loadGianThuongCfg();
      if (cfg.mode === 'lock_price' || cfg.mode === 'lock_cap') return 0;
      if (cfg.mode === 'delayed_drop') return Math.max(0, (Number(raw) || 0) - cfg.dropThreshold);
      return raw;
    });
  } catch {}

  try {
    mod.patch('core/world/phong_tho', 'giaBan', (orig) => function patchedGiaBan(ctx, itemId, base, offset = 0) {
      if (!getEnabled()) return orig.call(this, ctx, itemId, base, offset);
      const cfg = loadGianThuongCfg();
      if (cfg.mode === 'lock_price' || cfg.mode === 'lock_cap') {
        return orig.call(this, ctx, itemId, base, 0);
      }
      if (cfg.mode === 'delayed_drop') {
        const effOffset = Math.max(0, (Number(offset) || 0) - cfg.dropThreshold);
        return orig.call(this, ctx, itemId, base, effOffset);
      }
      return orig.call(this, ctx, itemId, base, offset);
    });
  } catch {}

  try {
    mod.patch('core/encounter/shop/trade', 'shopSell', (orig) => function patchedShopSell(ctx, itemId, qty) {
      if (!getEnabled()) return orig.call(this, ctx, itemId, qty);
      const cfg = loadGianThuongCfg();
      if (cfg.mode === 'lock_cap') {
        const k = ledgerKey(ctx, itemId);
        const used = soldLedgerBySeed.get(k) || 0;
        const chk = checkCapAllowance({ mode: cfg.mode, capPerShop: cfg.capPerShop, soldAlready: used, wantQty: qty });
        if (!chk.allowed) return chk.reason;
        const err = orig.call(this, ctx, itemId, qty);
        if (!err) soldLedgerBySeed.set(k, used + (Number(qty) || 0));
        return err;
      }
      return orig.call(this, ctx, itemId, qty);
    });
  } catch {}
}

function isProtectedFromAutoSell(nv, it, itemId, placedSet, learnedRecipes) {
  if (!it) return true;
  if (it.theo_kiep || Number(it.pham_cap) === 8) return true;
  if (it.dot_pha !== undefined) return true;
  if (it.loai === 'di_hoa' || it.loai === 'ban_menh') return true;
  const locked = new Set(Array.isArray(nv.khoaVat) ? nv.khoaVat : []);
  if (locked.has(itemId)) return true;
  if (placedSet.has(itemId)) return true;
  if (it.loai === 'don_phuong') {
    const dpId = it.day_dp || it.bi_phuong || it.recipe;
    if (dpId && !learnedRecipes.has(dpId)) return true;
  }
  return false;
}

/**
 * Xem trước Auto Bán / Dọn Kho 1-Click Kiểu B (bán thẳng theo giá đỉnh các thành đã mở, tuyệt đối giữ đồ khóa/mảnh lắp/kỳ vật/bí phương chưa học).
 */
export function previewRemoteAutoSell(tt, { mode = 'below_realm', realmGap = 2, priceResolver = null } = {}) {
  const run = tt?.state?.()?.run;
  const nv = run?.nhanVat;
  if (!nv) return { lines: [], totalQty: 0, totalEarned: 0, skippedCount: 0 };

  const curRealm = Math.max(0, Number(nv.canhGioi) || 0);
  const maxJunkRealm = Math.max(0, curRealm - Math.max(1, Number(realmGap) || 2));
  const placedSet = new Set((nv.kinhMach?.manh || []).map((m) => m?.item).filter(Boolean));
  const learnedRecipes = new Set(Array.isArray(nv.donPhuong) ? nv.donPhuong : []);

  const lines = [];
  let totalQty = 0;
  let totalEarned = 0;
  let skippedCount = 0;

  for (const [itemId, rawQty] of Object.entries(nv.tuiDo || {})) {
    const qty = Math.floor(Number(rawQty) || 0);
    if (qty <= 0) continue;
    const it = tt.content?.items?.get?.(itemId);
    if (!it || (Number(it.gia) || 0) <= 0) continue;
    if (isProtectedFromAutoSell(nv, it, itemId, placedSet, learnedRecipes)) {
      skippedCount += 1;
      continue;
    }

    let match = false;
    if (mode === 'below_realm') {
      const itRealm = Number(it.canh_gioi);
      const isGearOrArt = ['phap_khi', 'cong_phap', 'bao_vat', 'dung_cu', 'phuong_tien', 'tru_vat', 'tran_ban'].includes(it.loai);
      if (isGearOrArt && Number.isFinite(itRealm) && itRealm <= maxJunkRealm && curRealm >= 2) match = true;
    } else if (mode === 'trade_goods') {
      if (it.loai === 'dac_san' || it.xuat_xu) match = true;
    } else if (mode === 'learned_recipes') {
      if (it.loai === 'don_phuong') {
        const dpId = it.day_dp || it.bi_phuong || it.recipe;
        if (dpId && learnedRecipes.has(dpId)) match = true;
      }
    }

    if (!match) continue;
    const resolved = priceResolver
      ? priceResolver(tt, it, qty)
      : { price: Math.max(1, Math.round((Number(it.gia) || 10) * 0.7)), cityName: 'Chợ thương hội' };
    const unitPrice = Math.max(1, Math.round(Number(resolved?.price) || 1));
    const subTotal = unitPrice * qty;
    lines.push({
      itemId,
      name: it.ten || itemId,
      qty,
      unitPrice,
      subTotal,
      cityName: resolved?.cityName || 'Chợ thương hội',
    });
    totalQty += qty;
    totalEarned += subTotal;
  }

  lines.sort((a, b) => b.subTotal - a.subTotal);
  return { lines, totalQty, totalEarned, skippedCount };
}

export function executeRemoteAutoSell(tt, preview) {
  const run = tt?.state?.()?.run;
  const nv = run?.nhanVat;
  if (!nv || !preview?.lines?.length) {
    return { ok: false, msg: 'Không có vật phẩm nào phù hợp để dọn kho.' };
  }
  let earned = 0;
  let soldQty = 0;
  for (const line of preview.lines) {
    const have = Math.floor(Number(nv.tuiDo?.[line.itemId]) || 0);
    const take = Math.min(have, line.qty);
    if (take <= 0) continue;
    const left = have - take;
    if (left <= 0) delete nv.tuiDo[line.itemId];
    else nv.tuiDo[line.itemId] = left;
    earned += take * line.unitPrice;
    soldQty += take;
  }
  nv.linhThach = (Number(nv.linhThach) || 0) + earned;
  commitStateSync(tt);
  return {
    ok: true,
    soldQty,
    earned,
    msg: `Đã dọn ${soldQty} vật phẩm theo giá đỉnh thương hội, thu +${earned.toLocaleString('vi-VN')} linh thạch.`,
  };
}
