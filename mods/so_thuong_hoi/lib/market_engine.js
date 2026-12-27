// Mô-đun sâu phân tích giá vùng toàn bản đồ (572 điểm: Nhân tộc + Yêu tộc), tuyến buôn mua đáy bán trần & soi tiệm (100% chỉ đọc)

export const MOD_ID = 'so_thuong_hoi';
const CORE_TRADE_KINDS = new Set(['kinh_do', 'thanh', 'tran', 'phuong_thi']);
const EXTRA_TRADE_KINDS = new Set(['thon']);
const TRIBE_TRADE_KINDS = new Set(['sao_huyet']);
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

export const ITEM_KIND_LABELS = {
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
let lastFastMemo = { key: '', world: null, value: null };
let lastFullMemo = { key: '', world: null, value: null };
let lastRouteCache = { key: '', world: null, value: null };
let lastShelfCache = { key: '', world: null, map: null };
let lastItemSellCache = { key: '', world: null, map: new Map() };
let lastSingleItemMemo = { key: '', world: null, map: new Map() };
let lastCitiesCache = { key: '', world: null, list: null, bySlot: null };
let lastNewsCache = { key: '', world: null, list: null };
let activeRouteScan = null;

function deferAfterPaint(fn) {
  let cancelled = false;
  let raf1 = 0;
  let raf2 = 0;
  let timer = null;
  if (typeof requestAnimationFrame === 'function') {
    raf1 = requestAnimationFrame(() => {
      if (cancelled) return;
      raf2 = requestAnimationFrame(() => {
        if (cancelled) return;
        timer = setTimeout(() => {
          timer = null;
          if (!cancelled) fn();
        }, 0);
      });
    });
  } else {
    timer = setTimeout(() => {
      timer = null;
      if (!cancelled) fn();
    }, 0);
  }
  return () => {
    cancelled = true;
    if (raf1 && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf1);
    if (raf2 && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf2);
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
}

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
 * lọc ~30 tiệm thật (kể cả chợ yêu tộc), lập bảng hàng cố định, danh sách đặc sản và bảng hệ số quốc gia.
 */
function getContentIndex(content) {
  if (!content || typeof content !== 'object') {
    return {
      shopEncs: [],
      fixedOffersByEnc: new Map(),
      encIdsByFixedItem: new Map(),
      tradeSpecialties: [],
      nationSellMax: {},
      discountBuyNations: {},
    };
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

  const allItems = getAllItems(content);
  const tradeSpecialties = allItems.filter(
    (it) => it && it.loai === 'dac_san' && it.id && it.ten && (it.xuat_xu || encIdsByFixedItem.has(it.id)),
  );

  // Tự đọc bảng hệ số mua/bán từng quốc gia từ content.quocGia để tỉa nhánh quét chính xác 100%
  const nationSellMax = {};
  const discountBuyNations = {};
  const quocList = content.quocGia
    ? (typeof content.quocGia.values === 'function' ? [...content.quocGia.values()] : Object.values(content.quocGia))
    : [];
  for (const q of quocList) {
    if (!q || typeof q !== 'object') continue;
    const code = String(q.id || '').replace(/^quoc\./, '');
    if (!code) continue;
    for (const [k, v] of Object.entries(q.gia_ban || {})) {
      const num = Number(v) || 1;
      if (num > (nationSellMax[k]?.mult ?? 1)) {
        nationSellMax[k] = { mult: num, nations: [code] };
      } else if (num === nationSellMax[k]?.mult && num > 1) {
        nationSellMax[k].nations.push(code);
      }
    }
    for (const [k, v] of Object.entries(q.gia_mua || {})) {
      const num = Number(v) || 1;
      if (num < 0.95) {
        (discountBuyNations[k] ??= new Set()).add(code);
      }
    }
  }

  const idx = { shopEncs, fixedOffersByEnc, encIdsByFixedItem, tradeSpecialties, nationSellMax, discountBuyNations };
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
 * Dựng chỉ mục tĩnh toàn bộ điểm giao thương (550 thành/trấn/thôn/phường thị + 22 sào huyệt yêu tộc)
 * và bảng quầy cố định theo vật phẩm đúng 1 lần cho mỗi world.
 */
function getWorldIndex(tt, baseCtx, world, content) {
  if (!world || typeof world !== 'object') {
    return { staticCities: [], shopsBySlot: new Map(), fixedSellersByItem: new Map() };
  }
  const cIdx = getContentIndex(content);
  const cached = worldIndexCache.get(world);
  if (cached && cached.contentRef === content) return cached;

  const staticCities = [];
  const shopsBySlot = new Map();
  const fixedSellersByItem = new Map();
  const slots = Array.isArray(world.slots) ? world.slots : [];
  const seen = new Set();

  for (const s of slots) {
    const slotId = typeof s === 'string' ? s : s?.id;
    if (!slotId || seen.has(slotId)) continue;
    if (typeof world.hasSlot === 'function' && !world.hasSlot(slotId)) continue;
    let info = null;
    try { info = world.info?.(slotId); } catch { continue; }
    const loai = info?.diaDanh?.loai;
    if (!loai || (!CORE_TRADE_KINDS.has(loai) && !EXTRA_TRADE_KINDS.has(loai) && !TRIBE_TRADE_KINDS.has(loai))) continue;

    const matchedShops = matchShopEncsForSlot(tt, baseCtx, world, slotId, loai, cIdx.shopEncs);
    if ((EXTRA_TRADE_KINDS.has(loai) || TRIBE_TRADE_KINDS.has(loai)) && !matchedShops.length) continue;

    seen.add(slotId);
    shopsBySlot.set(slotId, matchedShops);
    const isTribe = TRIBE_TRADE_KINDS.has(loai);
    const natKey = info.quocGia || '';
    const natDef = natKey ? content.quocGia?.get?.(`quoc.${natKey}`) : null;
    const cityIdx = staticCities.length;
    staticCities.push({
      slot: slotId,
      name: info.ten || info.diaDanh?.ten || slotId,
      kind: loai,
      isTribe,
      nation: natKey,
      nationName: isTribe ? 'Yêu tộc' : (natDef?.ten || NATION_NAMES[natKey] || natKey || 'Tự do'),
      land: typeof world.tho === 'function' ? world.tho(slotId) : 'tay',
      taxRate: Number(natDef?.phi_phuong_thi) || 0,
    });

    for (const enc of matchedShops) {
      for (const fx of cIdx.fixedOffersByEnc.get(enc.id) || []) {
        let arr = fixedSellersByItem.get(fx.itemId);
        if (!arr) {
          arr = [];
          fixedSellersByItem.set(fx.itemId, arr);
        }
        arr.push({ cityIdx, slot: slotId, enc, factor: fx.priceFactor, choice: fx.choice, fixed: true });
      }
    }
  }

  const wIdx = { contentRef: content, staticCities, shopsBySlot, fixedSellersByItem };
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
  const run = baseCtx?.run;
  const curSlot = run?.viTri || baseCtx?.noi || '';
  const curLand = typeof world?.tho === 'function' && curSlot ? world.tho(curSlot) : '';
  const curRealm = run?.nhanVat?.canhGioi ?? 0;
  const citiesKey = run
    ? `${curLand}|${curRealm >= 2 ? 1 : 0}|${run.vungDaMo?.length ?? 0}|${run.daKhamPha?.length ?? 0}`
    : '';

  if (citiesKey && lastCitiesCache.key === citiesKey && lastCitiesCache.world === world && lastCitiesCache.list) {
    const curHit = curSlot ? lastCitiesCache.bySlot?.get(curSlot) : null;
    if (!curHit || curHit.unlocked) return lastCitiesCache.list;
  }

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

  const list = wIdx.staticCities.map((c) => {
    const unlocked = isSlotUnlocked(tt, baseCtx, c.slot);
    const seaBlock = seaFor(c);
    return {
      ...c,
      unlocked,
      seaBlock,
      reachable: unlocked && !seaBlock,
    };
  });
  if (citiesKey) {
    const bySlot = new Map();
    for (const c of list) bySlot.set(c.slot, c);
    lastCitiesCache = { key: citiesKey, world, list, bySlot };
  }
  return list;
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
 * Soi chi tiết toàn bộ cửa hàng và lượng tồn kho thực tế ngay lúc này tại 1 thành/trấn/sào huyệt (100% chỉ đọc).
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
  const includeTribes = !!opts.includeTribes;
  const cities = collectTradingCities(tt, baseCtx, world, content);
  const hits = [];

  for (const city of cities) {
    if (!includeTribes && city.isTribe) continue;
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
            isTribe: city.isTribe,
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

function buildYearKey(run) {
  if (!run) return '';
  return `${run.seed ?? 0}|${Math.floor(Number(run.nam) || 1000)}`;
}

function buildItemSellKey(run) {
  if (!run) return '';
  return [
    run.seed ?? 0,
    Math.floor(Number(run.nam) || 1000),
    (run.nhanVat?.canhGioi ?? 0) >= 2 ? 1 : 0,
    run.vungDaMo?.length ?? 0,
    run.daKhamPha?.length ?? 0,
  ].join('|');
}

/**
 * Khóa cache riêng cho tuyến buôn toàn bản đồ:
 * KHÔNG phụ thuộc viTri hay tuiDo -> di chuyển hay nhặt đồ KHÔNG bao giờ làm mất cache 572 điểm!
 */
export function buildRouteMemoKey(run) {
  if (!run) return '';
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
    Math.floor(Number(run.nam) || 1000),
    (run.nhanVat?.canhGioi ?? 0) >= 2 ? 1 : 0,
    run.vungDaMo?.length ?? 0,
    run.daKhamPha?.length ?? 0,
    Math.round(boughtSig),
    glutCount,
    tdcs.shopStockMult ?? 1,
    tdcs.shopStockStack ? 1 : 0,
  ].join('|');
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
  return `${buildRouteMemoKey(run)}|${run.viTri || ''}|${bagKeys}|${bagQty}`;
}

function buildRouteObject({
  tt,
  baseCtx,
  world,
  item,
  buyCity,
  buyPrice,
  buyListing,
  sellCity,
  sellPrice,
  altOpenCity,
  altOpenSellPrice,
}) {
  const profitPerUnit = Math.round(sellPrice - buyPrice);
  if (profitPerUnit <= 0) return null;
  const marginPct = Math.round((profitPerUnit / Math.max(1, buyPrice)) * 100);
  const dist = Math.max(1, Math.round(safeCall(() => world.distance(buyCity.slot, sellCity.slot), 100)));
  const profitPer100Dist = Number(((profitPerUnit / dist) * 100).toFixed(1));
  const seaBetween = buyCity.land !== sellCity.land ? getSeaBlockReason(tt, baseCtx, buyCity.slot, sellCity.slot) : '';
  const hasAlt = Boolean(altOpenCity && altOpenCity.slot !== sellCity.slot && altOpenSellPrice > buyPrice);

  return {
    itemId: item.id,
    itemName: item.ten || item.id,
    kind: item.loai || 'khac',
    kindLabel: ITEM_KIND_LABELS[item.loai] || 'Vật phẩm',
    fromSlot: buyCity.slot,
    fromName: buyCity.name,
    fromLand: buyCity.land,
    fromTribe: !!buyCity.isTribe,
    fromUnlocked: buyCity.unlocked,
    fromSeaBlock: buyCity.seaBlock,
    fromReachable: buyCity.reachable,
    buyShopName: buyListing?.shopName || '',
    buyStockLeft: buyListing ? buyListing.stockLeft : null,
    buyBaseStock: buyListing ? buyListing.baseStock : null,
    buyRestockYears: buyListing ? buyListing.restockYears : 0,
    toSlot: sellCity.slot,
    toName: sellCity.name,
    toLand: sellCity.land,
    toTribe: !!sellCity.isTribe,
    toUnlocked: sellCity.unlocked,
    toSeaBlock: sellCity.seaBlock || seaBetween,
    toReachable: sellCity.reachable && !seaBetween,
    altOpenToSlot: hasAlt ? altOpenCity.slot : '',
    altOpenToName: hasAlt ? altOpenCity.name : '',
    altOpenSellPrice: hasAlt ? Math.round(altOpenSellPrice) : 0,
    buyPrice: Math.round(buyPrice),
    sellPrice: Math.round(sellPrice),
    profitPerUnit,
    marginPct,
    dist,
    profitPer100Dist,
    crossSea: buyCity.land !== sellCity.land,
    involvesTribe: Boolean(buyCity.isTribe || sellCity.isTribe),
  };
}

function pickBestSellerWithStock(candidates, baseCtx, rules, phongTho, item) {
  if (!candidates.length) return null;
  // Sắp xếp theo giá mua tăng dần rồi kiểm tra tồn kho trên top 3 rẻ nhất (ưu tiên tiệm còn hàng trong biên 4%)
  candidates.sort((a, b) => a.buyPrice - b.buyPrice);
  const cheapestPrice = candidates[0].buyPrice;
  let fallback = null;
  const limit = Math.min(candidates.length, 4);

  for (let i = 0; i < limit; i++) {
    const c = candidates[i];
    if (fallback && c.buyPrice > cheapestPrice * 1.04) break;
    const ctxAtSlot = { ...baseCtx, noi: c.city.slot };
    const st = evaluateOfferStock(
      ctxAtSlot,
      rules,
      phongTho,
      c.enc,
      c.city.slot,
      {
        itemId: item.id,
        priceFactor: c.factor,
        choice: { ...(c.choice || {}), __encId: c.enc.id, ...(c.ton !== undefined ? { ton: c.ton } : {}) },
      },
      item,
    );
    const rec = {
      city: c.city,
      buyPrice: st.buyPrice > 0 ? st.buyPrice : c.buyPrice,
      listing: {
        shopName: formatShopTitle(c.enc, c.city.name),
        stockLeft: st.left,
        baseStock: st.baseTon,
        restockYears: st.restockYears,
        buyPrice: st.buyPrice,
      },
    };
    if (st.left > 0) return rec;
    if (!fallback) fallback = rec;
  }
  return fallback;
}

function createFullScanContext(tt, baseCtx, world, content, wIdx, cIdx, cities, hubs) {
  const phongTho = tt.core?.['world/phong_tho'];
  const rules = tt.core?.['world/market_rules'];
  const market = tt.core?.['encounter/shop/market'];

  const humanCities = [];
  const tribeCities = [];
  const openHumanCities = [];
  const humanByNation = new Map();
  const cityIndexBySlot = new Map();

  for (let i = 0; i < cities.length; i++) {
    const c = cities[i];
    cityIndexBySlot.set(c.slot, i);
    if (c.isTribe) {
      tribeCities.push(c);
    } else {
      humanCities.push(c);
      if (c.reachable) openHumanCities.push(c);
      let arr = humanByNation.get(c.nation);
      if (!arr) {
        arr = [];
        humanByNation.set(c.nation, arr);
      }
      arr.push(c);
    }
  }

  const discountNations = new Set();
  for (const set of Object.values(cIdx.discountBuyNations || {})) {
    for (const n of set) discountNations.add(n);
  }
  // Kệ động chỉ quét tại 5 kinh đô + phường thị quốc gia có giảm giá (lưu cache cả năm!)
  const shelfScanCities = market?.shelfStock
    ? cities.filter(
        (c) =>
          !c.isTribe &&
          (c.kind === 'kinh_do' || (c.kind === 'phuong_thi' && discountNations.has(c.nation))),
      )
    : [];

  return {
    tt,
    baseCtx,
    world,
    content,
    wIdx,
    cIdx,
    cities,
    hubs,
    phongTho,
    rules,
    market,
    humanCities,
    tribeCities,
    openHumanCities,
    humanByNation,
    cityIndexBySlot,
    shelfScanCities,
    ctxScratch: { ...baseCtx, noi: '' },
    humanAll: [],
    humanOpen: [],
    anyAll: [],
    anyOpen: [],
  };
}

function collectShelfListingsForShop(sc, city, enc, outMap, seenShelfKey) {
  const cityIdx = sc.cityIndexBySlot.get(city.slot);
  if (cityIdx === undefined) return;
  let shelf = null;
  try { shelf = sc.market.shelfStock(sc.baseCtx, enc.id, city.slot); } catch { shelf = null; }
  if (!Array.isArray(shelf)) return;
  for (const s of shelf) {
    if (!s?.itemId) continue;
    const it = sc.content.items?.get?.(s.itemId);
    if (!it || !it.gia || it.pham_cap === 8) continue;
    const discSet = sc.cIdx.discountBuyNations[it.loai];
    const keep =
      it.loai === 'dac_san' ||
      it.loai === 'yeu_tai' ||
      (discSet && discSet.has(city.nation)) ||
      (s.priceFactor !== undefined && s.priceFactor < 0.9);
    if (!keep) continue;
    const dk = `${s.itemId}|${city.slot}|${enc.id}`;
    if (seenShelfKey.has(dk)) continue;
    seenShelfKey.add(dk);
    let arr = outMap.get(s.itemId);
    if (!arr) {
      arr = [];
      outMap.set(s.itemId, arr);
    }
    arr.push({
      cityIdx,
      slot: city.slot,
      enc,
      factor: s.priceFactor ?? 1,
      ton: s.ton,
      choice: null,
      fixed: false,
    });
  }
}

function collectShelfListingsForCity(sc, city, outMap, seenShelfKey) {
  const encs = sc.wIdx.shopsBySlot.get(city.slot) || [];
  for (const enc of encs) {
    collectShelfListingsForShop(sc, city, enc, outMap, seenShelfKey);
  }
}

function mergeSellersWithShelfCache(sc, shelfMap) {
  const sellersByItem = new Map();
  for (const [itemId, arr] of sc.wIdx.fixedSellersByItem.entries()) {
    sellersByItem.set(itemId, arr.slice());
  }
  if (shelfMap) {
    for (const [itemId, arr] of shelfMap.entries()) {
      let dest = sellersByItem.get(itemId);
      if (!dest) {
        dest = [];
        sellersByItem.set(itemId, dest);
      }
      for (const entry of arr) dest.push(entry);
    }
  }
  const hubByNation = new Map(sc.hubs.map((h) => [h.nation, h]));
  for (const sp of sc.cIdx.tradeSpecialties) {
    if (sellersByItem.has(sp.id)) continue;
    const h = (sp.xuat_xu && hubByNation.get(sp.xuat_xu)) || sc.hubs[0];
    if (!h) continue;
    const encs = sc.wIdx.shopsBySlot.get(h.slot) || [];
    sellersByItem.set(sp.id, [
      { cityIdx: sc.cityIndexBySlot.get(h.slot) ?? 0, slot: h.slot, enc: encs[0] || { id: 'shop', ten: '' }, factor: 1, choice: null, fixed: false },
    ]);
  }
  return sellersByItem;
}

function scanOneItemForRoutes(sc, itemId, rawSellers) {
  const item = sc.content.items?.get?.(itemId);
  if (!item || !item.gia || item.pham_cap === 8) return;

  const { cities, phongTho, rules, ctxScratch } = sc;
  const buyAt = (slot, factor, baseGia) => {
    ctxScratch.noi = slot;
    const raw = phongTho?.giaMua ? safeCall(() => phongTho.giaMua(ctxScratch, itemId), baseGia) : baseGia;
    return Math.round(raw * (factor ?? 1));
  };
  const sellAt = (slot, baseGia) => {
    ctxScratch.noi = slot;
    return phongTho?.giaBan ? safeCall(() => phongTho.giaBan(ctxScratch, itemId), Math.round(baseGia * 0.5)) : Math.round(baseGia * 0.5);
  };

  const candBuyHumanAll = [];
  const candBuyHumanOpen = [];
  const candBuyAnyAll = [];
  const candBuyAnyOpen = [];

  let minBuyHumanAll = Infinity;
  let minBuyHumanOpen = Infinity;
  let minBuyAnyAll = Infinity;
  let minBuyAnyOpen = Infinity;

  for (const s of rawSellers) {
    const city = cities[s.cityIdx];
    if (!city) continue;
    const bp = buyAt(city.slot, s.factor, item.gia);
    if (bp <= 0) continue;

    if (bp <= minBuyAnyAll * 1.05) {
      if (bp < minBuyAnyAll) minBuyAnyAll = bp;
      candBuyAnyAll.push({ city, enc: s.enc, factor: s.factor, choice: s.choice, ton: s.ton, buyPrice: bp });
    }
    if (city.reachable && bp <= minBuyAnyOpen * 1.05) {
      if (bp < minBuyAnyOpen) minBuyAnyOpen = bp;
      candBuyAnyOpen.push({ city, enc: s.enc, factor: s.factor, choice: s.choice, ton: s.ton, buyPrice: bp });
    }
    if (!city.isTribe) {
      if (bp <= minBuyHumanAll * 1.05) {
        if (bp < minBuyHumanAll) minBuyHumanAll = bp;
        candBuyHumanAll.push({ city, enc: s.enc, factor: s.factor, choice: s.choice, ton: s.ton, buyPrice: bp });
      }
      if (city.reachable && bp <= minBuyHumanOpen * 1.05) {
        if (bp < minBuyHumanOpen) minBuyHumanOpen = bp;
        candBuyHumanOpen.push({ city, enc: s.enc, factor: s.factor, choice: s.choice, ton: s.ton, buyPrice: bp });
      }
    }
  }

  if (!Number.isFinite(minBuyAnyAll)) return;

  let maxSellTribeAll = 0;
  let bestSellTribeAll = null;
  let maxSellTribeOpen = 0;
  let bestSellTribeOpen = null;
  for (const sl of sc.tribeCities) {
    const sp = sellAt(sl.slot, item.gia);
    if (sp > maxSellTribeAll || (sp === maxSellTribeAll && sl.reachable && !bestSellTribeAll?.reachable)) {
      maxSellTribeAll = sp;
      bestSellTribeAll = sl;
    }
    if (sl.reachable && sp > maxSellTribeOpen) {
      maxSellTribeOpen = sp;
      bestSellTribeOpen = sl;
    }
  }

  const natSpec = sc.cIdx.nationSellMax[item.loai];
  const maxHumanFactor = item.loai === 'dac_san' ? 4.8 : (0.50 * (natSpec?.mult ?? 1) * 1.22 * 1.16);
  const humanCeiling = item.gia * maxHumanFactor;

  let maxSellHumanAll = 0;
  let bestSellHumanAll = null;
  let maxSellHumanOpen = 0;
  let bestSellHumanOpen = null;

  if (humanCeiling > Math.min(minBuyAnyAll, minBuyHumanAll)) {
    const hasStrictBonusNation = Boolean(natSpec && natSpec.mult > 1.05 && sc.humanByNation.size > 1);
    const scanPool = hasStrictBonusNation
      ? [...new Set([...natSpec.nations.flatMap((n) => sc.humanByNation.get(n) || []), ...sc.openHumanCities])]
      : sc.humanCities;

    for (const sl of scanPool) {
      const sp = sellAt(sl.slot, item.gia);
      if (sp > maxSellHumanAll || (sp === maxSellHumanAll && sl.reachable && !bestSellHumanAll?.reachable)) {
        maxSellHumanAll = sp;
        bestSellHumanAll = sl;
      }
      if (sl.reachable && sp > maxSellHumanOpen) {
        maxSellHumanOpen = sp;
        bestSellHumanOpen = sl;
      }
    }
  }

  if (bestSellHumanAll && maxSellHumanAll > minBuyHumanAll && candBuyHumanAll.length) {
    const buyPick = pickBestSellerWithStock(candBuyHumanAll, sc.baseCtx, rules, phongTho, item);
    if (buyPick && buyPick.city.slot !== bestSellHumanAll.slot && maxSellHumanAll > buyPick.buyPrice) {
      const r = buildRouteObject({
        tt: sc.tt,
        baseCtx: sc.baseCtx,
        world: sc.world,
        item,
        buyCity: buyPick.city,
        buyPrice: buyPick.buyPrice,
        buyListing: buyPick.listing,
        sellCity: bestSellHumanAll,
        sellPrice: maxSellHumanAll,
        altOpenCity: bestSellHumanOpen,
        altOpenSellPrice: maxSellHumanOpen,
      });
      if (r) sc.humanAll.push(r);
    }
  }

  if (bestSellHumanOpen && maxSellHumanOpen > minBuyHumanOpen && candBuyHumanOpen.length) {
    const buyPick = pickBestSellerWithStock(candBuyHumanOpen, sc.baseCtx, rules, phongTho, item);
    if (buyPick && buyPick.city.slot !== bestSellHumanOpen.slot && maxSellHumanOpen > buyPick.buyPrice) {
      const r = buildRouteObject({
        tt: sc.tt,
        baseCtx: sc.baseCtx,
        world: sc.world,
        item,
        buyCity: buyPick.city,
        buyPrice: buyPick.buyPrice,
        buyListing: buyPick.listing,
        sellCity: bestSellHumanOpen,
        sellPrice: maxSellHumanOpen,
        altOpenCity: null,
        altOpenSellPrice: 0,
      });
      if (r) sc.humanOpen.push(r);
    }
  }

  const bestSellAnyAll = maxSellTribeAll > maxSellHumanAll ? bestSellTribeAll : bestSellHumanAll;
  const maxSellAnyAll = Math.max(maxSellTribeAll, maxSellHumanAll);
  const bestSellAnyOpen = maxSellTribeOpen > maxSellHumanOpen ? bestSellTribeOpen : bestSellHumanOpen;
  const maxSellAnyOpen = Math.max(maxSellTribeOpen, maxSellHumanOpen);

  if (bestSellAnyAll && maxSellAnyAll > minBuyAnyAll && candBuyAnyAll.length) {
    const buyPick = pickBestSellerWithStock(candBuyAnyAll, sc.baseCtx, rules, phongTho, item);
    if (buyPick && buyPick.city.slot !== bestSellAnyAll.slot && maxSellAnyAll > buyPick.buyPrice) {
      const r = buildRouteObject({
        tt: sc.tt,
        baseCtx: sc.baseCtx,
        world: sc.world,
        item,
        buyCity: buyPick.city,
        buyPrice: buyPick.buyPrice,
        buyListing: buyPick.listing,
        sellCity: bestSellAnyAll,
        sellPrice: maxSellAnyAll,
        altOpenCity: bestSellAnyOpen,
        altOpenSellPrice: maxSellAnyOpen,
      });
      if (r) sc.anyAll.push(r);
    }
  }

  if (bestSellAnyOpen && maxSellAnyOpen > minBuyAnyOpen && candBuyAnyOpen.length) {
    const buyPick = pickBestSellerWithStock(candBuyAnyOpen, sc.baseCtx, rules, phongTho, item);
    if (buyPick && buyPick.city.slot !== bestSellAnyOpen.slot && maxSellAnyOpen > buyPick.buyPrice) {
      const r = buildRouteObject({
        tt: sc.tt,
        baseCtx: sc.baseCtx,
        world: sc.world,
        item,
        buyCity: buyPick.city,
        buyPrice: buyPick.buyPrice,
        buyListing: buyPick.listing,
        sellCity: bestSellAnyOpen,
        sellPrice: maxSellAnyOpen,
        altOpenCity: null,
        altOpenSellPrice: 0,
      });
      if (r) sc.anyOpen.push(r);
    }
  }
}

function finalizeFullScanResult(sc, scannedItems) {
  const byProfit = (a, b) => b.profitPerUnit - a.profitPerUnit || b.marginPct - a.marginPct;
  sc.humanAll.sort(byProfit);
  sc.humanOpen.sort(byProfit);
  sc.anyAll.sort(byProfit);
  sc.anyOpen.sort(byProfit);
  return {
    routesByMode: {
      humanAll: sc.humanAll.slice(0, 80),
      humanOpen: sc.humanOpen.slice(0, 80),
      anyAll: sc.anyAll.slice(0, 80),
      anyOpen: sc.anyOpen.slice(0, 80),
    },
    scannedItems,
  };
}

/**
 * Quét đồng bộ toàn bản đồ (giữ tương thích cho TDD & gọi tức thời khi cache đã sẵn).
 */
function buildFullRoutesByMode(tt, baseCtx, world, content, wIdx, cIdx, cities, hubs) {
  const routeKey = buildRouteMemoKey(baseCtx.run);
  if (routeKey && lastRouteCache.key === routeKey && lastRouteCache.world === world && lastRouteCache.value) {
    return lastRouteCache.value;
  }

  const sc = createFullScanContext(tt, baseCtx, world, content, wIdx, cIdx, cities, hubs);
  const yearKey = buildYearKey(baseCtx.run);
  let shelfMap = (yearKey && lastShelfCache.key === yearKey && lastShelfCache.world === world) ? lastShelfCache.map : null;
  if (!shelfMap) {
    shelfMap = new Map();
    const seenShelfKey = new Set();
    for (const c of sc.shelfScanCities) {
      collectShelfListingsForCity(sc, c, shelfMap, seenShelfKey);
    }
    if (yearKey) lastShelfCache = { key: yearKey, world, map: shelfMap };
  }

  const sellersByItem = mergeSellersWithShelfCache(sc, shelfMap);
  for (const [itemId, rawSellers] of sellersByItem.entries()) {
    scanOneItemForRoutes(sc, itemId, rawSellers);
  }
  const out = finalizeFullScanResult(sc, sellersByItem.size);
  if (routeKey) lastRouteCache = { key: routeKey, world, value: out };
  return out;
}

/**
 * Kiểm tra tức thì (< 0.05ms) xem cache 572 điểm của năm hiện tại đã sẵn sàng chưa.
 */
export function getCachedFullRoutes(tt) {
  const world = tt?.game?.env?.world;
  const run = tt?.state?.()?.run;
  if (!world || !run) return null;
  const routeKey = buildRouteMemoKey(run);
  if (routeKey && lastRouteCache.key === routeKey && lastRouteCache.world === world && lastRouteCache.value) {
    return lastRouteCache.value;
  }
  return null;
}

/**
 * Kiểm tra tức thì (< 0.05ms) xem cache tuyến đặc sản nhanh (từ Dock) đã sẵn sàng chưa.
 */
export function getCachedFastRoutes(tt) {
  const world = tt?.game?.env?.world;
  const run = tt?.state?.()?.run;
  if (!world || !run) return null;
  const key = `${buildRouteMemoKey(run)}|nobag`;
  if (key && lastFastMemo.key === key && lastFastMemo.world === world && lastFastMemo.value) {
    return lastFastMemo.value.routesByMode;
  }
  return null;
}

function collectGlutAndNews(tt, baseCtx, world, hubs) {
  const tradePrice = tt.core?.['world/trade_price'];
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
        glutAlerts.push({ slot: slotId, placeName, groupKey, level: Number(decayed.toFixed(2)) });
      }
    }
  }
  glutAlerts.sort((a, b) => b.level - a.level);

  const newsKey = `${buildYearKey(baseCtx.run)}|${baseCtx.run.vungDaMo?.length ?? 0}|${baseCtx.run.daKhamPha?.length ?? 0}`;
  let activeNews;
  if (newsKey && lastNewsCache.key === newsKey && lastNewsCache.world === world && lastNewsCache.list) {
    activeNews = lastNewsCache.list;
  } else {
    activeNews = [];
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
    if (newsKey) lastNewsCache = { key: newsKey, world, list: activeNews };
  }
  return { glutAlerts: glutAlerts.slice(0, 20), activeNews: activeNews.slice(0, 20) };
}

function pickNationHubs(humanCities) {
  const hubByNation = new Map();
  const rankKind = { kinh_do: 3, thanh: 2, tran: 1, phuong_thi: 1, thon: 0 };
  for (const c of humanCities) {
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
  return [...hubByNation.values()];
}

/**
 * Lấy khung dữ liệu siêu nhẹ (< 1ms) cho bảng Sổ Thương Hội mà KHÔNG chạy bất kỳ vòng quét tuyến hay túi nào.
 * Nhờ đó mở bảng, di chuyển, nhặt đồ đều mở khung tức thì < 25ms!
 */
export function getMarketShell(tt) {
  const empty = {
    cities: [],
    routes: [],
    routesByMode: { humanAll: [], humanOpen: [], anyAll: [], anyOpen: [] },
    bagOpportunities: [],
    glutAlerts: [],
    activeNews: [],
    currentCity: null,
    stats: { totalCities: 0, humanCities: 0, tribeCities: 0, scannedItems: 0 },
  };
  const world = tt?.game?.env?.world;
  const content = tt?.content;
  const baseCtx = tt?.game?.readCtx?.();
  if (!world || !content || !baseCtx?.run) return empty;

  const cities = collectTradingCities(tt, baseCtx, world, content);
  if (!cities.length) return empty;
  const humanCities = cities.filter((c) => !c.isTribe);
  const tribeCities = cities.filter((c) => c.isTribe);
  const hubs = pickNationHubs(humanCities);
  const currentSlot = baseCtx.run.viTri || baseCtx.noi || '';
  const currentCity = cities.find((c) => c.slot === currentSlot) || null;
  const { glutAlerts, activeNews } = collectGlutAndNews(tt, baseCtx, world, hubs);

  return {
    ...empty,
    cities,
    glutAlerts,
    activeNews,
    currentCity,
    stats: {
      totalCities: cities.length,
      humanCities: humanCities.length,
      tribeCities: tribeCities.length,
      scannedItems: 0,
    },
  };
}

/**
 * Quét toàn bộ 572 điểm theo lát cắt 6ms/lượt, tự động trì hoãn sau khi bảng đã vẽ xong khung hình đầu tiên,
 * và lưu tiến độ giữa chừng để đóng-mở lại không bao giờ phải quét lại từ 0%!
 */
export function startFullRouteScan(tt, onProgress, onDone) {
  const cached = getCachedFullRoutes(tt);
  if (cached) {
    try { onDone(cached); } catch {}
    return () => {};
  }

  const world = tt?.game?.env?.world;
  const content = tt?.content;
  const baseCtx = tt?.game?.readCtx?.();
  if (!world || !content || !baseCtx?.run) return () => {};

  const routeKey = buildRouteMemoKey(baseCtx.run);
  const yearKey = buildYearKey(baseCtx.run);

  let cancelled = false;
  let timer = null;
  let cancelDefer = null;
  let lastPctSent = -1;

  const emitProgress = (pct) => {
    const p = Math.max(0, Math.min(99, Math.round(pct)));
    if (p !== lastPctSent) {
      lastPctSent = p;
      try { onProgress?.(p); } catch {}
    }
  };

  let job = activeRouteScan && activeRouteScan.key === routeKey && activeRouteScan.world === world
    ? activeRouteScan
    : null;

  const ensureJob = () => {
    if (job) return job;
    const cIdx = getContentIndex(content);
    const wIdx = getWorldIndex(tt, baseCtx, world, content);
    const cities = collectTradingCities(tt, baseCtx, world, content);
    const humanCities = cities.filter((c) => !c.isTribe);
    const hubs = pickNationHubs(humanCities);
    const sc = createFullScanContext(tt, baseCtx, world, content, wIdx, cIdx, cities, hubs);

    const cachedShelf = (yearKey && lastShelfCache.key === yearKey && lastShelfCache.world === world)
      ? lastShelfCache.map
      : null;
    const shelfTasks = [];
    if (!cachedShelf) {
      for (const c of sc.shelfScanCities) {
        for (const enc of sc.wIdx.shopsBySlot.get(c.slot) || []) {
          shelfTasks.push({ city: c, enc });
        }
      }
    }
    job = {
      key: routeKey,
      yearKey,
      world,
      sc,
      shelfMap: cachedShelf || new Map(),
      buildShelfList: !cachedShelf,
      shelfTasks,
      shelfIdx: 0,
      seenShelfKey: new Set(),
      itemEntries: null,
      itemIdx: 0,
    };
    activeRouteScan = job;
    return job;
  };

  const SLICE_MS = 6;
  const step = () => {
    timer = null;
    if (cancelled) return;
    const curJob = ensureJob();
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const elapsed = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;

    // Pha 1: quét kệ động từng tiệm một (mỗi lát <= 6ms, không bao giờ khựng 48ms như gom cả kinh đô!)
    if (curJob.buildShelfList && curJob.shelfIdx < curJob.shelfTasks.length) {
      while (curJob.shelfIdx < curJob.shelfTasks.length && elapsed() < SLICE_MS) {
        const task = curJob.shelfTasks[curJob.shelfIdx];
        collectShelfListingsForShop(curJob.sc, task.city, task.enc, curJob.shelfMap, curJob.seenShelfKey);
        curJob.shelfIdx += 1;
      }
      if (curJob.shelfIdx >= curJob.shelfTasks.length) {
        curJob.buildShelfList = false;
        if (curJob.yearKey) lastShelfCache = { key: curJob.yearKey, world: curJob.world, map: curJob.shelfMap };
      }
      emitProgress((curJob.shelfIdx / Math.max(1, curJob.shelfTasks.length)) * 24);
      timer = setTimeout(step, 0);
      return;
    }

    if (!curJob.itemEntries) {
      const sellersByItem = mergeSellersWithShelfCache(curJob.sc, curJob.shelfMap);
      curJob.itemEntries = [...sellersByItem.entries()];
    }

    // Pha 2: quét giá đáy/đỉnh từng món trong khung 6ms
    while (curJob.itemIdx < curJob.itemEntries.length && elapsed() < SLICE_MS) {
      const [itemId, rawSellers] = curJob.itemEntries[curJob.itemIdx];
      scanOneItemForRoutes(curJob.sc, itemId, rawSellers);
      curJob.itemIdx += 1;
    }

    if (curJob.itemIdx < curJob.itemEntries.length) {
      emitProgress(24 + (curJob.itemIdx / Math.max(1, curJob.itemEntries.length)) * 74);
      timer = setTimeout(step, 0);
      return;
    }

    const result = finalizeFullScanResult(curJob.sc, curJob.itemEntries.length);
    if (curJob.key) lastRouteCache = { key: curJob.key, world: curJob.world, value: result };
    if (activeRouteScan === curJob) activeRouteScan = null;
    try { onDone(result); } catch {}
  };

  // Trì hoãn tới sau 2 khung hình vẽ để mở bảng hiển thị tức thì không bao giờ bị chen ngang!
  cancelDefer = deferAfterPaint(() => {
    cancelDefer = null;
    if (!cancelled) step();
  });

  return () => {
    cancelled = true;
    try { cancelDefer?.(); } catch {}
    cancelDefer = null;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
}

function getOrComputeItemSellRecord(world, baseCtx, phongTho, humanCities, tribeCities, item) {
  const sellKey = buildItemSellKey(baseCtx.run);
  if (lastItemSellCache.key !== sellKey || lastItemSellCache.world !== world) {
    lastItemSellCache = { key: sellKey, world, map: new Map() };
  }
  const hit = lastItemSellCache.map.get(item.id);
  if (hit) return hit;

  const ctxScratch = { ...baseCtx, noi: '' };
  const sellAt = (slot) => {
    ctxScratch.noi = slot;
    return phongTho?.giaBan ? safeCall(() => phongTho.giaBan(ctxScratch, item.id), Math.round(item.gia * 0.5)) : Math.round(item.gia * 0.5);
  };

  let bestHuman = null;
  let bestHumanPrice = 0;
  let minHumanSell = Infinity;
  let openHuman = null;
  let openHumanPrice = 0;
  for (const c of humanCities) {
    const sp = sellAt(c.slot);
    if (sp > 0 && sp < minHumanSell) minHumanSell = sp;
    if (sp > bestHumanPrice || (sp === bestHumanPrice && c.reachable && !bestHuman?.reachable)) {
      bestHumanPrice = sp;
      bestHuman = c;
    }
    if (c.reachable && sp > openHumanPrice) {
      openHumanPrice = sp;
      openHuman = c;
    }
  }

  let bestTribe = null;
  let bestTribePrice = 0;
  let openTribe = null;
  let openTribePrice = 0;
  for (const c of tribeCities) {
    const sp = sellAt(c.slot);
    if (sp > bestTribePrice || (sp === bestTribePrice && c.reachable && !bestTribe?.reachable)) {
      bestTribePrice = sp;
      bestTribe = c;
    }
    if (c.reachable && sp > openTribePrice) {
      openTribePrice = sp;
      openTribe = c;
    }
  }

  const rec = {
    bestHuman,
    bestHumanPrice,
    minHumanSell,
    openHuman,
    openHumanPrice,
    bestTribe,
    bestTribePrice,
    openTribe,
    openTribePrice,
  };
  lastItemSellCache.map.set(item.id, rec);
  return rec;
}

/**
 * Quét giá bán đồ trong túi theo lát cắt 6ms dùng chung itemSellCache (nếu đã cache -> trả về ngay trong 0ms!).
 */
export function startBagScan(tt, onDone, onProgress = null) {
  const world = tt?.game?.env?.world;
  const content = tt?.content;
  const baseCtx = tt?.game?.readCtx?.();
  if (!world || !content || !baseCtx?.run) {
    try { onDone([]); } catch {}
    return () => {};
  }

  const phongTho = tt.core?.['world/phong_tho'];
  const cities = collectTradingCities(tt, baseCtx, world, content);
  const humanCities = cities.filter((c) => !c.isTribe);
  const tribeCities = cities.filter((c) => c.isTribe);
  const currentSlot = baseCtx.run.viTri || baseCtx.noi || '';
  const ctxScratch = { ...baseCtx, noi: currentSlot };
  const sellAtLocal = (item) => {
    if (!currentSlot) return 0;
    ctxScratch.noi = currentSlot;
    return phongTho?.giaBan ? safeCall(() => phongTho.giaBan(ctxScratch, item.id), Math.round(item.gia * 0.5)) : Math.round(item.gia * 0.5);
  };

  const bagEntries = [];
  for (const [id, qty] of Object.entries(baseCtx.run.nhanVat?.tuiDo || {})) {
    const count = Number(qty) || 0;
    if (count <= 0) continue;
    const item = content.items?.get?.(id);
    if (!item || !item.gia || item.pham_cap === 8) continue;
    bagEntries.push({ id, count, item });
  }

  const sellKey = buildItemSellKey(baseCtx.run);
  const allCached = lastItemSellCache.key === sellKey && lastItemSellCache.world === world
    && bagEntries.every((e) => lastItemSellCache.map.has(e.id));

  const bagOpportunities = [];
  const pushEntry = ({ id, count, item }) => {
    const rec = getOrComputeItemSellRecord(world, baseCtx, phongTho, humanCities, tribeCities, item);
    const localSell = sellAtLocal(item);
    const topPrice = Math.max(rec.bestHumanPrice, rec.bestTribePrice);
    if (!rec.bestHuman || topPrice <= 0) return;
    const extraTotal = Math.round((rec.bestHumanPrice - localSell) * count);
    const tribeExtraTotal = rec.bestTribe ? Math.round((rec.bestTribePrice - localSell) * count) : 0;
    if (item.loai === 'dac_san' || Math.max(extraTotal, tribeExtraTotal) >= 20 || topPrice >= 100) {
      bagOpportunities.push({
        itemId: id,
        itemName: item.ten || id,
        kind: item.loai,
        kindLabel: ITEM_KIND_LABELS[item.loai] || 'Vật phẩm',
        qty: count,
        localSell: Math.round(localSell),
        bestCitySlot: rec.bestHuman.slot,
        bestCityName: rec.bestHuman.name,
        bestCityUnlocked: rec.bestHuman.unlocked,
        bestCitySeaBlock: rec.bestHuman.seaBlock,
        bestCityReachable: rec.bestHuman.reachable,
        bestPrice: Math.round(rec.bestHumanPrice),
        extraPerUnit: Math.round(rec.bestHumanPrice - localSell),
        extraTotal,
        openCitySlot: rec.openHuman ? rec.openHuman.slot : '',
        openCityName: rec.openHuman ? rec.openHuman.name : '',
        openPrice: Math.round(rec.openHumanPrice),
        openExtraTotal: rec.openHuman ? Math.round((rec.openHumanPrice - localSell) * count) : 0,
        tribeCitySlot: rec.bestTribe && rec.bestTribePrice > rec.bestHumanPrice ? rec.bestTribe.slot : '',
        tribeCityName: rec.bestTribe && rec.bestTribePrice > rec.bestHumanPrice ? rec.bestTribe.name : '',
        tribeCityUnlocked: rec.bestTribe ? rec.bestTribe.unlocked : false,
        tribeCitySeaBlock: rec.bestTribe ? rec.bestTribe.seaBlock : '',
        tribeCityReachable: rec.bestTribe ? rec.bestTribe.reachable : false,
        tribePrice: rec.bestTribe && rec.bestTribePrice > rec.bestHumanPrice ? Math.round(rec.bestTribePrice) : 0,
        tribeExtraTotal: rec.bestTribe && rec.bestTribePrice > rec.bestHumanPrice ? tribeExtraTotal : 0,
        openTribeSlot: rec.openTribe && rec.openTribePrice > rec.openHumanPrice ? rec.openTribe.slot : '',
        openTribeName: rec.openTribe && rec.openTribePrice > rec.openHumanPrice ? rec.openTribe.name : '',
        openTribePrice: rec.openTribe && rec.openTribePrice > rec.openHumanPrice ? Math.round(rec.openTribePrice) : 0,
        openTribeExtraTotal: rec.openTribe && rec.openTribePrice > rec.openHumanPrice ? Math.round((rec.openTribePrice - localSell) * count) : 0,
      });
    }
  };

  const finish = () => {
    bagOpportunities.sort(
      (a, b) =>
        Math.max(b.extraTotal, b.tribeExtraTotal) - Math.max(a.extraTotal, a.tribeExtraTotal) ||
        Math.max(b.bestPrice, b.tribePrice) - Math.max(a.bestPrice, a.tribePrice),
    );
    try { onDone(bagOpportunities.slice(0, 40)); } catch {}
  };

  if (allCached || bagEntries.length <= 4) {
    for (const e of bagEntries) pushEntry(e);
    const t = setTimeout(finish, 0);
    return () => clearTimeout(t);
  }

  let cancelled = false;
  let timer = null;
  let cancelDefer = null;
  let idx = 0;
  let lastPct = -1;
  const step = () => {
    timer = null;
    if (cancelled) return;
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const elapsed = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
    while (idx < bagEntries.length && elapsed() < 6) {
      pushEntry(bagEntries[idx]);
      idx += 1;
    }
    if (idx < bagEntries.length) {
      const pct = Math.min(99, Math.round((idx / bagEntries.length) * 100));
      if (pct !== lastPct) {
        lastPct = pct;
        try { onProgress?.(pct); } catch {}
      }
      timer = setTimeout(step, 0);
      return;
    }
    finish();
  };
  cancelDefer = deferAfterPaint(() => {
    cancelDefer = null;
    if (!cancelled) step();
  });
  return () => {
    cancelled = true;
    try { cancelDefer?.(); } catch {}
    cancelDefer = null;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
}

/**
 * Giao diện công khai duy nhất (seam) để phân tích thị trường dựa trên bản sao chỉ đọc của ctx.
 * - fullScan = false (mặc định): siêu nhẹ (< 8ms) dùng cho Dock & placeInfo (không bao giờ gây giật game).
 * - fullScan = true: quét toàn bộ 572 điểm (Nhân tộc + Yêu tộc) & mọi nhóm hàng cố định + kệ trọng điểm cho bảng Sổ Thương Hội.
 */
export function analyzeMarkets(tt, opts = {}) {
  const fullScan = !!opts.fullScan;
  const skipBag = !!opts.skipBag;
  const empty = {
    cities: [],
    routes: [],
    routesByMode: { humanAll: [], humanOpen: [], anyAll: [], anyOpen: [] },
    bagOpportunities: [],
    glutAlerts: [],
    activeNews: [],
    currentCity: null,
    stats: { totalCities: 0, humanCities: 0, tribeCities: 0, scannedItems: 0 },
  };
  const world = tt?.game?.env?.world;
  const content = tt?.content;
  const baseCtx = tt?.game?.readCtx?.();
  if (!world || !content || !baseCtx?.run) return empty;

  const memoKey = skipBag ? `${buildRouteMemoKey(baseCtx.run)}|nobag` : buildMarketMemoKey(baseCtx.run);
  const currentSlot = baseCtx.run.viTri || baseCtx.noi || '';
  if (fullScan && memoKey && lastFullMemo.key === memoKey && lastFullMemo.world === world && lastFullMemo.value) {
    const v = lastFullMemo.value;
    return v.currentCity?.slot === currentSlot ? v : { ...v, currentCity: v.cities.find((c) => c.slot === currentSlot) || null };
  }
  if (!fullScan && memoKey && lastFastMemo.key === memoKey && lastFastMemo.world === world && lastFastMemo.value) {
    const v = lastFastMemo.value;
    return v.currentCity?.slot === currentSlot ? v : { ...v, currentCity: v.cities.find((c) => c.slot === currentSlot) || null };
  }

  const cIdx = getContentIndex(content);
  const wIdx = getWorldIndex(tt, baseCtx, world, content);
  const phongTho = tt.core?.['world/phong_tho'];
  const cities = collectTradingCities(tt, baseCtx, world, content);
  if (!cities.length) return empty;

  const humanCities = cities.filter((c) => !c.isTribe);
  const tribeCities = cities.filter((c) => c.isTribe);
  const currentCity = cities.find((c) => c.slot === currentSlot) || null;
  const ctxScratch = { ...baseCtx, noi: currentSlot };

  const buyAt = (slot, itemId, baseGia) => {
    ctxScratch.noi = slot;
    if (phongTho?.giaMua) return safeCall(() => phongTho.giaMua(ctxScratch, itemId), baseGia || 0);
    return baseGia || 0;
  };
  const sellAt = (slot, itemId, baseGia) => {
    ctxScratch.noi = slot;
    if (phongTho?.giaBan) return safeCall(() => phongTho.giaBan(ctxScratch, itemId), Math.round((baseGia || 0) * 0.5));
    return Math.round((baseGia || 0) * 0.5);
  };

  // Đại diện 1 kinh đô/thành tốt nhất mỗi quốc gia Nhân tộc
  const hubs = pickNationHubs(humanCities);
  const hubByNation = new Map(hubs.map((h) => [h.nation, h]));

  // 1. Tuyến buôn
  let routes = [];
  let routesByMode = { humanAll: [], humanOpen: [], anyAll: [], anyOpen: [] };
  let scannedItems = cIdx.tradeSpecialties.length;

  if (fullScan) {
    const fullRes = buildFullRoutesByMode(tt, baseCtx, world, content, wIdx, cIdx, cities, hubs);
    routesByMode = fullRes.routesByMode;
    routes = routesByMode.humanAll;
    scannedItems = fullRes.scannedItems;
  } else {
    // Chế độ siêu nhẹ cho Dock & placeInfo (< 5ms): ưu tiên dùng ngay cache 572 điểm nếu đã sẵn;
    // nếu chưa thì chỉ quét trên 5 kinh đô + tối đa 6 thành đã mở thay vì duyệt cả 550 điểm!
    const cachedFull = getCachedFullRoutes(tt);
    if (cachedFull) {
      routesByMode = cachedFull.routesByMode;
      routes = cachedFull.routesByMode.humanAll;
      scannedItems = cachedFull.scannedItems;
    } else {
      const fastPool = [...new Map([
        ...hubs,
        ...(currentCity && !currentCity.isTribe ? [currentCity] : []),
        ...humanCities.filter((c) => c.reachable).slice(0, 6),
      ].map((c) => [c.slot, c])).values()];
      const shopCache = new Map();
      for (const item of cIdx.tradeSpecialties) {
        const candidateBuyCities = item.xuat_xu
          ? fastPool.filter((c) => c.nation === item.xuat_xu)
          : fastPool;

        let buyHub = null;
        let buyListing = null;
        let buyPrice = Infinity;

        for (const c of candidateBuyCities) {
          const lst = findFixedOfferAtCity(tt, baseCtx, wIdx, cIdx, c, item);
          if (!lst) continue;
          const p = lst.buyPrice > 0 ? lst.buyPrice : buyAt(c.slot, item.id, item.gia);
          if (p <= 0) continue;
          if (p < buyPrice || (p === buyPrice && (lst.stockLeft > 0) && !(buyListing?.stockLeft > 0))) {
            buyHub = c;
            buyListing = lst;
            buyPrice = p;
          }
        }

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

        for (const c of fastPool) {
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
          const r = buildRouteObject({
            tt,
            baseCtx,
            world,
            item,
            buyCity: buyHub,
            buyPrice,
            buyListing,
            sellCity: bestSellHub,
            sellPrice: bestSellPrice,
            altOpenCity: bestOpenSellHub,
            altOpenSellPrice: bestOpenSellPrice,
          });
          if (r) routes.push(r);
        }
      }
      routes.sort((a, b) => b.profitPerUnit - a.profitPerUnit || b.profitPer100Dist - a.profitPer100Dist);
      routesByMode = {
        humanAll: routes,
        humanOpen: routes.filter((r) => r.fromReachable && r.toReachable),
        anyAll: routes,
        anyOpen: routes.filter((r) => r.fromReachable && r.toReachable),
      };
    }
  }

  // 2. Gợi ý nơi bán đồ trong túi (bỏ qua khi skipBag=true để mở bảng tức thì, tính lười theo từng món bằng itemSellCache!)
  const bagOpportunities = [];
  if (!skipBag) {
    const bag = baseCtx.run.nhanVat?.tuiDo || {};
    const bagHumanPool = fullScan
      ? humanCities
      : [...new Map([...hubs, ...humanCities.filter((c) => c.reachable).slice(0, 12)].map((c) => [c.slot, c])).values()];
    const bagTribePool = fullScan ? tribeCities : [];

    for (const [id, qty] of Object.entries(bag)) {
      const count = Number(qty) || 0;
      if (count <= 0) continue;
      const item = content.items?.get?.(id);
      if (!item || !item.gia || item.pham_cap === 8) continue;
      const localSell = currentSlot ? sellAt(currentSlot, id, item.gia) : 0;

      let bestHuman = null;
      let bestHumanPrice = 0;
      let openHuman = null;
      let openHumanPrice = 0;
      let bestTribe = null;
      let bestTribePrice = 0;
      let openTribe = null;
      let openTribePrice = 0;

      if (fullScan) {
        const rec = getOrComputeItemSellRecord(world, baseCtx, phongTho, humanCities, tribeCities, item);
        ({ bestHuman, bestHumanPrice, openHuman, openHumanPrice, bestTribe, bestTribePrice, openTribe, openTribePrice } = rec);
      } else {
        for (const c of bagHumanPool) {
          const sp = sellAt(c.slot, id, item.gia);
          if (sp > bestHumanPrice || (sp === bestHumanPrice && c.reachable && !bestHuman?.reachable)) {
            bestHumanPrice = sp;
            bestHuman = c;
          }
          if (c.reachable && sp > openHumanPrice) {
            openHumanPrice = sp;
            openHuman = c;
          }
        }
        for (const c of bagTribePool) {
          const sp = sellAt(c.slot, id, item.gia);
          if (sp > bestTribePrice || (sp === bestTribePrice && c.reachable && !bestTribe?.reachable)) {
            bestTribePrice = sp;
            bestTribe = c;
          }
          if (c.reachable && sp > openTribePrice) {
            openTribePrice = sp;
            openTribe = c;
          }
        }
      }

      const topPrice = Math.max(bestHumanPrice, bestTribePrice);
      if (bestHuman && topPrice > 0) {
        const extraTotal = Math.round((bestHumanPrice - localSell) * count);
        const tribeExtraTotal = bestTribe ? Math.round((bestTribePrice - localSell) * count) : 0;
        if (item.loai === 'dac_san' || Math.max(extraTotal, tribeExtraTotal) >= 20 || topPrice >= 100) {
          bagOpportunities.push({
            itemId: id,
            itemName: item.ten || id,
            kind: item.loai,
            kindLabel: ITEM_KIND_LABELS[item.loai] || 'Vật phẩm',
            qty: count,
            localSell: Math.round(localSell),
            bestCitySlot: bestHuman.slot,
            bestCityName: bestHuman.name,
            bestCityUnlocked: bestHuman.unlocked,
            bestCitySeaBlock: bestHuman.seaBlock,
            bestCityReachable: bestHuman.reachable,
            bestPrice: Math.round(bestHumanPrice),
            extraPerUnit: Math.round(bestHumanPrice - localSell),
            extraTotal,
            openCitySlot: openHuman ? openHuman.slot : '',
            openCityName: openHuman ? openHuman.name : '',
            openPrice: Math.round(openHumanPrice),
            openExtraTotal: openHuman ? Math.round((openHumanPrice - localSell) * count) : 0,
            tribeCitySlot: bestTribe && bestTribePrice > bestHumanPrice ? bestTribe.slot : '',
            tribeCityName: bestTribe && bestTribePrice > bestHumanPrice ? bestTribe.name : '',
            tribeCityUnlocked: bestTribe ? bestTribe.unlocked : false,
            tribeCitySeaBlock: bestTribe ? bestTribe.seaBlock : '',
            tribeCityReachable: bestTribe ? bestTribe.reachable : false,
            tribePrice: bestTribe && bestTribePrice > bestHumanPrice ? Math.round(bestTribePrice) : 0,
            tribeExtraTotal: bestTribe && bestTribePrice > bestHumanPrice ? tribeExtraTotal : 0,
            openTribeSlot: openTribe && openTribePrice > openHumanPrice ? openTribe.slot : '',
            openTribeName: openTribe && openTribePrice > openHumanPrice ? openTribe.name : '',
            openTribePrice: openTribe && openTribePrice > openHumanPrice ? Math.round(openTribePrice) : 0,
            openTribeExtraTotal: openTribe && openTribePrice > openHumanPrice ? Math.round((openTribePrice - localSell) * count) : 0,
          });
        }
      }
    }
    bagOpportunities.sort(
      (a, b) =>
        Math.max(b.extraTotal, b.tribeExtraTotal) - Math.max(a.extraTotal, a.tribeExtraTotal) ||
        Math.max(b.bestPrice, b.tribePrice) - Math.max(a.bestPrice, a.tribePrice),
    );
  }

  // 3 & 4. Điểm bão hòa thị trường (run.tradeGlut) và tin biến động giá theo thế cục
  const { glutAlerts, activeNews } = collectGlutAndNews(tt, baseCtx, world, hubs);

  const result = {
    cities,
    routes: routes.slice(0, 60),
    routesByMode,
    bagOpportunities: bagOpportunities.slice(0, 40),
    glutAlerts,
    activeNews,
    currentCity,
    stats: {
      totalCities: cities.length,
      humanCities: humanCities.length,
      tribeCities: tribeCities.length,
      scannedItems,
    },
  };
  if (memoKey) {
    if (fullScan) lastFullMemo = { key: memoKey, world, value: result };
    else lastFastMemo = { key: memoKey, world, value: result };
  }
  return result;
}

/**
 * Tra cứu giá bán cao nhất thật sự trên TOÀN BỘ 572 điểm (Nhân tộc + Yêu tộc) cho đúng 1 vật phẩm (~1.8ms, có cache).
 */
export function inspectSingleItemPrice(tt, itemId) {
  const world = tt?.game?.env?.world;
  const content = tt?.content;
  const baseCtx = tt?.game?.readCtx?.();
  if (!world || !content || !baseCtx?.run || !itemId) return null;

  const item = content.items?.get?.(itemId);
  if (!item || !item.gia || item.pham_cap === 8) return null;
  const tradeKinds = new Set(['dac_san', 'linh_duoc', 'yeu_tai', 'nguyen_lieu', 'dan_duoc', 'phu_luc', 'phap_khi', 'cong_phap']);
  if (!tradeKinds.has(item.loai)) return null;

  const r = baseCtx.run;
  const tipMemoKey = `${r.seed ?? 0}|${Math.floor((Number(r.nam) || 1000) * 4)}|${r.viTri || ''}|${r.vungDaMo?.length ?? 0}|${r.daKhamPha?.length ?? 0}|${r.nhanVat?.canhGioi ?? 0}`;
  if (lastSingleItemMemo.key === tipMemoKey && lastSingleItemMemo.world === world && lastSingleItemMemo.map.has(itemId)) {
    return lastSingleItemMemo.map.get(itemId);
  }
  if (lastSingleItemMemo.key !== tipMemoKey || lastSingleItemMemo.world !== world) {
    lastSingleItemMemo = { key: tipMemoKey, world, map: new Map() };
  }

  const phongTho = tt.core?.['world/phong_tho'];
  const wIdx = getWorldIndex(tt, baseCtx, world, content);
  const cities = collectTradingCities(tt, baseCtx, world, content);
  if (!cities.length) return null;

  const curSlot = baseCtx.run.viTri || baseCtx.noi || '';
  const ctxScratch = { ...baseCtx, noi: curSlot };
  const sellAt = (slot) => {
    ctxScratch.noi = slot;
    return phongTho?.giaBan
      ? safeCall(() => phongTho.giaBan(ctxScratch, itemId), Math.round(item.gia * 0.5))
      : Math.round(item.gia * 0.5);
  };
  const buyAt = (slot, factor = 1) => {
    ctxScratch.noi = slot;
    const raw = phongTho?.giaMua
      ? safeCall(() => phongTho.giaMua(ctxScratch, itemId), item.gia)
      : item.gia;
    return Math.round(raw * (factor ?? 1));
  };

  const localSell = curSlot ? Math.round(sellAt(curSlot)) : 0;
  const localBuy = curSlot ? Math.round(buyAt(curSlot, 1)) : 0;
  const humanCities = cities.filter((c) => !c.isTribe);
  const tribeCities = cities.filter((c) => c.isTribe);
  const {
    bestHuman,
    bestHumanPrice,
    minHumanSell,
    openHuman,
    openHumanPrice,
    bestTribe,
    bestTribePrice,
  } = getOrComputeItemSellRecord(world, baseCtx, phongTho, humanCities, tribeCities, item);

  const primary = bestHuman || bestTribe;
  const primaryPrice = bestHuman ? bestHumanPrice : bestTribePrice;
  if (!primary || primaryPrice <= 0) {
    lastSingleItemMemo.map.set(itemId, null);
    return null;
  }

  // Tra nhanh nơi mua cố định rẻ nhất (nếu món này có bán tại tiệm cố định -> tốn < 0.15ms)
  let bestBuyCity = null;
  let bestBuyShopName = '';
  let bestBuyPrice = Infinity;
  const fixedSellers = wIdx.fixedSellersByItem.get(itemId) || [];
  for (const s of fixedSellers) {
    const c = cities[s.cityIdx];
    if (!c || c.isTribe) continue;
    const bp = buyAt(c.slot, s.factor);
    if (bp > 0 && (bp < bestBuyPrice || (bp === bestBuyPrice && c.reachable && !bestBuyCity?.reachable))) {
      bestBuyPrice = bp;
      bestBuyCity = c;
      bestBuyShopName = formatShopTitle(s.enc, c.name);
    }
  }

  const extra = Math.round(primaryPrice - localSell);
  const openExtra = openHuman ? Math.round(openHumanPrice - localSell) : 0;
  const tribeBeatsHuman = Boolean(bestHuman && bestTribe && bestTribePrice > bestHumanPrice);
  const tribeExtra = tribeBeatsHuman ? Math.round(bestTribePrice - localSell) : 0;
  const spread = Number.isFinite(minHumanSell) ? Math.round(primaryPrice - minHumanSell) : 0;
  const isLocalPeak = Boolean(localSell > 0 && extra <= 5 && spread >= 15);
  const localBuyProfit = localBuy > 0 ? Math.round(primaryPrice - localBuy) : 0;
  const bestBuyProfit = bestBuyCity && bestBuyCity.slot !== primary.slot ? Math.round(primaryPrice - bestBuyPrice) : 0;

  const minThreshold = item.loai === 'phap_khi' || item.loai === 'cong_phap' ? 25 : 15;
  if (
    item.loai !== 'dac_san' &&
    !isLocalPeak &&
    Math.max(extra, tribeExtra, localBuyProfit, bestBuyProfit) < minThreshold
  ) {
    lastSingleItemMemo.map.set(itemId, null);
    return null;
  }

  const out = {
    bestCityName: primary.name,
    bestCitySlot: primary.slot,
    bestCityUnlocked: primary.unlocked,
    bestCitySeaBlock: primary.seaBlock,
    bestCityReachable: primary.reachable,
    bestCityIsTribe: !!primary.isTribe,
    bestPrice: Math.round(primaryPrice),
    minHumanSell: Number.isFinite(minHumanSell) ? Math.round(minHumanSell) : 0,
    isLocalPeak,
    openCityName: openHuman && openHuman.slot !== primary.slot ? openHuman.name : '',
    openPrice: openHuman && openHuman.slot !== primary.slot ? Math.round(openHumanPrice) : 0,
    openExtra: openHuman && openHuman.slot !== primary.slot ? openExtra : 0,
    tribeCityName: tribeBeatsHuman ? bestTribe.name : '',
    tribeCitySlot: tribeBeatsHuman ? bestTribe.slot : '',
    tribePrice: tribeBeatsHuman ? Math.round(bestTribePrice) : 0,
    tribeUnlocked: tribeBeatsHuman ? bestTribe.unlocked : false,
    tribeReachable: tribeBeatsHuman ? bestTribe.reachable : false,
    tribeExtra,
    localSell,
    localBuy,
    localBuyProfit,
    bestBuyCityName: bestBuyCity && bestBuyProfit >= 15 ? bestBuyCity.name : '',
    bestBuyShopName: bestBuyCity && bestBuyProfit >= 15 ? bestBuyShopName : '',
    bestBuyPrice: bestBuyCity && bestBuyProfit >= 15 ? Math.round(bestBuyPrice) : 0,
    bestBuyUnlocked: bestBuyCity && bestBuyProfit >= 15 ? bestBuyCity.unlocked : false,
    bestBuySeaBlock: bestBuyCity && bestBuyProfit >= 15 ? bestBuyCity.seaBlock : '',
    bestBuyProfit: bestBuyCity && bestBuyProfit >= 15 ? bestBuyProfit : 0,
    extra,
  };
  if (lastSingleItemMemo.map.size > 96) lastSingleItemMemo.map.clear();
  lastSingleItemMemo.map.set(itemId, out);
  return out;
}

/**
 * Tóm tắt nhanh cơ hội mua/bán & tồn kho các tiệm ngay tại thành thị người chơi đang bước vào (dùng cho placeInfo).
 */
export function inspectCurrentPlaceMarket(tt) {
  const data = analyzeMarkets(tt, { fullScan: false });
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
