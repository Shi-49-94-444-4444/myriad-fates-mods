// Mô-đun sâu phân tích giá vùng, tuyến buôn đặc sản, bão hòa thị trường & bán đồ tối ưu (100% chỉ đọc)

export const MOD_ID = 'so_thuong_hoi';
const TRADE_PLACE_KINDS = new Set(['kinh_do', 'thanh', 'tran']);
const GLUT_DECAY_BASE = 0.85;

function safeCall(fn, fallback = 0) {
  try {
    const v = fn();
    return Number.isFinite(v) ? v : fallback;
  } catch {
    return fallback;
  }
}

function getAllItems(content) {
  if (!content?.items) return [];
  if (typeof content.items.values === 'function') return [...content.items.values()];
  return Object.values(content.items);
}

function collectTradingCities(world, content) {
  const cities = [];
  const slots = Array.isArray(world?.slots) ? world.slots : [];
  const seen = new Set();

  for (const s of slots) {
    const slotId = typeof s === 'string' ? s : s?.id;
    if (!slotId || seen.has(slotId)) continue;
    if (typeof world.hasSlot === 'function' && !world.hasSlot(slotId)) continue;
    let info = null;
    try { info = world.info?.(slotId); } catch { continue; }
    const loai = info?.diaDanh?.loai;
    if (!loai || !TRADE_PLACE_KINDS.has(loai)) continue;
    seen.add(slotId);
    const natKey = info.quocGia || '';
    const natDef = natKey ? content.quocGia?.get?.(`quoc.${natKey}`) : null;
    cities.push({
      slot: slotId,
      name: info.ten || info.diaDanh?.ten || slotId,
      kind: loai,
      nation: natKey,
      nationName: natDef?.ten || natKey || 'Tự do',
      land: typeof world.tho === 'function' ? world.tho(slotId) : 'tay',
      taxRate: Number(natDef?.phi_phuong_thi) || 0,
    });
  }
  return cities;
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
  const cities = collectTradingCities(world, content);
  if (!cities.length) return empty;

  const currentSlot = baseCtx.run.viTri || baseCtx.noi || '';
  const currentCity = cities.find((c) => c.slot === currentSlot) || null;

  const ctxAt = (slot) => ({ ...baseCtx, noi: slot });
  const buyAt = (slot, itemId, baseGia) => {
    if (phongTho?.giaMua) return safeCall(() => phongTho.giaMua(ctxAt(slot), itemId), baseGia || 0);
    return baseGia || 0;
  };
  const sellAt = (slot, itemId, baseGia) => {
    if (phongTho?.giaBan) return safeCall(() => phongTho.giaBan(ctxAt(slot), itemId), Math.round((baseGia || 0) * 0.5));
    return Math.round((baseGia || 0) * 0.5);
  };

  // Đại diện tối đa 1 kinh đô / thành cho mỗi quốc gia để tính tuyến buôn nhanh và gọn
  const hubByNation = new Map();
  for (const c of cities) {
    const prev = hubByNation.get(c.nation);
    if (!prev || (c.kind === 'kinh_do' && prev.kind !== 'kinh_do') || (c.kind === 'thanh' && prev.kind === 'tran')) {
      hubByNation.set(c.nation, c);
    }
  }
  const hubs = [...hubByNation.values()];

  // 1. Tuyến buôn đặc sản (dac_san) lời nhất giữa các vùng / hai bờ Đông - Tây Thổ
  const allItems = getAllItems(content);
  const specialties = allItems.filter((it) => it && it.loai === 'dac_san' && it.id);
  const routes = [];

  for (const item of specialties) {
    // Ưu tiên thành quê (xuat_xu) hoặc thành mua rẻ nhất
    let buyHub = item.xuat_xu ? hubByNation.get(item.xuat_xu) : null;
    let buyPrice = buyHub ? buyAt(buyHub.slot, item.id, item.gia) : Infinity;
    if (!buyHub || buyPrice <= 0) {
      for (const h of hubs) {
        const p = buyAt(h.slot, item.id, item.gia);
        if (p > 0 && p < buyPrice) {
          buyPrice = p;
          buyHub = h;
        }
      }
    }
    if (!buyHub || !Number.isFinite(buyPrice) || buyPrice <= 0) continue;

    let bestSellHub = null;
    let bestSellPrice = 0;
    for (const h of hubs) {
      if (h.slot === buyHub.slot) continue;
      const sp = sellAt(h.slot, item.id, item.gia);
      if (sp > bestSellPrice) {
        bestSellPrice = sp;
        bestSellHub = h;
      }
    }

    if (bestSellHub && bestSellPrice > buyPrice) {
      const profitPerUnit = Math.round(bestSellPrice - buyPrice);
      const marginPct = Math.round((profitPerUnit / buyPrice) * 100);
      const dist = Math.max(1, Math.round(safeCall(() => world.distance(buyHub.slot, bestSellHub.slot), 100)));
      const profitPer100Dist = Number(((profitPerUnit / dist) * 100).toFixed(1));
      routes.push({
        itemId: item.id,
        itemName: item.ten || item.id,
        fromSlot: buyHub.slot,
        fromName: buyHub.name,
        fromLand: buyHub.land,
        toSlot: bestSellHub.slot,
        toName: bestSellHub.name,
        toLand: bestSellHub.land,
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

  // 2. Gợi ý thành thu mua cao nhất cho các món đang có trong túi đồ
  const bag = baseCtx.run.nhanVat?.tuiDo || {};
  const bagOpportunities = [];
  const sampleCities = hubs.slice(0, 18);

  for (const [id, qty] of Object.entries(bag)) {
    const count = Number(qty) || 0;
    if (count <= 0) continue;
    const item = content.items?.get?.(id);
    if (!item || !item.gia || item.pham_cap === 8) continue;
    // Tập trung vào đặc sản, đan dược, linh dược, nguyên liệu, yêu tài, pháp khí dư
    const localSell = currentSlot ? sellAt(currentSlot, id, item.gia) : 0;
    let bestCity = null;
    let bestPrice = 0;
    for (const c of sampleCities) {
      const sp = sellAt(c.slot, id, item.gia);
      if (sp > bestPrice) {
        bestPrice = sp;
        bestCity = c;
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
          bestPrice: Math.round(bestPrice),
          extraPerUnit: Math.round(bestPrice - localSell),
          extraTotal,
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
            text: ev.text || '',
          });
        }
      } catch {}
    }
  }

  return {
    cities,
    routes: routes.slice(0, 24),
    bagOpportunities: bagOpportunities.slice(0, 24),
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
  const cities = collectTradingCities(world, content);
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
  for (const h of hubByNation.values()) {
    const sp = sellAt(h.slot);
    if (sp > bestPrice) {
      bestPrice = sp;
      bestCity = h;
    }
  }
  if (!bestCity || bestPrice <= 0) return null;
  const extra = Math.round(bestPrice - localSell);
  if (item.loai !== 'dac_san' && extra < 15) return null;

  return {
    bestCityName: bestCity.name,
    bestCitySlot: bestCity.slot,
    bestPrice: Math.round(bestPrice),
    localSell,
    extra,
  };
}

/**
 * Tóm tắt nhanh cơ hội mua/bán ngay tại thành thị người chơi đang bước vào (dùng cho placeInfo).
 */
export function inspectCurrentPlaceMarket(tt) {
  const data = analyzeMarkets(tt);
  if (!data.currentCity) return null;
  const curSlot = data.currentCity.slot;
  const curNation = data.currentCity.nation;

  const buyHere = data.routes.filter((r) => r.fromSlot === curSlot || (curNation && tt.game?.env?.world?.info?.(r.fromSlot)?.quocGia === curNation)).slice(0, 2);
  const sellHereBag = data.bagOpportunities.filter((b) => b.bestCitySlot === curSlot).slice(0, 2);
  const localGluts = data.glutAlerts.filter((g) => g.slot === curSlot);

  return {
    city: data.currentCity,
    buyHere,
    sellHereBag,
    localGluts,
    topGlobalRoute: data.routes[0] || null,
  };
}
