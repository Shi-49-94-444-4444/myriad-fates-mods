// Động Phủ Luân Hồi (Giai đoạn 1 — theo đúng góp ý của Capoo & Shi):
// - Lưu bền vững vào `meta.shiLuanHoiCave` (đi cùng file save .vkt qua mọi kiếp luân hồi!)
// - Hỗ trợ cất đồ thường, đồ có Khắc Ấn Linh Vận (giữ nguyên Linh Ấn / Đạo Vận / Thái Cổ Ấn qua kiếp mới!) và gắn kết Bản Mệnh Pháp Bảo
// - Có Cấm chế đầu kiếp (phải đạt cảnh giới & trả linh thạch để giải phong ở kiếp mới)
// - Kho mở rộng không giới hạn nhưng chi phí tăng dần (hoặc đổi bằng mốc luân hồi đạt Nguyên Anh / Hóa Thần / Chân Tiên+)
// - Linh điền / Ao cá / Chuồng chim mở rộng + Nội Các Cửa Tiệm bán pháp trận & khôi lỗi tự tưới/tự thu hoạch (từng tính năng mua vật phẩm riêng để mở ON)
// - Tuyệt đối không cho mời đạo lữ vào Động Phủ Luân Hồi; chừa sẵn móc nâng bậc Tiểu Thế Giới -> Đại Thiên Thế Giới -> Đa Vũ Trụ cho đợt sau

const KEY_CAVE_BACKUP = 'mod:thien_dao_dai_tu:luan_hoi_cave';

export const CAVE_SHOP_ITEMS = Object.freeze([
  { id: 'phap_tran_phong_nien', name: 'Pháp Trận Phong Niên', cost: 4500, desc: 'Tăng +50% sản lượng thu hoạch Linh điền, Ao cá và Chuồng chim Luân Hồi.' },
  { id: 'thoi_quang_tran', name: 'Thời Quang Gia Tốc Trận', cost: 6800, desc: 'Giảm 35% thời gian chín cây và sinh sản trong Động Phủ Luân Hồi.' },
  { id: 'khoi_loi_tuoi_nuoc', name: 'Khôi Lỗi Tưới Nước', cost: 3200, desc: 'Mở công tắc Tự tưới (tăng tốc mọc cây ổn định mỗi năm).' },
  { id: 'khoi_loi_thu_hoach', name: 'Khôi Lỗi Thu Hoạch', cost: 5200, desc: 'Mở công tắc Tự thu hoạch vào kho Luân Hồi ngay khi chín.' },
  { id: 'linh_phu_mo_kho', name: 'Linh Phù Mở Rộng Kho (+2 ô)', cost: 2800, repeatable: true, desc: 'Mở thêm 2 ô chứa vĩnh viễn cho Kho Luân Hồi.' },
  { id: 'an_ky_ban_menh', name: 'Ấn Ký Lưu Bản Mệnh', cost: 9000, desc: 'Tăng hạn mức giữ thêm Bản Mệnh Pháp Bảo & kỳ vật Khắc Ấn mang qua kiếp.' },
]);

export const CAVE_FUTURE_TIERS = Object.freeze([
  { tier: 1, name: 'Động Phủ Luân Hồi', active: true, req: 'Đang dùng (Giai đoạn 1)' },
  { tier: 2, name: 'Tiểu Thế Giới', active: false, req: 'Dự kiến: tích lũy 3 kiếp Nguyên Anh+' },
  { tier: 3, name: 'Đại Thiên Thế Giới', active: false, req: 'Dự kiến: tích lũy 5 kiếp Hóa Thần+ (nuôi linh thú kiếp trước, giam thiên kiêu)' },
  { tier: 4, name: 'Đa Vũ Trụ', active: false, req: 'Dự kiến: tích lũy cảnh giới Tiên Đế (bán liên thành trong phủ)' },
]);

