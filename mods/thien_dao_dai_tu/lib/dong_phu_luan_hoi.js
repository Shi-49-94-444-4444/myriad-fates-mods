// Động Phủ Luân Hồi (Giai đoạn 1 — bản hoàn chỉnh):
// - Lưu bền vững vào `meta.shiLuanHoiCave` theo TỪNG SAVE RIÊNG (tuyệt đối không lẫn save khác!)
// - Bộ đếm Ấn ký Luân Hồi chỉ ghi nhận CẢNH GIỚI CAO NHẤT của mỗi kiếp kết thúc (hỗ trợ mọi cảnh giới kể cả mod ngoài)
// - Tách rõ Ấn Luân Hồi (tiền tiêu mở ô kho...) với Mốc số kiếp đạt cảnh giới (dùng nâng bậc Động Phủ, không tiêu Ấn)
// - Linh Điền · Ao Linh Ngư · Chuồng Linh Cầm: GIEO TRỒNG / THẢ NUÔI / LỚN THEO NĂM / THU HOẠCH THẬT (mang sang kiếp sau!)
// - Bản Mệnh Pháp Bảo: chống dupe tuyệt đối (không triệu hồi cùng kiếp/khi đã có trong túi, tiêu hao ấn sau triệu hồi),
//   và "Ấn Ký Lưu Bản Mệnh" mở hạn mức lưu 1 -> 2 Bản Mệnh + giảm 30% phí phá Cấm chế đầu kiếp!

export const PLOTS_READY = true;

export const CAVE_SHOP_ITEMS = Object.freeze([
  { id: 'phap_tran_phong_nien', name: 'Pháp Trận Phong Niên', cost: 4500, desc: 'Tăng +50% sản lượng thu hoạch Linh điền, Ao linh ngư và Chuồng linh cầm Luân Hồi.' },
  { id: 'thoi_quang_tran', name: 'Thời Quang Gia Tốc Trận', cost: 6800, desc: 'Giảm 35% thời gian chín cây và sinh sản trong Động Phủ Luân Hồi.' },
  { id: 'khoi_loi_tuoi_nuoc', name: 'Khôi Lỗi Tưới Nước', cost: 3200, desc: 'Mở công tắc Tự tưới (giảm thêm 15% thời gian chín cây trên Linh điền).' },
  { id: 'khoi_loi_thu_hoach', name: 'Khôi Lỗi Thu Hoạch', cost: 5200, desc: 'Mở công tắc Tự thu hoạch vào Kho Luân Hồi (hoặc túi) và tự gieo lại ngay khi chín.' },
  { id: 'an_ky_ban_menh', name: 'Ấn Ký Lưu Bản Mệnh', cost: 9000, desc: 'Nâng hạn mức khắc lưu Bản Mệnh Pháp Bảo từ 1 lên 2 món & giảm 30% linh thạch phá Cấm chế đầu kiếp.' },
]);

export const CAVE_FUTURE_TIERS = Object.freeze([
  { tier: 1, name: 'Động Phủ Luân Hồi', active: true, req: 'Đang dùng (Giai đoạn 1)' },
  { tier: 2, name: 'Tiểu Thế Giới', active: false, minRealm: 4, lives: 3, req: 'Dự kiến: 3 kiếp đạt Nguyên Anh trở lên' },
  { tier: 3, name: 'Đại Thiên Thế Giới', active: false, minRealm: 5, lives: 5, req: 'Dự kiến: 5 kiếp đạt Hóa Thần trở lên' },
  { tier: 4, name: 'Đa Vũ Trụ', active: false, minRealm: 6, lives: 3, req: 'Dự kiến: 3 kiếp đạt Tiên cảnh trở lên' },
]);

/** Ấn Luân Hồi nhận được khi 1 kiếp kết thúc — CHỈ tính theo cảnh giới cao nhất kiếp đó. */
export function karmaForRealm(realm) {
  const r = Math.max(0, Math.floor(Number(realm) || 0));
  if (r < 4) return 0; // dưới Nguyên Anh
  if (r === 4) return 1; // Nguyên Anh
  if (r === 5) return 2; // Hóa Thần
  return 3 + (r - 6); // Tiên cảnh trở lên (kể cả cảnh giới mod ngoài): mỗi bậc +1
}

/** Số kiếp có cảnh giới cao nhất >= realm (dùng cho mốc nâng bậc, KHÔNG tiêu Ấn). */
export function countLivesAtLeast(cave, realm) {
  let n = 0;
  for (const [r, c] of Object.entries(cave?.milestones?.realmLives || {})) {
    if (Number(r) >= realm) n += Number(c) || 0;
  }
  return n;
}

/** Hạn mức Bản Mệnh Pháp Bảo lưu được trong Động Phủ (mặc định 1, mua Ấn Ký Lưu Bản Mệnh -> 2). */
export function getMaxNatalSlots(cave) {
  return 1 + (cave?.ownedShopItems?.includes?.('an_ky_ban_menh') ? 1 : 0);
}

const CAVE_VERSION = 3;

