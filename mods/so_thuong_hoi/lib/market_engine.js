// Mô-đun sâu phân tích giá vùng, tuyến buôn, trạng thái mở bản đồ / vượt biển và soi hàng trực tiếp từng tiệm (100% chỉ đọc, tối ưu chỉ mục WeakMap + cache)

export const MOD_ID = 'so_thuong_hoi';
const CORE_TRADE_KINDS = new Set(['kinh_do', 'thanh', 'tran', 'phuong_thi']);
const EXTRA_TRADE_KINDS = new Set(['thon']);
const GLUT_DECAY_BASE = 0.85;

const NATION_NAMES = {
  ung: 'Đại Ung',
  thinh: 'Thịnh Quốc',
  luong: 'Lương Quốc',
  viem: 'Viêm Quốc',
  minh: 'Bắc Minh',
};

const SHOP_PRIORITY = {
  'ev.phuong_thi_cho_tu_si': 1,
  'ev.tiem_tap_hoa': 2,
  'ev.cho_phien_sap_hang': 3,
  'ev.bc_viem_cho_thao': 4,
  'ev.bc_ung_van_phong': 4,
  'ev.bc_thinh_cang_thi': 4,
  'ev.bc_minh_cho_bang': 4,
  'ev.bc_thinh_thuong_hoi': 5,
  'ev.van_bao_phan_hoi': 6,
  'ev.van_bao_phan_hoi_ngoai': 6,
  'ev.y_quan_kham_benh': 7,
  'ev.dt_nha_thu_thuoc': 7,
  'ev.hoc_duong_tang_thu': 8,
  'ev.lr_lo_ren': 9,
  'ev.kl_sap_tho_khoi': 12,
};

const ITEM_KIND_LABELS = {
  cong_phap: 'Công pháp',
  phap_khi: 'Pháp khí',
  dan_duoc: 'Đan dược',
  phu_luc: 'Phù lục',
  linh_duoc: 'Linh dược',
  nguyen_lieu: 'Nguyên liệu',
  yeu_tai: 'Yêu tài',
  don_phuong: 'Bí phương',
  tru_vat: 'Trữ vật',
  dung_cu: 'Dụng cụ',
  phuong_tien: 'Phương tiện',
  di_hoa: 'Dị hỏa',
  dac_san: 'Hàng buôn',
  lenh_bai: 'Lệnh bài',
  tran_van: 'Trận văn',
  trung_thu: 'Trứng thú',
  tran_ban: 'Trận bàn',
  puppet_part: 'Bộ phận khôi lỗi',
  khac: 'Khác',
};

// Bộ chỉ mục tĩnh theo vòng đời content & world (tự giải phóng bằng WeakMap, chỉ dựng 1 lần duy nhất)
const contentIndexCache = new WeakMap();
const worldIndexCache = new WeakMap();
let lastMarketMemo = { key: '', value: null };

function safeCall(fn, fallback = 0) {
  try {
    const v = fn();
    return Number.isFinite(v) ? v : fallback;
  } catch {
    return fallback;
  }
}

