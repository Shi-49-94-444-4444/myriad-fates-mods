// Động Phủ Tùy Thân (dùng trực tiếp hệ thống Động Phủ gốc của game: noi.dong_phu + core/progress/cave_dwelling)
// - Lưu bền vững vào `meta.shiLuanHoiCave` theo TỪNG SAVE RIÊNG (không dùng localStorage chung, 0 lag khi di chuyển map)
// - Không tạo marker cố định trên bản đồ — đi theo nhân vật mọi nơi và giữ trọn đồ/sơn trang xuyên qua mọi kiếp luân hồi
// - Tích lũy mở rộng qua các kiếp (hỗ trợ cảnh giới cao hơn từ mod ngoài):
//   + Bản Mệnh Pháp Bảo: mặc định 1 ô, mỗi kiếp hoàn thành đạt Kim Đan (bậc >= 3) mở thêm +1 ô
//   + Kho đồ Động Phủ: mỗi kiếp cộng dồn theo cảnh giới cao nhất đạt được:
//     Trúc Cơ (2) +10 · Kim Đan (3) +20 · Nguyên Anh (4) +100 · Hóa Thần (5) +200 · Cảnh giới cao hơn (>=6): 200 * 2^(bậc - 5)
// - Tự động gộp an toàn đồ từ Kho Luân Hồi cũ (vault) và Động phủ cố định đã khai trên bản đồ (nếu có) — không mất 1 món nào!

const CAVE_VERSION = 4;
const PLACE_CAVE_DWELLING = 'noi.dong_phu';

/** Số ô kho cộng thêm vĩnh viễn cho 1 kiếp đạt cảnh giới cao nhất `realm`. */
export function storageBonusForRealm(realm) {
  const r = Math.max(0, Math.floor(Number(realm) || 0));
  if (r < 2) return 0;
  if (r === 2) return 10;   // Trúc Cơ
  if (r === 3) return 20;   // Kim Đan
  if (r === 4) return 100;  // Nguyên Anh
  if (r === 5) return 200;  // Hóa Thần
  return 200 * Math.pow(2, r - 5);
}

/** Số kiếp có cảnh giới cao nhất >= realm. */
export function countLivesAtLeast(cave, realm) {
  let n = 0;
  for (const [r, c] of Object.entries(cave?.milestones?.realmLives || {})) {
    if (Number(r) >= realm) n += Number(c) || 0;
  }
  return n;
}

/** Tổng số ô kho cộng thêm tích lũy qua các kiếp (+ bảo toàn số ô từng mua ở bản cũ nếu có). */
export function getReincarnationStorageBonus(cave) {
  let total = 0;
  for (const [r, c] of Object.entries(cave?.milestones?.realmLives || {})) {
    const count = Math.max(0, Math.floor(Number(c) || 0));
    if (count > 0) total += storageBonusForRealm(Number(r)) * count;
  }
  const legacyExtra = Math.max(0, Math.floor(Number(cave?.legacyExtraSlots) || 0));
  return total + legacyExtra;
}

/** Hạn mức Bản Mệnh Pháp Bảo lưu được trong Động Phủ: mặc định 1 + mỗi kiếp đạt Kim Đan (>= 3) thêm 1 ô. */
export function getMaxNatalSlots(cave) {
  const fromLives = countLivesAtLeast(cave, 3);
  const legacyBonus = cave?.ownedShopItems?.includes?.('an_ky_ban_menh') ? 1 : 0;
  return 1 + fromLives + legacyBonus;
}

function createEmptyPortableCave(nam = 1000) {
  return {
    heSo: 1.5,
    namLap: Math.round(Number(nam) || 1000),
    kho: {},
    storageLevel: 0,
    fieldLevel: 0,
    linhDien: [],
    formations: [],
    formationFund: 0,
    __tddtPortable: true,
    __tddtBonusSlots: 0,
  };
}

function createDefaultCave() {
  return {
    version: CAVE_VERSION,
    founded: false,
    portableCave: createEmptyPortableCave(1000),
    savedNatals: [],
    ownedShopItems: [],
    legacyExtraSlots: 0,
    migratedVaultV4: true,
    milestones: {
      totalLives: 0,
      realmLives: {},
    },
    lifeLog: [],
    creditedSeeds: [],
  };
}

function restoreLinhVanSealSafe(itemId, sealData) {
  if (!itemId || !sealData) return;
  try {
    const raw = JSON.parse(localStorage.getItem('mod:khac_an_linh_van:seals') || '{}');
    raw[itemId] = sealData;
    localStorage.setItem('mod:khac_an_linh_van:seals', JSON.stringify(raw));
  } catch {}
}

function migrateCave(cave) {
  const v = Number(cave.version) || 1;
  if (v < 2) {
    cave.milestones = { totalLives: 0, realmLives: {} };
    cave.lifeLog = [];
    cave.creditedSeeds = [];
  }
  if (!Array.isArray(cave.savedNatals)) {
    cave.savedNatals = [];
    if (cave.savedNatal && typeof cave.savedNatal === 'object') {
      cave.savedNatals.push({
        natal: cave.savedNatal,
        savedSeed: cave.savedNatalSeed || null,
        savedKiep: 0,
      });
    }
    delete cave.savedNatal;
    delete cave.savedNatalSeed;
  }
  cave.founded = Boolean(cave.founded);
  cave.ownedShopItems = Array.isArray(cave.ownedShopItems) ? cave.ownedShopItems : [];
  cave.milestones = cave.milestones && typeof cave.milestones === 'object' ? cave.milestones : {};
  cave.milestones.realmLives = cave.milestones.realmLives && typeof cave.milestones.realmLives === 'object' ? cave.milestones.realmLives : {};
  cave.milestones.totalLives = Number(cave.milestones.totalLives) || 0;
  cave.lifeLog = Array.isArray(cave.lifeLog) ? cave.lifeLog : [];
  cave.creditedSeeds = Array.isArray(cave.creditedSeeds) ? cave.creditedSeeds : [];

  if (!cave.portableCave || typeof cave.portableCave !== 'object') {
    cave.portableCave = createEmptyPortableCave(1000);
  }
  const dp = cave.portableCave;
  if (!dp.kho || typeof dp.kho !== 'object') dp.kho = {};
  if (!Array.isArray(dp.linhDien)) dp.linhDien = [];
  if (!Array.isArray(dp.formations)) dp.formations = [];
  if (typeof dp.heSo !== 'number' || dp.heSo <= 0) dp.heSo = 1.5;
  if (typeof dp.storageLevel !== 'number') dp.storageLevel = 0;
  if (typeof dp.fieldLevel !== 'number') dp.fieldLevel = 0;
  if (typeof dp.formationFund !== 'number') dp.formationFund = 0;

  // Di chuyển 1 lần từ Động Phủ Luân Hồi v3 cũ -> portableCave gốc
  if (!cave.migratedVaultV4) {
    const oldCap = Number(cave.slotCap) || 0;
    if (oldCap > 4 && !cave.legacyExtraSlots) {
      cave.legacyExtraSlots = oldCap - 4;
    }
    let movedItems = 0;
    if (Array.isArray(cave.vault)) {
      for (const entry of cave.vault) {
        const id = entry?.itemId;
        const qty = Math.floor(Number(entry?.qty) || 0);
        if (!id || qty <= 0) continue;
        dp.kho[id] = (Number(dp.kho[id]) || 0) + qty;
        if (entry.sealData) restoreLinhVanSealSafe(id, entry.sealData);
        movedItems += qty;
      }
      cave.vault = [];
    }
    for (const bed of Array.isArray(cave.plantedBeds) ? cave.plantedBeds : []) {
      if (bed?.itemId) {
        dp.kho[bed.itemId] = (Number(dp.kho[bed.itemId]) || 0) + 1;
        movedItems += 1;
      }
    }
    for (const arr of [cave.stockedPonds, cave.stockedCoops]) {
      for (const pen of Array.isArray(arr) ? arr : []) {
        if (!pen?.itemId) continue;
        dp.kho[pen.itemId] = (Number(dp.kho[pen.itemId]) || 0) + 1;
        movedItems += 1;
        if ((Number(pen.nest) || 0) > 0) {
          const pid = pen.productId || pen.itemId;
          dp.kho[pid] = (Number(dp.kho[pid]) || 0) + Number(pen.nest);
          movedItems += Number(pen.nest);
        }
      }
    }
    delete cave.plantedBeds;
    delete cave.stockedPonds;
    delete cave.stockedCoops;
    delete cave.extraPlots;
    delete cave.automation;
    delete cave.sealedForSeed;
    delete cave.unsealedSeeds;
    cave.migratedVaultV4 = true;
    if (movedItems > 0) cave._lastMigratedCount = movedItems;
  }

  dp.__tddtPortable = true;
  dp.__tddtBonusSlots = getReincarnationStorageBonus(cave);
  cave.version = CAVE_VERSION;
  return cave;
}