function createDefaultCave() {
  return {
    version: CAVE_VERSION,
    tier: 1,
    slotCap: 4,
    unsealRealm: 2,
    unsealBaseCost: 1200,
    sealedForSeed: null,
    unsealedSeeds: [],
    vault: [], // [{ itemId, qty, sealData?, storedYear }]
    savedNatals: [], // [{ natal, savedSeed, savedKiep }]
    extraPlots: { field: 2, pond: 1, coop: 1 },
    plantedBeds: [], // index -> { itemId, plantedYear, readyYear, baseGrowYears } | null
    stockedPonds: [], // index -> { itemId, productId, stockedYear, nextAt, everyYears, nest } | null
    stockedCoops: [], // index -> { itemId, productId, stockedYear, nextAt, everyYears, nest } | null
    ownedShopItems: [],
    automation: { autoWater: false, autoHarvest: false },
    milestones: {
      totalLives: 0,
      karmaTokens: 0,
      realmLives: {},
    },
    lifeLog: [],
    creditedSeeds: [],
  };
}

function migrateCave(cave) {
  const v = Number(cave.version) || 1;
  if (v < 2) {
    // v1 -> v2: xóa dữ liệu mốc cũ bị lẫn giữa nhiều save qua localStorage chung
    cave.milestones = { totalLives: 0, karmaTokens: 0, realmLives: {} };
    cave.lifeLog = [];
    cave.creditedSeeds = [];
  }
  // v2 -> v3: chuyển savedNatal đơn sang mảng savedNatals + khởi tạo khu nuôi trồng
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
  cave.ownedShopItems = Array.isArray(cave.ownedShopItems) ? cave.ownedShopItems : [];
  cave.vault = Array.isArray(cave.vault) ? cave.vault : [];
  cave.unsealedSeeds = Array.isArray(cave.unsealedSeeds) ? cave.unsealedSeeds : [];
  cave.extraPlots = cave.extraPlots && typeof cave.extraPlots === 'object'
    ? { field: Number(cave.extraPlots.field) || 2, pond: Number(cave.extraPlots.pond) || 1, coop: Number(cave.extraPlots.coop) || 1 }
    : { field: 2, pond: 1, coop: 1 };
  cave.plantedBeds = Array.isArray(cave.plantedBeds) ? cave.plantedBeds : [];
  cave.stockedPonds = Array.isArray(cave.stockedPonds) ? cave.stockedPonds : [];
  cave.stockedCoops = Array.isArray(cave.stockedCoops) ? cave.stockedCoops : [];
  cave.automation = cave.automation && typeof cave.automation === 'object'
    ? { autoWater: Boolean(cave.automation.autoWater), autoHarvest: Boolean(cave.automation.autoHarvest) }
    : { autoWater: false, autoHarvest: false };
  cave.milestones = cave.milestones && typeof cave.milestones === 'object' ? cave.milestones : {};
  cave.milestones.realmLives = cave.milestones.realmLives && typeof cave.milestones.realmLives === 'object' ? cave.milestones.realmLives : {};
  cave.milestones.karmaTokens = Number(cave.milestones.karmaTokens) || 0;
  cave.milestones.totalLives = Number(cave.milestones.totalLives) || 0;
  cave.lifeLog = Array.isArray(cave.lifeLog) ? cave.lifeLog : [];
  cave.creditedSeeds = Array.isArray(cave.creditedSeeds) ? cave.creditedSeeds : [];
  cave.version = CAVE_VERSION;
  return cave;
}

export function canInviteDaoCompanion() {
  return false;
}

export function getCaveState(meta) {
  if (!meta || typeof meta !== 'object') return createDefaultCave();
  // Tuyệt đối chỉ đọc/ghi trong `meta` của chính file save hiện tại -> không bao giờ lẫn save khác!
  if (!meta.shiLuanHoiCave || typeof meta.shiLuanHoiCave !== 'object') {
    meta.shiLuanHoiCave = createDefaultCave();
  }
  return migrateCave(meta.shiLuanHoiCave);
}

export function isCaveSealedForRun(meta, run) {
  const cave = getCaveState(meta);
  const seed = run?.seed || 'default';
  if (cave.unsealedSeeds.includes(seed)) return false;
  if (cave.sealedForSeed === seed) return true;
  return true;
}

export function getUnsealCost(meta) {
  const cave = getCaveState(meta);
  const itemsFactor = Math.max(0, cave.vault.length - 2) * 350;
  const raw = cave.unsealBaseCost + itemsFactor;
  // Mua "Ấn Ký Lưu Bản Mệnh" giảm 30% phí giải phong Cấm chế đầu kiếp
  return cave.ownedShopItems.includes('an_ky_ban_menh') ? Math.round(raw * 0.7) : raw;
}

