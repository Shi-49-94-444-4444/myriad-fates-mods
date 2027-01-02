// Quản lý cấu hình (toàn cục & theo từng kiếp), áp dụng bội số tức thì qua balance/override & khóa cứng chống hạ ô kho gây mất đồ

export const MOD_ID = 'thien_dao_chinh_sua';
const KEY_GLOBAL = `mod:${MOD_ID}:global`;
const KEY_SCOPE = `mod:${MOD_ID}:scope`; // 'run' | 'global'

export const MULT_STEPS = [1, 2, 3, 4, 5, 10];
export const FUNDS_MULT_STEPS = [
  { value: 1, label: '×1' },
  { value: 2, label: '×2' },
  { value: 5, label: '×5' },
  { value: 10, label: '×10' },
  { value: 25, label: '×25' },
  { value: 50, label: '×50' },
  { value: 100, label: '×100' },
  { value: 10000, label: 'Vô hạn' },
];

export function createDefaultSettings() {
  return {
    // 1. Cước lực
    travelMult: 1,
    // 2. Túi đồ & 5 loại kho chứa (tách riêng rõ ràng)
    bagBaseMult: 1,
    bagRingMult: 1,
    bagVehicleMult: 1,
    caveStorageMult: 1,
    familiarBagMult: 1,
    // 3. Rơi đồ tách 2 trục + hàng bán & vốn thu mua tại tiệm
    lootQtyMult: 1,
    lootQualMult: 1,
    shopStockMult: 1,
    shopStockStack: false,
    shopFundsMult: 1,
    // 4. Công tắc Đạo Luật
    breakthrough100: false,
    craftTop100: false,
    godMode: false,
    dmgMult: 1,
    noDrugResist: false,
    zeroYearTravel: false,
    fullFog: false,
    // 5. Kho Thông Minh & Túi Đồ Ma Pháp
    quickDepositBtn: true,
    magicCraftFromStorage: false,
    noSellFromStorage: true,
  };
}

export function loadScope() {
  try {
    return localStorage.getItem(KEY_SCOPE) === 'global' ? 'global' : 'run';
  } catch {
    return 'run';
  }
}

export function saveScope(scope) {
  try {
    localStorage.setItem(KEY_SCOPE, scope === 'global' ? 'global' : 'run');
  } catch {}
}

export function loadGlobalSettings() {
  const base = createDefaultSettings();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY_GLOBAL) || 'null');
    if (raw && typeof raw === 'object') return { ...base, ...raw };
  } catch {}
  return base;
}

export function saveGlobalSettings(cfg) {
  try {
    localStorage.setItem(KEY_GLOBAL, JSON.stringify(cfg));
  } catch {}
}

// Trạng thái đang chạy thực tế trong phiên hiện tại
export const runtime = {
  cfg: loadGlobalSettings(),
  baseBal: null,
};

// Đọc cấu hình hiệu lực của kiếp hiện tại (ưu tiên cấu hình riêng lưu trong save nếu có, hỗ trợ cả khóa gộp thien_dao_dai_tu lẫn khóa độc lập)
export function resolveActiveSettings(run) {
  const globalCfg = loadGlobalSettings();
  const savedInRun = run?.modData?.thien_dao_dai_tu?.cfg || run?.modData?.[MOD_ID]?.cfg;
  if (savedInRun && typeof savedInRun === 'object') {
    return { ...globalCfg, ...savedInRun };
  }
  return globalCfg;
}

// =========================================================================
// CHỤP NGUYÊN BẢN HẰNG CÂN BẰNG GỐC (CHỈ 1 LẦN KHI KHỞI ĐỘNG)
// =========================================================================
function deepClone(v) {
  return JSON.parse(JSON.stringify(v));
}

