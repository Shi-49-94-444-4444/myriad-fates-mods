// Hệ thống Dị Bảo Tiên Lộ & Khắc Linh Ấn Dị Bảo (Overlay không đổi item.id)
// Ràng buộc an toàn:
// - Tuyệt đối KHÔNG đổi item.id / item.ten / tag:['di_bao'] / pham_cap của Dị Bảo -> 0% xung đột với tienLo.relics, relicCarry, thành tựu và Hồng Trần Tiên.
// - Dữ liệu lưu riêng tại meta.tddt_relic_seals, tách biệt hoàn toàn khỏi meta.tienLo.
// - Áp chỉ số trực tiếp lên content.items (Map) từ bản chụp gốc bất biến -> cập nhật tức thì (0ms) mà không cần tải lại game.

import {
  TIERS,
  AFFIXES,
  resolveAffixKind,
  normalizeItemGrade,
  rollAffix,
  buildVariantPatch,
  formatAffixSummary,
} from './affixes.js';

export const RELIC_SEAL_META_KEY = 'tddt_relic_seals';
export const KHAI_AN_BASE_CHANCE = 0.35;
export const KHAI_AN_PITY_STEP = 0.15;
export const KHAI_AN_HARD_PITY_FAILS = 3; // Lần 4 chắc chắn 100%

const baseSnapshots = new Map();

export function getRelicRollRewardForRealm(realm) {
  const r = Number(realm);
  if (!Number.isFinite(r) || r < 4) return 0;
  if (r === 4) return 1;  // Nguyên Anh
  if (r === 5) return 3;  // Hóa Thần
  if (r === 6) return 5;  // Luyện Hư / Đại Thừa / Độ Kiếp
  if (r === 7) return 8;  // Chân Tiên (Hồng Trần Tiên)
  if (r === 8) return 12; // Tiên Vương (Hồng Trần Tiên)
  return 18;              // Tiên Đế (9+)
}

export function getRelicSealStore(meta) {
  if (!meta || typeof meta !== 'object') {
    return { rollsByRelic: {}, pityByRelic: {}, seals: {}, awardedRunIds: [] };
  }
  const cur = meta[RELIC_SEAL_META_KEY];
  if (!cur || typeof cur !== 'object') {
    const fresh = { rollsByRelic: {}, pityByRelic: {}, seals: {}, awardedRunIds: [] };
    meta[RELIC_SEAL_META_KEY] = fresh;
    return fresh;
  }
  if (!cur.rollsByRelic || typeof cur.rollsByRelic !== 'object') cur.rollsByRelic = {};
  if (!cur.pityByRelic || typeof cur.pityByRelic !== 'object') cur.pityByRelic = {};
  if (!cur.seals || typeof cur.seals !== 'object') cur.seals = {};
  if (!Array.isArray(cur.awardedRunIds)) cur.awardedRunIds = [];
  if (cur.activeRun && typeof cur.activeRun !== 'object') cur.activeRun = null;
  return cur;
}

/**
 * Đồng bộ thuần qua tt.subscribe (KHÔNG cần mod.patch hay mã hash game):
 * - Tự theo dõi cảnh giới cao nhất của kiếp hiện tại theo run.seed.
 * - Khi người chơi luân hồi sang kiếp mới (seed đổi), tự cộng thưởng lượt Roll cho mọi Dị Bảo đã có trong kho Tiên Lộ.
 * - Chỉ áp lại overlay khi content.items chưa có đúng ấn hiện tại (tốn < 0.1ms, 0% giật lag).
 */