export function getCaveState(meta) {
  if (!meta || typeof meta !== 'object') return createDefaultCave();
  if (!meta.shiLuanHoiCave || typeof meta.shiLuanHoiCave !== 'object') {
    meta.shiLuanHoiCave = createDefaultCave();
  }
  return migrateCave(meta.shiLuanHoiCave);
}

/**
 * Liệt kê các Động phủ cá nhân cố định hiện có trên bản đồ (bỏ qua trụ sở tông môn/gia tộc `seatTier`).
 * Dùng để hiển thị hộp thoại hỏi chuyển đổi sang Động Phủ Tùy Thân khi người chơi đã khai phủ từ save cũ.
 */
export function listExistingMapCaves(run, tt) {
  const out = [];
  if (!run?.noiChon || typeof run.noiChon !== 'object') return out;
  for (const [slot, pl] of Object.entries(run.noiChon)) {
    const mapDp = pl?.dongPhu;
    if (!mapDp || typeof mapDp !== 'object') continue;
    if (mapDp.seatTier != null || mapDp.tended) continue;
    if (mapDp.__tddtPortable) continue;
    let name = typeof pl.ten === 'string' && pl.ten.trim() ? pl.ten.trim() : '';
    if (!name) {
      try {
        name = tt?.placeName?.(slot) || '';
      } catch {}
    }
    const itemCount = Object.values(mapDp.kho || {}).reduce((s, q) => s + Math.max(0, Math.floor(Number(q) || 0)), 0);
    const bedCount = Array.isArray(mapDp.linhDien) ? mapDp.linhDien.length : 0;
    out.push({ slot, name: name || `Động phủ (${slot})`, itemCount, bedCount });
  }
  return out;
}

/**
 * Gộp an toàn Động phủ cố định đã khai trên bản đồ (không đụng Động phủ trụ sở tông môn/gia tộc `seatTier`)
 * vào Động Phủ Tùy Thân để tránh xung đột logic và không mất đồ/cây trồng.
 */
export function mergeExistingMapCavesIntoPortable(meta, run) {
  if (!meta || !run?.noiChon) return { mergedCaves: 0, mergedItems: 0 };
  const cave = getCaveState(meta);
  const dp = cave.portableCave;
  let mergedCaves = 0;
  let mergedItems = 0;

  for (const pl of Object.values(run.noiChon)) {
    const mapDp = pl?.dongPhu;
    if (!mapDp || typeof mapDp !== 'object') continue;
    if (mapDp.seatTier != null || mapDp.tended) continue;
    if (mapDp.__tddtPortable) continue;

    for (const [id, rawQty] of Object.entries(mapDp.kho || {})) {
      const q = Math.floor(Number(rawQty) || 0);
      if (q <= 0) continue;
      dp.kho[id] = (Number(dp.kho[id]) || 0) + q;
      mergedItems += q;
    }
    dp.storageLevel = Math.max(Number(dp.storageLevel) || 0, Number(mapDp.storageLevel) || 0);
    dp.fieldLevel = Math.max(Number(dp.fieldLevel) || 0, Number(mapDp.fieldLevel) || 0);
    dp.heSo = Math.max(Number(dp.heSo) || 1.5, Number(mapDp.heSo) || 1.5);
    dp.formationFund = (Number(dp.formationFund) || 0) + (Number(mapDp.formationFund) || 0);

    if (Array.isArray(mapDp.linhDien) && mapDp.linhDien.length) {
      for (const bed of mapDp.linhDien) {
        if (bed && bed.item) dp.linhDien.push({ ...bed });
      }
    }
    if (Array.isArray(mapDp.formations)) {
      for (const f of mapDp.formations) {
        if (f && !dp.formations.includes(f)) dp.formations.push(f);
      }
    }
    if (mapDp.pond && !dp.pond) dp.pond = JSON.parse(JSON.stringify(mapDp.pond));
    if (mapDp.coop && !dp.coop) dp.coop = JSON.parse(JSON.stringify(mapDp.coop));
    if (mapDp.brew && !dp.brew) dp.brew = JSON.parse(JSON.stringify(mapDp.brew));
    if (mapDp.truyenTong && !dp.truyenTong) dp.truyenTong = JSON.parse(JSON.stringify(mapDp.truyenTong));

    delete pl.dongPhu;
    if (pl.chuNhan) delete pl.chuNhan;
    mergedCaves += 1;
  }

  dp.__tddtBonusSlots = getReincarnationStorageBonus(cave);
  return { mergedCaves, mergedItems };
}

/** Khai mở Động Phủ Luân Hồi (tách riêng hoàn toàn với động phủ bản đồ & động phủ Tông chủ). */
export function foundPortableCave(meta, run, tt) {
  const cave = getCaveState(meta);
  cave.founded = true;
  if (run) {
    cave.portableCave.namLap = Math.round(Number(run.nam) || 1000);
  }
  ensurePortableCave(meta, run, tt);
  return { ok: true };
}

/** Chuẩn bị Động Phủ Luân Hồi trước khi mở: cập nhật ô kho thưởng luân hồi & tiến độ ao/chuồng (không đụng động phủ bản đồ). */
export function ensurePortableCave(meta, run, tt) {
  const cave = getCaveState(meta);
  const dp = cave.portableCave;
  if (run) {
    const now = Number(run.nam) || 1000;
    const est = tt?.core?.['progress/estate'];
    if (typeof est?.advancePen === 'function') {
      for (const arr of [dp.pond, dp.coop]) {
        if (!Array.isArray(arr)) continue;
        for (const pen of arr) {
          if (pen) {
            try { est.advancePen(pen, now); } catch {}
          }
        }
      }
    }
  }
  dp.__tddtPortable = true;
  dp.__tddtBonusSlots = getReincarnationStorageBonus(cave);
  return dp;
}