export function tryUnsealCave(meta, run) {
  const cave = getCaveState(meta);
  const nv = run?.nhanVat;
  if (!nv) return { ok: false, msg: 'Chưa có nhân vật đang chạy.' };
  const seed = run.seed || 'default';
  if (cave.unsealedSeeds.includes(seed)) return { ok: true, msg: 'Động Phủ Luân Hồi đã giải phong ấn trong kiếp này.' };

  const curRealm = Math.max(0, Number(nv.canhGioi) || 0);
  if (curRealm < cave.unsealRealm) {
    return {
      ok: false,
      msg: `Cấm chế chưa thể mở: cần đạt ít nhất cảnh giới bậc ${cave.unsealRealm} (Trúc Cơ) trở lên.`,
    };
  }
  const cost = getUnsealCost(meta);
  if ((Number(nv.linhThach) || 0) < cost) {
    return {
      ok: false,
      msg: `Không đủ linh thạch phá cấm chế (cần ${cost.toLocaleString('vi-VN')} linh thạch).`,
    };
  }

  nv.linhThach -= cost;
  cave.sealedForSeed = null;
  if (!cave.unsealedSeeds.includes(seed)) cave.unsealedSeeds.push(seed);
  if (cave.unsealedSeeds.length > 40) cave.unsealedSeeds = cave.unsealedSeeds.slice(-40);
  return { ok: true, cost, msg: `Đã phá cấm chế Động Phủ Luân Hồi (-${cost.toLocaleString('vi-VN')} linh thạch).` };
}

export function getSlotExpandCost(meta, addCount = 1) {
  const cave = getCaveState(meta);
  let total = 0;
  for (let i = 0; i < addCount; i++) {
    const idx = cave.slotCap + i;
    total += Math.round(1800 * Math.pow(1.38, Math.max(0, idx - 4)));
  }
  return total;
}

export function expandCaveSlots(meta, run, addCount = 1, { useKarma = false } = {}) {
  const cave = getCaveState(meta);
  const nv = run?.nhanVat;
  if (!nv) return { ok: false, msg: 'Chưa có nhân vật.' };
  if (isCaveSealedForRun(meta, run)) return { ok: false, msg: 'Cần giải phong cấm chế trước khi mở rộng kho.' };

  const n = Math.max(1, Math.floor(Number(addCount) || 1));
  if (useKarma) {
    if ((cave.milestones.karmaTokens || 0) < n) {
      return { ok: false, msg: `Không đủ Ấn Luân Hồi (đang có ${cave.milestones.karmaTokens || 0}/${n}).` };
    }
    cave.milestones.karmaTokens -= n;
    cave.slotCap += n;
    return { ok: true, slotCap: cave.slotCap, msg: `Đã dùng ${n} Ấn Luân Hồi mở rộng kho lên ${cave.slotCap} ô.` };
  }

  const cost = getSlotExpandCost(meta, n);
  if ((Number(nv.linhThach) || 0) < cost) {
    return { ok: false, msg: `Cần ${cost.toLocaleString('vi-VN')} linh thạch để mở thêm ${n} ô kho Luân Hồi.` };
  }
  nv.linhThach -= cost;
  cave.slotCap += n;
  return { ok: true, cost, slotCap: cave.slotCap, msg: `Đã mở rộng Kho Luân Hồi lên ${cave.slotCap} ô (-${cost.toLocaleString('vi-VN')} linh thạch).` };
}

function addItemToVaultOrBag(cave, nv, itemId, qty, year) {
  const existingIdx = cave.vault.findIndex((e) => e.itemId === itemId && !e.sealData);
  if (existingIdx >= 0) {
    cave.vault[existingIdx].qty += qty;
    return 'vault';
  }
  if (cave.vault.length < cave.slotCap) {
    cave.vault.push({ itemId, qty, storedYear: Math.round(Number(year) || 1000) });
    return 'vault';
  }
  nv.tuiDo = nv.tuiDo || {};
  nv.tuiDo[itemId] = (Number(nv.tuiDo[itemId]) || 0) + qty;
  return 'bag';
}

export function depositToCave(meta, run, itemId, qty = 1, { sealData = null } = {}) {
  const cave = getCaveState(meta);
  const nv = run?.nhanVat;
  if (!nv) return { ok: false, msg: 'Chưa có nhân vật.' };
  if (isCaveSealedForRun(meta, run)) return { ok: false, msg: 'Động Phủ Luân Hồi đang bị cấm chế phong ấn.' };

  const have = Math.floor(Number(nv.tuiDo?.[itemId]) || 0);
  const take = Math.max(1, Math.min(have, Math.floor(Number(qty) || 1)));
  if (have <= 0 || take <= 0) return { ok: false, msg: 'Trong túi không đủ vật phẩm này.' };

  const existingIdx = !sealData ? cave.vault.findIndex((e) => e.itemId === itemId && !e.sealData) : -1;
  if (existingIdx < 0 && cave.vault.length >= cave.slotCap) {
    return { ok: false, msg: `Kho Luân Hồi đã đầy (${cave.vault.length}/${cave.slotCap} ô). Hãy mở thêm ô kho.` };
  }

  const left = have - take;
  if (left <= 0) delete nv.tuiDo[itemId];
  else nv.tuiDo[itemId] = left;

  if (existingIdx >= 0) {
    cave.vault[existingIdx].qty += take;
  } else {
    cave.vault.push({
      itemId,
      qty: take,
      ...(sealData ? { sealData: { ...sealData } } : {}),
      storedYear: Math.round(Number(run.nam) || 1000),
    });
  }
  return { ok: true, qty: take, msg: `Đã cất ${itemId} ×${take} vào Động Phủ Luân Hồi.` };
}