export function stripVi(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function getAllItems(content) {
  if (!content?.items) return [];
  if (typeof content.items.values === 'function') return [...content.items.values()];
  return Object.values(content.items);
}

function readFixedShopOffers(enc) {
  const list = [];
  for (const ch of enc?.choices || []) {
    if (!ch || !Array.isArray(ch.effects)) continue;
    for (const eff of ch.effects) {
      if (!eff || eff.mua === undefined) continue;
      const arg = eff.mua;
      const id = typeof arg === 'string' ? arg : arg?.id;
      if (!id || typeof id !== 'string') continue;
      list.push({
        itemId: id,
        priceFactor: typeof arg === 'object' && Number.isFinite(arg.giam) ? arg.giam : 1,
        choice: ch,
      });
    }
  }
  return list;
}

/**
 * Dựng chỉ mục tĩnh cho toàn bộ content 1 lần duy nhất:
 * lọc từ ~3.658 encounter xuống ~30 tiệm thật, lập bảng hàng cố định & danh sách đặc sản có xuất xứ.
 */
function getContentIndex(content) {
  if (!content || typeof content !== 'object') {
    return { shopEncs: [], fixedOffersByEnc: new Map(), encIdsByFixedItem: new Map(), tradeSpecialties: [] };
  }
  const cached = contentIndexCache.get(content);
  if (cached) return cached;

  const rawEncs = content.encounters
    ? (typeof content.encounters.values === 'function' ? [...content.encounters.values()] : Object.values(content.encounters))
    : [];

  const shopEncs = [];
  const fixedOffersByEnc = new Map();
  const encIdsByFixedItem = new Map();

  for (const d of rawEncs) {
    if (!d || d.kind !== 'cua_hang' || !d.tien_ich || d.an || d.mat_bi || d.bien_co || d.qua_cua || d.quy_thi) continue;
    if (d.phu_de !== undefined || d.noi_con !== undefined || d.dia_diem === false || d.id === 'ev.manor_specialties') continue;
    if (d.giao_dien === 'dau_gia' || d.giao_dien === 'lua_chon') continue;
    shopEncs.push(d);

    const offers = readFixedShopOffers(d);
    fixedOffersByEnc.set(d.id, offers);
    for (const o of offers) {
      let set = encIdsByFixedItem.get(o.itemId);
      if (!set) {
        set = new Set();
        encIdsByFixedItem.set(o.itemId, set);
      }
      set.add(d.id);
    }
  }

  shopEncs.sort(
    (a, b) =>
      (SHOP_PRIORITY[a.id] ?? 10) - (SHOP_PRIORITY[b.id] ?? 10) ||
      String(a.ten || '').localeCompare(String(b.ten || ''), 'vi'),
  );

  // Chỉ lấy đặc sản thương mại thực thụ (có xuất xứ hoặc có quầy cố định bày bán)
  const allItems = getAllItems(content);
  const tradeSpecialties = allItems.filter(
    (it) => it && it.loai === 'dac_san' && it.id && it.ten && (it.xuat_xu || encIdsByFixedItem.has(it.id)),
  );

  const idx = { shopEncs, fixedOffersByEnc, encIdsByFixedItem, tradeSpecialties };
  contentIndexCache.set(content, idx);
  return idx;
}

function matchShopEncsForSlot(tt, baseCtx, world, slotId, placeKind, shopEncs) {
  const director = tt?.core?.['encounter/director'];
  const matched = [];
  for (const d of shopEncs) {
    let ok = false;
    if (director?.matchesPlace) {
      try { ok = !!director.matchesPlace(baseCtx, d, slotId); } catch { ok = false; }
    } else {
      const noiTags = d.tags?.noi;
      ok = !noiTags || (Array.isArray(noiTags) ? noiTags.includes(placeKind) : noiTags === placeKind);
    }
    if (ok) matched.push(d);
  }
  return matched;
}

/**
 * Dựng chỉ mục tĩnh danh sách thành/trấn/phường thị/thôn có tiệm 1 lần duy nhất cho mỗi world
 * (tránh quét lại 1.678 ô bản đồ mỗi lần cập nhật trạng thái).
 */
function getWorldIndex(tt, baseCtx, world, content) {
  if (!world || typeof world !== 'object') {
    return { staticCities: [], shopsBySlot: new Map() };
  }
  const cIdx = getContentIndex(content);
  const cached = worldIndexCache.get(world);
  if (cached && cached.contentRef === content) return cached;

  const staticCities = [];
  const shopsBySlot = new Map();
  const slots = Array.isArray(world.slots) ? world.slots : [];
  const seen = new Set();

  for (const s of slots) {
    const slotId = typeof s === 'string' ? s : s?.id;
    if (!slotId || seen.has(slotId)) continue;
    if (typeof world.hasSlot === 'function' && !world.hasSlot(slotId)) continue;
    let info = null;
    try { info = world.info?.(slotId); } catch { continue; }
    const loai = info?.diaDanh?.loai;
    if (!loai || (!CORE_TRADE_KINDS.has(loai) && !EXTRA_TRADE_KINDS.has(loai))) continue;

    const matchedShops = matchShopEncsForSlot(tt, baseCtx, world, slotId, loai, cIdx.shopEncs);
    if (EXTRA_TRADE_KINDS.has(loai) && !matchedShops.length) continue;

    seen.add(slotId);
    shopsBySlot.set(slotId, matchedShops);
    const natKey = info.quocGia || '';
    const natDef = natKey ? content.quocGia?.get?.(`quoc.${natKey}`) : null;
    staticCities.push({
      slot: slotId,
      name: info.ten || info.diaDanh?.ten || slotId,
      kind: loai,
      nation: natKey,
      nationName: natDef?.ten || NATION_NAMES[natKey] || natKey || 'Tự do',
      land: typeof world.tho === 'function' ? world.tho(slotId) : 'tay',
      taxRate: Number(natDef?.phi_phuong_thi) || 0,
    });
  }

  const wIdx = { contentRef: content, staticCities, shopsBySlot };
  worldIndexCache.set(world, wIdx);
  return wIdx;
}

/**
 * Kiểm tra địa danh đã được mở sương mù bản đồ chưa (đọc đúng core/world/suong.slotDaMo).
 */
export function isSlotUnlocked(tt, baseCtx, slotId) {
  if (!slotId || !baseCtx?.run) return true;
  if (baseCtx.run.viTri === slotId) return true;
  if (Array.isArray(baseCtx.run.daKhamPha) && baseCtx.run.daKhamPha.includes(slotId)) return true;
  const suong = tt?.core?.['world/suong'];
  if (suong?.slotDaMo) {
    try { return !!suong.slotDaMo(baseCtx, slotId); } catch {}
  }
  const vung = baseCtx.run.vungDaMo;
  if (Array.isArray(vung) && baseCtx.world?.slot) {
    try {
      const s = baseCtx.world.slot(slotId);
      if (s) return vung.some(([x, y, r]) => (x - s.x) ** 2 + (y - s.y) ** 2 <= r * r);
    } catch {}
  }
  return true;
}

/**
 * Kiểm tra đường đi tới địa danh có bị chặn vượt biển Vĩnh Triều Hải không (core/world/bien.chanVuotBien).
 */
export function getSeaBlockReason(tt, baseCtx, fromSlot, toSlot) {
  if (!fromSlot || !toSlot || fromSlot === toSlot) return '';
  const bien = tt?.core?.['world/bien'];
  if (bien?.chanVuotBien) {
    try {
      const msg = bien.chanVuotBien(baseCtx, fromSlot, toSlot);
      if (msg) return String(msg);
    } catch {}
  }
  try {
    const world = baseCtx?.world || tt?.game?.env?.world;
    if (world?.tho && world.tho(fromSlot) !== world.tho(toSlot) && (baseCtx?.run?.nhanVat?.canhGioi ?? 0) < 2) {
      return 'Ở bên kia biển, cần đạt Trúc Cơ mới lên thuyền được.';
    }
  } catch {}
  return '';
}

function collectTradingCities(tt, baseCtx, world, content) {
  const wIdx = getWorldIndex(tt, baseCtx, world, content);
  const curSlot = baseCtx?.run?.viTri || baseCtx?.noi || '';
  const curLand = typeof world?.tho === 'function' && curSlot ? world.tho(curSlot) : '';
  const curRealm = baseCtx?.run?.nhanVat?.canhGioi ?? 0;

  // Cache kết quả chanVuotBien theo cặp đất liền (chỉ có 2 lục địa -> tính tối đa 1 lần thay vì 100 lần)
  const seaCache = new Map();
  const seaFor = (c) => {
    if (!curSlot || curSlot === c.slot) return '';
    if (curLand && c.land === curLand) return '';
    const k = `${curLand}|${c.land}|${curRealm}`;
    if (seaCache.has(k)) return seaCache.get(k);
    const msg = getSeaBlockReason(tt, baseCtx, curSlot, c.slot);
    seaCache.set(k, msg);
    return msg;
  };

  return wIdx.staticCities.map((c) => {
    const unlocked = isSlotUnlocked(tt, baseCtx, c.slot);
    const seaBlock = seaFor(c);
    return {
      ...c,
      unlocked,
      seaBlock,
      reachable: unlocked && !seaBlock,
    };
  });
}

function formatShopTitle(enc, cityName) {
  const raw = String(enc?.ten || enc?.id || 'Tiệm');
  return raw
    .replace(/\{noi\}/g, cityName || '')
    .replace(/\{[^}]+\}/g, '')
    .replace(/\s+/g, ' ')
    .trim() || enc.id;
}

