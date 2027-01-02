// 4 Chế Độ Gian Thương + Tính Giá Bán Lô Thực Tế + Tích Hợp Bán Nhanh Gốc (Bán Cao Nhất) + Dọn Kho 1-Click
// Tương thích đầy đủ game 0.3.6a:
//   - `core/world/local_customs` (soldAt, sellPrice, stillBuys) [+ fallback `core/world/phong_tho`]
//   - `core/world/market_glut` (glutTier, glutTierIn, marketGlutPrice, glutRoom, marketGlutRefusal, addMarketGlut)
//   - `core/encounter/shop/trade` (shopSell, previewBulkSell, shopSellBulk)
import { commitStateSync } from './runtime_bus.js';
import { getMagicStoragePrefs, collectPlayerStoragePools } from './magic_storage.js';

export const KEY_GT_CFG = 'mod:thien_dao_dai_tu:gian_thuong';

export const GIAN_THUONG_MODES = Object.freeze([
  { id: 'default', label: 'Mặc định', hint: 'Giữ nguyên cơ chế tụt giá và giới hạn ngập chợ khi bán số lượng lớn của game.' },
  { id: 'lock_price', label: 'Khóa giá cố định', hint: 'Phá giới hạn bán buôn & khóa giá đỉnh: không tụt giá, không bị ngập chợ chặn số lượng.' },
  { id: 'lock_cap', label: 'Khóa giá + Định mức/tiệm', hint: 'Khóa giá đỉnh và không bị ngập chợ, nhưng giới hạn bán tối đa N món tại mỗi tiệm.' },
  { id: 'delayed_drop', label: 'Bán N món mới hạ giá', hint: 'N món đầu giữ trọn giá đỉnh & chưa tính ngập chợ; bán vượt N món mới bắt đầu tụt giá.' },
]);

let cachedGtCfg = null;

export function loadGianThuongCfg() {
  if (cachedGtCfg) return cachedGtCfg;
  const defaults = {
    mode: 'default',
    capPerShop: 100,
    dropThreshold: 20,
    stopDropPct: 25,
    remoteAutoSellBelowGap: 2,
    protectBreakthrough: true,
  };
  try {
    if (typeof localStorage === 'undefined') return defaults;
    const raw = JSON.parse(localStorage.getItem(KEY_GT_CFG) || 'null');
    if (raw && typeof raw === 'object') {
      const validMode = GIAN_THUONG_MODES.some((m) => m.id === raw.mode) ? raw.mode : 'default';
      cachedGtCfg = {
        mode: validMode,
        capPerShop: Math.max(1, Math.min(99999, Math.floor(Number(raw.capPerShop) || 100))),
        dropThreshold: Math.max(1, Math.min(9999, Math.floor(Number(raw.dropThreshold) || 20))),
        stopDropPct: Math.max(5, Math.min(90, Math.floor(Number(raw.stopDropPct) || 25))),
        remoteAutoSellBelowGap: Math.max(1, Math.min(5, Math.floor(Number(raw.remoteAutoSellBelowGap) || 2))),
        protectBreakthrough: raw.protectBreakthrough !== false,
      };
      return cachedGtCfg;
    }
  } catch {}
  cachedGtCfg = defaults;
  return cachedGtCfg;
}

export function isBreakthroughOrKeyItem(it) {
  if (!it) return false;
  if (it.dot_pha !== undefined) return true;
  if (it.theo_kiep || Number(it.pham_cap) === 8) return true;
  if (it.loai === 'di_hoa' || it.loai === 'ban_menh') return true;
  const name = String(it.ten || '');
  if (/đột phá|trúc cơ đan|kết đan|nguyên anh đan|hóa thần đan|hóa anh|ngưng anh|trúc đạo|kết kim đan/i.test(name)) return true;
  return false;
}

export function saveGianThuongCfg(patch) {
  const next = { ...loadGianThuongCfg(), ...(patch || {}) };
  cachedGtCfg = next;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY_GT_CFG, JSON.stringify(next));
  } catch {}
  return next;
}