function createDefaultCave() {
  return {
    version: 1,
    tier: 1,
    slotCap: 4,
    unsealRealm: 2, // Trúc Cơ mặc định mới giải phong cấm chế đầu kiếp
    unsealBaseCost: 1200,
    sealedForSeed: null,
    unsealedSeeds: [],
    vault: [], // [{ itemId, qty, sealData?: { tier, label, ... }, storedYear }]
    savedNatal: null, // { itemId, level, extra }
    extraPlots: { field: 2, pond: 1, coop: 1 },
    plantedBeds: [], // [{ itemId, plantedYear, growYears }]
    ownedShopItems: [], // ids from CAVE_SHOP_ITEMS
    automation: { autoWater: false, autoHarvest: false },
    milestones: {
      totalLives: 0,
      nguyenAnhLives: 0,
      hoaThanLives: 0,
      immortalLives: 0,
      karmaTokens: 0,
    },
    creditedSeeds: [],
  };
}

export function canInviteDaoCompanion() {
  return false;
}

export function getCaveState(meta) {
  if (!meta || typeof meta !== 'object') return createDefaultCave();
  if (!meta.shiLuanHoiCave || typeof meta.shiLuanHoiCave !== 'object') {
    let restored = null;
    try {
      if (typeof localStorage !== 'undefined') {
        const raw = JSON.parse(localStorage.getItem(KEY_CAVE_BACKUP) || 'null');
        if (raw && typeof raw === 'object' && Array.isArray(raw.vault)) restored = raw;
      }
    } catch {}
    meta.shiLuanHoiCave = restored ? { ...createDefaultCave(), ...restored } : createDefaultCave();
  }
  return meta.shiLuanHoiCave;
}

export function persistCaveBackup(meta) {
  try {
    if (typeof localStorage !== 'undefined' && meta?.shiLuanHoiCave) {
      localStorage.setItem(KEY_CAVE_BACKUP, JSON.stringify(meta.shiLuanHoiCave));
    }
  } catch {}
}

export function isCaveSealedForRun(meta, run) {
  const cave = getCaveState(meta);
  const seed = run?.seed || 'default';
  if (cave.unsealedSeeds.includes(seed)) return false;
  if (cave.sealedForSeed === seed) return true;
  // Lần đầu tiên tạo động phủ ở kiếp hiện tại cũng cần mở phong ấn 1 lần theo yêu cầu cảnh giới
  return true;
}

export function getUnsealCost(meta) {
  const cave = getCaveState(meta);
  const itemsFactor = Math.max(0, cave.vault.length - 2) * 350;
  return cave.unsealBaseCost + itemsFactor;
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
  persistCaveBackup(meta);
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
    persistCaveBackup(meta);
    return { ok: true, slotCap: cave.slotCap, msg: `Đã dùng ${n} Ấn Luân Hồi mở rộng kho lên ${cave.slotCap} ô.` };
  }

  const cost = getSlotExpandCost(meta, n);
  if ((Number(nv.linhThach) || 0) < cost) {
    return { ok: false, msg: `Cần ${cost.toLocaleString('vi-VN')} linh thạch để mở thêm ${n} ô kho Luân Hồi.` };
  }
  nv.linhThach -= cost;
  cave.slotCap += n;
  persistCaveBackup(meta);
  return { ok: true, cost, slotCap: cave.slotCap, msg: `Đã mở rộng Kho Luân Hồi lên ${cave.slotCap} ô (-${cost.toLocaleString('vi-VN')} linh thạch).` };
}

export function depositToCave(meta, run, itemId, qty = 1, { sealData = null } = {}) {
  const cave = getCaveState(meta);
  const nv = run?.nhanVat;
  if (!nv) return { ok: false, msg: 'Chưa có nhân vật.' };
  if (isCaveSealedForRun(meta, run)) return { ok: false, msg: 'Động Phủ Luân Hồi đang bị cấm chế phong ấn.' };

  const have = Math.floor(Number(nv.tuiDo?.[itemId]) || 0);
  const take = Math.max(1, Math.min(have, Math.floor(Number(qty) || 1)));
  if (have <= 0 || take <= 0) return { ok: false, msg: 'Trong túi không đủ vật phẩm này.' };

  // Đồ có Khắc Ấn Linh Vận giữ thành ô riêng để bảo toàn trọn vẹn dòng ấn qua kiếp mới!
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
  persistCaveBackup(meta);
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
  persistCaveBackup(meta);
  return { ok: true, itemId: entry.itemId, qty: take, sealData, msg: `Đã rút ${entry.itemId} ×${take} về túi.` };
}

