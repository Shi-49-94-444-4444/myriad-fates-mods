// Mô-đun sâu phân tích giá vùng toàn bản đồ (572 điểm: Nhân tộc + Yêu tộc), tuyến buôn mua đáy bán trần & soi tiệm (100% chỉ đọc)

export const MOD_ID = 'so_thuong_hoi';
const CORE_TRADE_KINDS = new Set(['kinh_do', 'thanh', 'tran', 'phuong_thi']);
const EXTRA_TRADE_KINDS = new Set(['thon']);
const TRIBE_TRADE_KINDS = new Set(['sao_huyet']);
const GLUT_DECAY_BASE = 0.85;
const DEFAULT_FUNDS_BY_KIND = { thon: 200, tran: 1000, thanh: 6000, kinh_do: 20000, phuong_thi: 6000 };
const DEFAULT_FUNDS_OTHER = 1000;
const VAN_BAO_FUNDS_MULT = 1.5;

// Tương thích cả game 0.3.6a (`world/local_customs`: buyPrice/sellPrice) và bản cũ (`world/phong_tho`: giaMua/giaBan)
function getLocalCustoms(tt) {
  const m = tt?.core?.['world/local_customs'] || tt?.core?.['world/phong_tho'];
  if (!m) return null;
  const buyFn = typeof m.buyPrice === 'function' ? m.buyPrice : typeof m.giaMua === 'function' ? m.giaMua : null;
  const sellFn = typeof m.sellPrice === 'function' ? m.sellPrice : typeof m.giaBan === 'function' ? m.giaBan : null;
  if (!buyFn && !sellFn) return null;
  return { giaMua: buyFn, giaBan: sellFn, buyPrice: buyFn, sellPrice: sellFn };
}

function scheduleMicroYield(fn) {
  let cancelled = false;
  if (typeof MessageChannel === 'function') {
    const ch = new MessageChannel();
    ch.port1.onmessage = () => {
      ch.port1.onmessage = null;
      if (!cancelled) fn();
    };
    ch.port2.postMessage(null);
    return () => {
      cancelled = true;
      try { ch.port1.onmessage = null; } catch {}
    };
  }
  const t = setTimeout(() => {
    if (!cancelled) fn();
  }, 0);
  return () => {
    cancelled = true;
    clearTimeout(t);
  };
}

/**
 * Tính chính xác thời gian di chuyển (đơn vị: năm) bằng đúng công thức core/world/travel.travelYears của game
 * (tự tính đủ tọa kỵ/phương tiện, tốc độ cảnh giới, thân pháp, qua biển và bội số cước lực).
 */
export function estimateTravelYears(tt, toSlot, fromSlot = null) {
  const baseCtx = tt?.game?.readCtx?.();
  const world = tt?.game?.env?.world || baseCtx?.world;
  if (!baseCtx?.run || !toSlot) return 0;
  const src = fromSlot || baseCtx.run.viTri || baseCtx.noi || '';
  if (!src || src === toSlot) return 0;

  const travelMod = tt?.core?.['world/travel'];
  if (travelMod?.travelYears) {
    try {
      const ctx = src === baseCtx.run.viTri
        ? baseCtx
        : { ...baseCtx, noi: src, run: { ...baseCtx.run, viTri: src } };
      const yr = Number(travelMod.travelYears(ctx, toSlot));
      if (Number.isFinite(yr) && yr >= 0) return yr;
    } catch {}
  }
  if (world?.distance) {
    try {
      const dist = Math.max(0, Number(world.distance(src, toSlot)) || 0);
      return dist > 0 ? Math.max(0.02, dist / 600) : 0;
    } catch {}
  }
  return 0;
}

/**
 * Định dạng thời gian đi đường dễ đọc tiếng Việt (bản gọn cho nút bấm và bản đầy đủ cho hộp xác nhận).
 */
export function formatTravelTime(years, { compact = false } = {}) {
  const y = Number(years) || 0;
  if (y <= 0) return 'Tại chỗ';
  if (y < 1 / 12) {
    const days = Math.max(1, Math.round(y * 360));
    return compact ? `${days} ngày` : `khoảng ${days} ngày`;
  }
  const totalMonths = Math.max(1, Math.round(y * 12));
  if (totalMonths < 12) {
    return compact ? `${totalMonths} tháng` : `khoảng ${totalMonths} tháng`;
  }
  const fullYears = Math.floor(totalMonths / 12);
  const remMonths = totalMonths % 12;
  if (compact) {
    if (remMonths === 0) return `${fullYears} năm`;
    const dec = Number((totalMonths / 12).toFixed(1)).toString().replace('.', ',');
    return `${dec} năm`;
  }
  if (remMonths === 0) return `khoảng ${fullYears} năm`;
  return `khoảng ${fullYears} năm ${remMonths} tháng`;
}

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
let lastMajorItemSellCache = { key: '', world: null, map: new Map() };
let lastSingleItemMemo = { key: '', world: null, map: new Map(), cities: null, humanCitiesSorted: null, tribeCities: null, wIdx: null };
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

function readShopPolicy(enc, content) {
  const choices = Array.isArray(enc?.choices) ? enc.choices : [];
  let hasMua = false;
  let hasDoi = false;
  for (const ch of choices) {
    for (const eff of ch?.effects || []) {
      if (eff?.mua !== undefined) hasMua = true;
      if (eff?.doi !== undefined) hasDoi = true;
    }
  }
  const currency = enc?.don_vi || (!hasMua && hasDoi ? 'cong_hien' : 'linh_thach');
  const tm = enc?.thu_mua;
  const kind = tm === false || currency === 'cong_hien'
    ? false
    : (tm?.kieu ?? (enc?.tien_ich ? 'chuyen' : false));
  const specialty = new Set(Array.isArray(tm?.loai) ? tm.loai : []);

  if (kind === 'chuyen') {
    for (const k of enc?.ke_hang || []) {
      if (k?.loai) specialty.add(k.loai);
    }
    for (const ch of choices) {
      for (const eff of ch?.effects || []) {
        if (!eff || eff.if !== undefined) continue;
        if (eff.mua !== undefined) {
          const id = typeof eff.mua === 'string' ? eff.mua : eff.mua?.id;
          const it = id ? content?.items?.get?.(id) : null;
          if (it?.loai) specialty.add(it.loai);
        }
        if (eff.ban !== undefined) {
          const id = typeof eff.ban === 'string' ? eff.ban : eff.ban?.id;
          const it = id ? content?.items?.get?.(id) : null;
          if (it?.loai) specialty.add(it.loai);
        }
        if (eff.ban_dac_san !== undefined) specialty.add('dac_san');
        if (eff.ban_loai !== undefined) {
          const bl = eff.ban_loai;
          for (const l of [bl.loai ?? []].flat()) if (l) specialty.add(l);
          for (const id of [bl.id ?? []].flat()) {
            const it = id ? content?.items?.get?.(id) : null;
            if (it?.loai) specialty.add(it.loai);
          }
        }
      }
    }
  }

  return {
    kind,
    currency,
    specialty,
    offRate: Number(tm?.he_so_trai_nghe) || 0.8,
    explicit: tm !== undefined || Array.isArray(enc?.ke_hang),
    isVanBao: String(enc?.id || '').startsWith('ev.van_bao_phan_hoi'),
  };
}

/**
 * Dựng chỉ mục tĩnh cho toàn bộ content 1 lần duy nhất:
 * lọc ~30 tiệm thật (kể cả chợ yêu tộc), lập bảng hàng cố định, chính sách thu mua, danh sách đặc sản và bảng hệ số quốc gia.
 */