// =========================================================================
// PHIÊN MỞ MÀN HÌNH ĐỘNG PHỦ GỐC (`noi.dong_phu`) NGAY TẠI CHỖ
// =========================================================================
const portableSession = {
  active: false,
  slot: null,
  seed: null,
  saveSlot: null,
  enteredEncounter: false,
  leaving: false,
  emptyActiveTicks: 0,
};

let origCaveChoices = null;
let cachedContentRef = null;

function applyPortableChoicesMode(content, isPortable) {
  const encMap = content?.encounters;
  const ev = typeof encMap?.get === 'function' ? encMap.get('ev.dong_phu') : encMap?.['ev.dong_phu'];
  if (!ev || !Array.isArray(ev.choices)) return;
  if (!origCaveChoices) {
    origCaveChoices = ev.choices.filter((ch) => !ch?.__tddtBanMenhChoice);
  }
  if (!isPortable) {
    ev.choices = [...origCaveChoices];
    return;
  }
  // Bản Động Phủ Luân Hồi: bỏ hẳn Khai sơn tại đây & Bỏ động phủ, thêm Kho Bản Mệnh Pháp Bảo
  const filtered = origCaveChoices.filter((ch) => {
    if (!ch) return false;
    const effs = Array.isArray(ch.effects) ? ch.effects : [];
    const isAbandon = effs.some((ef) => ef && typeof ef === 'object' && ('bo_dong_phu' in ef || 'bo_phu' in ef));
    const isFoundSect = effs.some((ef) => ef && typeof ef === 'object' && ('lap_the_luc_ta' in ef || 'lap_the_luc' in ef)) || (ch.requires && typeof ch.requires === 'object' && 'lap_tong_duoc' in ch.requires);
    return !isAbandon && !isFoundSect;
  });
  const exitIdx = filtered.findIndex((ch) => ch && Array.isArray(ch.effects) && ch.effects.length === 0);
  if (exitIdx >= 0) {
    // Đóng đồng bộ cả encounter lẫn màn nơi chốn trong cùng 1 tick -> hết nháy địa danh khi rời Động Phủ Luân Hồi
    filtered[exitIdx] = { ...filtered[exitIdx], effects: [{ tddt_leave_portable_cave: true }] };
  }
  const banMenhChoice = {
    __tddtBanMenhChoice: true,
    text: 'Kho Bản Mệnh Pháp Bảo',
    requires: { tddt_is_portable: true },
    effects: [{ tddt_open_ban_menh: true }],
  };
  if (exitIdx >= 0) filtered.splice(exitIdx, 0, banMenhChoice);
  else filtered.push(banMenhChoice);
  ev.choices = filtered;
}

const PORTABLE_SESS_LS_KEY = 'tddt:portable_sess_v1';

function savePortableSessionBackup(sess) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (sess && sess.slot) localStorage.setItem(PORTABLE_SESS_LS_KEY, JSON.stringify(sess));
    else localStorage.removeItem(PORTABLE_SESS_LS_KEY);
  } catch {}
}

function loadPortableSessionBackup() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = JSON.parse(localStorage.getItem(PORTABLE_SESS_LS_KEY) || 'null');
    return raw && typeof raw === 'object' && raw.slot ? raw : null;
  } catch {
    return null;
  }
}

export function isPortableSessionActive(run, meta = null) {
  if (!portableSession.active) return false;
  // Nếu vừa nạp save cũ khi CHƯA khai mở Động Phủ Luân Hồi -> lập tức tắt phiên di động để không biến địa danh thành Động Phủ Luân Hồi!
  const notFounded = Boolean(meta && !meta?.shiLuanHoiCave?.founded);
  const wrongSlot = Boolean(run && portableSession.slot && run.viTri !== portableSession.slot);
  const wrongSeed = Boolean(run && portableSession.seed && run.seed && run.seed !== portableSession.seed);
  const curSaveSlot = meta && 'saveSlot' in meta ? (meta.saveSlot ?? null) : undefined;
  const wrongSaveSlot = Boolean(
    curSaveSlot !== undefined &&
    portableSession.saveSlot !== null &&
    curSaveSlot !== null &&
    curSaveSlot !== portableSession.saveSlot
  );
  if (notFounded || wrongSlot || wrongSeed || wrongSaveSlot) {
    portableSession.active = false;
    portableSession.slot = null;
    portableSession.seed = null;
    portableSession.saveSlot = null;
    portableSession.enteredEncounter = false;
    portableSession.emptyActiveTicks = 0;
    savePortableSessionBackup(null);
    if (cachedContentRef) applyPortableChoicesMode(cachedContentRef, false);
    return false;
  }
  return true;
}

function isRealMapCaveAt(run, slot) {
  if (!run || !slot) return false;
  // Đang đứng trong Phủ Thế Gia / Tông Môn / sub-place (vd: Phủ YAMI I) -> luôn là động phủ gốc của game
  if (run.subPlace) return true;
  const nc = run.noiChon?.[slot];
  return Boolean(nc && nc.chuNhan === 'nguoi_choi' && nc.dongPhu);
}

function isCaveActiveState(active) {
  if (!active || typeof active !== 'object') return false;
  if (active.done) return false;
  const id = String(active.id || active.encounterId || active.enc?.id || active.ev || '');
  if (id === 'ev.dong_phu' || id.includes('dong_phu')) return true;
  const wk = active.waiting?.kind;
  if (wk === 'kho_do' || wk === 'linh_dien' || wk === 'tran_nhan') return true;
  return false;
}

export function isOrphanedPortableActive(run, meta = null) {
  if (!run || run.tran) return false;
  // Nếu người chơi CHƯA khai mở Động Phủ Luân Hồi thì tuyệt đối không bao giờ cướp phiên (kể cả lúc vừa hủy động phủ bản đồ)!
  if (!meta?.shiLuanHoiCave?.founded) return false;
  if (!isCaveActiveState(run.active)) return false;
  if (isRealMapCaveAt(run, run.viTri)) return false;
  // Chỉ coi là phiên Động Phủ Luân Hồi bị rớt (sau reload/tắt ngang) khi THỰC SỰ có dấu vết activeSession khớp slot & seed!
  // Nếu không có activeSession (đang tự mở động phủ gốc của Phủ Thế Gia / Tông Môn / sự kiện game) -> tuyệt đối trả về false!
  const sess = meta.shiLuanHoiCave.activeSession || loadPortableSessionBackup();
  if (sess && sess.slot === run.viTri && (!sess.seed || !run.seed || sess.seed === run.seed)) {
    return true;
  }
  return false;
}

function hasVisibleEncounterOrCaveUi() {
  try {
    if (typeof document === 'undefined') return true;
    const selectors = [
      '.ui-modal',
      '[role="dialog"]',
      '.su-kien',
      '.encounter',
      '.noi-chon',
      '.place-screen',
      '.man-su-kien',
      '.khung-su-kien',
    ];
    for (const sel of selectors) {
      const nodes = document.querySelectorAll(sel);
      for (const el of nodes) {
        if (el.offsetParent !== null || el.getBoundingClientRect().height > 40) return true;
      }
    }
    const buttons = document.querySelectorAll('button');
    for (const b of buttons) {
      const txt = (b.textContent || '').trim();
      if ((txt === 'Rời đi' || txt === 'Xong' || txt === 'Kho Bản Mệnh Pháp Bảo' || txt === 'Trận nhãn') && b.offsetParent !== null) {
        return true;
      }
    }
    return false;
  } catch {
    return true;
  }
}