export function withdrawFromCave(meta, run, vaultIdx, qty = null) {
  const cave = getCaveState(meta);
  const nv = run?.nhanVat;
  if (!nv) return { ok: false, msg: 'Chưa có nhân vật.' };
  if (isCaveSealedForRun(meta, run)) {
    return { ok: false, msg: 'Động Phủ Luân Hồi đang bị cấm chế phong ấn — cần phá cấm chế trước khi rút đồ.' };
  }
  const entry = cave.vault[vaultIdx];
  if (!entry) return { ok: false, msg: 'Ô kho không tồn tại.' };

  const take = qty === null ? entry.qty : Math.max(1, Math.min(entry.qty, Math.floor(Number(qty) || 1)));
  nv.tuiDo = nv.tuiDo || {};
  nv.tuiDo[entry.itemId] = (Number(nv.tuiDo[entry.itemId]) || 0) + take;
  const sealData = entry.sealData ? { ...entry.sealData } : null;

  entry.qty -= take;
  if (entry.qty <= 0) cave.vault.splice(vaultIdx, 1);
  return { ok: true, itemId: entry.itemId, qty: take, sealData, msg: `Đã rút ${entry.itemId} ×${take} về túi.` };
}

// =========================================================================
// BẢN MỆNH PHÁP BẢO (HỖ TRỢ 1 -> 2 Ô KHI MUA ẤN KÝ LƯU BẢN MỆNH, CHỐNG DUPE 100%)
// =========================================================================
export function bindNatalArtifactToCave(meta, run) {
  const cave = getCaveState(meta);
  const nv = run?.nhanVat;
  if (!nv?.natal) return { ok: false, msg: 'Nhân vật hiện chưa luyện Bản Mệnh Pháp Bảo.' };
  if (isCaveSealedForRun(meta, run)) return { ok: false, msg: 'Cần phá cấm chế trước khi lưu ấn Bản Mệnh.' };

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
      msg: `Đã đủ hạn mức lưu Bản Mệnh (${cave.savedNatals.length}/${maxSlots}).` +
        (maxSlots < 2 ? ' Mua "Ấn Ký Lưu Bản Mệnh" ở Nội Các Cửa Tiệm để nâng lên 2 ô!' : ' Hãy triệu hồi hoặc xóa bớt 1 ấn cũ.'),
    };
  }
  cave.savedNatals.push({ natal: natalCopy, savedSeed: seed, savedKiep: Number(run.kiep) || 1 });
  return { ok: true, msg: `Đã khắc ấn lưu giữ Bản Mệnh Pháp Bảo (${cave.savedNatals.length}/${maxSlots} ô).` };
}

export function restoreNatalArtifactFromCave(meta, run, slotIdx = 0) {
  const cave = getCaveState(meta);
  const nv = run?.nhanVat;
  if (!nv) return { ok: false, msg: 'Chưa có nhân vật.' };
  if (isCaveSealedForRun(meta, run)) return { ok: false, msg: 'Cần phá cấm chế trước khi triệu hồi Bản Mệnh Pháp Bảo.' };
  const entry = cave.savedNatals[slotIdx];
  if (!entry?.natal) return { ok: false, msg: 'Chưa có Bản Mệnh Pháp Bảo nào được lưu ở ô này.' };
  if (nv.natal) return { ok: false, msg: 'Kiếp này đã có Bản Mệnh Pháp Bảo khác.' };
  // Chống nhân bản: không triệu hồi trong cùng kiếp đã khắc lưu (tháo ra túi rồi triệu hồi = 2 món)
  if (entry.savedSeed && entry.savedSeed === (run.seed || 'default')) {
    return { ok: false, msg: 'Bản Mệnh vừa khắc lưu trong kiếp này — chỉ triệu hồi được ở kiếp sau.' };
  }
  const natalItem = entry.natal.item || entry.natal.itemId || entry.natal.id;
  const inBag = natalItem && (Number(nv.tuiDo?.[natalItem]) || 0) > 0;
  const equipped = natalItem && Object.values(nv.trangBi || {}).includes(natalItem);
  if (inBag || equipped) return { ok: false, msg: 'Đang có món pháp bảo này trong túi/trang bị — không thể triệu hồi thêm.' };

  nv.natal = JSON.parse(JSON.stringify(entry.natal));
  cave.savedNatals.splice(slotIdx, 1);
  return { ok: true, msg: 'Đã triệu hồi Bản Mệnh Pháp Bảo từ kiếp trước (ấn lưu đã tiêu hao).' };
}

export function removeSavedNatalSlot(meta, slotIdx) {
  const cave = getCaveState(meta);
  if (!cave.savedNatals[slotIdx]) return { ok: false, msg: 'Ô lưu không tồn tại.' };
  cave.savedNatals.splice(slotIdx, 1);
  return { ok: true, msg: 'Đã giải ấn 1 Bản Mệnh đã lưu.' };
}