export function captureBaseBalance(tt) {
  if (runtime.baseBal) return runtime.baseBal;
  const c = tt.core || {};
  const cult = c['balance/cultivation'] || {};
  const fam = c['balance/familiar'] || {};
  const loot = c['balance/loot'] || {};
  const combat = c['balance/combat'] || {};
  const travel = c['balance/travel'] || {};

  runtime.baseBal = {
    SUC_CHUA_GOC: Number(cult.SUC_CHUA_GOC ?? cult.BAG_BASE) || 40,
    KHO_SUC_CHUA: Number(cult.STORAGE_CAPACITY ?? cult.KHO_SUC_CHUA) || 50,
    FAMILIAR_BAG_MAX: Number(fam.FAMILIAR_BAG_MAX) || 25,
    FAMILIAR_BAG_UPGRADES: Array.isArray(fam.FAMILIAR_BAG_UPGRADES) ? deepClone(fam.FAMILIAR_BAG_UPGRADES) : [{ add: 5 }, { add: 5 }, { add: 5 }],
    TRAVEL_MIN_YEARS: Number(travel.TRAVEL_MIN_YEARS) || 0.02,
    // Trục 1 — Sản lượng rơi
    LOOT_STACK: loot.LOOT_STACK ? deepClone(loot.LOOT_STACK) : { nguyen_lieu: [1, 2], linh_duoc: [1, 2] },
    BEAST_CORE_DROP: loot.BEAST_CORE_DROP ? deepClone(loot.BEAST_CORE_DROP) : { thuong: { chac: 0, them: 0.3 }, tinh_anh: { chac: 0, them: 0.6 }, boss: { chac: 1, them: 0.5 } },
    LOOT_BUDGET: loot.LOOT_BUDGET ? deepClone(loot.LOOT_BUDGET) : { lau_la: 1, thuong: 2.5, tinh_anh: 6, boss: 15 },
    LOOT_MAX_ROLLS: Number(loot.LOOT_MAX_ROLLS) || 2,
    LOOT_MAX_KINDS: Number(loot.LOOT_MAX_KINDS) || 4,
    // Trục 2 — Cơ duyên & Phẩm chất rơi
    RARE_DROP_CHANCE: Array.isArray(combat.RARE_DROP_CHANCE) ? deepClone(combat.RARE_DROP_CHANCE) : [1, 0.7, 0.4, 0.1, 0.062, 0.044, 0.026, 0.013],
    LOOT_JACKPOT_CHANCE: loot.LOOT_JACKPOT_CHANCE ? deepClone(loot.LOOT_JACKPOT_CHANCE) : { lau_la: 0.0088, thuong: 0.026, tinh_anh: 0.075, boss: 0.088 },
    LOOT_JACKPOT_UP_CHANCE: Number(loot.LOOT_JACKPOT_UP_CHANCE) || 0.1,
    LOOT_HIGH_GRADE_FACTOR: Number(loot.LOOT_HIGH_GRADE_FACTOR) || 0.5,
    ENEMY_HIGH_ITEM: combat.ENEMY_HIGH_ITEM ? deepClone(combat.ENEMY_HIGH_ITEM) : { crafter: 0.3, crafterTier: 2, standing: 0.1, boss: 0.15, elite: 0.05 },
    BEAST_PART_DROP: loot.BEAST_PART_DROP ? deepClone(loot.BEAST_PART_DROP) : { lau_la: 0.3, thuong: 0.5, tinh_anh: 0.8, boss: 0.7 },
    EGG_DROP_CHANCE: fam.EGG_DROP_CHANCE ? deepClone(fam.EGG_DROP_CHANCE) : { thuong: 0.03, tinh_anh: 0.1, boss: 0.35, than_thu: 0.15 },
  };
  return runtime.baseBal;
}