function evaluateOfferStock(ctxAtSlot, rules, phongTho, enc, slotId, entry, def) {
  let baseTon = 1;
  let bought = 0;
  let left = 1;
  let restockYears = 0;

  if (rules?.baseStock) {
    try {
      baseTon = rules.baseStock(ctxAtSlot, entry.itemId, slotId, entry.choice);
      const key = rules.stockKey ? rules.stockKey(enc.id, entry.itemId) : `${enc.id}|${entry.itemId}`;
      bought = rules.boughtAt ? rules.boughtAt(ctxAtSlot, slotId, key, baseTon) : 0;
      left = rules.stockLeft ? rules.stockLeft(baseTon, bought) : Math.max(0, Math.floor(baseTon - bought));
      if (left <= 0 && rules.yearsToRestock) {
        restockYears = rules.yearsToRestock(baseTon, left, 1, entry.choice?.hoi_nam);
      }
    } catch {}
  }

  let buyPrice = Math.round((Number(def.gia) || 0) * (entry.priceFactor ?? 1));
  if (phongTho?.giaMua) {
    const gp = safeCall(() => phongTho.giaMua(ctxAtSlot, entry.itemId), buyPrice);
    if (gp > 0) buyPrice = Math.round(gp * (entry.priceFactor ?? 1));
  }

  return { baseTon, bought, left, restockYears, buyPrice };
}

/**
 * Soi chi tiết toàn bộ cửa hàng và lượng tồn kho thực tế ngay lúc này tại 1 thành/trấn (100% chỉ đọc).
 */