// =========================================================================
// NỘI CÁC CỬA TIỆM & TỰ ĐỘNG HÓA
// =========================================================================
export function buyCaveShopItem(meta, run, shopItemId) {
  const cave = getCaveState(meta);
  const nv = run?.nhanVat;
  if (!nv) return { ok: false, msg: 'Chưa có nhân vật.' };
  if (isCaveSealedForRun(meta, run)) return { ok: false, msg: 'Cần phá cấm chế trước khi vào Nội Các Cửa Tiệm.' };
  const def = CAVE_SHOP_ITEMS.find((x) => x.id === shopItemId);
  if (!def) return { ok: false, msg: 'Không tìm thấy vật phẩm này.' };
  if (!def.repeatable && cave.ownedShopItems.includes(def.id)) {
    return { ok: false, msg: `Đã sở hữu ${def.name}.` };
  }
  if ((Number(nv.linhThach) || 0) < def.cost) {
    return { ok: false, msg: `Cần ${def.cost.toLocaleString('vi-VN')} linh thạch để mua ${def.name}.` };
  }
  nv.linhThach -= def.cost;
  cave.ownedShopItems.push(def.id);
  const extraMsg = def.id === 'an_ky_ban_menh'
    ? ' Đã mở 2 ô khắc lưu Bản Mệnh Pháp Bảo & giảm 30% phí phá cấm chế đầu kiếp!'
    : '';
  return { ok: true, msg: `Đã mua ${def.name} (-${def.cost.toLocaleString('vi-VN')} linh thạch).${extraMsg}` };
}

export function toggleCaveAutomation(meta, key, on) {
  const cave = getCaveState(meta);
  const needMap = { autoWater: 'khoi_loi_tuoi_nuoc', autoHarvest: 'khoi_loi_thu_hoach' };
  const reqItem = needMap[key];
  if (!reqItem) return { ok: false, msg: 'Tùy chọn không hợp lệ.' };
  if (on && !cave.ownedShopItems.includes(reqItem)) {
    const def = CAVE_SHOP_ITEMS.find((x) => x.id === reqItem);
    return { ok: false, msg: `Cần mua "${def?.name || reqItem}" trong Nội Các Cửa Tiệm mới bật được.` };
  }
  cave.automation[key] = Boolean(on);
  return { ok: true, value: cave.automation[key] };
}

export function upgradeCaveZonePlot(meta, run, zone) {
  const cave = getCaveState(meta);
  const nv = run?.nhanVat;
  if (!nv) return { ok: false, msg: 'Chưa có nhân vật.' };
  if (isCaveSealedForRun(meta, run)) return { ok: false, msg: 'Cần phá cấm chế trước.' };
  const cur = Number(cave.extraPlots?.[zone]) || 0;
  const cost = Math.round(2500 * Math.pow(1.45, cur));
  if ((Number(nv.linhThach) || 0) < cost) {
    return { ok: false, msg: `Cần ${cost.toLocaleString('vi-VN')} linh thạch để mở thêm ô ${zone}.` };
  }
  nv.linhThach -= cost;
  cave.extraPlots[zone] = cur + 1;
  return { ok: true, count: cur + 1, cost, msg: `Đã mở rộng khu ${zone} lên ${cur + 1} ô vĩnh viễn.` };
}

// =========================================================================
// LINH ĐIỀN · AO LINH NGƯ · CHUỒNG LINH CẦM LUÂN HỒI (GIEO / THẢ / CHÍN / THU HOẠCH THẬT!)
// =========================================================================
function isItemStockableForZone(tt, zone, item) {
  if (!item) return false;
  if (zone === 'field') return item.loai === 'linh_duoc';
  const est = tt?.core?.['progress/estate'];
  if (typeof est?.canStock === 'function') {
    try { return Boolean(est.canStock(zone, item)); } catch {}
  }
  const tags = Array.isArray(item.tag) ? item.tag : [];
  if (zone === 'coop') return Boolean(item.fowl?.product || tags.includes('linh_cam'));
  if (zone === 'pond') return Boolean(item.fish?.product || tags.includes('linh_ngu') || tags.includes('ca_cau') || /cá |ngư/i.test(item.ten || ''));
  return false;
}

export function getCaveZoneCandidates(tt, run, zone) {
  const nv = run?.nhanVat;
  if (!nv || !tt?.content?.items) return [];
  const locked = new Set(Array.isArray(nv.khoaVat) ? nv.khoaVat : []);
  const bagMod = tt.core?.['character/bag'] || tt.core?.['character/tui_do'];
  const out = [];
  for (const [id, rawQty] of Object.entries(nv.tuiDo || {})) {
    const qty = Math.floor(Number(rawQty) || 0);
    if (qty <= 0 || locked.has(id)) continue;
    const it = tt.content.items.get(id);
    if (!isItemStockableForZone(tt, zone, it)) continue;
    const spare = bagMod?.spareOffGrid ? Number(bagMod.spareOffGrid(nv, tt.content, id)) : qty;
    if (spare <= 0) continue;
    out.push({ itemId: id, item: it, qty: spare });
  }
  out.sort((a, b) => (Number(b.item?.pham_cap) || 1) - (Number(a.item?.pham_cap) || 1) || (a.item?.ten || '').localeCompare(b.item?.ten || '', 'vi'));
  return out;
}