export function activatePortableSession(slot, tt, run = null, meta = null) {
  portableSession.active = true;
  portableSession.slot = slot || null;
  portableSession.seed = run?.seed || null;
  portableSession.saveSlot = meta?.saveSlot ?? null;
  portableSession.enteredEncounter = false;
  portableSession.leaving = false;
  portableSession.emptyActiveTicks = 0;
  const sessObj = {
    slot: portableSession.slot,
    seed: portableSession.seed,
    saveSlot: portableSession.saveSlot,
  };
  savePortableSessionBackup(sessObj);
  if (meta?.shiLuanHoiCave && typeof meta.shiLuanHoiCave === 'object') {
    meta.shiLuanHoiCave.activeSession = sessObj;
    try { tt?.game?.writeMeta?.(meta); } catch {}
  }
  if (tt?.content) cachedContentRef = tt.content;
  if (cachedContentRef) applyPortableChoicesMode(cachedContentRef, true);
}

export function markPortableEncounterEntered() {
  if (portableSession.active) portableSession.enteredEncounter = true;
}

export function deactivatePortableSession(tt) {
  portableSession.active = false;
  portableSession.slot = null;
  portableSession.seed = null;
  portableSession.saveSlot = null;
  portableSession.enteredEncounter = false;
  portableSession.leaving = false;
  portableSession.emptyActiveTicks = 0;
  savePortableSessionBackup(null);
  try {
    const meta = safeGetState(tt)?.meta;
    if (meta?.shiLuanHoiCave && 'activeSession' in meta.shiLuanHoiCave) {
      delete meta.shiLuanHoiCave.activeSession;
      try { tt?.game?.writeMeta?.(meta); } catch {}
    }
  } catch {}
  if (tt?.content) cachedContentRef = tt.content;
  if (cachedContentRef) applyPortableChoicesMode(cachedContentRef, false);
}

let bootRecoverTimer = null;

/**
 * Tự khôi phục phiên Động Phủ Luân Hồi nếu game bị reload/tắt ngang khi đang đứng trong Động Phủ.
 * - Nếu UI sự kiện còn mở: tự nối lại phiên để chơi tiếp mượt mà như sự kiện thường.
 * - Nếu React đã rớt khung sự kiện làm kẹt `run.active` (khóa di chuyển / Bế quan): tự dọn sạch trạng thái treo để cứu save ngay lập tức!
 */
export function recoverPortableSessionOnBoot(tt) {
  if (portableSession.active || portableSession.leaving) return false;
  const st = safeGetState(tt);
  const run = st?.run;
  const meta = st?.meta;
  if (!run || !meta) return false;

  if (isOrphanedPortableActive(run, meta)) {
    activatePortableSession(run.viTri, tt, run, meta);
    portableSession.enteredEncounter = true;
    try { tt?.game?.writeMeta?.(meta); } catch {}
    // Nếu đang ở menu chính của ev.dong_phu (không phải màn con Kho/Trận nhãn/Linh điền),
    // thoát hẳn khung cũ 1 nhịp rồi nạp lại ev.dong_phu để React hủy sạch slot encounterChoice cũ
    // (tránh Thiên Cơ Lựa Chọn giữ nhãn "Khai sơn / Bỏ động phủ" của menu 9 lựa chọn cũ).
    const wk = run.active?.waiting?.kind;
    const isSubWait = wk === 'kho_do' || wk === 'linh_dien' || wk === 'tran_nhan';
    if (!isSubWait && typeof tt?.game?.chooseActivity === 'function') {
      try {
        delete run.active;
        delete run.oNoi;
        try { tt.game?.leavePlace?.(); } catch {}
        setTimeout(() => {
          try {
            const liveSt = safeGetState(tt);
            const liveRun = liveSt?.run;
            if (!liveRun || !portableSession.active || liveRun.active || liveRun.tran) return;
            liveRun.oNoi = liveRun.viTri;
            tt.game.chooseActivity('ev.dong_phu');
            if (tt.state?.()?.run?.active) portableSession.enteredEncounter = true;
          } catch {}
        }, 60);
      } catch {}
    }
    if (bootRecoverTimer) clearTimeout(bootRecoverTimer);
    bootRecoverTimer = setTimeout(() => {
      bootRecoverTimer = null;
      const liveSt = safeGetState(tt);
      const liveRun = liveSt?.run;
      if (!liveRun) return;
      if (liveRun.active && !liveRun.tran && !hasVisibleEncounterOrCaveUi()) {
        deactivatePortableSession(tt);
        try {
          delete liveRun.active;
          delete liveRun.oNoi;
          if ('subPlace' in liveRun) delete liveRun.subPlace;
          if (liveSt?.meta) tt?.game?.writeMeta?.(liveSt.meta);
          tt?.game?.leavePlace?.();
        } catch {}
        try { tt?.ui?.toast?.('Đã tự khôi phục trạng thái sau khi tải lại từ Động Phủ Luân Hồi.'); } catch {}
      }
    }, 600);
    return true;
  }

  // Nếu không còn `run.active` nhưng vẫn còn dấu vết `activeSession` cũ sau reload -> dọn sạch
  const sess = meta?.shiLuanHoiCave?.activeSession;
  if (sess && !run.active) {
    delete meta.shiLuanHoiCave.activeSession;
    if (run.oNoi === run.viTri && !isRealMapCaveAt(run, run.viTri)) {
      try {
        delete run.oNoi;
        tt?.game?.leavePlace?.();
      } catch {}
    }
    try { tt?.game?.writeMeta?.(meta); } catch {}
  }
  return false;
}

function safeGetState(tt) {
  try {
    return tt?.state?.() || null;
  } catch {
    return null;
  }
}

function isCaveSubScreenOpen(tt, run) {
  const waitKind = run?.active?.waiting?.kind;
  if (waitKind === 'kho_do' || waitKind === 'linh_dien' || waitKind === 'tran_nhan') return true;
  try {
    const caveMod = tt?.core?.['progress/cave_dwelling'] || tt?.core?.['core/progress/cave_dwelling'];
    if (typeof caveMod?.hasStorageScreen === 'function' && caveMod.hasStorageScreen()) return true;
  } catch {}
  try {
    if (typeof document !== 'undefined') {
      // Nếu đang mở modal Kho / Trận nhãn / Linh điền / Bản Mệnh thì tuyệt đối không tự thoát phiên Động Phủ
      const modals = document.querySelectorAll('.ui-modal, [role="dialog"]');
      for (const m of modals) {
        const t = (m.textContent || '').slice(0, 600);
        if (t.includes('Quỹ trận nhãn') || t.includes('Trận bàn trong túi') || t.includes('Kho động phủ') || t.includes('Linh điền') || t.includes('Bản Mệnh Pháp Bảo')) {
          return true;
        }
      }
    }
  } catch {}
  return false;
}