export function syncRelicSealsOnStateChange(meta, run, content) {
  if (!meta || typeof meta !== 'object') return { awarded: 0, applied: 0 };
  const store = getRelicSealStore(meta);
  let awarded = 0;

  if (run && typeof run === 'object' && run.seed != null) {
    const seedKey = String(run.seed);
    const curRealm = Math.max(0, Number(run?.nhanVat?.canhGioi) || 0);
    const prev = store.activeRun;

    if (prev && prev.seed && prev.seed !== seedKey) {
      const prevKey = `seed:${prev.seed}`;
      const reward = getRelicRollRewardForRealm(prev.maxRealm);
      if (reward > 0 && !store.awardedRunIds.includes(prevKey)) {
        const unlocked = getUnlockedRelicIds(meta, null, content);
        for (const relicId of unlocked) {
          const base = getBaseRelicSnapshot(content, relicId) || content?.items?.get?.(relicId);
          if (!base || !resolveAffixKind(base)) continue;
          store.rollsByRelic[relicId] = (Number(store.rollsByRelic[relicId]) || 0) + reward;
        }
        store.awardedRunIds.push(prevKey);
        if (store.awardedRunIds.length > 120) store.awardedRunIds = store.awardedRunIds.slice(-120);
        awarded = reward;
      }
      store.activeRun = { seed: seedKey, maxRealm: curRealm };
    } else if (!prev || !prev.seed) {
      store.activeRun = { seed: seedKey, maxRealm: curRealm };
    } else if (curRealm > (Number(prev.maxRealm) || 0)) {
      prev.maxRealm = curRealm;
    }
  }

  let needsApply = false;
  const map = content?.items;
  if (map && typeof map.get === 'function') {
    for (const [relicId, rec] of Object.entries(store.seals)) {
      if (!rec?.unlocked || !rec.affixId) continue;
      const curItem = map.get(relicId);
      if (curItem && curItem.__kalvRelicMeta?.affixId !== rec.affixId) {
        needsApply = true;
        break;
      }
    }
  }
  const applied = needsApply ? applyRelicSealOverlay(content, meta) : 0;
  return { awarded, applied };
}

export function isRelicItem(item) {
  if (!item || typeof item !== 'object') return false;
  if (normalizeItemGrade(item.pham_cap) === 8) return true;
  const tags = [
    ...(Array.isArray(item.tag) ? item.tag : []),
    ...(Array.isArray(item.tags) ? item.tags : []),
  ];
  return tags.includes('di_bao');
}

export function getBaseRelicSnapshot(content, relicId) {
  if (baseSnapshots.has(relicId)) return baseSnapshots.get(relicId);
  const raw = content?.items?.get?.(relicId);
  if (!raw) return null;
  const snap = JSON.parse(JSON.stringify(raw));
  baseSnapshots.set(relicId, snap);
  return snap;
}

export function getAllRelicItems(content) {
  const out = [];
  const map = content?.items;
  if (!map || typeof map.values !== 'function') return out;
  for (const item of map.values()) {
    if (!item || typeof item.id !== 'string') continue;
    if (item.id.includes('__kalv__') || item.id.includes('::')) continue;
    if (isRelicItem(item)) out.push(item);
  }
  out.sort((a, b) => String(a.ten || a.id).localeCompare(String(b.ten || b.id), 'vi'));
  return out;
}

function collectHeldRelicIdsFromRun(run, content) {
  const ids = new Set();
  if (!run || typeof run !== 'object') return ids;
  const addIfRelic = (id) => {
    if (typeof id !== 'string' || !id) return;
    const item = content?.items?.get?.(id);
    if (item && isRelicItem(item)) ids.add(id);
  };
  if (Array.isArray(run.newRelics)) {
    for (const id of run.newRelics) addIfRelic(id);
  }
  const nv = run.nhanVat;
  if (nv) {
    for (const bag of [nv.tuiDo, nv.choCat]) {
      if (!bag || typeof bag !== 'object') continue;
      for (const [id, qty] of Object.entries(bag)) {
        if (Number(qty) > 0) addIfRelic(id);
      }
    }
    if (nv.trangBi && typeof nv.trangBi === 'object') {
      for (const id of Object.values(nv.trangBi)) addIfRelic(id);
    }
    if (Array.isArray(nv.kinhMach?.manh)) {
      for (const m of nv.kinhMach.manh) addIfRelic(m?.item);
    }
    if (nv.natal?.item) addIfRelic(nv.natal.item);
  }
  const kho = run.tongMon?.storage;
  if (kho && typeof kho === 'object') {
    for (const [id, qty] of Object.entries(kho)) {
      if (Number(qty) > 0) addIfRelic(id);
    }
  }
  return ids;
}