function getFieldGrowYears(cave, item) {
  const grade = Math.max(1, Number(item?.pham_cap) || 1);
  let base = Math.max(1, grade * 1.5);
  if (cave.ownedShopItems.includes('thoi_quang_tran')) base *= 0.65;
  if (cave.automation?.autoWater && cave.ownedShopItems.includes('khoi_loi_tuoi_nuoc')) base *= 0.85;
  return Math.max(0.5, Math.round(base * 10) / 10);
}

function getPenCycleYears(tt, cave, item) {
  const est = tt?.core?.['progress/estate'];
  let base = 2;
  if (typeof est?.penEveryFor === 'function') {
    try {
      const v = Number(est.penEveryFor(item));
      if (Number.isFinite(v) && v > 0) base = v;
    } catch {}
  }
  if (cave.ownedShopItems.includes('thoi_quang_tran')) base *= 0.65;
  return Math.max(0.5, Math.round(base * 10) / 10);
}

function resolvePenProductId(tt, zone, itemId) {
  const est = tt?.core?.['progress/estate'];
  const ctx = tt?.game?.readCtx?.();
  if (typeof est?.penProduct === 'function' && ctx) {
    try {
      const pid = est.penProduct(ctx, zone, itemId);
      if (pid) return pid;
    } catch {}
  }
  const it = tt?.content?.items?.get?.(itemId);
  if (zone === 'coop' && it?.fowl?.product) return it.fowl.product;
  if (zone === 'pond' && it?.fish?.product) return it.fish.product;
  return itemId;
}

export function plantCaveField(meta, run, tt, slotIdx, itemId) {
  const cave = getCaveState(meta);
  const nv = run?.nhanVat;
  if (!nv) return { ok: false, msg: 'Chưa có nhân vật.' };
  if (isCaveSealedForRun(meta, run)) return { ok: false, msg: 'Cần phá cấm chế trước.' };
  const cap = Number(cave.extraPlots?.field) || 0;
  if (slotIdx < 0 || slotIdx >= cap) return { ok: false, msg: 'Ô linh điền không tồn tại.' };
  if (cave.plantedBeds[slotIdx]) return { ok: false, msg: 'Luống này đang có cây trồng.' };

  const it = tt?.content?.items?.get?.(itemId);
  if (!isItemStockableForZone(tt, 'field', it)) return { ok: false, msg: 'Chỉ gieo được linh dược trên Linh điền.' };
  const have = Math.floor(Number(nv.tuiDo?.[itemId]) || 0);
  if (have <= 0) return { ok: false, msg: 'Trong túi không có linh dược này.' };

  if (have <= 1) delete nv.tuiDo[itemId];
  else nv.tuiDo[itemId] = have - 1;

  const now = Number(run.nam) || 1000;
  const growYears = getFieldGrowYears(cave, it);
  cave.plantedBeds[slotIdx] = { itemId, plantedYear: now, readyYear: now + growYears, baseGrowYears: growYears };
  return { ok: true, msg: `Đã gieo ${it.ten || itemId} vào Luống #${slotIdx + 1} (chín sau ${growYears} năm).` };
}

export function harvestCaveField(meta, run, tt, slotIdx, { replant = true } = {}) {
  const cave = getCaveState(meta);
  const nv = run?.nhanVat;
  if (!nv) return { ok: false, msg: 'Chưa có nhân vật.' };
  if (isCaveSealedForRun(meta, run)) return { ok: false, msg: 'Cần phá cấm chế trước.' };
  const bed = cave.plantedBeds[slotIdx];
  if (!bed) return { ok: false, msg: 'Luống này đang trống.' };
  const now = Number(run.nam) || 1000;
  if (now < bed.readyYear - 1e-6) {
    const left = Math.max(0.1, Math.round((bed.readyYear - now) * 10) / 10);
    return { ok: false, msg: `Cây chưa chín (còn khoảng ${left} năm).` };
  }
  const hasYield = cave.ownedShopItems.includes('phap_tran_phong_nien');
  const totalYield = hasYield ? 5 : 3;
  const netYield = replant ? Math.max(1, totalYield - 1) : totalYield;
  const it = tt?.content?.items?.get?.(bed.itemId);
  nv.tuiDo = nv.tuiDo || {};
  nv.tuiDo[bed.itemId] = (Number(nv.tuiDo[bed.itemId]) || 0) + netYield;

  if (replant) {
    const growYears = getFieldGrowYears(cave, it);
    cave.plantedBeds[slotIdx] = { itemId: bed.itemId, plantedYear: now, readyYear: now + growYears, baseGrowYears: growYears };
    return { ok: true, qty: netYield, msg: `Thu hoạch ${it?.ten || bed.itemId} ×${netYield} (đã tự giữ 1 cây gieo lại).` };
  }
  cave.plantedBeds[slotIdx] = null;
  return { ok: true, qty: netYield, msg: `Thu hoạch ${it?.ten || bed.itemId} ×${netYield} và dọn trống luống.` };
}

