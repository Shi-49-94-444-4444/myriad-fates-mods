// Kho Thông Minh & Túi Đồ Ma Pháp:
// 1. Nút "Cất nhanh NL" trong mọi Kho Động Phủ (Động Phủ Luân Hồi + động phủ bản đồ + động phủ Tông chủ)
// 2. Chế đồ từ xa (Túi Đồ Ma Pháp): tự lấy nguyên liệu/phụ liệu/dẫn dược còn thiếu từ các Kho Động Phủ của người chơi khi Luyện chế
//    - Ưu tiên dùng đồ trong Túi nhân vật trước, thiếu mới rút chính xác từ Kho Động Phủ (tuyệt đối KHÔNG đụng Kho Tông Môn / Tàng Bảo Các)
//    - Có hoàn trả nguyên liệu thừa nếu mẻ luyện dừng sớm -> 0 nhân bản, 0 mất đồ, 0 tràn túi
// 3. Tùy chọn "Không bán đồ trong kho" (mặc định BẬT để chống xung đột với Dọn Kho 1-Click & Thương Hội)

import { runtime as tdcsRuntime } from '../bundled/thien_dao_chinh_sua/lib/settings.js';
import { commitStateSync } from './runtime_bus.js';

const DEPOSIT_MATERIAL_KINDS = new Set([
  'nguyen_lieu',
  'linh_duoc',
  'yeu_tai',
  'yeu_dan',
  'tran_van',
  'puppet_part',
]);

export function getMagicStoragePrefs() {
  const cfg = tdcsRuntime?.cfg || {};
  return {
    quickDepositBtn: cfg.quickDepositBtn !== false,
    magicCraftFromStorage: Boolean(cfg.magicCraftFromStorage),
    noSellFromStorage: cfg.noSellFromStorage !== false,
  };
}

/**
 * Gom tất cả Kho Động Phủ thuộc sở hữu cá nhân của người chơi (Động Phủ Luân Hồi + mọi động phủ bản đồ).
 * Tuyệt đối KHÔNG lấy Tàng Bảo Các / Kho Tông Môn để tránh lỗi cống hiến.
 */
export function collectPlayerStoragePools(run, meta = null) {
  const pools = [];
  const seen = new Set();

  const pCave = meta?.shiLuanHoiCave?.founded ? meta.shiLuanHoiCave.portableCave : null;
  if (pCave?.kho && typeof pCave.kho === 'object' && !seen.has(pCave.kho)) {
    seen.add(pCave.kho);
    pools.push({ label: 'Động Phủ Luân Hồi', dp: pCave, kho: pCave.kho, isPortable: true });
  }

  for (const [slot, nc] of Object.entries(run?.noiChon || {})) {
    if (nc?.chuNhan === 'nguoi_choi' && nc.dongPhu?.kho && typeof nc.dongPhu.kho === 'object') {
      if (!seen.has(nc.dongPhu.kho)) {
        seen.add(nc.dongPhu.kho);
        pools.push({ label: nc.ten || slot, dp: nc.dongPhu, kho: nc.dongPhu.kho, isPortable: false, slot });
      }
    }
  }

  return pools;
}

function buildMergedBag(nv, pools) {
  const merged = { ...(nv?.tuiDo || {}) };
  for (const p of pools) {
    for (const [id, qty] of Object.entries(p.kho || {})) {
      const n = Number(qty) || 0;
      if (n > 0) merged[id] = (merged[id] || 0) + n;
    }
  }
  return merged;
}

function collectBatchNeeds(ctx, choice) {
  const needs = new Map();
  const addNeed = (id, qty) => {
    if (!id || qty <= 0) return;
    needs.set(id, (needs.get(id) || 0) + qty);
  };
  const recipe = ctx?.content?.donPhuong?.get?.(choice?.dp);
  if (!recipe) return needs;
  const craftBase = ctx?.core?.['progress/craft_base'] || null;
  if (typeof craftBase?.batchMaterials === 'function') {
    try {
      for (const [id, qty] of craftBase.batchMaterials(recipe, choice)) {
        addNeed(id, Number(qty) || 0);
      }
      return needs;
    } catch {}
  }
  for (const c of recipe.chu || []) addNeed(c.id, Number(c.so) || 0);
  for (const pid of choice?.phu || []) if (pid) addNeed(pid, 1);
  if (choice?.dan) addNeed(choice.dan, 1);
  for (const hid of choice?.herbs || []) if (hid) addNeed(hid, 1);
  return needs;
}