export function syncPortableSessionState(tt) {
  if (!portableSession.active) {
    recoverPortableSessionOnBoot(tt);
    return;
  }
  if (portableSession.leaving) return;
  const st = safeGetState(tt);
  const run = st?.run;
  const meta = st?.meta;
  const notFounded = Boolean(meta && !meta?.shiLuanHoiCave?.founded);
  const curSaveSlot = meta && 'saveSlot' in meta ? (meta.saveSlot ?? null) : undefined;
  const wrongSaveSlot = Boolean(
    curSaveSlot !== undefined &&
    portableSession.saveSlot !== null &&
    curSaveSlot !== null &&
    curSaveSlot !== portableSession.saveSlot
  );
  if (
    !run ||
    notFounded ||
    (portableSession.slot && run.viTri !== portableSession.slot) ||
    (portableSession.seed && run.seed && run.seed !== portableSession.seed) ||
    wrongSaveSlot
  ) {
    deactivatePortableSession(tt);
    return;
  }
  // Nếu màn con (Kho / Trận nhãn / Linh điền) đang mở -> giữ vững phiên, không bao giờ tự đóng
  if (isCaveSubScreenOpen(tt, run)) {
    portableSession.enteredEncounter = true;
    portableSession.emptyActiveTicks = 0;
    return;
  }
  if (!run.oNoi) {
    deactivatePortableSession(tt);
    return;
  }
  if (run.active) {
    portableSession.enteredEncounter = true;
    portableSession.emptyActiveTicks = 0;
    return;
  }
  // Chỉ tự rời nơi chốn khi đã rời hẳn encounter và KHÔNG ở trong nhịp chuyển tiếp màn Kho/Trận nhãn
  if (portableSession.enteredEncounter && !run.active) {
    portableSession.emptyActiveTicks += 1;
    if (portableSession.emptyActiveTicks < 2) return;
    portableSession.leaving = true;
    deactivatePortableSession(tt);
    try { tt?.game?.leavePlace?.(); } catch {}
  }
}

let nativeRegsInstalled = false;

export function ensureNativeCaveRegistrations(tt, getEnabled) {
  if (nativeRegsInstalled) return true;
  const isOn = () => (typeof getEnabled === 'function' ? Boolean(getEnabled()) : true);
  let okCond = false;
  let okEff = false;

  try {
    const patchCond = typeof globalThis !== 'undefined' ? globalThis.__tuTienPatch?.['core/kernel/conditions']?.[1]?.()?.[0] : null;
    const regCond =
      tt?.core?.['kernel/conditions']?.registerCondition ||
      tt?.core?.['core/kernel/conditions']?.registerCondition ||
      patchCond;
    if (typeof regCond === 'function') {
      regCond(
        'tddt_is_portable',
        (v, ctx) => (isOn() && isPortableSessionActive(ctx?.run)) === (v !== false),
        (v) => (v !== false ? 'chỉ dùng trong Động Phủ Luân Hồi' : 'không dùng trong Động Phủ Luân Hồi'),
      );
      regCond(
        'tddt_not_portable',
        (v, ctx) => (!(isOn() && isPortableSessionActive(ctx?.run))) === (v !== false),
        (v) => (v !== false ? 'không dùng trong Động Phủ Luân Hồi' : 'chỉ dùng cho Động Phủ Luân Hồi'),
      );
      okCond = true;
    }
  } catch (e) {
    console.warn('[Thiên Đạo Đại Tu] registerCondition:', e);
  }

  try {
    const patchEff = typeof globalThis !== 'undefined' ? globalThis.__tuTienPatch?.['core/kernel/effects']?.[1]?.()?.[1] : null;
    const regEff =
      tt?.core?.['kernel/effects']?.registerEffect ||
      tt?.core?.['core/kernel/effects']?.registerEffect ||
      patchEff;
    if (typeof regEff === 'function') {
      regEff('tddt_open_ban_menh', (_arg, ctx) => {
        if (ctx?.enc) {
          ctx.enc.stay = true;
          const tr = ctx.enc.transcript;
          if (Array.isArray(tr) && tr.length && tr[tr.length - 1]?.kind === 'choice') {
            tr.pop();
          }
        }
        if (typeof window !== 'undefined') {
          setTimeout(() => window.__tddtOpenBanMenh?.(), 0);
        }
      });
      regEff('tddt_leave_portable_cave', (_arg, ctx) => {
        deactivatePortableSession(tt);
        if (ctx?.run) {
          delete ctx.run.oNoi;
          if ('subPlace' in ctx.run) ctx.run.subPlace = undefined;
        }
      });
      okEff = true;
    }
  } catch (e) {
    console.warn('[Thiên Đạo Đại Tu] registerEffect:', e);
  }

  if (okCond && okEff) nativeRegsInstalled = true;
  return okCond && okEff;
}

export function patchNativeCaveEncounter(content, tt, getEnabled) {
  const registered = ensureNativeCaveRegistrations(tt, getEnabled);
  const encMap = content?.encounters;
  const ev = typeof encMap?.get === 'function' ? encMap.get('ev.dong_phu') : encMap?.['ev.dong_phu'];
  if (!ev || !Array.isArray(ev.choices)) return false;
  if (!registered) return false;
  cachedContentRef = content;
  if (!origCaveChoices) {
    origCaveChoices = ev.choices.filter((ch) => !ch?.__tddtBanMenhChoice);
  }
  // Giữ nguyên ev.dong_phu gốc khi không ở phiên Động Phủ Luân Hồi
  applyPortableChoicesMode(content, isPortableSessionActive(safeGetState(tt)?.run));
  return true;
}

/**
 * Gắn patch nhẹ (O(1), 0 lag) lên:
 * - `core/world/places` (`screenPlaceKind`, `placeKind`, `hasPlaceScreen`, `isPlace`) -> biến ô đang đứng thành `noi.dong_phu` CHỈ KHI đang mở phiên Động Phủ Tùy Thân
 * - `core/progress/cave_dwelling` (`ownCaveSlots`, `caveDwellingOf`, `caveDwellingAt`, `storageCapacity`, `foundCaveBlock`, `abandonCaveDwelling`)
 * - `core/kernel/conditions` (`checkCondition`) -> cho phép `co_dong_phu_tai_day: true` hoạt động tại chỗ và ẩn "Khai sơn tại đây" / "Bỏ động phủ"
 * - `core/kernel/effects` (`tddt_open_ban_menh`) -> mở gọn modal Kho Bản Mệnh ngay trong `ev.dong_phu`
 * - `core/encounter/director` (`leavePlace`, `viewPlace`) -> cách ly sạch sự kiện/NPC của ô bản đồ bên dưới, rời đi là trả nguyên bản đồ (không marker!)
 */