export function inspectCityShops(tt, slotId, externalCtx = null) {
  const world = tt?.game?.env?.world;
  const content = tt?.content;
  const baseCtx = externalCtx || tt?.game?.readCtx?.();
  if (!world || !content || !baseCtx?.run || !slotId) return [];

  const cIdx = getContentIndex(content);
  const wIdx = getWorldIndex(tt, baseCtx, world, content);
  const market = tt.core?.['encounter/shop/market'];
  const rules = tt.core?.['world/market_rules'];
  const phongTho = tt.core?.['world/phong_tho'];
  const cityName = (() => {
    try { return world.info?.(slotId)?.ten || slotId; } catch { return slotId; }
  })();

  let shopEncs = wIdx.shopsBySlot.get(slotId);
  if (!shopEncs) {
    let placeKind = '';
    try { placeKind = world.info?.(slotId)?.diaDanh?.loai || ''; } catch {}
    shopEncs = matchShopEncsForSlot(tt, baseCtx, world, slotId, placeKind, cIdx.shopEncs);
  }

  const ctxAtSlot = { ...baseCtx, noi: slotId };
  const shops = [];

  for (const enc of shopEncs) {
    const shopName = formatShopTitle(enc, cityName);
    const seenIds = new Set();
    const rawEntries = [];

    for (const fx of cIdx.fixedOffersByEnc.get(enc.id) || []) {
      if (seenIds.has(fx.itemId)) continue;
      seenIds.add(fx.itemId);
      rawEntries.push({
        itemId: fx.itemId,
        priceFactor: fx.priceFactor,
        choice: { ...fx.choice, __encId: enc.id },
      });
    }

    if (market?.shelfStock) {
      try {
        const shelf = market.shelfStock(baseCtx, enc.id, slotId) || [];
        for (const s of shelf) {
          if (!s?.itemId || seenIds.has(s.itemId)) continue;
          seenIds.add(s.itemId);
          rawEntries.push({
            itemId: s.itemId,
            priceFactor: s.priceFactor ?? 1,
            choice: { __encId: enc.id, ...(s.ton !== undefined ? { ton: s.ton } : {}) },
          });
        }
      } catch {}
    }

    const items = [];
    for (const entry of rawEntries) {
      const def = content.items?.get?.(entry.itemId);
      if (!def || !def.ten) continue;
      const st = evaluateOfferStock(ctxAtSlot, rules, phongTho, enc, slotId, entry, def);
      items.push({
        itemId: entry.itemId,
        itemName: def.ten,
        kind: def.loai || 'khac',
        kindLabel: ITEM_KIND_LABELS[def.loai] || 'Vật phẩm',
        grade: Number(def.pham_cap) || 1,
        buyPrice: st.buyPrice,
        baseStock: st.baseTon,
        stockLeft: st.left,
        restockYears: st.restockYears,
        isSpecialty: def.loai === 'dac_san',
      });
    }

    if (items.length) {
      items.sort(
        (a, b) =>
          (b.isSpecialty ? 1 : 0) - (a.isSpecialty ? 1 : 0) ||
          b.grade - a.grade ||
          a.itemName.localeCompare(b.itemName, 'vi'),
      );
      shops.push({
        encId: enc.id,
        shopName,
        slot: slotId,
        cityName,
        items,
      });
    }
  }

  return shops;
}

/**
 * Tìm một vật phẩm cụ thể đang bày bán ở những thành và tiệm nào trên toàn bản đồ.
 */
export function searchAllShops(tt, query, opts = {}) {
  const q = stripVi((query || '').trim());
  if (!q) return [];
  const world = tt?.game?.env?.world;
  const content = tt?.content;
  const baseCtx = tt?.game?.readCtx?.();
  if (!world || !content || !baseCtx?.run) return [];

  const onlyUnlocked = !!opts.onlyUnlocked;
  const cities = collectTradingCities(tt, baseCtx, world, content);
  const hits = [];

  for (const city of cities) {
    if (onlyUnlocked && !city.reachable) continue;
    const shops = inspectCityShops(tt, city.slot, baseCtx);
    for (const sh of shops) {
      for (const it of sh.items) {
        if (stripVi(it.itemName).includes(q) || stripVi(it.kindLabel).includes(q)) {
          hits.push({
            ...it,
            shopName: sh.shopName,
            citySlot: city.slot,
            cityName: city.name,
            nationName: city.nationName,
            unlocked: city.unlocked,
            seaBlock: city.seaBlock,
            reachable: city.reachable,
          });
        }
      }
    }
  }

  hits.sort((a, b) =>
    (b.reachable ? 1 : 0) - (a.reachable ? 1 : 0) ||
    (b.stockLeft > 0 ? 1 : 0) - (a.stockLeft > 0 ? 1 : 0) ||
    a.buyPrice - b.buyPrice ||
    a.itemName.localeCompare(b.itemName, 'vi'),
  );
  return hits.slice(0, 60);
}

/**
 * Tra nhanh 1 món hàng cố định tại 1 thành mà KHÔNG phải chạy shelfStock cho mọi tiệm khác.
 */