/**
 * Gắn 3 hook nhẹ trên `core/progress/crafting` (0 xung đột với Hồng Trần Tiên, Trợ Lý Mèo, Sơn Hà Đồ...).
 */
export function installMagicCraftPatches(mod, getEnabled) {
  const isActive = () => {
    if (typeof getEnabled === 'function' && !getEnabled()) return false;
    return getMagicStoragePrefs().magicCraftFromStorage;
  };

  const withMergedBag = (ctx, fn) => {
    const nv = ctx?.run?.nhanVat;
    if (!nv || !isActive()) return fn();
    let pools = collectPlayerStoragePools(ctx.run, ctx.meta);
    // Game 0.3.7e đã tự gộp kho của động phủ đang đứng qua cave_dwelling.materialStock -> tránh cộng trùng
    try {
      const caveMod = ctx?.core?.['progress/cave_dwelling'];
      if (typeof caveMod?.materialStock === 'function' && typeof caveMod?.caveDwellingAt === 'function') {
        const curCave = caveMod.caveDwellingAt(ctx, ctx.run?.viTri);
        if (curCave?.kho) {
          pools = pools.filter((p) => p.kho !== curCave.kho);
        }
      }
    } catch {}
    if (!pools.length) return fn();
    const origTui = nv.tuiDo;
    nv.tuiDo = buildMergedBag(nv, pools);
    try {
      return fn();
    } finally {
      nv.tuiDo = origTui;
    }
  };

  try {
    mod.patch('core/progress/crafting', 'normalizeCraftChoice', (orig) => function patchedNormalizeCraftChoice(ctx, lc) {
      return withMergedBag(ctx, () => orig.call(this, ctx, lc));
    }, { expect: '412afe83' });
  } catch (e) {
    console.warn('[Thiên Đạo Đại Tu] patch normalizeCraftChoice:', e);
  }

  try {
    mod.patch('core/progress/crafting', 'previewCraft', (orig) => function patchedPreviewCraft(ctx, stonesIn, placeIn) {
      return withMergedBag(ctx, () => orig.call(this, ctx, stonesIn, placeIn));
    }, { expect: '18a79e0e' });
  } catch (e) {
    console.warn('[Thiên Đạo Đại Tu] patch previewCraft:', e);
  }

  try {
    mod.patch('core/progress/crafting', 'runCraft', (orig) => function patchedRunCraft(ctx, stonesIn, place, made) {
      const nv = ctx?.run?.nhanVat;
      if (!nv || !isActive()) return orig.call(this, ctx, stonesIn, place, made);
      const pools = collectPlayerStoragePools(ctx.run, ctx.meta);
      if (!pools.length) return orig.call(this, ctx, stonesIn, place, made);

      // Tính số mẻ và nguyên liệu thiếu cần tạm mượn từ Kho Động Phủ (ưu tiên dùng Túi trước)
      const craftMod = ctx?.core?.['progress/crafting'] || null;
      const preview = craftMod?.previewCraft ? craftMod.previewCraft(ctx, stonesIn, place) : null;
      const norm = craftMod?.normalizeCraftChoice ? craftMod.normalizeCraftChoice(ctx, stonesIn) : stonesIn;
      const batches = Math.max(1, Math.min(Number(norm?.soMe) || 1, Number(preview?.soMeToiDa) || 1));
      const perBatch = collectBatchNeeds(ctx, norm);
      if (!perBatch.size) return orig.call(this, ctx, stonesIn, place, made);

      const bagBefore = {};
      const lentRecords = []; // { id, pool, qty }

      for (const [id, oneBatchQty] of perBatch.entries()) {
        const totalNeed = oneBatchQty * batches;
        const inBag = Math.max(0, Number(nv.tuiDo?.[id]) || 0);
        bagBefore[id] = inBag;
        let shortfall = totalNeed - inBag;
        if (shortfall <= 0) continue;

        for (const p of pools) {
          if (shortfall <= 0) break;
          const avail = Math.max(0, Number(p.kho?.[id]) || 0);
          if (avail <= 0) continue;
          const take = Math.min(shortfall, avail);
          p.kho[id] = avail - take;
          if (p.kho[id] <= 0) delete p.kho[id];
          nv.tuiDo[id] = (Number(nv.tuiDo[id]) || 0) + take;
          lentRecords.push({ id, pool: p, qty: take });
          shortfall -= take;
        }
      }

      try {
        return orig.call(this, ctx, stonesIn, place, made);
      } finally {
        // Hoàn trả chính xác phần nguyên liệu đã mượn nhưng chưa tiêu thụ (nếu mẻ dừng sớm / hỏng / đầy túi)
        const lentByItem = new Map();
        for (const rec of lentRecords) {
          if (!lentByItem.has(rec.id)) lentByItem.set(rec.id, []);
          lentByItem.get(rec.id).push(rec);
        }
        for (const [id, recs] of lentByItem.entries()) {
          const totalLent = recs.reduce((s, r) => s + r.qty, 0);
          const before = bagBefore[id] || 0;
          const after = Math.max(0, Number(nv.tuiDo?.[id]) || 0);
          // Số đã tiêu thụ thực tế = (before + totalLent) - after; phần chưa dùng trong số đã mượn = max(0, totalLent - max(0, consumed - before))
          const consumed = Math.max(0, (before + totalLent) - after);
          const usedFromStorage = Math.max(0, consumed - before);
          let toReturn = Math.max(0, totalLent - usedFromStorage);
          if (toReturn <= 0) continue;
          // Chỉ hoàn lại đúng lượng thực sự còn trong túi
          const actualReturn = Math.min(toReturn, after);
          if (actualReturn <= 0) continue;
          nv.tuiDo[id] = after - actualReturn;
          if (nv.tuiDo[id] <= 0) delete nv.tuiDo[id];
          let rem = actualReturn;
          for (let i = recs.length - 1; i >= 0 && rem > 0; i--) {
            const rec = recs[i];
            const put = Math.min(rem, rec.qty);
            rec.pool.kho[id] = (Number(rec.pool.kho[id]) || 0) + put;
            rem -= put;
          }
        }
      }
    }, { expect: 'ec45c50d' });
  } catch (e) {
    console.warn('[Thiên Đạo Đại Tu] patch runCraft:', e);
  }
}

