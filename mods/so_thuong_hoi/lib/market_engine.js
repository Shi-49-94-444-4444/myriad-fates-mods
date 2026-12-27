// Mô-đun sâu phân tích giá vùng, tuyến buôn, trạng thái mở bản đồ / vượt biển và soi hàng trực tiếp từng tiệm (100% chỉ đọc)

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
  const cities = [];
  const slots = Array.isArray(world?.slots) ? world.slots : [];
  const curSlot = baseCtx?.run?.viTri || baseCtx?.noi || '';
  const seen = new Set();

  for (const s of slots) {
    const slotId = typeof s === 'string' ? s : s?.id;
    if (!slotId || seen.has(slotId)) continue;
    if (typeof world.hasSlot === 'function' && !world.hasSlot(slotId)) continue;
    let info = null;
    try { info = world.info?.(slotId); } catch { continue; }
    const loai = info?.diaDanh?.loai;
    if (!loai || (!CORE_TRADE_KINDS.has(loai) && !EXTRA_TRADE_KINDS.has(loai))) continue;
    if (EXTRA_TRADE_KINDS.has(loai) && !getShopEncountersAtSlot(tt, baseCtx, slotId).length) continue;
    seen.add(slotId);
    const natKey = info.quocGia || '';
    const natDef = natKey ? content.quocGia?.get?.(`quoc.${natKey}`) : null;
    const unlocked = isSlotUnlocked(tt, baseCtx, slotId);
    const seaBlock = getSeaBlockReason(tt, baseCtx, curSlot, slotId);
    cities.push({
      slot: slotId,
      name: info.ten || info.diaDanh?.ten || slotId,
      kind: loai,
      nation: natKey,
      nationName: natDef?.ten || NATION_NAMES[natKey] || natKey || 'Tự do',
      land: typeof world.tho === 'function' ? world.tho(slotId) : 'tay',
      taxRate: Number(natDef?.phi_phuong_thi) || 0,
      unlocked,
      seaBlock,
      reachable: unlocked && !seaBlock,
    });
  }
  return cities;
}

function formatShopTitle(enc, cityName) {
  const raw = String(enc?.ten || enc?.id || 'Tiệm');
  return raw
    .replace(/\{noi\}/g, cityName || '')
    .replace(/\{[^}]+\}/g, '')
    .replace(/\s+/g, ' ')
    .trim() || enc.id;
}