export function installPortableCavePatches(mod, tt, getEnabled) {
  const isOn = () => (typeof getEnabled === 'function' ? Boolean(getEnabled()) : true);

  ensureNativeCaveRegistrations(tt, getEnabled);
  try {
    patchNativeCaveEncounter(tt?.content, tt, getEnabled);
  } catch {}

  // Hỗ trợ nhấn ESC để thoát Động Phủ Luân Hồi (chỉ chạy khi không có hộp thoại/modal khác đè bên trên)
  if (typeof window !== 'undefined' && !window.__tddtDongPhuEscBound) {
    window.__tddtDongPhuEscBound = true;
    window.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Escape' || ev.defaultPrevented || !isOn()) return;
      const ae = document.activeElement;
      if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable)) return;
      const run = tt?.state?.()?.run;
      if (!isPortableSessionActive(run)) return;
      // Nếu đang mở modal/túi/kho/sơn trang/chợ đè phía trên thì nhường ESC cho lớp trên tắt trước
      if (document.querySelector('.ui-modal, .ui-dialog, [role="dialog"], .ui-filter-pop, .ui-trade, .bnv, .tddt-modal, .qlth-modal, .mod-man')) return;
      const buttons = document.querySelectorAll('button');
      for (const btn of buttons) {
        if (btn.disabled || btn.offsetParent === null) continue;
        const txt = (btn.textContent || '').replace(/\s+/g, ' ').trim();
        if (/^Lui ra\b/i.test(txt) || /^\d+\.\s*Lui ra\b/i.test(txt)) {
          ev.preventDefault();
          ev.stopPropagation();
          btn.click();
          return;
        }
      }
    });
  }

  // 1. Màn hình nơi chốn -> trỏ sang `noi.dong_phu` (Động Phủ gốc) chỉ khi đang mở phiên Động Phủ Tùy Thân
  const getCavePlaceDef = (env) => {
    const map = env?.content?.noiChon || env?.content?.places || tt?.content?.noiChon || tt?.content?.places;
    return typeof map?.get === 'function' ? map.get(PLACE_CAVE_DWELLING) : map?.[PLACE_CAVE_DWELLING];
  };

  try {
    mod.patch('core/world/places', 'screenPlaceKind', (orig) => function patchedScreenPlaceKind(env, run, slotId) {
      if (isOn() && isPortableSessionActive(run) && slotId && slotId === run?.viTri) {
        const def = getCavePlaceDef(env);
        if (def) return def;
      }
      return orig.call(this, env, run, slotId);
    }, { expect: '2491697f' });
  } catch (e) {
    console.warn('[Thiên Đạo Đại Tu] patch screenPlaceKind:', e);
  }

  try {
    mod.patch('core/world/places', 'placeKind', (orig) => function patchedPlaceKind(env, run, slotId) {
      if (isOn() && isPortableSessionActive(run) && slotId && slotId === run?.viTri) {
        const def = getCavePlaceDef(env);
        if (def) return def;
      }
      return orig.call(this, env, run, slotId);
    }, { expect: 'e909d456' });
  } catch (e) {
    console.warn('[Thiên Đạo Đại Tu] patch placeKind:', e);
  }

  try {
    mod.patch('core/world/places', 'hasPlaceScreen', (orig) => function patchedHasPlaceScreen(env, slotId, run) {
      const r = run || env?.run;
      if (isOn() && isPortableSessionActive(r) && slotId && slotId === (r?.viTri || portableSession.slot)) {
        return true;
      }
      return orig.call(this, env, slotId, run);
    }, { expect: '5820d3c1' });
  } catch (e) {
    console.warn('[Thiên Đạo Đại Tu] patch hasPlaceScreen:', e);
  }

  try {
    mod.patch('core/world/places', 'isPlace', (orig) => function patchedIsPlace(env, slotId, run) {
      const r = run || env?.run;
      if (isOn() && isPortableSessionActive(r) && slotId && slotId === (r?.viTri || portableSession.slot)) {
        return true;
      }
      return orig.call(this, env, slotId, run);
    }, { expect: 'aa50db2c' });
  } catch (e) {
    console.warn('[Thiên Đạo Đại Tu] patch isPlace:', e);
  }

  // 1b. Tên hiển thị khi mở Động Phủ Luân Hồi -> chỉ hiện "Động Phủ Luân Hồi" (không kèm tên địa danh bản đồ)
  try {
    mod.patch('core/world/place_name', 'placeKindName', (orig) => function patchedPlaceKindName(env, run, slotId) {
      if (isOn() && isPortableSessionActive(run) && slotId && slotId === (run?.viTri || portableSession.slot)) {
        return 'Động Phủ Luân Hồi';
      }
      return orig.call(this, env, run, slotId);
    }, { expect: '09bc8136' });
  } catch (e) {
    console.warn('[Thiên Đạo Đại Tu] patch placeKindName:', e);
  }

  // 2. Điều kiện `co_dong_phu_tai_day` & `lap_tong_duoc` khi đang ở trong Động Phủ Tùy Thân
  try {
    mod.patch('core/kernel/conditions', 'checkCondition', (orig) => function patchedCheckCondition(cond, ctx) {
      if (!cond || typeof cond !== 'object') return orig.call(this, cond, ctx);
      const portable = isOn() && isPortableSessionActive(ctx?.run);

      const hasCustom = 'tddt_is_portable' in cond || 'tddt_not_portable' in cond;
      const hasCaveKey = portable && ('co_dong_phu_tai_day' in cond || ('lap_tong_duoc' in cond && cond.lap_tong_duoc === 'cave'));
      if (!hasCustom && !hasCaveKey) return orig.call(this, cond, ctx);

      if ('tddt_is_portable' in cond) {
        if (portable !== (cond.tddt_is_portable !== false)) return false;
      }
      if ('tddt_not_portable' in cond) {
        if ((!portable) !== (cond.tddt_not_portable !== false)) return false;
      }
      if (portable && 'lap_tong_duoc' in cond && cond.lap_tong_duoc === 'cave') {
        return false;
      }
      if (portable && 'co_dong_phu_tai_day' in cond) {
        const v = cond.co_dong_phu_tai_day;
        const pass = (v === 'son_mon' || v === 'tru_so') ? false : (v !== false);
        if (!pass) return false;
      }

      const rest = {};
      let restCount = 0;
      for (const [k, v] of Object.entries(cond)) {
        if (k === 'tddt_is_portable' || k === 'tddt_not_portable') continue;
        if (portable && k === 'co_dong_phu_tai_day') continue;
        if (portable && k === 'lap_tong_duoc' && v === 'cave') continue;
        rest[k] = v;
        restCount++;
      }
      return restCount > 0 ? orig.call(this, rest, ctx) : true;
    }, { expect: '9977b323' });
  } catch (e) {
    console.warn('[Thiên Đạo Đại Tu] patch checkCondition:', e);
  }

  // 3. Dữ liệu Động Phủ gốc (`ownCaveSlots`, `caveDwellingOf`, `caveDwellingAt`, `storageCapacity`, `foundCaveBlock`, `abandonCaveDwelling`)
  try {
    mod.patch('core/progress/cave_dwelling', 'ownCaveSlots', (orig) => function patchedOwnCaveSlots(ctx) {
      const list = orig.call(this, ctx) || [];
      if (isOn() && isPortableSessionActive(ctx?.run) && ctx?.run?.viTri && !list.includes(ctx.run.viTri)) {
        return [...list, ctx.run.viTri];
      }
      return list;
    }, { expect: 'a80f71fa' });
  } catch (e) {
    console.warn('[Thiên Đạo Đại Tu] patch ownCaveSlots:', e);
  }

  try {
    mod.patch('core/progress/cave_dwelling', 'caveDwellingOf', (orig) => function patchedCaveDwellingOf(ctx) {
      const list = orig.call(this, ctx) || [];
      if (isOn() && isPortableSessionActive(ctx?.run) && ctx?.run?.viTri && !list.includes(ctx.run.viTri)) {
        return [...list, ctx.run.viTri];
      }
      return list;
    }, { expect: '83a64005' });
  } catch (e) {
    console.warn('[Thiên Đạo Đại Tu] patch caveDwellingOf:', e);
  }

  try {
    mod.patch('core/progress/cave_dwelling', 'caveDwellingAt', (orig) => function patchedCaveDwellingAt(ctx, slot) {
      const targetSlot = slot || ctx?.run?.viTri || portableSession.slot;
      if (isOn() && isPortableSessionActive(ctx?.run) && targetSlot && (targetSlot === ctx?.run?.viTri || targetSlot === portableSession.slot)) {
        const meta = ctx?.meta ?? safeGetState(tt)?.meta;
        if (meta) return ensurePortableCave(meta, ctx.run, tt);
      }
      return orig.call(this, ctx, slot);
    }, { expect: '7c61e3be' });
  } catch (e) {
    console.warn('[Thiên Đạo Đại Tu] patch caveDwellingAt:', e);
  }

  // 3b. Trận Nhãn (`core/progress/formation.ownCave`) — cho phép đặt/gỡ trận bàn, truyền tống, nạp/rút quỹ & tụ linh trong Động Phủ Tùy Thân
  try {
    mod.patch('core/progress/formation', 'ownCave', (orig) => function patchedFormationOwnCave(ctx, slot) {
      const targetSlot = slot || ctx?.run?.viTri || portableSession.slot;
      if (isOn() && isPortableSessionActive(ctx?.run) && targetSlot && (targetSlot === ctx?.run?.viTri || targetSlot === portableSession.slot)) {
        const meta = ctx?.meta ?? safeGetState(tt)?.meta;
        if (meta) return ensurePortableCave(meta, ctx.run, tt);
      }
      return orig.call(this, ctx, slot);
    }, { expect: '1d9d7481' });
  } catch (e) {
    console.warn('[Thiên Đạo Đại Tu] patch formation.ownCave:', e);
  }

  try {
    mod.patch('core/progress/cave_dwelling', 'storageCapacity', (orig) => function patchedStorageCapacity(dp) {
      const base = orig.call(this, dp);
      if (!isOn() || !dp || !dp.__tddtPortable) return base;
      const bonus = Math.max(0, Math.floor(Number(dp.__tddtBonusSlots) || 0));
      return base + bonus;
    }, { expect: '7b5c4255' });
  } catch (e) {
    console.warn('[Thiên Đạo Đại Tu] patch storageCapacity:', e);
  }

  // Tách riêng hoàn toàn: KHÔNG chặn foundCaveBlock / foundCaveDwelling để động phủ gốc bản đồ & động phủ Tông chủ hoạt động 100% nguyên bản.
  try {
    mod.patch('core/progress/cave_dwelling', 'abandonCaveDwelling', (orig) => function patchedAbandonCave(ctx, slot) {
      if (isOn() && isPortableSessionActive(ctx?.run) && slot && slot === ctx?.run?.viTri) {
        return;
      }
      return orig.call(this, ctx, slot);
    }, { expect: '596c6cbb' });
  } catch (e) {
    console.warn('[Thiên Đạo Đại Tu] patch abandonCaveDwelling:', e);
  }

  // 4a. Patch `yearsClosed` để ô Di tích/địa điểm đang đóng không bị return sớm trước hook `mod.modify('placeActivities')`
  // khi mở Động Phủ Luân Hồi (vừa tránh lỗi "Việc này không còn", vừa tránh đè hàm `placeActivities` với mod khác như Hồng Trần Tiên).
  try {
    mod.patch('core/world/places', 'yearsClosed', (orig) => function patchedYearsClosed(env, run, slotId) {
      if (isOn() && portableSession.active && slotId && slotId === portableSession.slot) {
        return 0;
      }
      return orig.call(this, env, run, slotId);
    }, { expect: '1273f351' });
  } catch (e) {
    console.warn('[Thiên Đạo Đại Tu] patch yearsClosed:', e);
  }

  // 4b. Dự phòng: dùng thêm hook chính thức `mod.modify('placeActivities')` của 0.3.7d+
  // KHÔNG gọi `tt.state()` của pha boot (tránh lỗi "tuTien.state chỉ có từ pha ready"), kiểm trực tiếp `portableSession`!
  try {
    if (typeof mod.modify === 'function') {
      mod.modify('placeActivities', ({ slot, value }) => {
        if (isOn() && portableSession.active && slot && slot === portableSession.slot) {
          return [{ id: 'ev.dong_phu', kind: 'tien_ich', group: 'dong_phu' }];
        }
        return value;
      });
    }
  } catch (e) {
    console.warn('[Thiên Đạo Đại Tu] modify placeActivities:', e);
  }

}