/**
 * Thực hiện cất nhanh toàn bộ nguyên liệu / linh dược / yêu tài / yêu đan / trận văn / bộ phận khôi lỗi
 * từ Túi vào Kho Động Phủ đang mở (tự né đồ đang đeo, đồ khóa và kỳ vật).
 */
export function runQuickDepositMaterials(tt) {
  const ctx = tt?.game?.readCtx?.();
  const st = tt?.state?.();
  const run = st?.run;
  const meta = st?.meta;
  const nv = run?.nhanVat;
  const content = tt?.content;
  if (!ctx || !run || !nv || !content) return;

  const caveMod = tt.core?.['progress/cave_dwelling'] || tt.core?.['core/progress/cave_dwelling'];
  if (!caveMod?.caveDwellingAt || !caveMod?.putInStorage) {
    tt.ui?.toast?.('Không tìm thấy kho động phủ đang mở.');
    return;
  }

  const dp = caveMod.caveDwellingAt({ ...ctx, run, meta }, run.viTri);
  if (!dp || !dp.kho) {
    tt.ui?.toast?.('Chỉ dùng Cất nhanh khi đang đứng trong Kho Động Phủ của mình.');
    return;
  }

  const lockedSet = new Set(Array.isArray(nv.khoa) ? nv.khoa : Object.keys(nv.khoa || {}).filter((k) => nv.khoa[k]));
  const equippedSet = new Set(Object.values(nv.trangBi || {}).filter(Boolean));
  const inUseCountFn = typeof caveMod.inUseCount === 'function' ? caveMod.inUseCount : null;

  let movedKinds = 0;
  let movedTotal = 0;
  let hitFull = false;

  const liveCtx = { ...ctx, run, meta };
  for (const [id, rawQty] of Object.entries({ ...(nv.tuiDo || {}) })) {
    const qty = Math.floor(Number(rawQty) || 0);
    if (qty <= 0) continue;
    if (lockedSet.has(id) || equippedSet.has(id)) continue;
    const item = content.items?.get?.(id);
    if (!item || !DEPOSIT_MATERIAL_KINDS.has(item.loai)) continue;
    if ((Number(item.pham_cap) || 0) >= 8 || item.ky_vat) continue;

    const inUse = inUseCountFn ? (Number(inUseCountFn(liveCtx, id)) || 0) : 0;
    const freeQty = qty - inUse;
    if (freeQty <= 0) continue;

    const err = caveMod.putInStorage(liveCtx, id, freeQty);
    if (err) {
      if (String(err).includes('đầy')) {
        hitFull = true;
        break;
      }
      continue;
    }
    movedKinds += 1;
    movedTotal += freeQty;
  }

  if (movedKinds > 0) {
    try { if (meta) tt.game?.writeMeta?.(meta); } catch {}
    commitStateSync(tt);
    tt.ui?.toast?.(
      hitFull
        ? `Đã cất nhanh ${movedKinds} loại (${movedTotal} món) — kho đã đầy!`
        : `Đã cất nhanh ${movedKinds} loại (${movedTotal} món) nguyên liệu/linh dược/yêu tài vào kho.`,
    );
  } else if (hitFull) {
    tt.ui?.toast?.('Kho động phủ đã đầy, không thể cất thêm.');
  } else {
    tt.ui?.toast?.('Trong túi không còn nguyên liệu / linh dược / yêu tài nào cần cất.');
  }
}