// =========================================================================
// ÁP DỤNG TRỰC TIẾP CÁC BỘI SỐ VÀO ENGINE (ĂN NGAY KHÔNG CẦN TẢI LẠI GAME)
// =========================================================================
export function applyLiveBalance(tt, cfg) {
  runtime.cfg = { ...createDefaultSettings(), ...cfg };
  const base = captureBaseBalance(tt);
  const ov = tt.core?.['balance/override'];
  if (!ov?.applyOne) return;

  const set = (k, v) => {
    try { ov.applyOne(k, v); } catch {}
  };

  // 1. Cước lực (sàn thời gian đi ngắn giảm tương ứng)
  const tm = Math.max(1, Number(runtime.cfg.travelMult) || 1);
  set('travel.TRAVEL_MIN_YEARS', runtime.cfg.zeroYearTravel ? 0 : Math.max(0.001, Number((base.TRAVEL_MIN_YEARS / tm).toFixed(4))));

  // 2. Kho Động phủ & Ngự Linh Đại (0.3.7d dùng khóa chuẩn cultivation.STORAGE_CAPACITY)
  const cm = Math.max(1, Number(runtime.cfg.caveStorageMult) || 1);
  const nextCaveBase = Math.round(base.KHO_SUC_CHUA * cm);
  set('cultivation.STORAGE_CAPACITY', nextCaveBase);

  const fm = Math.max(1, Number(runtime.cfg.familiarBagMult) || 1);
  set('familiar.FAMILIAR_BAG_MAX', Math.round(base.FAMILIAR_BAG_MAX * fm));

  // 3. Trục 1 — Sản lượng rơi: giữ bảng gốc 1x để tránh nhân đúp, việc nhân xN thống nhất
  // qua một điểm nối duy nhất (add_item + roi_quy + nhanVaoTui nguồn loot/harvest) trong actions.js
  set('loot.LOOT_STACK', deepClone(base.LOOT_STACK));
  set('loot.BEAST_CORE_DROP', deepClone(base.BEAST_CORE_DROP));
  set('loot.LOOT_BUDGET', deepClone(base.LOOT_BUDGET));
  set('loot.LOOT_MAX_ROLLS', base.LOOT_MAX_ROLLS);
  set('loot.LOOT_MAX_KINDS', base.LOOT_MAX_KINDS);

  // 4. Trục 2 — Cơ duyên & Phẩm chất rơi (nhân trực tiếp tỉ lệ gốc, trần <= 100%)
  const rm = Math.max(1, Number(runtime.cfg.lootQualMult) || 1);
  set('combat.RARE_DROP_CHANCE', base.RARE_DROP_CHANCE.map((p) => Math.min(1, Number((p * rm).toFixed(4)))));

  const nextJp = {};
  for (const [rank, val] of Object.entries(base.LOOT_JACKPOT_CHANCE)) {
    nextJp[rank] = Math.min(0.95, Number((val * rm).toFixed(4)));
  }
  set('loot.LOOT_JACKPOT_CHANCE', nextJp);
  set('loot.LOOT_JACKPOT_UP_CHANCE', Math.min(0.9, Number((base.LOOT_JACKPOT_UP_CHANCE * rm).toFixed(4))));
  set('loot.LOOT_HIGH_GRADE_FACTOR', Number((base.LOOT_HIGH_GRADE_FACTOR * rm).toFixed(3)));

  const nextEnemyHigh = {};
  for (const [k, val] of Object.entries(base.ENEMY_HIGH_ITEM)) {
    nextEnemyHigh[k] = k === 'crafterTier' ? val : Math.min(1, Number((val * rm).toFixed(4)));
  }
  set('combat.ENEMY_HIGH_ITEM', nextEnemyHigh);

  const nextPart = {};
  for (const [k, val] of Object.entries(base.BEAST_PART_DROP)) {
    nextPart[k] = Math.min(1, Number((val * rm).toFixed(4)));
  }
  set('loot.BEAST_PART_DROP', nextPart);

  const nextEgg = {};
  for (const [k, val] of Object.entries(base.EGG_DROP_CHANCE)) {
    nextEgg[k] = Math.min(0.95, Number((val * rm).toFixed(4)));
  }
  set('familiar.EGG_DROP_CHANCE', nextEgg);
}

// =========================================================================
// TÍNH SỨC CHỨA & KIỂM TRA KHÓA AN TOÀN CHỐNG GIẢM GÂY MẤT ĐỒ
// =========================================================================
export function computeBagParts(nv, content, cfg) {
  const base = runtime.baseBal?.SUC_CHUA_GOC ?? 40;
  const baseSlots = Math.round(base * (cfg.bagBaseMult || 1));
  const rebirthSlots = nv?.oTuiThem || 0;

  let ringBase = 0;
  const ringId = nv?.trangBi?.tru_vat;
  if (ringId && (nv.tuiDo?.[ringId] || 0) > 0) {
    ringBase = content?.items?.get?.(ringId)?.tru_vat || 0;
  }
  const ringSlots = Math.round(ringBase * (cfg.bagRingMult || 1));

  let vehBase = 0;
  const vehId = nv?.trangBi?.phuong_tien;
  if (vehId && (nv.tuiDo?.[vehId] || 0) > 0) {
    const it = content?.items?.get?.(vehId);
    if (it && (it.canh_gioi ?? 0) <= (nv.canhGioi ?? 0)) {
      vehBase = it.tui || 0;
    }
  }
  const vehSlots = Math.round(vehBase * (cfg.bagVehicleMult || 1));

  return {
    baseSlots,
    rebirthSlots,
    ringBase,
    ringSlots,
    vehBase,
    vehSlots,
    total: baseSlots + rebirthSlots + ringSlots + vehSlots,
    used: Object.entries(nv?.tuiDo || {}).filter(([, c]) => c > 0).length,
  };
}

function calcSingleCaveCap(dp, mult) {
  const base = Math.round((runtime.baseBal?.KHO_SUC_CHUA ?? 50) * (mult || 1));
  const upg = Math.max(0, Math.min(7, Math.floor(Number(dp?.storageLevel) || 0))) * 10;
  const extra = Math.max(0, Math.floor(Number(dp?.extraStorageSlots) || 0));
  const bonus = dp?.__tddtPortable ? Math.max(0, Math.floor(Number(dp.__tddtBonusSlots) || 0)) : 0;
  return base + upg + extra + bonus;
}