/**
 * Hệ số đặc sản sau khi xét độ bão hòa bán.
 */
export function computeUnitSellFactor({ mode = 'default', specialtyMult = 1, prevGlut = 0, offset = 0, threshold = 20, decayDiv = 10 }) {
  if (specialtyMult <= 1) return specialtyMult;
  if (mode === 'lock_price' || mode === 'lock_cap') return specialtyMult;
  const rawTotalSold = Math.max(0, Number(prevGlut) || 0) + Math.max(0, Number(offset) || 0);
  const effSold = mode === 'delayed_drop' ? Math.max(0, rawTotalSold - Math.max(0, Number(threshold) || 0)) : rawTotalSold;
  if (effSold <= 0) return specialtyMult;
  return 1 + (specialtyMult - 1) / (1 + effSold / Math.max(1, Number(decayDiv) || 10));
}

/**
 * Mô phỏng chính xác tổng linh thạch thu được khi bán `qty` món theo 1 trong 4 chế độ Gian Thương (O(1) khi khóa giá).
 */
export function simulateBulkSellTotal({ mode = 'default', qty = 1, basePrice = 10, specialtyMult = 1, prevGlut = 0, threshold = 20, decayDiv = 10 }) {
  const n = Math.max(0, Math.floor(Number(qty) || 0));
  if (n <= 0) return { total: 0, firstUnit: 0, lastUnit: 0, avgUnit: 0, dropPct: 0 };
  if (specialtyMult <= 1 || mode === 'lock_price' || mode === 'lock_cap') {
    const unit = Math.max(1, Math.round(basePrice * specialtyMult));
    return { total: unit * n, firstUnit: unit, lastUnit: unit, avgUnit: unit, dropPct: 0 };
  }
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
  return { total, firstUnit, lastUnit, avgUnit: Math.round(total / n), dropPct };
}

// Đã dọn hàm checkCapAllowance thừa sau khi chuyển kiểm soát định mức lock_cap sang addMarketGlut + glutRoom.

// Lưu ảnh chụp mới nhất của `previewBulkSell` gốc để nút "Bán cao nhất (Gian Thương)" bên trong hộp thoại
// Bán nhanh gốc (`.ui-bulk-sell`) bán ĐÚNG các món & số lượng người chơi đã lọc/tích chọn!
let lastBulkSellSnapshot = null;

export function getLastBulkSellSnapshot() {
  return lastBulkSellSnapshot;
}

/**
 * Gắn patch Gian Thương trực tiếp vào đúng ranh giới 0.3.6a:
 * 1. `core/world/local_customs` (soldAt, sellPrice, stillBuys)
 * 2. `core/world/market_glut` (glutTier, glutTierIn, marketGlutPrice, glutRoom, marketGlutRefusal, addMarketGlut)
 * 3. `core/encounter/shop/trade` (shopSell, previewBulkSell, shopSellBulk)
 * Khi mode === 'default' luôn trả về nguyên bản `orig(...)` 100%.
 */