function findFixedOfferAtCity(tt, baseCtx, wIdx, cIdx, city, item) {
  const rules = tt.core?.['world/market_rules'];
  const phongTho = tt.core?.['world/phong_tho'];
  const encIds = cIdx.encIdsByFixedItem.get(item.id);
  if (!encIds || !encIds.size) return null;

  const shops = wIdx.shopsBySlot.get(city.slot) || [];
  let fallback = null;
  for (const enc of shops) {
    if (!encIds.has(enc.id)) continue;
    const fx = (cIdx.fixedOffersByEnc.get(enc.id) || []).find((o) => o.itemId === item.id);
    if (!fx) continue;
    const ctxAtSlot = { ...baseCtx, noi: city.slot };
    const st = evaluateOfferStock(
      ctxAtSlot,
      rules,
      phongTho,
      enc,
      city.slot,
      { itemId: item.id, priceFactor: fx.priceFactor, choice: { ...fx.choice, __encId: enc.id } },
      item,
    );
    const rec = {
      shopName: formatShopTitle(enc, city.name),
      stockLeft: st.left,
      baseStock: st.baseTon,
      restockYears: st.restockYears,
      buyPrice: st.buyPrice,
    };
    if (st.left > 0) return rec;
    if (!fallback) fallback = rec;
  }
  return fallback;
}

function findItemShopListingFallback(tt, baseCtx, slotId, itemId, cacheMap) {
  if (!slotId || !itemId) return null;
  let shops = cacheMap.get(slotId);
  if (!shops) {
    shops = inspectCityShops(tt, slotId, baseCtx);
    cacheMap.set(slotId, shops);
  }
  let fallback = null;
  for (const sh of shops) {
    const hit = sh.items.find((x) => x.itemId === itemId);
    if (!hit) continue;
    const rec = {
      shopName: sh.shopName,
      stockLeft: hit.stockLeft,
      baseStock: hit.baseStock,
      restockYears: hit.restockYears,
      buyPrice: hit.buyPrice,
    };
    if (hit.stockLeft > 0) return rec;
    if (!fallback) fallback = rec;
  }
  return fallback;
}

function buildMarketMemoKey(run) {
  if (!run) return '';
  const bag = run.nhanVat?.tuiDo || {};
  let bagKeys = 0;
  let bagQty = 0;
  for (const v of Object.values(bag)) {
    const n = Number(v) || 0;
    if (n > 0) {
      bagKeys += 1;
      bagQty += n;
    }
  }
  let boughtSig = 0;
  for (const nc of Object.values(run.noiChon || {})) {
    if (nc?.daMua) {
      for (const v of Object.values(nc.daMua)) boughtSig += Number(v?.so ?? v) || 0;
    }
    if (nc?.daMuaStack) {
      for (const v of Object.values(nc.daMuaStack)) boughtSig += Number(v) || 0;
    }
  }
  const tdcs = run.modData?.thien_dao_chinh_sua || {};
  const glutCount = Object.keys(run.tradeGlut || {}).length;
  return [
    run.seed ?? 0,
    Math.floor((Number(run.nam) || 1000) * 4),
    run.viTri || '',
    run.nhanVat?.canhGioi ?? 0,
    run.vungDaMo?.length ?? 0,
    run.daKhamPha?.length ?? 0,
    bagKeys,
    bagQty,
    Math.round(boughtSig),
    glutCount,
    tdcs.shopStockMult ?? 1,
    tdcs.shopStockStack ? 1 : 0,
  ].join('|');
}

/**
 * Giao diện công khai duy nhất (seam) để phân tích toàn bộ thị trường dựa trên bản sao chỉ đọc của ctx.
 */