export function getUnlockedRelicIds(meta, run, content) {
  const set = new Set();
  const addIfRelic = (id) => {
    if (typeof id !== 'string' || !id) return;
    const item = content?.items?.get?.(id);
    if (item && isRelicItem(item)) set.add(id);
  };
  const tienLoRelics = meta?.tienLo?.relics;
  if (Array.isArray(tienLoRelics)) {
    for (const id of tienLoRelics) addIfRelic(id);
  }
  if (Array.isArray(meta?.vatTheoKiep)) {
    for (const id of meta.vatTheoKiep) addIfRelic(id);
  }
  if (Array.isArray(meta?.pendingImmortalItems)) {
    for (const id of meta.pendingImmortalItems) addIfRelic(id);
  }
  for (const id of collectHeldRelicIdsFromRun(run, content)) set.add(id);
  return set;
}

export function getCarryRelicIds(meta) {
  const set = new Set();
  if (Array.isArray(meta?.vatTheoKiep)) {
    for (const id of meta.vatTheoKiep) {
      if (typeof id === 'string' && id) set.add(id);
    }
  }
  return set;
}

export function awardReincarnationRelicRolls(meta, run, content) {
  if (!meta || !run) return { awarded: 0, count: 0 };
  const realm = Number(run?.nhanVat?.canhGioi) || 0;
  const reward = getRelicRollRewardForRealm(realm);
  if (reward <= 0) return { awarded: 0, count: 0 };

  const store = getRelicSealStore(meta);
  const runKey = `${run.seed ?? 'r'}_${Math.floor(Number(run.nhanVat?.tuoi) || 0)}_${realm}_${run.ngay ?? 0}`;
  if (store.awardedRunIds.includes(runKey)) return { awarded: 0, count: 0 };

  const unlocked = getUnlockedRelicIds(meta, run, content);
  let count = 0;
  for (const relicId of unlocked) {
    const base = getBaseRelicSnapshot(content, relicId) || content?.items?.get?.(relicId);
    if (!base || !resolveAffixKind(base)) continue;
    store.rollsByRelic[relicId] = (Number(store.rollsByRelic[relicId]) || 0) + reward;
    count += 1;
  }

  store.awardedRunIds.push(runKey);
  if (store.awardedRunIds.length > 120) {
    store.awardedRunIds = store.awardedRunIds.slice(-120);
  }
  return { awarded: reward, count };
}

export function applyRelicSealOverlay(content, meta) {
  const map = content?.items;
  if (!map || typeof map.get !== 'function' || typeof map.set !== 'function') return 0;
  const store = getRelicSealStore(meta);
  let applied = 0;

  // Khôi phục trước các Dị Bảo đã từng snapshot nhưng hiện không còn ấn
  for (const [relicId, baseSnap] of baseSnapshots.entries()) {
    const rec = store.seals[relicId];
    if (!rec?.unlocked || !rec.affixId) {
      map.set(relicId, JSON.parse(JSON.stringify(baseSnap)));
    }
  }

  for (const [relicId, rec] of Object.entries(store.seals)) {
    if (!rec?.unlocked || !rec.affixId) continue;
    const affix = AFFIXES.find((a) => a.id === rec.affixId);
    if (!affix) continue;
    const tier = TIERS[affix.tier];
    if (!tier) continue;

    const baseSnap = getBaseRelicSnapshot(content, relicId);
    if (!baseSnap) continue;

    const patch = buildVariantPatch(baseSnap, affix);
    // Giữ nguyên tuyệt đối id, ten, pham_cap, gia, tag để không xung đột game gốc / Hồng Trần Tiên
    const patched = {
      ...JSON.parse(JSON.stringify(baseSnap)),
      ...(patch.bi_dong ? { bi_dong: patch.bi_dong } : {}),
      ...(typeof patch.tru_vat === 'number' ? { tru_vat: patch.tru_vat } : {}),
      ...(typeof patch.di_lai === 'number' ? { di_lai: patch.di_lai } : {}),
      ...(typeof patch.duoi_theo === 'number' ? { duoi_theo: patch.duoi_theo } : {}),
      ...(typeof patch.than_phap === 'number' ? { than_phap: patch.than_phap } : {}),
      ...(typeof patch.tui === 'number' ? { tui: patch.tui } : {}),
    };

    const summary = formatAffixSummary(affix);
    Object.defineProperty(patched, '__kalvRelicMeta', {
      value: {
        tier,
        affixId: affix.id,
        affixName: affix.name,
        summary,
        isRelicSeal: true,
      },
      enumerable: false,
      configurable: true,
    });

    map.set(relicId, patched);
    applied += 1;
  }
  return applied;
}