export function installGianThuongPatches(mod, getEnabled) {
  const soldLedgerBySeed = new Map();
  const delayedGlutLedger = new Map();

  const ledgerKey = (ctx, itemId) => {
    const seed = ctx?.run?.seed || 'default';
    const slot = ctx?.run?.active?.slot || ctx?.run?.viTri || '';
    const enc = ctx?.run?.active?.id || 'shop';
    const yr = Math.floor(Number(ctx?.run?.nam) || 0);
    return `${seed}|${yr}|${slot}|${enc}|${itemId}`;
  };

  const glutBucketKey = (ctx, item) => {
    const seed = ctx?.run?.seed || 'default';
    const slot = ctx?.run?.active?.slot || ctx?.run?.viTri || '';
    const nation = ctx?.world?.info?.(slot)?.quocGia || slot;
    const yr = Math.floor(Number(ctx?.run?.nam) || 0);
    const kind = item?.xuat_xu ? 'dac_san' : (item?.loai || 'khac');
    return `${seed}|${yr}|${nation}|${kind}`;
  };

  const safePatch = (path, name, make, fallbackPath = null, fallbackName = null) => {
    try {
      mod.patch(path, name, make);
      return true;
    } catch {
      if (fallbackPath) {
        try {
          mod.patch(fallbackPath, fallbackName || name, make);
          return true;
        } catch {}
      }
      return false;
    }
  };

  // 1. Đặc sản / phong thổ (`core/world/local_customs`, fallback `core/world/phong_tho`)
  safePatch('core/world/local_customs', 'soldAt', (orig) => function patchedSoldAt(ctx, itemId) {
    const raw = orig.call(this, ctx, itemId);
    if (!getEnabled()) return raw;
    const cfg = loadGianThuongCfg();
    if (cfg.mode === 'lock_price' || cfg.mode === 'lock_cap') return 0;
    if (cfg.mode === 'delayed_drop') return Math.max(0, (Number(raw) || 0) - cfg.dropThreshold);
    return raw;
  }, 'core/world/phong_tho', 'daBanTai');

  safePatch('core/world/local_customs', 'sellPrice', (orig) => function patchedSellPrice(ctx, itemId, base, offset = 0) {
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
  }, 'core/world/phong_tho', 'giaBan');

  safePatch('core/world/local_customs', 'lotSellPrice', (orig) => function patchedLotSellPrice(ctx, itemId, qty, base) {
    if (!getEnabled()) return orig.call(this, ctx, itemId, qty, base);
    const n = Math.max(0, Math.floor(Number(qty) || 0));
    if (n <= 0) return 0;
    const cfg = loadGianThuongCfg();
    if (cfg.mode === 'lock_price' || cfg.mode === 'lock_cap') {
      const unit = Math.max(1, Number(orig.call(this, ctx, itemId, 1, base)) || 0);
      return unit * n;
    }
    return orig.call(this, ctx, itemId, qty, base);
  });

  safePatch('core/world/local_customs', 'affordableQty', (orig) => function patchedAffordableQty(ctx, itemId, qty, room, base) {
    if (!getEnabled()) return orig.call(this, ctx, itemId, qty, room, base);
    const n = Math.max(0, Math.floor(Number(qty) || 0));
    if (n <= 0) return 0;
    const cfg = loadGianThuongCfg();
    if (cfg.mode === 'lock_price' || cfg.mode === 'lock_cap') {
      const r = Number(room);
      if (!Number.isFinite(r)) return n;
      if (r <= 0) return 0;
      const lc = ctx?.core?.['world/local_customs'] || (typeof window !== 'undefined' ? window.tuTien?.core?.['world/local_customs'] : null);
      const unit = lc?.sellPrice ? Math.max(1, Number(lc.sellPrice(ctx, itemId, base, 0)) || 1) : 1;
      return Math.min(n, Math.floor(r / unit));
    }
    return orig.call(this, ctx, itemId, qty, room, base);
  });

  safePatch('core/world/local_customs', 'stillBuys', (orig) => function patchedStillBuys(ctx, itemId) {
    if (!getEnabled()) return orig.call(this, ctx, itemId);
    const cfg = loadGianThuongCfg();
    if (cfg.mode === 'lock_price') return 999999;
    if (cfg.mode === 'lock_cap') {
      const used = soldLedgerBySeed.get(ledgerKey(ctx, itemId)) || 0;
      return Math.max(0, cfg.capPerShop - used);
    }
    if (cfg.mode === 'delayed_drop') {
      return Math.max(0, Number(orig.call(this, ctx, itemId)) || 0) + cfg.dropThreshold;
    }
    return orig.call(this, ctx, itemId);
  });

  // 2. Ngập chợ / giới hạn bán buôn 0.3.6a (`core/world/market_glut`) — gốc rễ lỗi "có 68 bán được 34"!
  safePatch('core/world/market_glut', 'glutRoom', (orig) => function patchedGlutRoom(ctx, item) {
    if (!getEnabled()) return orig.call(this, ctx, item);
    const cfg = loadGianThuongCfg();
    if (cfg.mode === 'lock_price') return 999999;
    if (cfg.mode === 'lock_cap') {
      const itemId = typeof item === 'string' ? item : item?.id || '';
      const used = itemId ? (soldLedgerBySeed.get(ledgerKey(ctx, itemId)) || 0) : 0;
      return Math.max(0, cfg.capPerShop - used);
    }
    if (cfg.mode === 'delayed_drop') {
      const usedFree = delayedGlutLedger.get(glutBucketKey(ctx, item)) || 0;
      const freeLeft = Math.max(0, cfg.dropThreshold - usedFree);
      return (Number(orig.call(this, ctx, item)) || 0) + freeLeft;
    }
    return orig.call(this, ctx, item);
  });

  safePatch('core/world/market_glut', 'marketGlutPrice', (orig) => function patchedMarketGlutPrice(ctx, item, offset = 0) {
    if (!getEnabled()) return orig.call(this, ctx, item, offset);
    const cfg = loadGianThuongCfg();
    if (cfg.mode === 'lock_price' || cfg.mode === 'lock_cap') return 1;
    if (cfg.mode === 'delayed_drop') {
      const usedFree = delayedGlutLedger.get(glutBucketKey(ctx, item)) || 0;
      const freeLeft = Math.max(0, cfg.dropThreshold - usedFree);
      const effOffset = Math.max(0, (Number(offset) || 0) - freeLeft);
      return orig.call(this, ctx, item, effOffset);
    }
    return orig.call(this, ctx, item, offset);
  });

  safePatch('core/world/market_glut', 'marketGlutRefusal', (orig) => function patchedMarketGlutRefusal(ctx, itemId) {
    if (!getEnabled()) return orig.call(this, ctx, itemId);
    const cfg = loadGianThuongCfg();
    if (cfg.mode === 'lock_price' || cfg.mode === 'lock_cap') return undefined;
    if (cfg.mode === 'delayed_drop') {
      const item = ctx?.content?.items?.get?.(itemId);
      const usedFree = delayedGlutLedger.get(glutBucketKey(ctx, item)) || 0;
      if (usedFree < cfg.dropThreshold) return undefined;
    }
    return orig.call(this, ctx, itemId);
  });

  safePatch('core/world/market_glut', 'glutTier', (orig) => function patchedGlutTier(ctx, item) {
    if (!getEnabled()) return orig.call(this, ctx, item);
    const cfg = loadGianThuongCfg();
    if (cfg.mode === 'lock_price' || cfg.mode === 'lock_cap') return 0;
    return orig.call(this, ctx, item);
  });

  safePatch('core/world/market_glut', 'glutTierIn', (orig) => function patchedGlutTierIn(ctx, nation, kind, cluster) {
    if (!getEnabled()) return orig.call(this, ctx, nation, kind, cluster);
    const cfg = loadGianThuongCfg();
    if (cfg.mode === 'lock_price' || cfg.mode === 'lock_cap') return 0;
    return orig.call(this, ctx, nation, kind, cluster);
  });

  safePatch('core/world/market_glut', 'addMarketGlut', (orig) => function patchedAddMarketGlut(ctx, itemId, qty) {
    if (!getEnabled()) return orig.call(this, ctx, itemId, qty);
    const cfg = loadGianThuongCfg();
    if (cfg.mode === 'lock_price') return;
    if (cfg.mode === 'lock_cap') {
      const n = Math.max(0, Number(qty) || 0);
      if (n > 0 && itemId) {
        const k = ledgerKey(ctx, itemId);
        soldLedgerBySeed.set(k, (soldLedgerBySeed.get(k) || 0) + n);
      }
      return;
    }
    if (cfg.mode === 'delayed_drop') {
      const n = Math.max(0, Number(qty) || 0);
      if (n <= 0) return;
      const item = ctx?.content?.items?.get?.(itemId);
      const bk = glutBucketKey(ctx, item);
      const usedFree = delayedGlutLedger.get(bk) || 0;
      const freeLeft = Math.max(0, cfg.dropThreshold - usedFree);
      const takeFree = Math.min(n, freeLeft);
      if (takeFree > 0) delayedGlutLedger.set(bk, usedFree + takeFree);
      const overflow = n - takeFree;
      if (overflow <= 0) return;
      return orig.call(this, ctx, itemId, overflow);
    }
    return orig.call(this, ctx, itemId, qty);
  });

  // 3. Giao dịch tại Tiệm (`core/encounter/shop/trade`): CHỈ chụp danh sách `previewBulkSell`
  // (Đã gỡ bỏ patch `shopSell` & `shopSellBulk` để hết 100% xung đột với Hồng Trần Tiên;
  // định mức `lock_cap` đã được chặn bởi `stillBuys`/`glutRoom` và ghi sổ trực tiếp trong `addMarketGlut`!)
  safePatch('core/encounter/shop/trade', 'previewBulkSell', (orig) => function patchedPreviewBulkSell(ctx, filter) {
    const res = orig.call(this, ctx, filter);
    try {
      if (res && Array.isArray(res.lines)) {
        lastBulkSellSnapshot = {
          ts: Date.now(),
          seed: ctx?.run?.seed || '',
          shopId: ctx?.run?.active?.id || '',
          offering: Boolean(ctx?.run?.active && res.lines.length && res.lines.every((l) => l.offering)),
          filter: filter ? { ...filter } : null,
          totalQty: Number(res.totalQty) || 0,
          totalPrice: Number(res.totalPrice) || 0,
          lines: res.lines.map((l) => ({ itemId: l.itemId, qty: Number(l.qty) || 0, max: Number(l.max) || 0, localTotal: Number(l.total) || 0 })),
        };
      }
    } catch {}
    return res;
  });
}