export function analyzeMarkets(tt) {
  const empty = { cities: [], routes: [], bagOpportunities: [], glutAlerts: [], activeNews: [], currentCity: null };
  const world = tt?.game?.env?.world;
  const content = tt?.content;
  const baseCtx = tt?.game?.readCtx?.();
  if (!world || !content || !baseCtx?.run) return empty;

  const memoKey = buildMarketMemoKey(baseCtx.run);
  if (memoKey && lastMarketMemo.key === memoKey && lastMarketMemo.world === world && lastMarketMemo.value) {
    return lastMarketMemo.value;
  }

  const cIdx = getContentIndex(content);
  const wIdx = getWorldIndex(tt, baseCtx, world, content);
  const phongTho = tt.core?.['world/phong_tho'];
  const tradePrice = tt.core?.['world/trade_price'];
  const cities = collectTradingCities(tt, baseCtx, world, content);
  if (!cities.length) return empty;

  const currentSlot = baseCtx.run.viTri || baseCtx.noi || '';
  const currentCity = cities.find((c) => c.slot === currentSlot) || null;
  const shopCache = new Map();

  const ctxAt = (slot) => ({ ...baseCtx, noi: slot });
  const buyAt = (slot, itemId, baseGia) => {
    if (phongTho?.giaMua) return safeCall(() => phongTho.giaMua(ctxAt(slot), itemId), baseGia || 0);
    return baseGia || 0;
  };
  const sellAt = (slot, itemId, baseGia) => {
    if (phongTho?.giaBan) return safeCall(() => phongTho.giaBan(ctxAt(slot), itemId), Math.round((baseGia || 0) * 0.5));
    return Math.round((baseGia || 0) * 0.5);
  };

  // Đại diện 1 kinh đô/thành tốt nhất mỗi quốc gia (ưu tiên thành đã mở nếu cùng cấp)
  const hubByNation = new Map();
  const rankKind = { kinh_do: 3, thanh: 2, tran: 1, phuong_thi: 1, thon: 0 };
  for (const c of cities) {
    const prev = hubByNation.get(c.nation);
    if (!prev) {
      hubByNation.set(c.nation, c);
      continue;
    }
    const rNew = rankKind[c.kind] || 0;
    const rOld = rankKind[prev.kind] || 0;
    if (rNew > rOld || (rNew === rOld && c.reachable && !prev.reachable)) {
      hubByNation.set(c.nation, c);
    }
  }
  const hubs = [...hubByNation.values()];

  // 1. Tuyến buôn đặc sản lời nhất (chỉ quét các tiệm thật có đặc sản đó, nhanh gấp >200 lần!)
  const routes = [];
  for (const item of cIdx.tradeSpecialties) {
    const candidateBuyCities = item.xuat_xu
      ? cities.filter((c) => c.nation === item.xuat_xu)
      : cities;

    let buyHub = null;
    let buyListing = null;
    let buyPrice = Infinity;

    // Ưu tiên tìm qua chỉ mục quầy cố định (O(1) mỗi thành, không chạy shelfStock thừa)
    for (const c of candidateBuyCities) {
      const lst = findFixedOfferAtCity(tt, baseCtx, wIdx, cIdx, c, item);
      if (!lst) continue;
      const p = lst.buyPrice > 0 ? lst.buyPrice : buyAt(c.slot, item.id, item.gia);
      if (p <= 0) continue;
      const scoreNew = (c.reachable ? 4 : 0) + (lst.stockLeft > 0 ? 2 : 0);
      const scoreOld = buyHub ? (buyHub.reachable ? 4 : 0) + ((buyListing?.stockLeft || 0) > 0 ? 2 : 0) : -1;
      if (scoreNew > scoreOld || (scoreNew === scoreOld && p < buyPrice)) {
        buyHub = c;
        buyListing = lst;
        buyPrice = p;
      }
    }

    // Fallback gọn cho đặc sản bày trên kệ động hoặc dữ liệu kiểm thử
    if (!buyHub) {
      buyHub = item.xuat_xu ? hubByNation.get(item.xuat_xu) : null;
      buyPrice = buyHub ? buyAt(buyHub.slot, item.id, item.gia) : Infinity;
      if (!buyHub || buyPrice <= 0) {
        for (const h of hubs) {
          const p = buyAt(h.slot, item.id, item.gia);
          if (p > 0 && p < buyPrice) {
            buyPrice = p;
            buyHub = h;
          }
        }
      }
      if (buyHub) {
        buyListing = findItemShopListingFallback(tt, baseCtx, buyHub.slot, item.id, shopCache);
      }
    }
    if (!buyHub || !Number.isFinite(buyPrice) || buyPrice <= 0) continue;

    let bestSellHub = null;
    let bestSellPrice = 0;
    let bestOpenSellHub = null;
    let bestOpenSellPrice = 0;

    for (const c of cities) {
      if (c.slot === buyHub.slot) continue;
      const sp = sellAt(c.slot, item.id, item.gia);
      if (sp > bestSellPrice || (sp === bestSellPrice && c.reachable && !bestSellHub?.reachable)) {
        bestSellPrice = sp;
        bestSellHub = c;
      }
      if (c.reachable && sp > bestOpenSellPrice) {
        bestOpenSellPrice = sp;
        bestOpenSellHub = c;
      }
    }

    if (bestSellHub && bestSellPrice > buyPrice) {
      const listing = buyListing;
      const profitPerUnit = Math.round(bestSellPrice - buyPrice);
      const marginPct = Math.round((profitPerUnit / buyPrice) * 100);
      const dist = Math.max(1, Math.round(safeCall(() => world.distance(buyHub.slot, bestSellHub.slot), 100)));
      const profitPer100Dist = Number(((profitPerUnit / dist) * 100).toFixed(1));
      const seaBetween = buyHub.land !== bestSellHub.land ? getSeaBlockReason(tt, baseCtx, buyHub.slot, bestSellHub.slot) : '';
      routes.push({
        itemId: item.id,
        itemName: item.ten || item.id,
        fromSlot: buyHub.slot,
        fromName: buyHub.name,
        fromLand: buyHub.land,
        fromUnlocked: buyHub.unlocked,
        fromSeaBlock: buyHub.seaBlock,
        fromReachable: buyHub.reachable,
        buyShopName: listing?.shopName || '',
        buyStockLeft: listing ? listing.stockLeft : null,
        buyBaseStock: listing ? listing.baseStock : null,
        buyRestockYears: listing ? listing.restockYears : 0,
        toSlot: bestSellHub.slot,
        toName: bestSellHub.name,
        toLand: bestSellHub.land,
        toUnlocked: bestSellHub.unlocked,
        toSeaBlock: bestSellHub.seaBlock || seaBetween,
        toReachable: bestSellHub.reachable && !seaBetween,
        altOpenToSlot: bestOpenSellHub && bestOpenSellHub.slot !== bestSellHub.slot && bestOpenSellPrice > buyPrice ? bestOpenSellHub.slot : '',
        altOpenToName: bestOpenSellHub && bestOpenSellHub.slot !== bestSellHub.slot && bestOpenSellPrice > buyPrice ? bestOpenSellHub.name : '',
        altOpenSellPrice: bestOpenSellHub && bestOpenSellHub.slot !== bestSellHub.slot && bestOpenSellPrice > buyPrice ? Math.round(bestOpenSellPrice) : 0,
        buyPrice: Math.round(buyPrice),
        sellPrice: Math.round(bestSellPrice),
        profitPerUnit,
        marginPct,
        dist,
        profitPer100Dist,
        crossSea: buyHub.land !== bestSellHub.land,
      });
    }
  }
  routes.sort((a, b) => b.profitPerUnit - a.profitPerUnit || b.profitPer100Dist - a.profitPer100Dist);

  // 2. Gợi ý nơi bán đồ trong túi (tách rõ thành cao nhất toàn bản đồ vs thành cao nhất đã mở)
  const bag = baseCtx.run.nhanVat?.tuiDo || {};
  const bagOpportunities = [];
  const openCitiesSample = cities.filter((c) => c.reachable).slice(0, 12);
  const sampleCities = [...new Map([...hubs, ...openCitiesSample].map((c) => [c.slot, c])).values()];

  for (const [id, qty] of Object.entries(bag)) {
    const count = Number(qty) || 0;
    if (count <= 0) continue;
    const item = content.items?.get?.(id);
    if (!item || !item.gia || item.pham_cap === 8) continue;
    const localSell = currentSlot ? sellAt(currentSlot, id, item.gia) : 0;
    let bestCity = null;
    let bestPrice = 0;
    let bestOpenCity = null;
    let bestOpenPrice = 0;
    for (const c of sampleCities) {
      const sp = sellAt(c.slot, id, item.gia);
      if (sp > bestPrice) {
        bestPrice = sp;
        bestCity = c;
      }
      if (c.reachable && sp > bestOpenPrice) {
        bestOpenPrice = sp;
        bestOpenCity = c;
      }
    }
    if (bestCity && bestPrice > 0) {
      const extraTotal = Math.round((bestPrice - localSell) * count);
      if (item.loai === 'dac_san' || extraTotal >= 20 || bestPrice >= 100) {
        bagOpportunities.push({
          itemId: id,
          itemName: item.ten || id,
          kind: item.loai,
          qty: count,
          localSell: Math.round(localSell),
          bestCitySlot: bestCity.slot,
          bestCityName: bestCity.name,
          bestCityUnlocked: bestCity.unlocked,
          bestCitySeaBlock: bestCity.seaBlock,
          bestCityReachable: bestCity.reachable,
          bestPrice: Math.round(bestPrice),
          extraPerUnit: Math.round(bestPrice - localSell),
          extraTotal,
          openCitySlot: bestOpenCity ? bestOpenCity.slot : '',
          openCityName: bestOpenCity ? bestOpenCity.name : '',
          openPrice: Math.round(bestOpenPrice),
          openExtraTotal: bestOpenCity ? Math.round((bestOpenPrice - localSell) * count) : 0,
        });
      }
    }
  }
  bagOpportunities.sort((a, b) => b.extraTotal - a.extraTotal || b.bestPrice - a.bestPrice);

  // 3. Điểm bão hòa thị trường (run.tradeGlut)
  const now = baseCtx.run.nam || 0;
  const glutAlerts = [];
  for (const [slotId, groups] of Object.entries(baseCtx.run.tradeGlut || {})) {
    if (!groups || typeof groups !== 'object') continue;
    let placeName = slotId;
    try {
      placeName = (typeof world.hasSlot === 'function' && !world.hasSlot(slotId))
        ? (world.diaDanh?.(slotId)?.ten || slotId)
        : (world.info?.(slotId)?.ten || slotId);
    } catch {
      placeName = slotId;
    }
    for (const [groupKey, rec] of Object.entries(groups)) {
      const raw = Number(rec?.value) || 0;
      const yr = Number(rec?.year) || now;
      const decayed = raw * (GLUT_DECAY_BASE ** Math.max(0, now - yr));
      if (decayed >= 0.35) {
        glutAlerts.push({
          slot: slotId,
          placeName,
          groupKey,
          level: Number(decayed.toFixed(2)),
        });
      }
    }
  }
  glutAlerts.sort((a, b) => b.level - a.level);

  // 4. Tin tức biến động giá do thế cục ở các quốc gia
  const activeNews = [];
  const seenNews = new Set();
  if (tradePrice?.priceNews) {
    for (const h of hubs) {
      if (!h.nation) continue;
      try {
        const list = tradePrice.priceNews(baseCtx, h.nation) || [];
        for (const ev of list) {
          const key = `${h.nation}|${ev.id || ev.text}`;
          if (seenNews.has(key)) continue;
          seenNews.add(key);
          activeNews.push({
            nation: h.nationName,
            slot: ev.slot || h.slot,
            unlocked: isSlotUnlocked(tt, baseCtx, ev.slot || h.slot),
            text: ev.text || '',
          });
        }
      } catch {}
    }
  }

  const result = {
    cities,
    routes: routes.slice(0, 30),
    bagOpportunities: bagOpportunities.slice(0, 30),
    glutAlerts: glutAlerts.slice(0, 20),
    activeNews: activeNews.slice(0, 20),
    currentCity,
  };
  if (memoKey) {
    lastMarketMemo = { key: memoKey, world, value: result };
  }
  return result;
}