export function getCaveStorageUsage(run, meta = null) {
  const mult = runtime.cfg.caveStorageMult || 1;
  const baseCap = Math.round((runtime.baseBal?.KHO_SUC_CHUA ?? 50) * mult);
  let maxUsed = 0;
  let mapCaveCount = 0;
  let maxMapCap = baseCap;
  const caves = [];

  for (const nc of Object.values(run?.noiChon || {})) {
    if (nc?.chuNhan === 'nguoi_choi' && nc.dongPhu) {
      mapCaveCount++;
      const used = Object.entries(nc.dongPhu.kho || {}).filter(([, c]) => c > 0).length;
      const cap = calcSingleCaveCap(nc.dongPhu, mult);
      caves.push({ dp: nc.dongPhu, used, cap, isPortable: false });
      if (used > maxUsed) maxUsed = used;
      if (cap > maxMapCap) maxMapCap = cap;
    }
  }

  let hasPortable = false;
  let portableUsed = 0;
  let portableCap = baseCap;
  const pCave = meta?.shiLuanHoiCave?.founded ? meta.shiLuanHoiCave.portableCave : null;
  if (pCave && typeof pCave === 'object') {
    hasPortable = true;
    portableUsed = Object.entries(pCave.kho || {}).filter(([, c]) => c > 0).length;
    portableCap = calcSingleCaveCap(pCave, mult);
    caves.push({ dp: pCave, used: portableUsed, cap: portableCap, isPortable: true });
    if (portableUsed > maxUsed) maxUsed = portableUsed;
  }

  const caveCount = mapCaveCount + (hasPortable ? 1 : 0);
  const cap = hasPortable && mapCaveCount === 0 ? portableCap : Math.max(maxMapCap, portableCap);
  return { maxUsed, caveCount, mapCaveCount, hasPortable, portableUsed, portableCap, cap, baseCap, caves };
}

export function getFamiliarBagUsage(run) {
  const nv = run?.nhanVat;
  const used = Array.isArray(nv?.familiars) ? nv.familiars.length : 0;
  const base = runtime.baseBal?.FAMILIAR_BAG_MAX ?? 25;
  const upgrades = runtime.baseBal?.FAMILIAR_BAG_UPGRADES || [];
  const lvl = nv?.familiarBagLevel || 0;
  let extra = 0;
  for (let i = 0; i < Math.min(lvl, upgrades.length); i++) extra += upgrades[i]?.add || 0;
  const cap = Math.round(base * (runtime.cfg.familiarBagMult || 1)) + extra;
  return { used, extra, cap };
}

/**
 * Kiểm tra xem có được phép chỉnh bội số kho `field` sang `nextMult` hay không.
 * Trả về chuỗi lý do chặn nếu sức chứa mới nhỏ hơn số ô đang chứa đồ thực tế!
 */
export function checkStorageLockReason(run, content, field, nextMult, meta = null) {
  if (!run?.nhanVat) return '';
  const curVal = runtime.cfg[field] || 1;
  if (nextMult >= curVal) return '';

  const testCfg = { ...runtime.cfg, [field]: nextMult };
  if (field === 'bagBaseMult' || field === 'bagRingMult' || field === 'bagVehicleMult') {
    const parts = computeBagParts(run.nhanVat, content, testCfg);
    if (parts.total < parts.used) {
      const diff = parts.used - parts.total;
      return `Đang chứa ${parts.used} ô trong túi, hạ xuống x${nextMult} chỉ còn ${parts.total} ô — cần cất hoặc bán bớt ít nhất ${diff} món trước.`;
    }
  } else if (field === 'caveStorageMult') {
    const cave = getCaveStorageUsage(run, meta);
    for (const entry of cave.caves) {
      const nextCap = calcSingleCaveCap(entry.dp, nextMult);
      if (nextCap < entry.used) {
        const label = entry.isPortable ? 'Kho Động Phủ Luân Hồi' : 'Kho động phủ';
        return `${label} đang chứa ${entry.used} ô, hạ xuống x${nextMult} chỉ còn ${nextCap} ô — cần lấy bớt ${entry.used - nextCap} món trước.`;
      }
    }
  } else if (field === 'familiarBagMult') {
    const fam = getFamiliarBagUsage(run);
    const base = runtime.baseBal?.FAMILIAR_BAG_MAX ?? 25;
    const nextCap = Math.round(base * nextMult) + fam.extra;
    if (nextCap < fam.used) {
      return `Ngự Linh Đại đang chứa ${fam.used} linh thú, hạ xuống x${nextMult} chỉ còn ${nextCap} ô — cần phóng sinh hoặc cất bớt trước.`;
    }
  }
  return '';
}
