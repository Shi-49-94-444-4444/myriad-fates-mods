// Mô-đun sâu cho Tiện ích kinh tế & đồ rơi:
// 1. Nhân số lượng hàng bán ở tiệm (chỉ vật phẩm xếp chồng an toàn, giữ ×1 với vũ khí/công pháp/bảo vật)
// 2. Cộng dồn tồn kho tiệm vô hạn qua các đợt nhập hàng thay vì reset
// 3. Nhân số lượng đồ rơi thống nhất từ mọi nguồn (đánh quái, đánh tu sĩ, khám phá, bí cảnh, thu hoạch)

export const SAFE_SHOP_STACK_KINDS = new Set([
  'dac_san',
  'linh_duoc',
  'nguyen_lieu',
  'yeu_tai',
  'dan_duoc',
  'phu_luc',
]);

export const SAFE_DROP_SCALE_KINDS = new Set([
  'yeu_tai',
  'nguyen_lieu',
  'linh_duoc',
  'dan_duoc',
  'phu_luc',
  'dac_san',
]);

const RESERVED_UNIQUE_IDS = new Set(['item.vat_la_phu_bui', 'item.do_gia']);

/**
 * Kiểm tra vật phẩm có an toàn để nhân số lượng bán ở tiệm hay không.
 * Vũ khí, công pháp, trữ vật, phương tiện, dụng cụ, bí phương, dị hỏa, trứng thú, trận bàn,
 * bộ phận khôi lỗi, lệnh bài, đan đột phá và hàng phẩm cao (>= 6) luôn giữ nguyên gốc.
 */
export function isSafeShopStackItem(item, choice, requiresUniqueFn) {
  if (!item || !item.id || RESERVED_UNIQUE_IDS.has(item.id)) return false;
  if (!SAFE_SHOP_STACK_KINDS.has(item.loai)) return false;
  if (item.dot_pha) return false;
  if ((Number(item.pham_cap) || 1) >= 6) return false;
  if (typeof requiresUniqueFn === 'function' && choice?.requires) {
    try {
      if (requiresUniqueFn(choice.requires)) return false;
    } catch {}
  }
  // Hàng đặc biệt đặt cứng tồn = 1 (như hàng để dành của khách quen) trừ đặc sản giữ nguyên 1
  if (choice?.ton === 1 && item.loai !== 'dac_san') return false;
  return true;
}

/**
 * Kiểm tra vật phẩm có an toàn để nhân số lượng rơi từ đánh quái, tu sĩ, khám phá, bí cảnh, thu hoạch.
 */
export function isSafeDropScaleItem(item) {
  if (!item || !item.id || RESERVED_UNIQUE_IDS.has(item.id)) return false;
  if (Number(item.pham_cap) === 8) return false; // Nghịch Thiên độc bản
  if (item.luyen_hoa) return true; // Yêu đan mọi giai
  return SAFE_DROP_SCALE_KINDS.has(item.loai);
}

/**
 * Tính cặp (effectiveBase, effectiveBought) cho tiệm sao cho:
 * - remaining = effectiveBase - effectiveBought luôn bằng đúng (scaled + bonus - totalBought)
 * - Khi còn dư tồn cộng dồn (totalBought <= bonus), effectiveBought = 0 nên không bị tăng giá khan hiếm ảo
 * - Khi mua vào đợt hàng hiện tại (totalBought > bonus), tỉ lệ khan hiếm & số năm nhập lại giữ đúng luật gốc
 */
export function computeStackedPool({
  origStock,
  mult = 1,
  stackEnabled = false,
  refillPerYearFn = null,
  period = undefined,
  currentYear = 1000,
  baseYear = 1000,
  totalBought = 0,
}) {
  const safeOrig = Math.max(1, Math.round(Number(origStock) || 1));
  const safeMult = Math.max(1, Number(mult) || 1);
  const scaled = Math.max(1, Math.round(safeOrig * safeMult));

  if (!stackEnabled) {
    return {
      scaled,
      bonus: 0,
      effectiveBase: scaled,
      effectiveBought: null, // dùng boughtAt gốc của game
      remaining: scaled,
    };
  }

  const MAX_STACK_BONUS = 50000;
  const elapsed = Math.max(0, (Number(currentYear) || 1000) - (Number(baseYear) || 1000));
  const rate = typeof refillPerYearFn === 'function'
    ? refillPerYearFn(scaled, period)
    : (period ? scaled / period : scaled * 0.5);
  const bonus = Math.min(MAX_STACK_BONUS, Math.max(0, Math.floor(rate * elapsed + 1e-9)));
  const tb = Math.max(0, Number(totalBought) || 0);

  if (tb <= bonus) {
    const effectiveBase = Math.min(MAX_STACK_BONUS + scaled, scaled + (bonus - tb));
    return {
      scaled,
      bonus,
      effectiveBase,
      effectiveBought: 0,
      remaining: effectiveBase,
    };
  }

  const effectiveBought = tb - bonus;
  return {
    scaled,
    bonus,
    effectiveBase: scaled,
    effectiveBought,
    remaining: Math.max(0, Math.floor(scaled - effectiveBought + 1e-9)),
  };
}

/**
 * Trả về bản sao mảng effects với các hiệu ứng add_item / roi_quy hợp lệ đã nhân số lượng (không sửa dữ liệu gốc).
 */
export function scaleEffectList(effects, ctx, mult, itemArgFn) {
  const safeMult = Math.max(1, Number(mult) || 1);
  if (safeMult <= 1 || !Array.isArray(effects) || !effects.length) {
    return { list: effects, scaledAny: false };
  }

  let scaledAny = false;
  const out = effects.map((eff) => {
    if (!eff || typeof eff !== 'object') return eff;
    const key = 'add_item' in eff ? 'add_item' : ('roi_quy' in eff ? 'roi_quy' : null);
    if (!key) return eff;

    let parsed = null;
    try {
      parsed = typeof itemArgFn === 'function'
        ? itemArgFn(ctx, eff[key])
        : (typeof eff[key] === 'string'
          ? { id: eff[key], so: 1 }
          : { id: String(eff[key]?.id || ''), so: Number(eff[key]?.so ?? 1) || 1 });
    } catch {
      return eff;
    }
    if (!parsed?.id) return eff;

    const item = ctx?.content?.items?.get?.(parsed.id);
    if (!isSafeDropScaleItem(item)) return eff;

    const baseQty = Math.max(1, Math.round(Number(parsed.so) || 1));
    const nextQty = Math.max(1, Math.round(baseQty * safeMult));
    if (nextQty === baseQty) return eff;

    scaledAny = true;
    const origArg = eff[key];
    const nextArg = origArg && typeof origArg === 'object'
      ? { ...origArg, so: nextQty }
      : { id: parsed.id, so: nextQty };
    return { ...eff, [key]: nextArg };
  });

  return { list: scaledAny ? out : effects, scaledAny };
}

/**
 * Nhân vốn thu mua gốc của tiệm theo bội số shopFundsMult (an toàn, không làm tràn số).
 */
export function scaleShopFundsBase(origFunds, mult = 1) {
  const base = Math.max(0, Number(origFunds) || 0);
  const m = Math.max(1, Number(mult) || 1);
  if (m <= 1 || base <= 0) return base;
  return Math.min(999_999_999, Math.round(base * m));
}