/**
 * Tra cứu nhanh giá bán tối ưu của đúng 1 vật phẩm (dùng cho itemTooltip — chạy < 0.2ms).
 */
export function inspectSingleItemPrice(tt, itemId) {
  const world = tt?.game?.env?.world;
  const content = tt?.content;
  const baseCtx = tt?.game?.readCtx?.();
  if (!world || !content || !baseCtx?.run || !itemId) return null;

  const item = content.items?.get?.(itemId);
  if (!item || !item.gia || item.pham_cap === 8) return null;
  const tradeKinds = new Set(['dac_san', 'linh_duoc', 'yeu_tai', 'nguyen_lieu', 'dan_duoc', 'phu_luc']);
  if (!tradeKinds.has(item.loai)) return null;

  const phongTho = tt.core?.['world/phong_tho'];
  const cities = collectTradingCities(tt, baseCtx, world, content);
  if (!cities.length) return null;

  const hubByNation = new Map();
  for (const c of cities) {
    const prev = hubByNation.get(c.nation);
    if (!prev || (c.kind === 'kinh_do' && prev.kind !== 'kinh_do') || (c.kind === 'thanh' && prev.kind === 'tran')) {
      hubByNation.set(c.nation, c);
    }
  }

  const curSlot = baseCtx.run.viTri || baseCtx.noi || '';
  const sellAt = (slot) => (phongTho?.giaBan
    ? safeCall(() => phongTho.giaBan({ ...baseCtx, noi: slot }, itemId), Math.round(item.gia * 0.5))
    : Math.round(item.gia * 0.5));

  const localSell = curSlot ? Math.round(sellAt(curSlot)) : 0;
  let bestCity = null;
  let bestPrice = 0;
  let bestOpenCity = null;
  let bestOpenPrice = 0;
  for (const h of hubByNation.values()) {
    const sp = sellAt(h.slot);
    if (sp > bestPrice) {
      bestPrice = sp;
      bestCity = h;
    }
    if (h.reachable && sp > bestOpenPrice) {
      bestOpenPrice = sp;
      bestOpenCity = h;
    }
  }
  if (!bestCity || bestPrice <= 0) return null;
  const extra = Math.round(bestPrice - localSell);
  if (item.loai !== 'dac_san' && extra < 15) return null;

  return {
    bestCityName: bestCity.name,
    bestCitySlot: bestCity.slot,
    bestCityUnlocked: bestCity.unlocked,
    bestCitySeaBlock: bestCity.seaBlock,
    bestCityReachable: bestCity.reachable,
    bestPrice: Math.round(bestPrice),
    openCityName: bestOpenCity && bestOpenCity.slot !== bestCity.slot ? bestOpenCity.name : '',
    openPrice: bestOpenCity && bestOpenCity.slot !== bestCity.slot ? Math.round(bestOpenPrice) : 0,
    localSell,
    extra,
  };
}

/**
 * Tóm tắt nhanh cơ hội mua/bán & tồn kho các tiệm ngay tại thành thị người chơi đang bước vào (dùng cho placeInfo).
 */
export function inspectCurrentPlaceMarket(tt) {
  const data = analyzeMarkets(tt);
  if (!data.currentCity) return null;
  const curSlot = data.currentCity.slot;
  const curNation = data.currentCity.nation;

  const buyHere = data.routes.filter((r) => r.fromSlot === curSlot || (curNation && tt.game?.env?.world?.info?.(r.fromSlot)?.quocGia === curNation)).slice(0, 2);
  const sellHereBag = data.bagOpportunities.filter((b) => b.bestCitySlot === curSlot || b.openCitySlot === curSlot).slice(0, 2);
  const localGluts = data.glutAlerts.filter((g) => g.slot === curSlot);
  const localShops = inspectCityShops(tt, curSlot);

  return {
    city: data.currentCity,
    buyHere,
    sellHereBag,
    localGluts,
    localShops,
    topGlobalRoute: data.routes.find((r) => r.fromReachable && r.toReachable) || data.routes[0] || null,
  };
}