/**
 * Tự động nuôi Linh Điền & trừ quỹ Trận Nhãn của Động Phủ Luân Hồi theo số năm trôi qua (`run.nam`)
 * ngay cả khi nhân vật đang du hành ngoài bản đồ (không đứng trong Động Phủ).
 */
export function tickPortableCaveYearly(meta, run, tt) {
  if (!meta || !run || !tt) return false;
  const cave = getCaveState(meta);
  const dp = cave?.portableCave;
  if (!dp) return false;

  const seed = String(run.seed || 'default');
  const curNam = Number(run.nam);
  if (!Number.isFinite(curNam)) return false;

  if (cave.lastGrowthSeed !== seed || !Number.isFinite(Number(cave.lastGrowthYear))) {
    cave.lastGrowthSeed = seed;
    cave.lastGrowthYear = curNam;
    return false;
  }

  const deltaYears = curNam - Number(cave.lastGrowthYear);
  if (deltaYears <= 0.0001) return false;
  cave.lastGrowthYear = curNam;

  const hasBeds = Array.isArray(dp.linhDien) && dp.linhDien.some((b) => b && (b.hat || b.seed || b.item));
  const hasFormations = Array.isArray(dp.formations) && dp.formations.length > 0;
  if (!hasBeds && !hasFormations) return false;

  const safeDelta = Math.min(50, deltaYears);
  const formMod = tt.core?.['progress/formation'] || tt.core?.['core/progress/formation'];
  const ctx = tt.game?.readCtx?.() || {
    run,
    meta,
    content: tt.content,
    world: tt.game?.env?.world,
    rng: tt.game?.env?.rng,
  };

  try {
    let litYears = 0;
    let upkeepPerYear = 0;
    if (typeof formMod?.caveUpkeep === 'function') {
      upkeepPerYear = Math.max(0, Number(formMod.caveUpkeep(ctx, dp)) || 0);
    }
    if (typeof formMod?.caveFundYears === 'function') {
      const fundYrs = Math.max(0, Number(formMod.caveFundYears(ctx, dp)) || 0);
      litYears = Math.min(safeDelta, fundYrs);
    } else if (upkeepPerYear > 0) {
      const fund = Math.max(0, Number(dp.formationFund) || 0);
      litYears = Math.min(safeDelta, fund / upkeepPerYear);
    } else if (hasFormations) {
      litYears = safeDelta;
    }

    if (hasBeds && typeof formMod?.growFieldBeds === 'function') {
      formMod.growFieldBeds(ctx, run.viTri || 'tddt_portable', dp, litYears, safeDelta);
    }
    if (upkeepPerYear > 0 && litYears > 0 && Number.isFinite(Number(dp.formationFund))) {
      dp.formationFund = Math.max(0, Math.round((Number(dp.formationFund) - upkeepPerYear * litYears) * 100) / 100);
    }
    return true;
  } catch {
    return false;
  }
}