/**
 * Tự gắn nút "Cất nhanh NL" vào mọi khung Kho Động Phủ (Động Phủ Luân Hồi + động phủ bản đồ + động phủ Tông chủ).
 */
export function installQuickDepositHelper(tt) {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
  if (window.__tddtQuickDepositObs) return;

  const syncBtn = () => {
    const enabled = getMagicStoragePrefs().quickDepositBtn;
    const modals = document.querySelectorAll('.ui-modal, [role="dialog"]');
    for (const m of modals) {
      const head = m.querySelector('.ui-modal-head, header, h2, h3');
      if (!head) continue;
      const headTxt = (head.textContent || '').trim();
      const isCaveStorage = headTxt.includes('Kho động phủ') || headTxt.includes('Kho đồ');
      if (!isCaveStorage) continue;

      const existing = m.querySelector('button.tddt-quick-deposit-btn');
      if (!enabled) {
        if (existing) existing.remove();
        continue;
      }
      if (existing) continue;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tddt-quick-deposit-btn';
      btn.textContent = 'Cất nhanh NL';
      btn.title = 'Cất nhanh toàn bộ nguyên liệu, linh dược, yêu tài, yêu đan, trận văn và bộ phận khôi lỗi từ túi vào kho này (tự né đồ khóa & đồ đang đeo). Bật/tắt tại Tiện ích → Linh Khố & Pháp Tắc Không Gian.';
      btn.style.cssText = 'margin-left:auto;margin-right:8px;padding:4px 11px;font-size:12px;font-weight:600;border-radius:4px;cursor:pointer;white-space:nowrap;border:1px solid #c4b5fd;background:linear-gradient(135deg,#6d28d9,#7c3aed);color:#ffffff;box-shadow:0 0 8px rgba(139,92,246,.45);';
      btn.onclick = (ev) => {
        ev.stopPropagation();
        runQuickDepositMaterials(tt);
      };

      const closeBtn = head?.querySelector('button[aria-label], .ui-modal-close');
      if (head && closeBtn) {
        head.insertBefore(btn, closeBtn);
      } else if (head) {
        head.append(btn);
      }
    }
  };

  if (typeof window !== 'undefined' && window.__tddtBus) {
    window.__tddtQuickDepositObs = window.__tddtBus.onDom('magic:quickDeposit', () => { try { syncBtn(); } catch {} });
  } else {
    let rafId = 0;
    const schedule = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        try { syncBtn(); } catch {}
      });
    };
    const obs = new MutationObserver(schedule);
    obs.observe(document.body, { childList: true, subtree: true });
    window.__tddtQuickDepositObs = obs;
    schedule();
  }
}

/**
 * Hiển thị dải trạng thái Túi Đồ Ma Pháp & nhãn phụ `+Kho: N` trong bảng Luyện chế khi bật Túi Đồ Ma Pháp.
 * Không sửa text gốc của React (chỉ gắn chip phụ riêng) nên tuyệt đối không trùng/đè số lượng gốc của game.
 */