// =========================================================================
// BẢO VỆ ĐỒ ĐANG ĐEO / KINH MẠCH / BỘ LƯU SẴN / KHÓA / GIỮ LẠI
// =========================================================================
const KEY_AUTOSELL_KEEP = 'mod:thien_dao_dai_tu:autosell_keep';

function loadAutoSellKeep() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY_AUTOSELL_KEEP) || '[]');
    return new Set(Array.isArray(raw) ? raw : []);
  } catch {
    return new Set();
  }
}

/** Đánh dấu / bỏ đánh dấu "Giữ lại" 1 món để Dọn kho không bao giờ bán. */
export function toggleAutoSellKeep(itemId, keep) {
  const s = loadAutoSellKeep();
  if (keep) s.add(itemId);
  else s.delete(itemId);
  try { localStorage.setItem(KEY_AUTOSELL_KEEP, JSON.stringify([...s])); } catch {}
  return s;
}

/** Đếm số bản đang đeo / Bản Mệnh / đang lắp kinh mạch / đang lưu trong bộ kinh mạch khác. */
function protectedCounts(tt, nv) {
  const m = new Map();
  const add = (id, n = 1) => { if (id && n > 0) m.set(id, (m.get(id) || 0) + n); };
  for (const v of Object.values(nv.trangBi || {})) add(typeof v === 'string' ? v : v?.id || v?.item);
  add(nv.natal?.item || nv.natal?.itemId);
  for (const p of nv.kinhMach?.manh || []) add(p?.item);
  // Giữ đồ có trong các bộ kinh mạch đã lưu của game (1, 2, 3)
  const loadouts = Array.isArray(nv.kinhMach?.loadouts) ? nv.kinhMach.loadouts : [];
  for (const lo of loadouts) {
    const counts = new Map();
    for (const p of lo?.manh || []) if (p?.item) counts.set(p.item, (counts.get(p.item) || 0) + 1);
    for (const [id, c] of counts.entries()) {
      if ((m.get(id) || 0) < c) m.set(id, c);
    }
  }
  return m;
}