export function bindNatalArtifactToCave(meta, run) {
  const cave = getCaveState(meta);
  const nv = run?.nhanVat;
  if (!nv?.natal) return { ok: false, msg: 'Nhân vật hiện chưa luyện Bản Mệnh Pháp Bảo.' };
  if (isCaveSealedForRun(meta, run)) return { ok: false, msg: 'Cần phá cấm chế trước khi lưu ấn Bản Mệnh.' };
  cave.savedNatal = JSON.parse(JSON.stringify(nv.natal));
  persistCaveBackup(meta);
  return { ok: true, msg: 'Đã khắc ấn lưu giữ Bản Mệnh Pháp Bảo trong Động Phủ Luân Hồi.' };
}

export function restoreNatalArtifactFromCave(meta, run) {
  const cave = getCaveState(meta);
  const nv = run?.nhanVat;
  if (!nv) return { ok: false, msg: 'Chưa có nhân vật.' };
  if (isCaveSealedForRun(meta, run)) return { ok: false, msg: 'Cần phá cấm chế trước khi triệu hồi Bản Mệnh Pháp Bảo.' };
  if (!cave.savedNatal) return { ok: false, msg: 'Chưa có Bản Mệnh Pháp Bảo nào được lưu.' };
  if (nv.natal) return { ok: false, msg: 'Kiếp này đã có Bản Mệnh Pháp Bảo khác.' };
  nv.natal = JSON.parse(JSON.stringify(cave.savedNatal));
  persistCaveBackup(meta);
  return { ok: true, msg: 'Đã triệu hồi Bản Mệnh Pháp Bảo từ kiếp trước thành công.' };
}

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
  if (def.id === 'linh_phu_mo_kho') {
    cave.slotCap += 2;
  } else {
    cave.ownedShopItems.push(def.id);
  }
  persistCaveBackup(meta);
  return { ok: true, msg: `Đã mua ${def.name} (-${def.cost.toLocaleString('vi-VN')} linh thạch).` };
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
  persistCaveBackup(meta);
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
  persistCaveBackup(meta);
  return { ok: true, count: cur + 1, cost, msg: `Đã mở rộng khu ${zone} lên ${cur + 1} ô vĩnh viễn.` };
}

/**
 * Gọi khi chuyển sang kiếp mới (seed mới): ghi nhận thành tựu cảnh giới kiếp cũ (Nguyên Anh / Hóa Thần / Chân Tiên+)
 * thành Ấn Luân Hồi và tự bật lại Cấm chế cho kiếp mới để tránh đầu kiếp quá bá.
 */
export function onNewLifeReincarnation(meta, prevRun, nextRun) {
  const cave = getCaveState(meta);
  const prevSeed = prevRun?.seed;
  if (prevSeed && !cave.creditedSeeds.includes(prevSeed)) {
    cave.creditedSeeds.push(prevSeed);
    cave.milestones.totalLives += 1;
    const prevRealm = Number(prevRun?.nhanVat?.canhGioi) || 0;
    if (prevRealm >= 4) {
      cave.milestones.nguyenAnhLives += 1;
      cave.milestones.karmaTokens += 1;
    }
    if (prevRealm >= 5) {
      cave.milestones.hoaThanLives += 1;
      cave.milestones.karmaTokens += 1;
    }
    if (prevRealm >= 6) {
      cave.milestones.immortalLives += 1;
      cave.milestones.karmaTokens += 2;
    }
  }
  const nextSeed = nextRun?.seed || 'default';
  if (!cave.unsealedSeeds.includes(nextSeed)) {
    cave.sealedForSeed = nextSeed;
  }
  persistCaveBackup(meta);
  return cave;
}