export function clearCaveField(meta, run, slotIdx) {
  const cave = getCaveState(meta);
  if (!cave.plantedBeds[slotIdx]) return { ok: false, msg: 'Luống đang trống.' };
  cave.plantedBeds[slotIdx] = null;
  return { ok: true, msg: `Đã nhổ bỏ cây ở Luống #${slotIdx + 1}.` };
}

export function stockCavePen(meta, run, tt, zone, slotIdx, itemId) {
  const cave = getCaveState(meta);
  const nv = run?.nhanVat;
  if (!nv) return { ok: false, msg: 'Chưa có nhân vật.' };
  if (isCaveSealedForRun(meta, run)) return { ok: false, msg: 'Cần phá cấm chế trước.' };
  const arr = zone === 'pond' ? cave.stockedPonds : cave.stockedCoops;
  const cap = Number(cave.extraPlots?.[zone]) || 0;
  if (slotIdx < 0 || slotIdx >= cap) return { ok: false, msg: 'Ô nuôi không tồn tại.' };
  if (arr[slotIdx]) return { ok: false, msg: 'Ô này đang nuôi rồi.' };

  const it = tt?.content?.items?.get?.(itemId);
  if (!isItemStockableForZone(tt, zone, it)) {
    return { ok: false, msg: zone === 'pond' ? 'Chỉ thả được cá / linh ngư vào Ao.' : 'Chỉ thả được linh cầm vào Chuồng.' };
  }
  const have = Math.floor(Number(nv.tuiDo?.[itemId]) || 0);
  if (have <= 0) return { ok: false, msg: 'Trong túi không có vật phẩm này.' };
  if (have <= 1) delete nv.tuiDo[itemId];
  else nv.tuiDo[itemId] = have - 1;

  const now = Number(run.nam) || 1000;
  const everyYears = getPenCycleYears(tt, cave, it);
  const productId = resolvePenProductId(tt, zone, itemId);
  arr[slotIdx] = { itemId, productId, stockedYear: now, nextAt: now + everyYears, everyYears, nest: 0 };
  return { ok: true, msg: `Đã thả ${it.ten || itemId} vào ${zone === 'pond' ? 'Ao' : 'Chuồng'} #${slotIdx + 1}.` };
}

export function collectCavePen(meta, run, tt, zone, slotIdx) {
  const cave = getCaveState(meta);
  const nv = run?.nhanVat;
  if (!nv) return { ok: false, msg: 'Chưa có nhân vật.' };
  if (isCaveSealedForRun(meta, run)) return { ok: false, msg: 'Cần phá cấm chế trước.' };
  const arr = zone === 'pond' ? cave.stockedPonds : cave.stockedCoops;
  const pen = arr[slotIdx];
  if (!pen || !(pen.nest > 0)) return { ok: false, msg: 'Chưa có sản lượng để thu.' };
  const qty = pen.nest;
  const pid = pen.productId || pen.itemId;
  nv.tuiDo = nv.tuiDo || {};
  nv.tuiDo[pid] = (Number(nv.tuiDo[pid]) || 0) + qty;
  pen.nest = 0;
  const pName = tt?.content?.items?.get?.(pid)?.ten || pid;
  return { ok: true, qty, msg: `Thu được ${pName} ×${qty}.` };
}

export function removeCavePen(meta, run, tt, zone, slotIdx) {
  const cave = getCaveState(meta);
  const nv = run?.nhanVat;
  if (!nv) return { ok: false, msg: 'Chưa có nhân vật.' };
  if (isCaveSealedForRun(meta, run)) return { ok: false, msg: 'Cần phá cấm chế trước.' };
  const arr = zone === 'pond' ? cave.stockedPonds : cave.stockedCoops;
  const pen = arr[slotIdx];
  if (!pen) return { ok: false, msg: 'Ô này đang trống.' };
  if (pen.nest > 0) collectCavePen(meta, run, tt, zone, slotIdx);
  nv.tuiDo = nv.tuiDo || {};
  nv.tuiDo[pen.itemId] = (Number(nv.tuiDo[pen.itemId]) || 0) + 1;
  arr[slotIdx] = null;
  const nm = tt?.content?.items?.get?.(pen.itemId)?.ten || pen.itemId;
  return { ok: true, msg: `Đã thu hồi ${nm} về túi.` };
}

/**
 * Cập nhật sinh trưởng Ao / Chuồng & chạy Tự thu hoạch (nếu bật Khôi Lỗi Thu Hoạch) mỗi khi năm trong game tiến lên.
 */