/** Tính số lượng THỰC SỰ rảnh trong túi (an toàn tuyệt đối — dùng hàm `spareOffGrid` gốc của game nếu có). */
export function getSafeSellableQty(tt, nv, itemId, protMap = null) {
  const totalInBag = Math.floor(Number(nv?.tuiDo?.[itemId]) || 0);
  if (totalInBag <= 0) return { sellable: 0, keptProtected: 0 };
  const bagMod = tt?.core?.['character/bag'] || tt?.core?.['character/tui_do'];
  let nativeSpare = totalInBag;
  if (bagMod?.spareOffGrid && tt?.content) {
    try {
      const sp = Number(bagMod.spareOffGrid(nv, tt.content, itemId));
      const hold = typeof bagMod.layoutHold === 'function' ? Number(bagMod.layoutHold(nv, itemId)) || 0 : 0;
      if (Number.isFinite(sp)) nativeSpare = Math.max(0, Math.floor(sp - hold));
    } catch {}
  }
  const map = protMap || protectedCounts(tt, nv);
  const manualSpare = Math.max(0, totalInBag - (map.get(itemId) || 0));
  const sellable = Math.min(nativeSpare, manualSpare);
  return { sellable, keptProtected: Math.max(0, totalInBag - sellable) };
}

function defaultResolveBestPrice(tt, it) {
  try {
    if (typeof window !== 'undefined' && typeof window.__tddtResolveBestSellPrice === 'function') {
      const r = window.__tddtResolveBestSellPrice(tt, it.id);
      if (r && r.price > 0) return r;
    }
  } catch {}
  return { price: Math.max(1, Math.round((Number(it?.gia) || 10) * 0.7)), cityName: 'Chợ thương hội' };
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
 * Xem trước Auto Bán / Dọn Kho 1-Click Kiểu B (bán thẳng theo giá đỉnh toàn bản đồ,
 * tuyệt đối giữ đồ đang đeo / khóa / mảnh lắp kinh mạch / bộ lưu sẵn / kỳ vật / bí phương chưa học / danh sách Giữ lại).
 */
export function previewRemoteAutoSell(tt, { mode = 'below_realm', realmGap = 2, priceResolver = null } = {}) {
  const run = tt?.state?.()?.run;
  const nv = run?.nhanVat;
  if (!nv) return { lines: [], totalQty: 0, totalEarned: 0, skippedCount: 0, keptList: [] };

  const curRealm = Math.max(0, Number(nv.canhGioi) || 0);
  const maxJunkRealm = Math.max(0, curRealm - Math.max(1, Number(realmGap) || 2));
  const placedSet = new Set((nv.kinhMach?.manh || []).map((m) => m?.item).filter(Boolean));
  const learnedRecipes = new Set(Array.isArray(nv.donPhuong) ? nv.donPhuong : []);
  const keepSet = loadAutoSellKeep();
  const protMap = protectedCounts(tt, nv);
  const keptList = [];

  const lines = [];
  let totalQty = 0;
  let totalEarned = 0;
  let skippedCount = 0;

  for (const [itemId, rawQty] of Object.entries(nv.tuiDo || {})) {
    const raw = Math.floor(Number(rawQty) || 0);
    if (raw <= 0) continue;
    const it = tt.content?.items?.get?.(itemId);
    if (!it || (Number(it.gia) || 0) <= 0) continue;
    if (keepSet.has(itemId)) {
      keptList.push({ itemId, name: it.ten || itemId });
      skippedCount += 1;
      continue;
    }
    if (isProtectedFromAutoSell(nv, it, itemId, placedSet, learnedRecipes)) {
      skippedCount += 1;
      continue;
    }
    const { sellable: qty, keptProtected: keptEquipped } = getSafeSellableQty(tt, nv, itemId, protMap);
    if (keptEquipped) skippedCount += 1;
    if (qty <= 0) continue;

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
    const resolved = priceResolver ? priceResolver(tt, it, qty) : defaultResolveBestPrice(tt, it);
    const unitPrice = Math.max(1, Math.round(Number(resolved?.price) || 1));
    const subTotal = unitPrice * qty;
    lines.push({
      itemId,
      name: it.ten || itemId,
      qty,
      keptEquipped,
      unitPrice,
      subTotal,
      cityName: resolved?.cityName || 'Chợ thương hội',
      fromStorage: false,
    });
    totalQty += qty;
    totalEarned += subTotal;
  }

  // Chỉ quét thêm đồ trong các Kho Động Phủ nếu người chơi TẮT tùy chọn "Không bán đồ trong kho"
  const { noSellFromStorage } = getMagicStoragePrefs();
  if (!noSellFromStorage) {
    const meta = tt?.state?.()?.meta || null;
    const pools = collectPlayerStoragePools(run, meta);
    for (const pool of pools) {
      for (const [itemId, rawQty] of Object.entries(pool.kho || {})) {
        const qty = Math.floor(Number(rawQty) || 0);
        if (qty <= 0) continue;
        const it = tt.content?.items?.get?.(itemId);
        if (!it || (Number(it.gia) || 0) <= 0) continue;
        if (keepSet.has(itemId)) {
          if (!keptList.some((k) => k.itemId === itemId)) keptList.push({ itemId, name: it.ten || itemId });
          skippedCount += 1;
          continue;
        }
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
        const resolved = priceResolver ? priceResolver(tt, it, qty) : defaultResolveBestPrice(tt, it);
        const unitPrice = Math.max(1, Math.round(Number(resolved?.price) || 1));
        const subTotal = unitPrice * qty;
        lines.push({
          itemId,
          name: `${it.ten || itemId} [Kho: ${pool.label}]`,
          qty,
          keptEquipped: 0,
          unitPrice,
          subTotal,
          cityName: resolved?.cityName || 'Chợ thương hội',
          fromStorage: true,
          storageKho: pool.kho,
        });
        totalQty += qty;
        totalEarned += subTotal;
      }
    }
  }

  lines.sort((a, b) => b.subTotal - a.subTotal);
  return { lines, totalQty, totalEarned, skippedCount, keptList };
}

export function executeRemoteAutoSell(tt, preview) {
  const st = tt?.state?.();
  const run = st?.run;
  const meta = st?.meta;
  const nv = run?.nhanVat;
  if (!nv || !preview?.lines?.length) {
    return { ok: false, msg: 'Không có vật phẩm nào phù hợp để dọn kho.' };
  }
  let earned = 0;
  let soldQty = 0;
  let touchedStorage = false;
  const { noSellFromStorage } = getMagicStoragePrefs();
  const protMap = protectedCounts(tt, nv);
  const keepSet = loadAutoSellKeep();
  const locked = new Set(Array.isArray(nv.khoaVat) ? nv.khoaVat : []);
  for (const line of preview.lines) {
    if (keepSet.has(line.itemId) || locked.has(line.itemId)) continue;
    if (line.fromStorage) {
      if (noSellFromStorage || !line.storageKho) continue;
      const have = Math.floor(Number(line.storageKho[line.itemId]) || 0);
      const take = Math.min(have, line.qty);
      if (take <= 0) continue;
      const left = have - take;
      if (left <= 0) delete line.storageKho[line.itemId];
      else line.storageKho[line.itemId] = left;
      earned += take * line.unitPrice;
      soldQty += take;
      touchedStorage = true;
      continue;
    }
    const have = Math.floor(Number(nv.tuiDo?.[line.itemId]) || 0);
    const { sellable } = getSafeSellableQty(tt, nv, line.itemId, protMap);
    const take = Math.min(sellable, line.qty);
    if (take <= 0) continue;
    const left = have - take;
    if (left <= 0) delete nv.tuiDo[line.itemId];
    else nv.tuiDo[line.itemId] = left;
    earned += take * line.unitPrice;
    soldQty += take;
  }
  nv.linhThach = (Number(nv.linhThach) || 0) + earned;
  if (touchedStorage && meta) { try { tt.game?.writeMeta?.(meta); } catch {} }
  commitStateSync(tt);
  return {
    ok: true,
    soldQty,
    earned,
    msg: `Đã dọn ${soldQty} vật phẩm theo giá đỉnh thương hội, thu +${earned.toLocaleString('vi-VN')} linh thạch.`,
  };
}

/**
 * Xem trước "Bán cao nhất (Gian Thương)" cho ĐÚNG danh sách đang tích chọn trong hộp thoại `Bán nhanh…` gốc của game!
 */
export function previewBulkSellPeak(tt, priceResolver = null) {
  const run = tt?.state?.()?.run;
  const nv = run?.nhanVat;
  const snap = lastBulkSellSnapshot;
  if (!nv || !snap || snap.seed !== run.seed || !Array.isArray(snap.lines)) {
    return { lines: [], totalQty: 0, totalEarned: 0, localTotal: 0, extraGain: 0, protectedBreakthroughCount: 0 };
  }
  const cfg = loadGianThuongCfg();
  const protMap = protectedCounts(tt, nv);
  const locked = new Set(Array.isArray(nv.khoaVat) ? nv.khoaVat : []);
  const lines = [];
  let totalQty = 0;
  let totalEarned = 0;
  let localTotal = 0;
  let protectedBreakthroughCount = 0;
  for (const ln of snap.lines) {
    if (ln.qty <= 0 || locked.has(ln.itemId)) continue;
    const it = tt.content?.items?.get?.(ln.itemId);
    if (!it || (Number(it.gia) || 0) <= 0) continue;
    if (cfg.protectBreakthrough && isBreakthroughOrKeyItem(it)) {
      protectedBreakthroughCount += ln.qty;
      continue;
    }
    const { sellable } = getSafeSellableQty(tt, nv, ln.itemId, protMap);
    const take = Math.min(sellable, ln.qty);
    if (take <= 0) continue;
    const resolved = priceResolver ? priceResolver(tt, it, take) : defaultResolveBestPrice(tt, it);
    const localUnit = ln.qty > 0 ? Math.round((ln.localTotal || 0) / ln.qty) : 0;
    const unitPrice = Math.max(1, localUnit, Math.round(Number(resolved?.price) || 1));
    const subTotal = unitPrice * take;
    lines.push({
      itemId: ln.itemId,
      name: it.ten || ln.itemId,
      qty: take,
      unitPrice,
      subTotal,
      cityName: resolved?.cityName || 'Chợ thương hội',
    });
    totalQty += take;
    totalEarned += subTotal;
    localTotal += Math.round((ln.localTotal || 0) * (take / Math.max(1, ln.qty)));
  }
  return {
    lines,
    totalQty,
    totalEarned,
    localTotal,
    extraGain: Math.max(0, totalEarned - localTotal),
    protectedBreakthroughCount,
  };
}

/**
 * Thực thi "Bán cao nhất (Gian Thương)" ngay từ hộp thoại `Bán nhanh…` gốc của game!
 */
export function executeBulkSellPeak(tt, priceResolver = null) {
  const prev = previewBulkSellPeak(tt, priceResolver);
  if (!prev.lines.length) {
    return { ok: false, msg: 'Chưa có vật phẩm nào được chọn để bán cao nhất.' };
  }
  const res = executeRemoteAutoSell(tt, prev);
  if (!res.ok) return res;
  return {
    ...res,
    extraGain: prev.extraGain,
    msg: `Gian Thương bán cao nhất ${res.soldQty} vật phẩm: +${res.earned.toLocaleString('vi-VN')} linh thạch` +
      (prev.extraGain > 0 ? ` (lời thêm +${prev.extraGain.toLocaleString('vi-VN')} LT so với tiệm này)` : '') + '.',
  };
}