// =========================================================================
// BẢN MỆNH PHÁP BẢO (MẶC ĐỊNH 1 Ô + 1 Ô MỖI KIẾP ĐẠT KIM ĐAN TRỞ LÊN, CHỐNG DUPE 100%)
// =========================================================================
export function bindNatalArtifactToCave(meta, run) {
  const cave = getCaveState(meta);
  const nv = run?.nhanVat;
  if (!nv?.natal) return { ok: false, msg: 'Nhân vật hiện chưa luyện Bản Mệnh Pháp Bảo.' };

  const seed = run.seed || 'default';
  const maxSlots = getMaxNatalSlots(cave);
  const natalCopy = JSON.parse(JSON.stringify(nv.natal));
  const sameSeedIdx = cave.savedNatals.findIndex((e) => e.savedSeed === seed);
  if (sameSeedIdx >= 0) {
    cave.savedNatals[sameSeedIdx] = { natal: natalCopy, savedSeed: seed, savedKiep: Number(run.kiep) || 1 };
    return { ok: true, msg: 'Đã cập nhật ấn lưu Bản Mệnh Pháp Bảo của kiếp này.' };
  }
  if (cave.savedNatals.length >= maxSlots) {
    return {
      ok: false,
      msg: `Đã đầy hạn mức Bản Mệnh (${cave.savedNatals.length}/${maxSlots} ô). Mỗi kiếp hoàn thành đạt Kim Đan trở lên sẽ mở thêm +1 ô.`,
    };
  }
  cave.savedNatals.push({ natal: natalCopy, savedSeed: seed, savedKiep: Number(run.kiep) || 1 });
  return { ok: true, msg: `Đã khắc ấn lưu giữ Bản Mệnh Pháp Bảo (${cave.savedNatals.length}/${maxSlots} ô).` };
}

export function restoreNatalArtifactFromCave(meta, run, slotIdx = 0) {
  const cave = getCaveState(meta);
  const nv = run?.nhanVat;
  if (!nv) return { ok: false, msg: 'Chưa có nhân vật.' };
  const entry = cave.savedNatals[slotIdx];
  if (!entry?.natal) return { ok: false, msg: 'Chưa có Bản Mệnh Pháp Bảo nào ở ô này.' };
  if (nv.natal) return { ok: false, msg: 'Kiếp này đã có Bản Mệnh Pháp Bảo khác.' };
  if (entry.savedSeed && entry.savedSeed === (run.seed || 'default')) {
    return { ok: false, msg: 'Bản Mệnh vừa khắc lưu trong kiếp này — chỉ triệu hồi được ở kiếp sau (chống nhân bản).' };
  }
  const natalItem = entry.natal.item || entry.natal.itemId || entry.natal.id;
  const inBag = natalItem && (Number(nv.tuiDo?.[natalItem]) || 0) > 0;
  const equipped = natalItem && Object.values(nv.trangBi || {}).includes(natalItem);
  if (inBag || equipped) return { ok: false, msg: 'Đang có món pháp bảo này trong túi/trang bị — không thể triệu hồi thêm.' };

  nv.natal = JSON.parse(JSON.stringify(entry.natal));
  cave.savedNatals.splice(slotIdx, 1);
  return { ok: true, msg: 'Đã triệu hồi Bản Mệnh Pháp Bảo từ kiếp trước.' };
}

export function removeSavedNatalSlot(meta, slotIdx) {
  const cave = getCaveState(meta);
  if (!cave.savedNatals[slotIdx]) return { ok: false, msg: 'Ô lưu không tồn tại.' };
  cave.savedNatals.splice(slotIdx, 1);
  return { ok: true, msg: 'Đã giải ấn 1 Bản Mệnh đã lưu.' };
}

// =========================================================================
// LUÂN HỒI: GHI NHẬN THÀNH TỰU KIẾP & DỊCH CHUYỂN MỐC NĂM LINH ĐIỀN/SƠN TRANG
// =========================================================================
export function recordCompletedLife(meta, finishedRun) {
  if (!meta || !finishedRun) return null;
  const cave = getCaveState(meta);
  const prevSeed = finishedRun.seed;
  if (!prevSeed || cave.creditedSeeds.includes(prevSeed)) return cave;

  if (cave.founded) mergeExistingMapCavesIntoPortable(meta, finishedRun);

  cave.creditedSeeds.push(prevSeed);
  if (cave.creditedSeeds.length > 200) cave.creditedSeeds = cave.creditedSeeds.slice(-200);
  cave.milestones.totalLives += 1;

  const maxRealm = Math.max(0, Math.floor(Number(finishedRun.maxRealm ?? finishedRun.nhanVat?.canhGioi) || 0));
  cave.milestones.realmLives[maxRealm] = (Number(cave.milestones.realmLives[maxRealm]) || 0) + 1;

  const addSlots = storageBonusForRealm(maxRealm);
  const addNatal = maxRealm >= 3 ? 1 : 0;
  cave.lifeLog.unshift({
    kiep: Number(finishedRun.kiep) || cave.milestones.totalLives,
    name: String(finishedRun.name || finishedRun.nhanVat?.ten || '').trim(),
    maxRealm,
    maxRealmName: String(finishedRun.maxRealmName || '').trim(),
    age: Math.max(0, Math.round(Number(finishedRun.age ?? finishedRun.nhanVat?.tuoi) || 0)),
    linhThach: Math.max(0, Math.round(Number(finishedRun.linhThach ?? finishedRun.nhanVat?.linhThach) || 0)),
    relicCount: Math.max(0, Math.floor(Number(finishedRun.relicCount) || 0)),
    wins: Math.max(0, Math.floor(Number(finishedRun.wins) || 0)),
    sectName: String(finishedRun.sectName || '').trim(),
    align: String(finishedRun.align || '').trim(),
    addSlots,
    addNatal,
    endYear: Math.round(Number(finishedRun.nam) || 1000),
  });
  if (cave.lifeLog.length > 30) cave.lifeLog = cave.lifeLog.slice(0, 30);

  if (cave.portableCave) {
    cave.portableCave.__tddtBonusSlots = getReincarnationStorageBonus(cave);
  }
  return cave;
}

export function onNewLifeReincarnation(meta, prevRunSnap, newRun) {
  if (!meta || !newRun) return null;
  const cave = getCaveState(meta);
  if (prevRunSnap?.seed && prevRunSnap.seed !== newRun.seed) {
    recordCompletedLife(meta, prevRunSnap);
  }

  const prevNam = Number(prevRunSnap?.nam);
  const newNam = Number(newRun.nam) || 1000;
  const dp = cave.portableCave;
  if (dp && Number.isFinite(prevNam) && prevNam !== newNam) {
    const delta = newNam - prevNam;
    for (const bed of Array.isArray(dp.linhDien) ? dp.linhDien : []) {
      if (!bed) continue;
      if (typeof bed.chinNam === 'number') bed.chinNam = Math.max(newNam, bed.chinNam + delta);
      if (typeof bed.sownAt === 'number') bed.sownAt = newNam;
    }
    for (const arr of [dp.pond, dp.coop]) {
      if (!Array.isArray(arr)) continue;
      for (const pen of arr) {
        if (!pen) continue;
        if (typeof pen.nextAt === 'number') pen.nextAt = Math.max(newNam, pen.nextAt + delta);
        if (typeof pen.grownAt === 'number') pen.grownAt = Math.max(newNam, pen.grownAt + delta);
      }
    }
    for (const b of Array.isArray(dp.brew) ? dp.brew : []) {
      if (!b) continue;
      if (typeof b.doneAt === 'number') b.doneAt = Math.max(newNam, b.doneAt + delta);
      if (typeof b.xongNam === 'number') b.xongNam = Math.max(newNam, b.xongNam + delta);
    }
    dp.namLap = newNam;
    dp.lastVisit = newNam;
  }
  if (dp) dp.__tddtBonusSlots = getReincarnationStorageBonus(cave);
  deactivatePortableSession();
  return cave;
}