export function revertRelicSealOverlay(content) {
  const map = content?.items;
  if (!map || typeof map.set !== 'function') return 0;
  let restored = 0;
  for (const [relicId, baseSnap] of baseSnapshots.entries()) {
    map.set(relicId, JSON.parse(JSON.stringify(baseSnap)));
    restored += 1;
  }
  return restored;
}

export function getKhaiAnChance(meta, relicId) {
  const store = getRelicSealStore(meta);
  const fails = Number(store.pityByRelic[relicId]) || 0;
  if (fails >= KHAI_AN_HARD_PITY_FAILS) return 1;
  return Math.min(1, KHAI_AN_BASE_CHANCE + fails * KHAI_AN_PITY_STEP);
}

export function attemptKhaiAn(meta, content, relicId, randFn = Math.random) {
  const store = getRelicSealStore(meta);
  const rolls = Number(store.rollsByRelic[relicId]) || 0;
  if (rolls <= 0) return { ok: false, reason: 'Hết lượt Khai Ấn cho Dị Bảo này.' };
  if (store.seals[relicId]?.unlocked) return { ok: false, reason: 'Dị Bảo này đã Khai Ấn.' };

  const baseSnap = getBaseRelicSnapshot(content, relicId);
  const kind = resolveAffixKind(baseSnap);
  if (!baseSnap || !kind) return { ok: false, reason: 'Dị Bảo đặc thù, không hỗ trợ khắc Linh Ấn.' };

  store.rollsByRelic[relicId] = rolls - 1;
  const chance = getKhaiAnChance(meta, relicId);
  const rollVal = Number(randFn()) || 0;

  if (rollVal < chance) {
    store.pityByRelic[relicId] = 0;
    const affix = rollAffix(randFn, kind, { gradeRank: 8, item: baseSnap });
    const tier = TIERS[affix.tier];
    store.seals[relicId] = {
      unlocked: true,
      affixId: affix.id,
      tierId: affix.tier,
    };
    applyRelicSealOverlay(content, meta);
    return { ok: true, success: true, affix, tier, chance };
  }

  store.pityByRelic[relicId] = (Number(store.pityByRelic[relicId]) || 0) + 1;
  return {
    ok: true,
    success: false,
    chance,
    nextChance: getKhaiAnChance(meta, relicId),
  };
}

export function rollRelicAffixCandidate(meta, content, relicId, randFn = Math.random) {
  const store = getRelicSealStore(meta);
  const rolls = Number(store.rollsByRelic[relicId]) || 0;
  if (rolls <= 0) return { ok: false, reason: 'Hết lượt Tẩy Luyện cho Dị Bảo này.' };
  const cur = store.seals[relicId];
  if (!cur?.unlocked) return { ok: false, reason: 'Cần Khai Ấn thành công trước khi Tẩy Luyện.' };

  const baseSnap = getBaseRelicSnapshot(content, relicId);
  const kind = resolveAffixKind(baseSnap);
  if (!baseSnap || !kind) return { ok: false, reason: 'Dị Bảo đặc thù, không hỗ trợ khắc Linh Ấn.' };

  store.rollsByRelic[relicId] = rolls - 1;
  let affix = rollAffix(randFn, kind, { gradeRank: 8, item: baseSnap });
  // Tránh roll trùng đúng dòng đang có (thử lại tối đa 3 lần)
  for (let i = 0; i < 3 && affix?.id === cur.affixId; i += 1) {
    affix = rollAffix(randFn, kind, { gradeRank: 8, item: baseSnap });
  }
  const tier = TIERS[affix.tier];
  return { ok: true, affix, tier };
}

export function applyRelicAffixSwap(meta, content, relicId, affixId) {
  const store = getRelicSealStore(meta);
  const affix = AFFIXES.find((a) => a.id === affixId);
  if (!affix) return { ok: false, reason: 'Không tìm thấy dòng Linh Ấn.' };
  store.seals[relicId] = {
    unlocked: true,
    affixId: affix.id,
    tierId: affix.tier,
  };
  applyRelicSealOverlay(content, meta);
  return { ok: true, affix, tier: TIERS[affix.tier] };
}