export function tickCavePlots(meta, run, tt) {
  if (!meta || !run?.nhanVat) return { changed: false, harvested: 0 };
  const cave = getCaveState(meta);
  if (isCaveSealedForRun(meta, run)) return { changed: false, harvested: 0 };
  const now = Number(run.nam) || 1000;
  const hasYield = cave.ownedShopItems.includes('phap_tran_phong_nien');
  const autoHarvest = Boolean(cave.automation?.autoHarvest && cave.ownedShopItems.includes('khoi_loi_thu_hoach'));
  const maxNest = hasYield ? 10 : 6;
  const perCycle = hasYield ? 2 : 1;
  let changed = false;
  let harvested = 0;

  // 1. Ao & Chuồng tăng sản lượng khi tới kỳ
  for (const arr of [cave.stockedPonds, cave.stockedCoops]) {
    for (let i = 0; i < arr.length; i++) {
      const pen = arr[i];
      if (!pen) continue;
      const step = Math.max(0.5, Number(pen.everyYears) || 2);
      if (now >= (pen.nextAt || 0) - 1e-6) {
        const cycles = Math.floor((now - pen.nextAt) / step + 1e-6) + 1;
        pen.nest = Math.min(maxNest, (Number(pen.nest) || 0) + cycles * perCycle);
        pen.nextAt = (pen.nextAt || now) + cycles * step;
        changed = true;
      }
      if (autoHarvest && pen.nest > 0) {
        const pid = pen.productId || pen.itemId;
        addItemToVaultOrBag(cave, run.nhanVat, pid, pen.nest, now);
        harvested += pen.nest;
        pen.nest = 0;
        changed = true;
      }
    }
  }

  // 2. Linh điền tự thu hoạch & tự gieo lại nếu bật Khôi Lỗi Thu Hoạch
  if (autoHarvest) {
    for (let i = 0; i < cave.plantedBeds.length; i++) {
      const bed = cave.plantedBeds[i];
      if (!bed || now < bed.readyYear - 1e-6) continue;
      const net = hasYield ? 4 : 2;
      addItemToVaultOrBag(cave, run.nhanVat, bed.itemId, net, now);
      const it = tt?.content?.items?.get?.(bed.itemId);
      const growYears = getFieldGrowYears(cave, it);
      bed.plantedYear = now;
      bed.readyYear = now + growYears;
      bed.baseGrowYears = growYears;
      harvested += net;
      changed = true;
    }
  }
  return { changed, harvested };
}

/**
 * Ghi nhận thành tựu cảnh giới CAO NHẤT khi 1 kiếp kết thúc (gọi từ `endLife` hoặc khi chuyển kiếp cùng save).
 */
export function recordCompletedLife(meta, finishedRun) {
  if (!meta || !finishedRun) return null;
  const cave = getCaveState(meta);
  const prevSeed = finishedRun.seed;
  if (!prevSeed || cave.creditedSeeds.includes(prevSeed)) return cave;

  cave.creditedSeeds.push(prevSeed);
  if (cave.creditedSeeds.length > 200) cave.creditedSeeds = cave.creditedSeeds.slice(-200);
  cave.milestones.totalLives += 1;

  // CHỈ tính cảnh giới CAO NHẤT của kiếp, không cộng dồn các bậc thấp hơn
  const maxRealm = Math.max(0, Math.floor(Number(finishedRun.maxRealm ?? finishedRun.nhanVat?.canhGioi) || 0));
  const karma = karmaForRealm(maxRealm);
  cave.milestones.realmLives[maxRealm] = (Number(cave.milestones.realmLives[maxRealm]) || 0) + 1;
  cave.milestones.karmaTokens += karma;
  cave.lifeLog.push({ kiep: Number(finishedRun.kiep) || cave.milestones.totalLives, realm: maxRealm, karma });
  if (cave.lifeLog.length > 100) cave.lifeLog = cave.lifeLog.slice(-100);
  return cave;
}

/**
 * Gọi khi chuyển sang kiếp mới trong cùng save: ghi nhận kiếp cũ (nếu `endLife` chưa kịp ghi),
 * dời đồng hồ sinh trưởng Linh điền/Ao/Chuồng sang năm của kiếp mới và bật lại Cấm chế.
 */
export function onNewLifeReincarnation(meta, prevRun, nextRun) {
  const cave = getCaveState(meta);
  const prevKiep = Number(prevRun?.kiep);
  const nextKiep = Number(nextRun?.kiep);
  const isRealRebirth = Number.isFinite(prevKiep) && Number.isFinite(nextKiep) ? nextKiep === prevKiep + 1 : false;

  if (isRealRebirth) {
    recordCompletedLife(meta, prevRun);
    // Bảo toàn tiến độ sinh trưởng của Linh điền / Ao / Chuồng khi năm reset về 1000 ở kiếp mới
    const prevNam = Number(prevRun?.nam) || 1000;
    const nextNam = Number(nextRun?.nam) || 1000;
    for (const bed of cave.plantedBeds) {
      if (!bed) continue;
      const rem = Math.max(0, (Number(bed.readyYear) || prevNam) - prevNam);
      bed.plantedYear = nextNam;
      bed.readyYear = nextNam + rem;
    }
    for (const arr of [cave.stockedPonds, cave.stockedCoops]) {
      for (const pen of arr) {
        if (!pen) continue;
        const rem = Math.max(0, (Number(pen.nextAt) || prevNam) - prevNam);
        pen.stockedYear = nextNam;
        pen.nextAt = nextNam + rem;
      }
    }
  }
  const nextSeed = nextRun?.seed || 'default';
  if (!cave.unsealedSeeds.includes(nextSeed)) {
    cave.sealedForSeed = nextSeed;
  }
  return cave;
}