function getShopEncountersAtSlot(tt, baseCtx, slotId) {
  const content = tt?.content;
  const director = tt?.core?.['encounter/director'];
  const world = baseCtx?.world || tt?.game?.env?.world;
  if (!content?.encounters || !slotId) return [];

  let placeKind = '';
  try { placeKind = world?.info?.(slotId)?.diaDanh?.loai || ''; } catch {}

  const encs = typeof content.encounters.values === 'function'
    ? [...content.encounters.values()]
    : Object.values(content.encounters);

  const matched = [];
  for (const d of encs) {
    if (!d || d.kind !== 'cua_hang' || !d.tien_ich || d.an || d.mat_bi || d.bien_co || d.qua_cua || d.quy_thi) continue;
    if (d.phu_de !== undefined || d.noi_con !== undefined || d.dia_diem === false || d.id === 'ev.manor_specialties') continue;
    if (d.giao_dien === 'dau_gia' || d.giao_dien === 'lua_chon') continue;
    let ok = false;
    if (director?.matchesPlace) {
      try { ok = !!director.matchesPlace(baseCtx, d, slotId); } catch { ok = false; }
    } else {
      const noiTags = d.tags?.noi;
      ok = !noiTags || (Array.isArray(noiTags) ? noiTags.includes(placeKind) : noiTags === placeKind);
    }
    if (ok) matched.push(d);
  }
  matched.sort((a, b) => (SHOP_PRIORITY[a.id] ?? 10) - (SHOP_PRIORITY[b.id] ?? 10) || String(a.ten || '').localeCompare(String(b.ten || ''), 'vi'));
  return matched;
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
 * Soi chi tiết toàn bộ cửa hàng và lượng tồn kho thực tế ngay lúc này tại 1 thành/trấn (100% chỉ đọc).
 */
export function inspectCityShops(tt, slotId, externalCtx = null) {
  const world = tt?.game?.env?.world;
  const content = tt?.content;
  const baseCtx = externalCtx || tt?.game?.readCtx?.();
  if (!world || !content || !baseCtx?.run || !slotId) return [];

  const market = tt.core?.['encounter/shop/market'];
  const rules = tt.core?.['world/market_rules'];
  const phongTho = tt.core?.['world/phong_tho'];
  const cityName = (() => {
    try { return world.info?.(slotId)?.ten || slotId; } catch { return slotId; }
  })();

  const shopEncs = getShopEncountersAtSlot(tt, baseCtx, slotId);
  const ctxAtSlot = { ...baseCtx, noi: slotId };
  const shops = [];

  for (const enc of shopEncs) {
    const shopName = formatShopTitle(enc, cityName);
    const seenIds = new Set();
    const rawEntries = [];

    // 1. Hàng cố định trong choices (đặc sản, đồ cơ bản...)
    for (const fx of readFixedShopOffers(enc)) {
      if (seenIds.has(fx.itemId)) continue;
      seenIds.add(fx.itemId);
      rawEntries.push({
        itemId: fx.itemId,
        priceFactor: fx.priceFactor,
        choice: { ...fx.choice, __encId: enc.id },
      });
    }

    // 2. Hàng bày kệ theo mùa/năm (shelfStock)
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

      items.push({
        itemId: entry.itemId,
        itemName: def.ten,
        kind: def.loai || 'khac',
        kindLabel: ITEM_KIND_LABELS[def.loai] || 'Vật phẩm',
        grade: Number(def.pham_cap) || 1,
        buyPrice,
        baseStock: baseTon,
        stockLeft: left,
        restockYears,
        isSpecialty: def.loai === 'dac_san',
      });
    }

    if (items.length) {
      items.sort((a, b) => (b.isSpecialty ? 1 : 0) - (a.isSpecialty ? 1 : 0) || b.grade - a.grade || a.itemName.localeCompare(b.itemName, 'vi'));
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
 * Tìm tiệm cụ thể bán 1 món hàng tại 1 thành (trả về tên tiệm, tồn kho còn lại và số năm nhập lại).
 */
function findItemShopListing(tt, baseCtx, slotId, itemId, cacheMap) {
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

/**
 * Giao diện công khai duy nhất (seam) để phân tích toàn bộ thị trường dựa trên bản sao chỉ đọc của ctx.
 */
export function analyzeMarkets(tt) {
  const empty = { cities: [], routes: [], bagOpportunities: [], glutAlerts: [], activeNews: [], currentCity: null };
  const world = tt?.game?.env?.world;
  const content = tt?.content;
  const baseCtx = tt?.game?.readCtx?.();
  if (!world || !content || !baseCtx?.run) return empty;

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
  const rankKind = { kinh_do: 3, thanh: 2, tran: 1 };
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

  // 1. Tuyến buôn đặc sản lời nhất (kèm trạng thái mở bản đồ, vượt biển, tên tiệm & tồn kho thực tế!)
  const allItems = getAllItems(content);
  const specialties = allItems.filter((it) => it && it.loai === 'dac_san' && it.id);
  const routes = [];

  for (const item of specialties) {
    // Ưu tiên tìm đúng thành/trấn thực sự có tiệm đang bán đặc sản này (ưu tiên nơi đã mở & còn hàng)
    const candidateBuyCities = item.xuat_xu
      ? cities.filter((c) => c.nation === item.xuat_xu)
      : cities;

    let buyHub = null;
    let buyListing = null;
    let buyPrice = Infinity;

    for (const c of candidateBuyCities) {
      const lst = findItemShopListing(tt, baseCtx, c.slot, item.id, shopCache);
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
      const listing = buyListing || findItemShopListing(tt, baseCtx, buyHub.slot, item.id, shopCache);
      const profitPerUnit = Math.round(bestSellPrice - buyPrice);
      const marginPct = Math.round((profitPerUnit / buyPrice) * 100);
      const dist = Math.max(1, Math.round(safeCall(() => world.distance(buyHub.slot, bestSellHub.slot), 100)));
      const profitPer100Dist = Number(((profitPerUnit / dist) * 100).toFixed(1));
      const seaBetween = getSeaBlockReason(tt, baseCtx, buyHub.slot, bestSellHub.slot);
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
  const sampleCities = hubs.slice(0, 24);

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

  return {
    cities,
    routes: routes.slice(0, 30),
    bagOpportunities: bagOpportunities.slice(0, 30),
    glutAlerts: glutAlerts.slice(0, 20),
    activeNews: activeNews.slice(0, 20),
    currentCity,
  };
}

/**
 * Tra cứu nhanh giá bán tối ưu của đúng 1 vật phẩm (dùng cho itemTooltip — chạy < 1ms).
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