function getContentIndex(content) {
  if (!content || typeof content !== 'object') {
    return {
      shopEncs: [],
      fixedOffersByEnc: new Map(),
      encIdsByFixedItem: new Map(),
      shopPolicyByEnc: new Map(),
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
  const shopPolicyByEnc = new Map();

  for (const d of rawEncs) {
    if (!d || d.kind !== 'cua_hang' || !d.tien_ich || d.an || d.mat_bi || d.bien_co || d.qua_cua || d.quy_thi) continue;
    if (d.phu_de !== undefined || d.noi_con !== undefined || d.dia_diem === false || d.id === 'ev.manor_specialties') continue;
    if (d.giao_dien === 'dau_gia' || d.giao_dien === 'lua_chon') continue;
    shopEncs.push(d);
    shopPolicyByEnc.set(d.id, readShopPolicy(d, content));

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

  const idx = { shopEncs, fixedOffersByEnc, encIdsByFixedItem, shopPolicyByEnc, tradeSpecialties, nationSellMax, discountBuyNations };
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
  const fog = tt?.core?.['world/fog'] || tt?.core?.['world/suong'];
  if (fog?.isSlotRevealed) {
    try { return !!fog.isSlotRevealed(baseCtx, slotId); } catch {}
  }
  if (fog?.slotDaMo) {
    try { return !!fog.slotDaMo(baseCtx, slotId); } catch {}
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
  const bien = tt?.core?.['world/travel_block'] || tt?.core?.['world/sea'] || tt?.core?.['world/bien'];
  const blockFn = bien?.seaBlockReason || bien?.chanVuotBien;
  if (blockFn) {
    try {
      const msg = blockFn(baseCtx, fromSlot, toSlot);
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

function buildShopFundsSig(run) {
  if (!run) return '';
  let sum = 0;
  let cnt = 0;
  for (const rec of Object.values(run.shopFunds || {})) {
    cnt += 1;
    sum += Math.round(Number(rec?.value) || 0);
  }
  const tdcs = run.modData?.thien_dao_chinh_sua?.cfg || run.modData?.thien_dao_chinh_sua || {};
  const liveFundsMult = (() => {
    try {
      const raw = JSON.parse(localStorage.getItem('mod:thien_dao_chinh_sua:global') || 'null');
      return Number(tdcs.shopFundsMult ?? raw?.shopFundsMult ?? 1) || 1;
    } catch {
      return Number(tdcs.shopFundsMult ?? 1) || 1;
    }
  })();
  return `${Math.floor((Number(run.nam) || 1000) * 4)}|${cnt}|${sum}|${liveFundsMult}`;
}

function getShopFundsAt(tt, baseCtx, slotId, encId, placeKind) {
  const fundsMod = tt?.core?.['encounter/shop/funds'];
  if (fundsMod?.shopFundsAt) {
    try {
      const v = Number(fundsMod.shopFundsAt(baseCtx, slotId, encId));
      if (Number.isFinite(v) && v >= 0) return Math.round(v);
    } catch {}
  }
  const base = DEFAULT_FUNDS_BY_KIND[placeKind] ?? DEFAULT_FUNDS_OTHER;
  return Math.round(base * (String(encId || '').startsWith('ev.van_bao_phan_hoi') ? VAN_BAO_FUNDS_MULT : 1));
}

function pickBestBuyerAtCity(city, itemKind, rawPrice, enforceStrictPolicy = true) {
  if (!city || rawPrice <= 0) return null;
  const buyers = city.buyerShops;
  if (!buyers || !buyers.length) {
    // Fallback an toàn cho môi trường giả lập đơn giản không có danh sách tiệm
    if (city.hasShops) return null;
    const funds = city.maxFunds || DEFAULT_FUNDS_BY_KIND[city.kind] || DEFAULT_FUNDS_OTHER;
    return {
      encId: '',
      shopName: city.name,
      funds,
      rate: 1,
      offTrade: false,
      effectivePrice: Math.round(rawPrice),
      affordable: funds >= Math.round(rawPrice),
      maxUnits: Math.floor(funds / Math.max(1, Math.round(rawPrice))),
    };
  }

  let bestAff = null;
  let bestAny = null;
  for (const sh of buyers) {
    const pol = sh.policy;
    if (!pol || !pol.kind) continue;
    const useStrict = enforceStrictPolicy || pol.explicit;
    if (pol.kind === 'dung_nghe' && !pol.specialty.has(itemKind)) continue;
    const offTrade = useStrict && pol.kind === 'chuyen' && !pol.specialty.has(itemKind);
    const rate = offTrade ? pol.offRate : 1;
    const effectivePrice = Math.max(1, Math.round(rawPrice * rate));
    const affordable = sh.funds >= effectivePrice;
    const cand = {
      encId: sh.encId,
      shopName: sh.shopName,
      funds: sh.funds,
      rate,
      offTrade,
      effectivePrice,
      affordable,
      maxUnits: affordable ? Math.floor(sh.funds / effectivePrice) : 0,
    };
    if (
      !bestAny ||
      cand.effectivePrice > bestAny.effectivePrice ||
      (cand.effectivePrice === bestAny.effectivePrice && cand.funds > bestAny.funds)
    ) {
      bestAny = cand;
    }
    if (
      affordable &&
      (!bestAff ||
        cand.effectivePrice > bestAff.effectivePrice ||
        (cand.effectivePrice === bestAff.effectivePrice && cand.funds > bestAff.funds))
    ) {
      bestAff = cand;
    }
  }
  return bestAff || bestAny;
}

/**
 * Seam công khai kiểm tra cửa hàng thu mua tốt nhất, vốn còn lại và sức mua tối đa cho 1 vật phẩm tại 1 điểm.
 */
export function getCityBuyerForItem(tt, baseCtx, slotId, itemId, rawUnitPrice) {
  const world = tt?.game?.env?.world || baseCtx?.world;
  const content = tt?.content || baseCtx?.content;
  if (!world || !content || !baseCtx?.run || !slotId || !itemId) return null;
  const item = content.items?.get?.(itemId);
  if (!item) return null;
  const cities = collectTradingCities(tt, baseCtx, world, content);
  const city = cities.find((c) => c.slot === slotId);
  if (!city) return null;
  const enforceStrict = Boolean(tt?.core?.['encounter/shop/funds']);
  return pickBestBuyerAtCity(city, item.loai, rawUnitPrice, enforceStrict);
}

function collectTradingCities(tt, baseCtx, world, content) {
  const wIdx = getWorldIndex(tt, baseCtx, world, content);
  const cIdx = getContentIndex(content);
  const run = baseCtx?.run;
  const curSlot = run?.viTri || baseCtx?.noi || '';
  const curLand = typeof world?.tho === 'function' && curSlot ? world.tho(curSlot) : '';
  const curRealm = run?.nhanVat?.canhGioi ?? 0;
  const fundsSig = buildShopFundsSig(run);
  const citiesKey = run
    ? `${curLand}|${curRealm >= 2 ? 1 : 0}|${run.vungDaMo?.length ?? 0}|${run.daKhamPha?.length ?? 0}|${fundsSig}`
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
    const encs = wIdx.shopsBySlot.get(c.slot) || [];
    const buyerShops = [];
    let maxFunds = 0;
    let richestShopName = '';
    for (const enc of encs) {
      const pol = cIdx.shopPolicyByEnc.get(enc.id);
      if (!pol || !pol.kind) continue;
      const funds = getShopFundsAt(tt, baseCtx, c.slot, enc.id, c.kind);
      const shopName = formatShopTitle(enc, c.name);
      buyerShops.push({ encId: enc.id, shopName, funds, policy: pol });
      if (funds > maxFunds) {
        maxFunds = funds;
        richestShopName = shopName;
      }
    }
    buyerShops.sort((a, b) => b.funds - a.funds);
    if (!buyerShops.length && !encs.length) {
      maxFunds = DEFAULT_FUNDS_BY_KIND[c.kind] ?? DEFAULT_FUNDS_OTHER;
    }
    return {
      ...c,
      unlocked,
      seaBlock,
      reachable: unlocked && !seaBlock,
      hasShops: encs.length > 0,
      buyerShops,
      maxFunds,
      richestShopName,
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
  const phongTho = getLocalCustoms(tt);
  const cityName = (() => {
    try { return world.info?.(slotId)?.ten || slotId; } catch { return slotId; }
  })();

  let placeKind = '';
  try { placeKind = world.info?.(slotId)?.diaDanh?.loai || ''; } catch {}
  let shopEncs = wIdx.shopsBySlot.get(slotId);
  if (!shopEncs) {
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
      const pol = cIdx.shopPolicyByEnc.get(enc.id);
      const shopFunds = pol?.kind ? getShopFundsAt(tt, baseCtx, slotId, enc.id, placeKind) : 0;
      shops.push({
        encId: enc.id,
        shopName,
        slot: slotId,
        cityName,
        shopFunds,
        policyKind: pol?.kind || false,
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

  hits.sort((a, b) => {
    const aExact = stripVi(a.itemName) === q ? 1 : 0;
    const bExact = stripVi(b.itemName) === q ? 1 : 0;
    return (
      bExact - aExact ||
      (b.reachable ? 1 : 0) - (a.reachable ? 1 : 0) ||
      (b.stockLeft > 0 ? 1 : 0) - (a.stockLeft > 0 ? 1 : 0) ||
      a.buyPrice - b.buyPrice ||
      a.itemName.localeCompare(b.itemName, 'vi')
    );
  });
  return hits.slice(0, 60);
}

function findFixedOfferAtCity(tt, baseCtx, wIdx, cIdx, city, item) {
  const rules = tt.core?.['world/market_rules'];
  const phongTho = getLocalCustoms(tt);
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
    buildShopFundsSig(run),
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
  const tdcs = run.modData?.thien_dao_chinh_sua?.cfg || run.modData?.thien_dao_chinh_sua || {};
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
    buildShopFundsSig(run),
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
  sellBuyer = null,
  altOpenCity,
  altOpenSellPrice,
  altOpenBuyer = null,
}) {
  const profitPerUnit = Math.round(sellPrice - buyPrice);
  if (profitPerUnit <= 0) return null;
  const marginPct = Math.round((profitPerUnit / Math.max(1, buyPrice)) * 100);
  const dist = Math.max(1, Math.round(safeCall(() => world.distance(buyCity.slot, sellCity.slot), 100)));
  const profitPer100Dist = Number(((profitPerUnit / dist) * 100).toFixed(1));
  const seaBetween = buyCity.land !== sellCity.land ? getSeaBlockReason(tt, baseCtx, buyCity.slot, sellCity.slot) : '';
  const hasAlt = Boolean(altOpenCity && altOpenCity.slot !== sellCity.slot && altOpenSellPrice > buyPrice);
  const sellShopFunds = sellBuyer ? sellBuyer.funds : (sellCity.maxFunds || 0);
  const sellMaxUnits = sellShopFunds > 0 ? Math.floor(sellShopFunds / Math.max(1, Math.round(sellPrice))) : 0;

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
    sellShopName: sellBuyer?.shopName || sellCity.richestShopName || '',
    sellShopFunds,
    sellMaxUnits,
    sellOffTrade: !!sellBuyer?.offTrade,
    altOpenToSlot: hasAlt ? altOpenCity.slot : '',
    altOpenToName: hasAlt ? altOpenCity.name : '',
    altOpenSellPrice: hasAlt ? Math.round(altOpenSellPrice) : 0,
    altOpenShopName: hasAlt ? (altOpenBuyer?.shopName || altOpenCity.richestShopName || '') : '',
    altOpenShopFunds: hasAlt ? (altOpenBuyer?.funds ?? altOpenCity.maxFunds ?? 0) : 0,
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
  const phongTho = getLocalCustoms(tt);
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

  const enforceStrict = Boolean(sc.tt?.core?.['encounter/shop/funds']);
  const minAffordableBuy = Math.min(minBuyAnyAll, minBuyHumanAll);
  const evalSellAtCity = (city) => {
    // Tỉa sớm nếu tổng vốn lớn nhất tại thành nhỏ hơn hẳn giá mua (không thể bán có lời!)
    if (city.maxFunds > 0 && city.maxFunds < minAffordableBuy) return null;
    const raw = sellAt(city.slot, item.gia);
    if (raw <= 0) return null;
    const buyer = pickBestBuyerAtCity(city, item.loai, raw, enforceStrict);
    if (!buyer || !buyer.affordable) return null;
    return { city, price: buyer.effectivePrice, buyer };
  };

  let bestTribeAll = null;
  let bestTribeOpen = null;
  for (const sl of sc.tribeCities) {
    const hit = evalSellAtCity(sl);
    if (!hit) continue;
    if (
      !bestTribeAll ||
      hit.price > bestTribeAll.price ||
      (hit.price === bestTribeAll.price && (hit.buyer.funds > bestTribeAll.buyer.funds || (sl.reachable && !bestTribeAll.city.reachable)))
    ) {
      bestTribeAll = hit;
    }
    if (
      sl.reachable &&
      (!bestTribeOpen || hit.price > bestTribeOpen.price || (hit.price === bestTribeOpen.price && hit.buyer.funds > bestTribeOpen.buyer.funds))
    ) {
      bestTribeOpen = hit;
    }
  }

  const natSpec = sc.cIdx.nationSellMax[item.loai];
  const maxHumanFactor = item.loai === 'dac_san' ? 4.8 : (0.50 * (natSpec?.mult ?? 1) * 1.22 * 1.16);
  const humanCeiling = item.gia * maxHumanFactor;

  let bestHumanAll = null;
  let bestHumanOpen = null;

  if (humanCeiling > minAffordableBuy) {
    const hasStrictBonusNation = Boolean(natSpec && natSpec.mult > 1.05 && sc.humanByNation.size > 1);
    const scanPool = hasStrictBonusNation
      ? [...new Set([...natSpec.nations.flatMap((n) => sc.humanByNation.get(n) || []), ...sc.openHumanCities])]
      : sc.humanCities;

    for (const sl of scanPool) {
      const hit = evalSellAtCity(sl);
      if (!hit) continue;
      if (
        !bestHumanAll ||
        hit.price > bestHumanAll.price ||
        (hit.price === bestHumanAll.price && (hit.buyer.funds > bestHumanAll.buyer.funds || (sl.reachable && !bestHumanAll.city.reachable)))
      ) {
        bestHumanAll = hit;
      }
      if (
        sl.reachable &&
        (!bestHumanOpen || hit.price > bestHumanOpen.price || (hit.price === bestHumanOpen.price && hit.buyer.funds > bestHumanOpen.buyer.funds))
      ) {
        bestHumanOpen = hit;
      }
    }
  }

  const maxSellHumanAll = bestHumanAll?.price || 0;
  const maxSellHumanOpen = bestHumanOpen?.price || 0;
  const maxSellTribeAll = bestTribeAll?.price || 0;
  const maxSellTribeOpen = bestTribeOpen?.price || 0;

  if (bestHumanAll && maxSellHumanAll > minBuyHumanAll && candBuyHumanAll.length) {
    const buyPick = pickBestSellerWithStock(candBuyHumanAll, sc.baseCtx, rules, phongTho, item);
    if (buyPick && buyPick.city.slot !== bestHumanAll.city.slot && maxSellHumanAll > buyPick.buyPrice) {
      const r = buildRouteObject({
        tt: sc.tt,
        baseCtx: sc.baseCtx,
        world: sc.world,
        item,
        buyCity: buyPick.city,
        buyPrice: buyPick.buyPrice,
        buyListing: buyPick.listing,
        sellCity: bestHumanAll.city,
        sellPrice: maxSellHumanAll,
        sellBuyer: bestHumanAll.buyer,
        altOpenCity: bestHumanOpen?.city || null,
        altOpenSellPrice: maxSellHumanOpen,
        altOpenBuyer: bestHumanOpen?.buyer || null,
      });
      if (r) sc.humanAll.push(r);
    }
  }

  if (bestHumanOpen && maxSellHumanOpen > minBuyHumanOpen && candBuyHumanOpen.length) {
    const buyPick = pickBestSellerWithStock(candBuyHumanOpen, sc.baseCtx, rules, phongTho, item);
    if (buyPick && buyPick.city.slot !== bestHumanOpen.city.slot && maxSellHumanOpen > buyPick.buyPrice) {
      const r = buildRouteObject({
        tt: sc.tt,
        baseCtx: sc.baseCtx,
        world: sc.world,
        item,
        buyCity: buyPick.city,
        buyPrice: buyPick.buyPrice,
        buyListing: buyPick.listing,
        sellCity: bestHumanOpen.city,
        sellPrice: maxSellHumanOpen,
        sellBuyer: bestHumanOpen.buyer,
        altOpenCity: null,
        altOpenSellPrice: 0,
      });
      if (r) sc.humanOpen.push(r);
    }
  }

  const bestAnyAll = maxSellTribeAll > maxSellHumanAll ? bestTribeAll : bestHumanAll;
  const maxSellAnyAll = bestAnyAll?.price || 0;
  const bestAnyOpen = maxSellTribeOpen > maxSellHumanOpen ? bestTribeOpen : bestHumanOpen;
  const maxSellAnyOpen = bestAnyOpen?.price || 0;

  if (bestAnyAll && maxSellAnyAll > minBuyAnyAll && candBuyAnyAll.length) {
    const buyPick = pickBestSellerWithStock(candBuyAnyAll, sc.baseCtx, rules, phongTho, item);
    if (buyPick && buyPick.city.slot !== bestAnyAll.city.slot && maxSellAnyAll > buyPick.buyPrice) {
      const r = buildRouteObject({
        tt: sc.tt,
        baseCtx: sc.baseCtx,
        world: sc.world,
        item,
        buyCity: buyPick.city,
        buyPrice: buyPick.buyPrice,
        buyListing: buyPick.listing,
        sellCity: bestAnyAll.city,
        sellPrice: maxSellAnyAll,
        sellBuyer: bestAnyAll.buyer,
        altOpenCity: bestAnyOpen?.city || null,
        altOpenSellPrice: maxSellAnyOpen,
        altOpenBuyer: bestAnyOpen?.buyer || null,
      });
      if (r) sc.anyAll.push(r);
    }
  }

  if (bestAnyOpen && maxSellAnyOpen > minBuyAnyOpen && candBuyAnyOpen.length) {
    const buyPick = pickBestSellerWithStock(candBuyAnyOpen, sc.baseCtx, rules, phongTho, item);
    if (buyPick && buyPick.city.slot !== bestAnyOpen.city.slot && maxSellAnyOpen > buyPick.buyPrice) {
      const r = buildRouteObject({
        tt: sc.tt,
        baseCtx: sc.baseCtx,
        world: sc.world,
        item,
        buyCity: buyPick.city,
        buyPrice: buyPick.buyPrice,
        buyListing: buyPick.listing,
        sellCity: bestAnyOpen.city,
        sellPrice: maxSellAnyOpen,
        sellBuyer: bestAnyOpen.buyer,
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

  const SLICE_MS = 10;
  let cancelSlice = null;
  const step = () => {
    cancelSlice = null;
    if (cancelled) return;
    const curJob = ensureJob();
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const elapsed = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;

    // Pha 1: quét kệ động từng tiệm một (mỗi lát <= 10ms, nhường tức thì bằng MessageChannel không bị kẹp 4ms!)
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
      cancelSlice = scheduleMicroYield(step);
      return;
    }

    if (!curJob.itemEntries) {
      const sellersByItem = mergeSellersWithShelfCache(curJob.sc, curJob.shelfMap);
      curJob.itemEntries = [...sellersByItem.entries()];
    }

    // Pha 2: quét giá đáy/đỉnh từng món trong khung 10ms
    while (curJob.itemIdx < curJob.itemEntries.length && elapsed() < SLICE_MS) {
      const [itemId, rawSellers] = curJob.itemEntries[curJob.itemIdx];
      scanOneItemForRoutes(curJob.sc, itemId, rawSellers);
      curJob.itemIdx += 1;
    }

    if (curJob.itemIdx < curJob.itemEntries.length) {
      emitProgress(24 + (curJob.itemIdx / Math.max(1, curJob.itemEntries.length)) * 74);
      cancelSlice = scheduleMicroYield(step);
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
    try { cancelSlice?.(); } catch {}
    cancelSlice = null;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
}

function getOrComputeItemSellRecord(world, baseCtx, phongTho, humanCitiesSorted, tribeCities, item, enforceStrict = true, cacheSlot = null) {
  const sellKey = buildItemSellKey(baseCtx.run);
  const targetCache = cacheSlot === 'major' ? lastMajorItemSellCache : lastItemSellCache;
  if (targetCache.key !== sellKey || targetCache.world !== world) {
    if (cacheSlot === 'major') lastMajorItemSellCache = { key: sellKey, world, map: new Map() };
    else lastItemSellCache = { key: sellKey, world, map: new Map() };
  }
  const activeCache = cacheSlot === 'major' ? lastMajorItemSellCache : lastItemSellCache;
  const hit = activeCache.map.get(item.id);
  if (hit) return hit;

  const ctxScratch = { ...baseCtx, noi: '' };
  const sellAt = (slot) => {
    ctxScratch.noi = slot;
    return phongTho?.giaBan ? safeCall(() => phongTho.giaBan(ctxScratch, item.id), Math.round(item.gia * 0.5)) : Math.round(item.gia * 0.5);
  };

  // Sàn vốn tối thiểu: nếu thành có maxFunds < 25% giá gốc thì chắc chắn không đủ vốn mua nổi 1 món -> dừng sớm cực nhanh!
  const minFundsFloor = Math.floor((Number(item.gia) || 0) * 0.25);

  let bestHuman = null;
  let bestHumanPrice = 0;
  let bestHumanBuyer = null;
  let minHumanSell = Infinity;
  let openHuman = null;
  let openHumanPrice = 0;
  let openHumanBuyer = null;

  // Lưu thêm ứng viên giàu vốn (>= 6.000 LT và >= 20.000 LT) để tính lời thực khi bán lô lớn (vd x492) & xếp theo vốn cao!
  let richHuman = null;
  let richHumanPrice = 0;
  let richHumanBuyer = null;
  let openRichHuman = null;
  let openRichHumanPrice = 0;
  let openRichHumanBuyer = null;

  let topCapHuman = null;
  let topCapHumanPrice = 0;
  let topCapHumanBuyer = null;
  let openTopCapHuman = null;
  let openTopCapHumanPrice = 0;
  let openTopCapHumanBuyer = null;

  const betterPrice = (p, f, c, curP, curF, curC) =>
    p > curP || (p === curP && (f > curF || (f === curF && c.reachable && !curC?.reachable)));

  const betterRich = (p, f, c, curP, curF, curC) => {
    if (!curC) return true;
    // Cùng nhóm vốn lớn (>= 20k hoặc >= 6k) thì chọn giá cao hơn; khác bậc vốn thì chọn vốn lớn hơn
    const tierNew = f >= 20000 ? 3 : f >= 6000 ? 2 : f >= 1000 ? 1 : 0;
    const tierOld = curF >= 20000 ? 3 : curF >= 6000 ? 2 : curF >= 1000 ? 1 : 0;
    if (tierNew !== tierOld) return tierNew > tierOld;
    return p > curP || (p === curP && f > curF);
  };

  for (const c of humanCitiesSorted) {
    if (c.maxFunds > 0 && c.maxFunds < minFundsFloor) break;
    const raw = sellAt(c.slot);
    if (raw <= 0) continue;
    const buyer = pickBestBuyerAtCity(c, item.loai, raw, enforceStrict);
    if (!buyer || !buyer.affordable) continue;

    const sp = buyer.effectivePrice;
    const funds = buyer.funds;
    if (sp > 0 && sp < minHumanSell) minHumanSell = sp;

    if (betterPrice(sp, funds, c, bestHumanPrice, bestHumanBuyer?.funds || 0, bestHuman)) {
      bestHumanPrice = sp;
      bestHuman = c;
      bestHumanBuyer = buyer;
    }
    if (betterRich(sp, funds, c, richHumanPrice, richHumanBuyer?.funds || 0, richHuman)) {
      richHumanPrice = sp;
      richHuman = c;
      richHumanBuyer = buyer;
    }
    if (funds >= 6000 && (!topCapHuman || funds > (topCapHumanBuyer?.funds || 0) || (funds === (topCapHumanBuyer?.funds || 0) && sp > topCapHumanPrice))) {
      topCapHuman = c;
      topCapHumanPrice = sp;
      topCapHumanBuyer = buyer;
    }

    if (c.reachable) {
      if (betterPrice(sp, funds, c, openHumanPrice, openHumanBuyer?.funds || 0, openHuman)) {
        openHumanPrice = sp;
        openHuman = c;
        openHumanBuyer = buyer;
      }
      if (betterRich(sp, funds, c, openRichHumanPrice, openRichHumanBuyer?.funds || 0, openRichHuman)) {
        openRichHumanPrice = sp;
        openRichHuman = c;
        openRichHumanBuyer = buyer;
      }
      if (funds >= 6000 && (!openTopCapHuman || funds > (openTopCapHumanBuyer?.funds || 0) || (funds === (openTopCapHumanBuyer?.funds || 0) && sp > openTopCapHumanPrice))) {
        openTopCapHuman = c;
        openTopCapHumanPrice = sp;
        openTopCapHumanBuyer = buyer;
      }
    }
  }

  let bestTribe = null;
  let bestTribePrice = 0;
  let bestTribeBuyer = null;
  let openTribe = null;
  let openTribePrice = 0;
  let openTribeBuyer = null;
  for (const c of tribeCities) {
    if (c.maxFunds > 0 && c.maxFunds < minFundsFloor) continue;
    const raw = sellAt(c.slot);
    if (raw <= 0) continue;
    const buyer = pickBestBuyerAtCity(c, item.loai, raw, enforceStrict);
    if (!buyer || !buyer.affordable) continue;
    const sp = buyer.effectivePrice;
    const funds = buyer.funds;
    if (betterPrice(sp, funds, c, bestTribePrice, bestTribeBuyer?.funds || 0, bestTribe)) {
      bestTribePrice = sp;
      bestTribe = c;
      bestTribeBuyer = buyer;
    }
    if (c.reachable && betterPrice(sp, funds, c, openTribePrice, openTribeBuyer?.funds || 0, openTribe)) {
      openTribePrice = sp;
      openTribe = c;
      openTribeBuyer = buyer;
    }
  }

  const rec = {
    bestHuman,
    bestHumanPrice,
    bestHumanBuyer,
    minHumanSell,
    openHuman,
    openHumanPrice,
    openHumanBuyer,
    richHuman: richHuman || bestHuman,
    richHumanPrice: richHuman ? richHumanPrice : bestHumanPrice,
    richHumanBuyer: richHuman ? richHumanBuyer : bestHumanBuyer,
    openRichHuman: openRichHuman || openHuman,
    openRichHumanPrice: openRichHuman ? openRichHumanPrice : openHumanPrice,
    openRichHumanBuyer: openRichHuman ? openRichHumanBuyer : openHumanBuyer,
    topCapHuman: topCapHuman || richHuman || bestHuman,
    topCapHumanPrice: topCapHuman ? topCapHumanPrice : (richHuman ? richHumanPrice : bestHumanPrice),
    topCapHumanBuyer: topCapHuman ? topCapHumanBuyer : (richHuman ? richHumanBuyer : bestHumanBuyer),
    openTopCapHuman: openTopCapHuman || openRichHuman || openHuman,
    openTopCapHumanPrice: openTopCapHuman ? openTopCapHumanPrice : (openRichHuman ? openRichHumanPrice : openHumanPrice),
    openTopCapHumanBuyer: openTopCapHuman ? openTopCapHumanBuyer : (openRichHuman ? openRichHumanBuyer : openHumanBuyer),
    bestTribe,
    bestTribePrice,
    bestTribeBuyer,
    openTribe,
    openTribePrice,
    openTribeBuyer,
  };
  activeCache.map.set(item.id, rec);
  return rec;
}

function chooseBestStackTarget(cands, qty, localSell) {
  let best = null;
  for (const c of cands) {
    if (!c?.city || !c.price || !c.buyer) continue;
    const funds = c.buyer.funds || 0;
    const maxUnits = Math.floor(funds / Math.max(1, c.price));
    if (maxUnits <= 0) continue;
    const canSellQty = Math.min(qty, maxUnits);
    const realizableRevenue = canSellQty * c.price;
    const realizableExtra = Math.round(canSellQty * (c.price - localSell));
    const entry = {
      city: c.city,
      price: Math.round(c.price),
      buyer: c.buyer,
      funds,
      canSellQty,
      realizableRevenue,
      realizableExtra,
    };
    if (
      !best ||
      entry.realizableExtra > best.realizableExtra ||
      (entry.realizableExtra === best.realizableExtra &&
        (entry.canSellQty > best.canSellQty || (entry.canSellQty === best.canSellQty && entry.price > best.price)))
    ) {
      best = entry;
    }
  }
  return best;
}

function buildBagOpportunity(item, count, localSell, rec) {
  const bestAllPick = chooseBestStackTarget(
    [
      { city: rec.bestHuman, price: rec.bestHumanPrice, buyer: rec.bestHumanBuyer },
      { city: rec.richHuman, price: rec.richHumanPrice, buyer: rec.richHumanBuyer },
      { city: rec.topCapHuman, price: rec.topCapHumanPrice, buyer: rec.topCapHumanBuyer },
    ],
    count,
    localSell,
  );
  const openAllPick = chooseBestStackTarget(
    [
      { city: rec.openHuman, price: rec.openHumanPrice, buyer: rec.openHumanBuyer },
      { city: rec.openRichHuman, price: rec.openRichHumanPrice, buyer: rec.openRichHumanBuyer },
      { city: rec.openTopCapHuman, price: rec.openTopCapHumanPrice, buyer: rec.openTopCapHumanBuyer },
    ],
    count,
    localSell,
  );
  const tribePick = chooseBestStackTarget(
    [{ city: rec.bestTribe, price: rec.bestTribePrice, buyer: rec.bestTribeBuyer }],
    count,
    localSell,
  );
  const openTribePick = chooseBestStackTarget(
    [{ city: rec.openTribe, price: rec.openTribePrice, buyer: rec.openTribeBuyer }],
    count,
    localSell,
  );

  const primary = bestAllPick || tribePick;
  if (!primary) return null;

  const extraTotal = bestAllPick ? bestAllPick.realizableExtra : 0;
  const tribeExtraTotal = tribePick ? tribePick.realizableExtra : 0;
  const topPrice = Math.max(bestAllPick?.price || 0, tribePick?.price || 0);
  if (!(item.loai === 'dac_san' || Math.max(extraTotal, tribeExtraTotal) >= 20 || topPrice >= 100)) {
    return null;
  }

  const richCity = rec.topCapHuman || bestAllPick?.city || null;
  const richBuyer = rec.topCapHumanBuyer || bestAllPick?.buyer || null;
  const richPrice = Math.round(rec.topCapHumanPrice || bestAllPick?.price || 0);
  const richFunds = richBuyer?.funds || 0;
  const richCanSellQty = richPrice > 0 ? Math.min(count, Math.floor(richFunds / richPrice)) : 0;

  const openRichCity = rec.openTopCapHuman || openAllPick?.city || null;
  const openRichBuyer = rec.openTopCapHumanBuyer || openAllPick?.buyer || null;
  const openRichPrice = Math.round(rec.openTopCapHumanPrice || openAllPick?.price || 0);
  const openRichFunds = openRichBuyer?.funds || 0;
  const openRichCanSellQty = openRichPrice > 0 ? Math.min(count, Math.floor(openRichFunds / openRichPrice)) : 0;

  const useTribeAll = Boolean(tribePick && (!bestAllPick || tribePick.realizableExtra > bestAllPick.realizableExtra || (tribePick.realizableExtra === bestAllPick.realizableExtra && tribePick.price > bestAllPick.price)));
  const useTribeOpen = Boolean(openTribePick && (!openAllPick || openTribePick.realizableExtra > openAllPick.realizableExtra || (openTribePick.realizableExtra === openAllPick.realizableExtra && openTribePick.price > openAllPick.price)));

  return {
    itemId: item.id,
    itemName: item.ten || item.id,
    kind: item.loai,
    kindLabel: ITEM_KIND_LABELS[item.loai] || 'Vật phẩm',
    qty: count,
    localSell: Math.round(localSell),
    bestCitySlot: bestAllPick ? bestAllPick.city.slot : primary.city.slot,
    bestCityName: bestAllPick ? bestAllPick.city.name : primary.city.name,
    bestCityUnlocked: bestAllPick ? bestAllPick.city.unlocked : primary.city.unlocked,
    bestCitySeaBlock: bestAllPick ? bestAllPick.city.seaBlock : primary.city.seaBlock,
    bestCityReachable: bestAllPick ? bestAllPick.city.reachable : primary.city.reachable,
    bestShopName: bestAllPick ? bestAllPick.buyer.shopName : primary.buyer.shopName,
    bestShopFunds: bestAllPick ? bestAllPick.funds : primary.funds,
    bestCanSellQty: bestAllPick ? bestAllPick.canSellQty : primary.canSellQty,
    bestOffTrade: bestAllPick ? !!bestAllPick.buyer.offTrade : !!primary.buyer.offTrade,
    bestPrice: bestAllPick ? bestAllPick.price : primary.price,
    extraPerUnit: Math.round((bestAllPick ? bestAllPick.price : primary.price) - localSell),
    extraTotal,
    openCitySlot: openAllPick ? openAllPick.city.slot : '',
    openCityName: openAllPick ? openAllPick.city.name : '',
    openShopName: openAllPick ? openAllPick.buyer.shopName : '',
    openShopFunds: openAllPick ? openAllPick.funds : 0,
    openCanSellQty: openAllPick ? openAllPick.canSellQty : 0,
    openPrice: openAllPick ? openAllPick.price : 0,
    openExtraTotal: openAllPick ? openAllPick.realizableExtra : 0,
    richCitySlot: richCity ? richCity.slot : '',
    richCityName: richCity ? richCity.name : '',
    richCityUnlocked: richCity ? richCity.unlocked : false,
    richCitySeaBlock: richCity ? richCity.seaBlock : '',
    richCityReachable: richCity ? richCity.reachable : false,
    richShopName: richBuyer?.shopName || '',
    richShopFunds: richFunds,
    richPrice,
    richCanSellQty,
    richExtraTotal: Math.round(richCanSellQty * (richPrice - localSell)),
    openRichCitySlot: openRichCity ? openRichCity.slot : '',
    openRichCityName: openRichCity ? openRichCity.name : '',
    openRichShopName: openRichBuyer?.shopName || '',
    openRichShopFunds: openRichFunds,
    openRichPrice,
    openRichCanSellQty,
    openRichExtraTotal: Math.round(openRichCanSellQty * (openRichPrice - localSell)),
    tribeCitySlot: useTribeAll ? tribePick.city.slot : '',
    tribeCityName: useTribeAll ? tribePick.city.name : '',
    tribeCityUnlocked: useTribeAll ? tribePick.city.unlocked : false,
    tribeCitySeaBlock: useTribeAll ? tribePick.city.seaBlock : '',
    tribeCityReachable: useTribeAll ? tribePick.city.reachable : false,
    tribeShopName: useTribeAll ? tribePick.buyer.shopName : '',
    tribeShopFunds: useTribeAll ? tribePick.funds : 0,
    tribeCanSellQty: useTribeAll ? tribePick.canSellQty : 0,
    tribePrice: useTribeAll ? tribePick.price : 0,
    tribeExtraTotal: useTribeAll ? tribePick.realizableExtra : 0,
    openTribeSlot: useTribeOpen ? openTribePick.city.slot : '',
    openTribeName: useTribeOpen ? openTribePick.city.name : '',
    openTribeShopName: useTribeOpen ? openTribePick.buyer.shopName : '',
    openTribeShopFunds: useTribeOpen ? openTribePick.funds : 0,
    openTribeCanSellQty: useTribeOpen ? openTribePick.canSellQty : 0,
    openTribePrice: useTribeOpen ? openTribePick.price : 0,
    openTribeExtraTotal: useTribeOpen ? openTribePick.realizableExtra : 0,
  };
}

/**
 * Quét giá bán đồ trong túi 2 tầng siêu tốc (tối ưu cho túi 100–300+ món):
 * - Quét ngay trên nhóm thành/chợ lớn (Kinh đô, Thành, Phường thị, Vốn >= 6.000 LT + Sào huyệt, ~75 điểm thay vì 572)
 *   -> nhanh gấp 8–15 lần mà vẫn giữ đủ mọi điểm vốn cao thu mua thực tế!
 * - Phát sớm kết quả top đầu (onPartial) sau 28 món giá trị cao nhất (< 35ms) để hiện bảng tức thì, rồi quét tiếp phần còn lại bằng MessageChannel.
 */
export function startBagScan(tt, onDone, onProgress = null, onPartial = null) {
  const world = tt?.game?.env?.world;
  const content = tt?.content;
  const baseCtx = tt?.game?.readCtx?.();
  if (!world || !content || !baseCtx?.run) {
    return scheduleMicroYield(() => { try { onDone([]); } catch {} });
  }

  const phongTho = getLocalCustoms(tt);
  const enforceStrict = Boolean(tt.core?.['encounter/shop/funds']);
  const cities = collectTradingCities(tt, baseCtx, world, content);
  const currentSlot = baseCtx.run.viTri || baseCtx.noi || '';
  const allHuman = cities.filter((c) => !c.isTribe);
  const majorOnly = allHuman.filter(
    (c) => c.kind === 'kinh_do' || c.kind === 'thanh' || c.kind === 'phuong_thi' || c.slot === currentSlot,
  );
  // Trên bản đồ lớn (> 20 điểm), dùng trực tiếp ~55 thành/chợ lớn (Vốn 6.000–30.000 LT) để mở tức thì kể cả khi túi có 250+ món
  const useMajorPool = cities.length > 20 && majorOnly.length >= 5;
  const humanPoolSorted = (useMajorPool ? majorOnly : allHuman).sort((a, b) => (b.maxFunds || 0) - (a.maxFunds || 0));
  const tribeCities = cities.filter((c) => c.isTribe);
  const cacheSlot = useMajorPool ? 'major' : null;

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
  // Ưu tiên quét các món tổng giá trị cao trước để top 24 món hiện ra chính xác ngay đợt đầu
  bagEntries.sort((a, b) => (b.item.gia * b.count) - (a.item.gia * a.count));

  const bagOpportunities = [];
  const pushEntry = ({ count, item }) => {
    const rec = getOrComputeItemSellRecord(world, baseCtx, phongTho, humanPoolSorted, tribeCities, item, enforceStrict, cacheSlot);
    const localSell = sellAtLocal(item);
    const opp = buildBagOpportunity(item, count, localSell, rec);
    if (opp) bagOpportunities.push(opp);
  };

  const sortOpps = (arr) => arr.sort(
    (a, b) =>
      Math.max(b.extraTotal, b.tribeExtraTotal) - Math.max(a.extraTotal, a.tribeExtraTotal) ||
      Math.max(b.bestShopFunds, b.tribeShopFunds) - Math.max(a.bestShopFunds, a.tribeShopFunds) ||
      Math.max(b.bestPrice, b.tribePrice) - Math.max(a.bestPrice, a.tribePrice),
  );

  const finish = () => {
    sortOpps(bagOpportunities);
    try { onDone(bagOpportunities.slice(0, 80)); } catch {}
  };

  // Chạy ngay lát đầu tiên (tối đa 16ms hoặc 28 món top đầu) -> túi thường xong ngay, túi 250 món hiện ngay top đầu < 40ms!
  let idx = 0;
  const tStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
  while (idx < bagEntries.length && (idx < 28 || ((typeof performance !== 'undefined' ? performance.now() : Date.now()) - tStart) < 16)) {
    pushEntry(bagEntries[idx]);
    idx += 1;
    if (((typeof performance !== 'undefined' ? performance.now() : Date.now()) - tStart) >= 22) break;
  }

  if (idx >= bagEntries.length) {
    return scheduleMicroYield(finish);
  }

  let cancelled = false;
  let cancelSlice = null;
  let lastPct = -1;
  if (typeof onPartial === 'function' && bagOpportunities.length > 0) {
    const snap = sortOpps(bagOpportunities.slice()).slice(0, 40);
    scheduleMicroYield(() => {
      if (!cancelled) {
        try { onPartial(snap, Math.round((idx / bagEntries.length) * 100)); } catch {}
      }
    });
  }

  const step = () => {
    cancelSlice = null;
    if (cancelled) return;
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const elapsed = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
    while (idx < bagEntries.length && elapsed() < 10) {
      pushEntry(bagEntries[idx]);
      idx += 1;
    }
    if (idx < bagEntries.length) {
      const pct = Math.min(99, Math.round((idx / bagEntries.length) * 100));
      if (pct !== lastPct) {
        lastPct = pct;
        try { onProgress?.(pct); } catch {}
      }
      cancelSlice = scheduleMicroYield(step);
      return;
    }
    finish();
  };
  cancelSlice = scheduleMicroYield(step);
  return () => {
    cancelled = true;
    try { cancelSlice?.(); } catch {}
    cancelSlice = null;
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
  const phongTho = getLocalCustoms(tt);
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
    const enforceStrict = Boolean(tt.core?.['encounter/shop/funds']);
    const humanSorted = humanCities.slice().sort((a, b) => (b.maxFunds || 0) - (a.maxFunds || 0));
    const bagHumanPool = fullScan
      ? humanSorted
      : [...new Map([...hubs, ...humanSorted.filter((c) => c.reachable).slice(0, 12)].map((c) => [c.slot, c])).values()]
          .sort((a, b) => (b.maxFunds || 0) - (a.maxFunds || 0));
    const bagTribePool = fullScan ? tribeCities : [];

    for (const [id, qty] of Object.entries(bag)) {
      const count = Number(qty) || 0;
      if (count <= 0) continue;
      const item = content.items?.get?.(id);
      if (!item || !item.gia || item.pham_cap === 8) continue;
      const localSell = currentSlot ? sellAt(currentSlot, id, item.gia) : 0;

      if (fullScan) {
        const rec = getOrComputeItemSellRecord(world, baseCtx, phongTho, humanSorted, tribeCities, item, enforceStrict);
        const opp = buildBagOpportunity(item, count, localSell, rec);
        if (opp) bagOpportunities.push(opp);
      } else {
        let bestHuman = null;
        let bestHumanPrice = 0;
        let bestHumanBuyer = null;
        let openHuman = null;
        let openHumanPrice = 0;
        let openHumanBuyer = null;
        for (const c of bagHumanPool) {
          const raw = sellAt(c.slot, id, item.gia);
          if (raw <= 0) continue;
          const buyer = pickBestBuyerAtCity(c, item.loai, raw, enforceStrict);
          if (!buyer || !buyer.affordable) continue;
          const sp = buyer.effectivePrice;
          if (sp > bestHumanPrice || (sp === bestHumanPrice && (buyer.funds > (bestHumanBuyer?.funds || 0) || (c.reachable && !bestHuman?.reachable)))) {
            bestHumanPrice = sp;
            bestHuman = c;
            bestHumanBuyer = buyer;
          }
          if (c.reachable && (sp > openHumanPrice || (sp === openHumanPrice && buyer.funds > (openHumanBuyer?.funds || 0)))) {
            openHumanPrice = sp;
            openHuman = c;
            openHumanBuyer = buyer;
          }
        }
        const rec = {
          bestHuman,
          bestHumanPrice,
          bestHumanBuyer,
          openHuman,
          openHumanPrice,
          openHumanBuyer,
          richHuman: bestHuman,
          richHumanPrice: bestHumanPrice,
          richHumanBuyer: bestHumanBuyer,
          openRichHuman: openHuman,
          openRichHumanPrice: openHumanPrice,
          openRichHumanBuyer: openHumanBuyer,
          topCapHuman: bestHuman,
          topCapHumanPrice: bestHumanPrice,
          topCapHumanBuyer: bestHumanBuyer,
          openTopCapHuman: openHuman,
          openTopCapHumanPrice: openHumanPrice,
          openTopCapHumanBuyer: openHumanBuyer,
          bestTribe: null,
          bestTribePrice: 0,
          bestTribeBuyer: null,
          openTribe: null,
          openTribePrice: 0,
          openTribeBuyer: null,
        };
        const opp = buildBagOpportunity(item, count, localSell, rec);
        if (opp) bagOpportunities.push(opp);
      }
    }
    bagOpportunities.sort(
      (a, b) =>
        Math.max(b.extraTotal, b.tribeExtraTotal) - Math.max(a.extraTotal, a.tribeExtraTotal) ||
        Math.max(b.bestShopFunds, b.tribeShopFunds) - Math.max(a.bestShopFunds, a.tribeShopFunds) ||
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
const SINGLE_ITEM_TRADE_KINDS = new Set(['dac_san', 'linh_duoc', 'yeu_tai', 'nguyen_lieu', 'dan_duoc', 'phu_luc', 'phap_khi', 'cong_phap']);

function buildSingleItemTipMemoKey(r) {
  return `${r.seed ?? 0}|${Math.floor((Number(r.nam) || 1000) * 4)}|${r.viTri || ''}|${r.vungDaMo?.length ?? 0}|${r.daKhamPha?.length ?? 0}|${r.nhanVat?.canhGioi ?? 0}|${buildShopFundsSig(r)}`;
}

export function peekSingleItemPrice(tt, itemId) {
  const world = tt?.game?.env?.world;
  const content = tt?.content;
  const r = tt?.state?.()?.run;
  if (!world || !content || !r || !itemId) return { hit: true, value: null };
  const item = content.items?.get?.(itemId);
  if (!item || !item.gia || item.pham_cap === 8 || !SINGLE_ITEM_TRADE_KINDS.has(item.loai)) {
    return { hit: true, value: null };
  }
  const tipMemoKey = buildSingleItemTipMemoKey(r);
  if (lastSingleItemMemo.key === tipMemoKey && lastSingleItemMemo.world === world && lastSingleItemMemo.map.has(itemId)) {
    return { hit: true, value: lastSingleItemMemo.map.get(itemId) };
  }
  return { hit: false, value: null };
}

export function inspectSingleItemPrice(tt, itemId) {
  const world = tt?.game?.env?.world;
  const content = tt?.content;
  const baseCtx = tt?.game?.readCtx?.();
  if (!world || !content || !baseCtx?.run || !itemId) return null;

  const item = content.items?.get?.(itemId);
  if (!item || !item.gia || item.pham_cap === 8) return null;
  if (!SINGLE_ITEM_TRADE_KINDS.has(item.loai)) return null;

  const r = baseCtx.run;
  const tipMemoKey = buildSingleItemTipMemoKey(r);
  if (lastSingleItemMemo.key === tipMemoKey && lastSingleItemMemo.world === world && lastSingleItemMemo.map.has(itemId)) {
    return lastSingleItemMemo.map.get(itemId);
  }
  if (lastSingleItemMemo.key !== tipMemoKey || lastSingleItemMemo.world !== world) {
    lastSingleItemMemo = { key: tipMemoKey, world, map: new Map(), cities: null, humanCitiesSorted: null, tribeCities: null, wIdx: null };
  }

  const phongTho = getLocalCustoms(tt);
  const enforceStrict = Boolean(tt.core?.['encounter/shop/funds']);
  if (!lastSingleItemMemo.wIdx) {
    lastSingleItemMemo.wIdx = getWorldIndex(tt, baseCtx, world, content);
  }
  if (!lastSingleItemMemo.cities) {
    const rawCities = collectTradingCities(tt, baseCtx, world, content);
    lastSingleItemMemo.cities = rawCities;
    lastSingleItemMemo.humanCitiesSorted = rawCities.filter((c) => !c.isTribe).sort((a, b) => (b.maxFunds || 0) - (a.maxFunds || 0));
    lastSingleItemMemo.tribeCities = rawCities.filter((c) => c.isTribe);
  }
  const wIdx = lastSingleItemMemo.wIdx;
  const cities = lastSingleItemMemo.cities;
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

  const curCityObj = curSlot ? cities.find((c) => c.slot === curSlot) : null;
  const rawLocalSell = curSlot ? Math.round(sellAt(curSlot)) : 0;
  const localBuyer = curCityObj && rawLocalSell > 0 ? pickBestBuyerAtCity(curCityObj, item.loai, rawLocalSell, enforceStrict) : null;
  const localSell = localBuyer ? localBuyer.effectivePrice : rawLocalSell;
  const localBuy = curSlot ? Math.round(buyAt(curSlot, 1)) : 0;
  const humanCitiesSorted = lastSingleItemMemo.humanCitiesSorted;
  const tribeCities = lastSingleItemMemo.tribeCities;
  const {
    bestHuman,
    bestHumanPrice,
    bestHumanBuyer,
    minHumanSell,
    openHuman,
    openHumanPrice,
    openHumanBuyer,
    bestTribe,
    bestTribePrice,
    bestTribeBuyer,
  } = getOrComputeItemSellRecord(world, baseCtx, phongTho, humanCitiesSorted, tribeCities, item, enforceStrict);

  const primary = bestHuman || bestTribe;
  const primaryPrice = bestHuman ? bestHumanPrice : bestTribePrice;
  const primaryBuyer = bestHuman ? bestHumanBuyer : bestTribeBuyer;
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
  const localAffordable = !localBuyer || localBuyer.affordable;
  const isLocalPeak = Boolean(localSell > 0 && localAffordable && extra <= 5 && spread >= 15);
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
    bestShopName: primaryBuyer?.shopName || primary.richestShopName || '',
    bestShopFunds: primaryBuyer?.funds ?? primary.maxFunds ?? 0,
    bestPrice: Math.round(primaryPrice),
    minHumanSell: Number.isFinite(minHumanSell) ? Math.round(minHumanSell) : 0,
    isLocalPeak,
    openCityName: openHuman && openHuman.slot !== primary.slot ? openHuman.name : '',
    openShopName: openHuman && openHuman.slot !== primary.slot ? (openHumanBuyer?.shopName || openHuman.richestShopName || '') : '',
    openShopFunds: openHuman && openHuman.slot !== primary.slot ? (openHumanBuyer?.funds ?? openHuman.maxFunds ?? 0) : 0,
    openPrice: openHuman && openHuman.slot !== primary.slot ? Math.round(openHumanPrice) : 0,
    openExtra: openHuman && openHuman.slot !== primary.slot ? openExtra : 0,
    tribeCityName: tribeBeatsHuman ? bestTribe.name : '',
    tribeCitySlot: tribeBeatsHuman ? bestTribe.slot : '',
    tribeShopFunds: tribeBeatsHuman ? (bestTribeBuyer?.funds ?? bestTribe.maxFunds ?? 0) : 0,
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
  if (lastSingleItemMemo.map.size > 600) lastSingleItemMemo.map.clear();
  lastSingleItemMemo.map.set(itemId, out);
  return out;
}

/**
 * Tra giá bán CAO NHẤT trên toàn bản đồ cho BẤT KỲ vật phẩm bán được nào (dùng cho nút "Bán cao nhất · Gian Thương"
 * tích hợp ngay trong Bán nhanh gốc của game & Dọn kho 1-click). Luôn trả về { price, cityName } hợp lệ.
 */
// Bộ đệm O(1) cho giá bán đỉnh & tóm tắt thị trường thành hiện tại (giảm lặp quét 20+ thành mỗi lần bấm lọc/đổi màn)
let peakSellMemoKey = '';
const peakSellMemoMap = new Map();
let placeMarketMemo = { key: '', ts: 0, value: null };

export function resolvePeakSellPrice(tt, itemId) {
  const content = tt?.content;
  const item = content?.items?.get?.(itemId);
  if (!item || (Number(item.gia) || 0) <= 0) return { price: 0, cityName: '' };
  const fallbackPrice = Math.max(1, Math.round(Number(item.gia) * 0.6));
  const world = tt?.game?.env?.world;
  const baseCtx = tt?.game?.readCtx?.();
  if (!world || !baseCtx?.run) return { price: fallbackPrice, cityName: 'Chợ thương hội' };

  const curKey = `${baseCtx.run.seed || ''}|${Math.floor(Number(baseCtx.run.nam) || 0)}|${baseCtx.run.vungDaMo?.length ?? 0}`;
  if (curKey !== peakSellMemoKey) {
    peakSellMemoKey = curKey;
    peakSellMemoMap.clear();
  }
  const hit = peakSellMemoMap.get(itemId);
  if (hit) return hit;

  const phongTho = tt.core?.['world/local_customs'] || tt.core?.['world/phong_tho'];
  const sellFn = phongTho?.sellPrice || phongTho?.giaBan;
  if (!sellFn) return { price: fallbackPrice, cityName: 'Chợ thương hội' };

  const cities = collectTradingCities(tt, baseCtx, world, content);
  if (!cities.length) return { price: fallbackPrice, cityName: 'Chợ thương hội' };

  let bestPrice = 0;
  let bestCityName = 'Chợ thương hội';
  try {
    const humanCities = cities.filter((c) => !c.isTribe);
    const tribeCities = cities.filter((c) => c.isTribe);
    const rec = getOrComputeItemSellRecord(world, baseCtx, {
      giaBan: (ctx, id, base, off) => sellFn(ctx, id, base, off),
      sellPrice: sellFn,
    }, humanCities, tribeCities, item, false);
    if (rec?.bestHuman && rec.bestHumanPrice > bestPrice) {
      bestPrice = Math.round(rec.bestHumanPrice);
      bestCityName = rec.bestHuman.name;
    }
    if (rec?.bestTribe && rec.bestTribePrice > bestPrice) {
      bestPrice = Math.round(rec.bestTribePrice);
      bestCityName = rec.bestTribe.name;
    }
  } catch {}

  if (bestPrice <= 0) {
    const ctxScratch = { ...baseCtx, noi: baseCtx.run.viTri || baseCtx.noi || '' };
    for (const c of cities.slice(0, 24)) {
      ctxScratch.noi = c.slot;
      const p = Math.round(safeCall(() => sellFn(ctxScratch, itemId, undefined, 0), 0));
      if (p > bestPrice) {
        bestPrice = p;
        bestCityName = c.name;
      }
    }
  }
  const out = { price: Math.max(fallbackPrice, bestPrice), cityName: bestCityName };
  if (peakSellMemoMap.size > 512) peakSellMemoMap.clear();
  peakSellMemoMap.set(itemId, out);
  return out;
}

/**
 * Tóm tắt nhanh cơ hội mua/bán & tồn kho các tiệm ngay tại thành thị người chơi đang bước vào (dùng cho placeInfo).
 */
export function inspectCurrentPlaceMarket(tt) {
  const r = tt?.state?.()?.run;
  const now = Date.now();
  const pKey = r ? `${r.seed || ''}|${Math.floor(Number(r.nam) || 0)}|${r.viTri || ''}|${r.vungDaMo?.length ?? 0}` : '';
  if (pKey && placeMarketMemo.key === pKey && now - placeMarketMemo.ts < 1500) {
    return placeMarketMemo.value;
  }

  // Dùng skipBag: true để tuyệt đối không quét đồng bộ 700+ ô túi đồ × 17 thành mỗi khi di chuyển / thoát event!
  const data = analyzeMarkets(tt, { fullScan: false, skipBag: true });
  if (!data.currentCity) {
    placeMarketMemo = { key: pKey, ts: now, value: null };
    return null;
  }
  const curSlot = data.currentCity.slot;
  const curNation = data.currentCity.nation;

  const buyHere = data.routes.filter((r) => r.fromSlot === curSlot || (curNation && tt.game?.env?.world?.info?.(r.fromSlot)?.quocGia === curNation)).slice(0, 2);
  // Chỉ lấy gợi ý bán đồ trong túi từ bộ đệm sẵn có (0ms), không tính lại đồng bộ lúc vừa tới nơi
  const cachedBag = lastFullMemo?.value?.bagOpportunities || [];
  const sellHereBag = cachedBag.filter((b) => b.bestCitySlot === curSlot || b.openCitySlot === curSlot).slice(0, 2);
  const localGluts = data.glutAlerts.filter((g) => g.slot === curSlot);
  const localShops = inspectCityShops(tt, curSlot);

  const result = {
    city: data.currentCity,
    buyHere,
    sellHereBag,
    localGluts,
    localShops,
    topGlobalRoute: data.routes.find((r) => r.fromReachable && r.toReachable) || data.routes[0] || null,
  };
  placeMarketMemo = { key: pKey, ts: now, value: result };
  return result;
}