export function installMagicCraftStockHelper(tt) {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
  if (window.__tddtMagicStockObs) return;

  const syncCraftStock = () => {
    const enabled = getMagicStoragePrefs().magicCraftFromStorage;
    const modals = document.querySelectorAll('.ui-modal, [role="dialog"]');
    for (const m of modals) {
      const head = m.querySelector('.ui-modal-head, header, h2, h3');
      const headTxt = (head?.textContent || '').trim();
      const isCraft = headTxt.includes('Luyện chế') || headTxt.includes('Luyện đan') || headTxt.includes('Luyện khí') || headTxt.includes('Luyện phù') || headTxt.includes('Luyện trận') || headTxt.includes('Luyện bảo');
      if (!isCraft) continue;

      const oldBanner = m.querySelector('.tddt-magic-craft-bar');
      if (!enabled) {
        if (oldBanner) oldBanner.remove();
        m.querySelectorAll('.tddt-magic-stock-chip').forEach((c) => c.remove());
        continue;
      }

      const st = tt?.state?.();
      const run = st?.run;
      const meta = st?.meta;
      const pools = collectPlayerStoragePools(run, meta);
      const stockByName = new Map();
      let totalKinds = 0;
      const itemsMap = tt?.content?.items;

      for (const p of pools) {
        for (const [id, rawQ] of Object.entries(p.kho || {})) {
          const q = Math.floor(Number(rawQ) || 0);
          if (q <= 0) continue;
          const it = typeof itemsMap?.get === 'function' ? itemsMap.get(id) : itemsMap?.[id];
          const nm = String(it?.ten || '').trim();
          if (!nm) continue;
          if (!stockByName.has(nm)) totalKinds++;
          stockByName.set(nm, (stockByName.get(nm) || 0) + q);
        }
      }

      // 1. Dải thông tin gọn đầu bảng Luyện chế
      let bar = oldBanner;
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'tddt-magic-craft-bar';
        const body = m.querySelector('.ui-modal-body') || head?.nextElementSibling;
        if (body) body.prepend(bar);
        else if (head) head.insertAdjacentElement('afterend', bar);
      }
      const nextText = pools.length > 0
        ? `Pháp Tắc Không Gian: Đang liên thông ${pools.length} kho (${totalKinds} loại vật phẩm) · Ưu tiên túi trước, thiếu tự rút kho`
        : 'Pháp Tắc Không Gian: Đang bật (chưa có kho động phủ nào để liên thông)';
      if (bar.textContent !== nextText) bar.textContent = nextText;

      // 2. Gắn chip phụ "+Kho: N" cạnh tên nguyên liệu có tồn trong kho (chỉ đọc, không đụng số gốc của game)
      if (stockByName.size > 0) {
        const candidates = m.querySelectorAll('li, button, .lc-nl, .craft-mat, [class*="nguyen"], [class*="mat"], label, option');
        for (const el of candidates) {
          if (el.tagName === 'OPTION') continue;
          if (el.closest('.tddt-magic-craft-bar')) continue;
          const txt = (el.textContent || '').trim();
          if (!txt || txt.length > 90) continue;
          let matchedQty = 0;
          for (const [nm, q] of stockByName.entries()) {
            if (nm.length >= 3 && txt.includes(nm)) {
              matchedQty = q;
              break;
            }
          }
          const curChip = el.querySelector(':scope > .tddt-magic-stock-chip');
          if (matchedQty > 0) {
            const label = `+Kho: ${matchedQty}`;
            if (curChip) {
              if (curChip.textContent !== label) curChip.textContent = label;
            } else if (el.children.length <= 5) {
              const chip = document.createElement('span');
              chip.className = 'tddt-magic-stock-chip';
              chip.textContent = label;
              chip.title = `Có sẵn ${matchedQty} trong các Kho Động Phủ (Pháp Tắc Không Gian sẽ cách không rút nếu túi thiếu)`;
              el.append(chip);
            }
          } else if (curChip) {
            curChip.remove();
          }
        }
      }
    }
  };

  if (typeof window !== 'undefined' && window.__tddtBus) {
    window.__tddtMagicStockObs = window.__tddtBus.onDom('magic:craftStock', () => { try { syncCraftStock(); } catch {} });
  } else {
    let rafId = 0;
    const schedule = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        try { syncCraftStock(); } catch {}
      });
    };
    const obs = new MutationObserver(schedule);
    obs.observe(document.body, { childList: true, subtree: true });
    window.__tddtMagicStockObs = obs;
    schedule();
  }
}
