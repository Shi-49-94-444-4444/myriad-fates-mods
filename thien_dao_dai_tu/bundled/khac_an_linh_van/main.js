const __subModQueue = [];
// Khắc Ấn Linh Vận — 36 dòng 5 bậc (Linh Ấn · Huyền Văn · Đạo Vận · Thái Cổ Ấn · Hỗn Độn Ấn)
// Hỗ trợ Công pháp, Pháp khí, Phương tiện / Tọa kỵ & Túi / Nhẫn trữ vật.
import {
  MOD_ID,
  TIERS,
  AFFIXES,
  GRADE_TIER_WEIGHTS,
  COMBAT_SEAL_SCALE,
  resolveAffixKind,
  resolveItemGradeRank,
  resolveEnemyGradeRank,
  rollAffix,
  buildVariantPatch,
  detectVariantMeta,
} from './lib/affixes.js';

const KEY_LIVE = `mod:${MOD_ID}:live`;
const KEY_OPTS_SNAP = `mod:${MOD_ID}:opts_snap`;

const CRAFT_SOURCES = new Set(['craft', 'forge', 'refine', 'alchemy']);
const SHOP_SOURCES = new Set(['shop', 'auction', 'trade', 'market', 'buy']);
const SKIP_SOURCES = new Set(['storage', 'mod', 'load', 'restore', 'equip', 'unequip', 'move']);
const MAX_SAFE_VARIANTS = 1850;

// 10 biểu tượng SVG riêng biệt, tối giản & sắc nét cho 10 bậc Khắc Ấn
const TIER_ICON_SVG = {
  // 1. Linh Ấn — Ngôi Sao 4 Cánh
  linh: '<path d="M8 1.2L9.7 6.3L14.8 8L9.7 9.7L8 14.8L6.3 9.7L1.2 8L6.3 6.3Z"/>',
  // 2. Huyền Văn — Mặt Trăng Khuyết
  huyen: '<path d="M12.9 10.6A5.6 5.6 0 0 1 6.7 2.1a6.3 6.3 0 1 0 7.1 8.4c-.3.1-.6.1-.9.1Z"/>',
  // 3. Đạo Vận — Thái Cực Song Ngư
  dao: '<path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm0 1.4a5.1 5.1 0 0 1 0 10.2 2.55 2.55 0 0 1 0-5.1 2.55 2.55 0 0 0 0-5.1Zm0 1.65a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8Zm0 5.1a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8Z"/>',
  // 4. Thái Cổ — Cổ Ấn Kim Cương
  thai_co: '<path d="M8 1.2L14.2 8L8 14.8L1.8 8L8 1.2Zm0 3.2L4.9 8L8 11.6L11.1 8L8 4.4Zm0 2.1L9.5 8L8 9.5L6.5 8L8 6.5Z"/>',
  // 5. Chí Cao — Vương Miện Đế Tôn
  chi_cao: '<path d="M2 12L1.4 4.8L5.2 7.8L8 3L10.8 7.8L14.6 4.8L14 12H2Zm.6 1.2h10.8v1.2H2.6v-1.2Z"/>',
  // 6. Thiên Đạo — Nhật Luân Bát Quang
  thien_dao: '<circle cx="8" cy="8" r="3.1"/><path d="M8 1l1 2.4H7L8 1Zm0 14l1-2.4H7L8 15ZM1 8l2.4-1v2L1 8Zm14 0-2.4-1v2L15 8ZM3.05 3.05l2.4.95-1.45 1.45-.95-2.4Zm9.9 9.9-2.4-.95 1.45-1.45.95 2.4Zm0-9.9-.95 2.4-1.45-1.45 2.4-.95Zm-9.9 9.9.95-2.4 1.45 1.45-2.4.95Z"/>',
  // 7. Hỗn Độn — Tinh Hạch Song Quỹ Đạo
  hon_don: '<circle cx="8" cy="8" r="2.2"/><ellipse cx="8" cy="8" rx="6.3" ry="2.5" fill="none" stroke="currentColor" stroke-width="1.35" transform="rotate(-30 8 8)"/><ellipse cx="8" cy="8" rx="6.3" ry="2.5" fill="none" stroke="currentColor" stroke-width="1.35" transform="rotate(30 8 8)"/>',
  // 8. Hồng Mông — Tạo Hóa Thanh Liên
  hong_mong: '<path d="M8 2.1C6.2 4.4 5.7 7.1 8 11.4c2.3-4.3 1.8-7 0-9.3ZM3.2 6.2c.2 3.1 1.7 5.2 4.2 5.8-1.4-2.4-1.7-4.5-4.2-5.8Zm9.6 0c-2.5 1.3-2.8 3.4-4.2 5.8 2.5-.6 4-2.7 4.2-5.8ZM4.4 13.1h7.2c-.8.9-2.1 1.3-3.6 1.3s-2.8-.4-3.6-1.3Z"/>',
  // 9. Chung Yên — Nhật Thực Phá Diệt
  chung_yen: '<circle cx="8" cy="8" r="5.4" fill="none" stroke="currentColor" stroke-width="1.45"/><path d="M1.8 14.2L14.2 1.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="8" cy="8" r="2.1"/>',
  // 10. Đạo Bảo — Đạo Bảo Liên Quang
  dao_bao: '<path d="M4.6 2.2h6.8l3.2 4.2L8 14.4 1.4 6.4l3.2-4.2Zm.7 1.4L3.3 6.2h9.4l-2-2.6H5.3Zm-1.7 4L8 12.6l4.4-5H3.6Z"/>',
};

function createTierIconEl(tierId, className = 'kalv-badge-ico') {
  const wrap = document.createElement('span');
  wrap.className = className;
  wrap.setAttribute('aria-hidden', 'true');
  const inner = TIER_ICON_SVG[tierId] || TIER_ICON_SVG.linh;
  wrap.innerHTML = `<svg viewBox="0 0 16 16" fill="currentColor" focusable="false">${inner}</svg>`;
  return wrap;
}

function readOptionsFromMod(opts) {
  const rate = Math.max(10, Math.min(100, Number(opts?.ti_le_khac_an) || 25));
  return {
    rate,
    applyLoot: opts?.ap_dung_roi !== false,
    applyCraft: opts?.ap_dung_luyen !== false,
    applyShop: !!opts?.ap_dung_mua,
    applyMount: opts?.ap_dung_toa_ky !== false,
    applyBag: opts?.ap_dung_tru_vat !== false,
    applyEnemy: opts?.ap_dung_dich !== false,
  };
}

/**
 * Đồng bộ cài đặt từ màn hình Mods (mod.options) với tùy chỉnh nhanh trong game:
 * nếu người chơi vừa đổi cài đặt ngoài màn hình Mods thì ưu tiên áp dụng bản mới đó.
 */
function loadLiveConfig(opts) {
  const fromOpts = readOptionsFromMod(opts);
  const snap = JSON.stringify(fromOpts);
  try {
    const prevSnap = localStorage.getItem(KEY_OPTS_SNAP);
    if (prevSnap !== snap) {
      localStorage.setItem(KEY_OPTS_SNAP, snap);
      localStorage.setItem(KEY_LIVE, snap);
      return fromOpts;
    }
    const saved = JSON.parse(localStorage.getItem(KEY_LIVE) || 'null');
    if (saved && typeof saved === 'object') {
      return { ...fromOpts, ...saved };
    }
  } catch {}
  return fromOpts;
}

function saveLiveConfig(next) {
  try {
    localStorage.setItem(KEY_LIVE, JSON.stringify(next));
  } catch {}
}

function shouldApplySource(source, cfg) {
  if (!source || SKIP_SOURCES.has(source)) return false;
  if (CRAFT_SOURCES.has(source)) return cfg.applyCraft;
  if (SHOP_SOURCES.has(source)) return cfg.applyShop;
  // Phủ cả đồ rơi, kỳ ngộ, thu hoạch lẫn các nguồn thưởng riêng từ mod ngoài (như Hồng Trần Tiên)
  return cfg.applyLoot;
}

function isKindEnabled(kind, cfg) {
  if (kind === 'gear') return true;
  if (kind === 'mount') return cfg.applyMount !== false;
  if (kind === 'bag') return cfg.applyBag !== false;
  return false;
}

let liveCfg = readOptionsFromMod({});
let activeModId = MOD_ID;
const isOwnVariantMod = (m) => m === MOD_ID || m === activeModId || m === 'thien_dao_dai_tu';

__subModQueue.push({
  id: MOD_ID,
  boot(tt, mod) {
    if (mod?.id) activeModId = mod.id;
    liveCfg = loadLiveConfig(mod.options);

    // Theo dõi Khắc Ấn đối thủ / yêu thú trong trận để đảm bảo công bằng: địch cầm gì, thắng trận lụm đúng cái đó
    const battleTrack = {
      lastRound: 0,
      initializedIds: new Set(),
      sealsByUnitId: new Map(),
    };
    const recentCombatDrops = []; // [{ ts, hasSeal, affixId, tierId }]
    const COMBAT_DROP_TTL_MS = 15000;

    const pruneCombatDrops = () => {
      const now = Date.now();
      while (recentCombatDrops.length && now - recentCombatDrops[0].ts > COMBAT_DROP_TTL_MS) {
        recentCombatDrops.shift();
      }
    };

    // 0. Móc chiến đấu: đối thủ & yêu thú cũng có tỉ lệ mang Khắc Ấn theo cảnh giới (giữ đúng tỉ lệ, không spam)
    if (typeof mod.addCombatHook === 'function') {
      mod.addCombatHook('turnStart', ({ battle }) => {
        if (!liveCfg.applyEnemy || !battle) return;
        const round = Number(battle.round) || 1;
        if (round < battleTrack.lastRound || (round === 1 && battleTrack.lastRound > 1)) {
          battleTrack.initializedIds.clear();
          battleTrack.sealsByUnitId.clear();
        }
        battleTrack.lastRound = round;

        const foes = typeof battle.foes === 'function' ? battle.foes(battle.player) : [];
        const baseChance = Math.max(0, Math.min(1, (Number(liveCfg.rate) || 0) / 100));
        // Cân bằng tỉ lệ đối thủ ở mức 80% tỉ lệ người chơi (trần 65%) để kịch tính mà không bị spam cả bản đồ
        const enemyChance = Math.min(0.65, baseChance * 0.8);
        if (enemyChance <= 0) return;

        for (const foe of foes) {
          if (!foe || !foe.id || battleTrack.initializedIds.has(foe.id)) continue;
          battleTrack.initializedIds.add(foe.id);
          if (battle.random() >= enemyChance) continue;

          const enemyGrade = resolveEnemyGradeRank(foe.realm);
          const affix = rollAffix(() => battle.random(), 'gear', { gradeRank: enemyGrade });
          if (!affix) continue;
          battleTrack.sealsByUnitId.set(foe.id, affix);

          const scale = COMBAT_SEAL_SCALE[affix.tier] || COMBAT_SEAL_SCALE.linh;
          const shieldAmt = Math.max(1, Math.round((Number(foe.maxHp) || 0) * scale.shieldPct));
          if (shieldAmt > 0 && typeof battle.shield === 'function') {
            try { battle.shield(foe, shieldAmt, 5); } catch {}
          }
        }
      });

      mod.addCombatHook('beforeDamage', ({ attacker, target, damage }) => {
        if (!liveCfg.applyEnemy || typeof damage !== 'number' || !Number.isFinite(damage)) return damage;
        let next = damage;
        const atkSeal = attacker?.id ? battleTrack.sealsByUnitId.get(attacker.id) : null;
        if (atkSeal) {
          const s = COMBAT_SEAL_SCALE[atkSeal.tier];
          if (s) next *= s.dmgMult;
        }
        const defSeal = target?.id ? battleTrack.sealsByUnitId.get(target.id) : null;
        if (defSeal) {
          const s = COMBAT_SEAL_SCALE[defSeal.tier];
          if (s) next *= s.takenMult;
        }
        return next !== damage ? Math.max(1, Math.round(next)) : damage;
      });

      mod.addCombatHook('unitDown', ({ unit }) => {
        if (!liveCfg.applyEnemy || !unit || unit.side !== 'enemy') return;
        const held = battleTrack.sealsByUnitId.get(unit.id) || null;
        pruneCombatDrops();
        recentCombatDrops.push({
          ts: Date.now(),
          hasSeal: Boolean(held),
          affixId: held?.id || null,
          tierId: held?.tier || null,
        });
        if (recentCombatDrops.length > 16) recentCombatDrops.shift();
      });
    }

    // 1. Móc nhận vật phẩm: khắc Linh Vận theo Phẩm Cấp Đồ (runtime cả game gốc & Hồng Trần Tiên) + đồng bộ chiến lợi phẩm đối thủ
    mod.addItemGainHook((ctx, { id, count, source }, h) => {
      if (!shouldApplySource(source, liveCfg)) return;
      if (!id || count <= 0) return;

      // Bỏ qua biến thể mod đã khắc rồi
      if (ctx.run?.itemVariants?.[id]) return;

      const baseItem = tt.content?.items?.get?.(id);
      const kind = resolveAffixKind(baseItem);
      if (!kind || !isKindEnabled(kind, liveCfg)) return;

      // Giữ nguyên các Dị Bảo Nghịch Thiên (pham_cap 8) để không làm đổi bản sắc bảo vật độc nhất
      if (baseItem.pham_cap === 8) return;

      // Bảo vệ ngưỡng trần 2000 biến thể / kiếp của engine
      const ownedCount = Object.values(ctx.run?.itemVariants || {}).filter((v) => isOwnVariantMod(v?.mod)).length;
      if (ownedCount >= MAX_SAFE_VARIANTS) return;

      const chance = Math.max(0, Math.min(1, (Number(liveCfg.rate) || 0) / 100));
      if (chance <= 0) return;

      const gradeRank = resolveItemGradeRank(baseItem);
      pruneCombatDrops();
      const isCombatLoot = source === 'loot' && liveCfg.applyEnemy && recentCombatDrops.length > 0;

      const results = [];
      let created = 0;

      for (let i = 0; i < count; i++) {
        if (ownedCount + created >= MAX_SAFE_VARIANTS) {
          results.push(id);
          continue;
        }

        // Nếu là đồ rơi từ trận vừa đánh: đối thủ cầm ấn gì lụm đúng ấn đó; đối thủ không cầm ấn thì giữ đồ thường
        if (isCombatLoot && recentCombatDrops.length > 0) {
          const enemyDrop = recentCombatDrops.shift();
          if (enemyDrop && enemyDrop.hasSeal) {
            const affix = rollAffix(h.random, kind, {
              forcedAffixId: enemyDrop.affixId,
              forcedTierId: enemyDrop.tierId,
              gradeRank,
            });
            const patch = buildVariantPatch(baseItem, affix);
            try {
              const newId = h.addItemVariant(id, patch);
              results.push(newId);
              created += 1;
              continue;
            } catch {}
          }
          results.push(id);
          continue;
        }

        // Các nguồn phi chiến đấu (luyện khí, kỳ ngộ, thu hoạch, tiệm, nhiệm vụ/thưởng Hồng Trần Tiên): roll theo tỉ lệ + scale Phẩm Cấp Đồ
        if (h.random() < chance) {
          const affix = rollAffix(h.random, kind, { gradeRank });
          const patch = buildVariantPatch(baseItem, affix);
          try {
            const newId = h.addItemVariant(id, patch);
            results.push(newId);
            created += 1;
            continue;
          } catch {
            // Nếu baseId không tương thích (ví dụ biến thể từ mod khác), giữ nguyên đồ gốc an toàn
          }
        }
        results.push(id);
      }

      return created > 0 ? results : undefined;
    });

    // 2. Dọn biến thể đã bán / bỏ không còn tồn tại trong túi, kho, trang bị hay kinh mạch
    let lastCleanupYear = -Infinity;
    mod.addTickHook((ctx, _years, h) => {
      const variants = ctx.run?.itemVariants;
      if (!variants) return;
      const curYear = Number(ctx.run?.nam) || 0;
      if (Math.abs(curYear - lastCleanupYear) < 5) return;
      lastCleanupYear = curYear;
      const bag = ctx.run?.nhanVat?.tuiDo;
      const equippedVals = ctx.run?.nhanVat?.trangBi ? new Set(Object.values(ctx.run.nhanVat.trangBi)) : null;
      const meridianSet = new Set((ctx.run?.nhanVat?.kinhMach?.manh || []).map((m) => m?.item).filter(Boolean));
      for (const [vid, rec] of Object.entries(variants)) {
        if (!isOwnVariantMod(rec?.mod)) continue;
        if ((bag && Number(bag[vid]) > 0) || equippedVals?.has(vid) || meridianSet.has(vid)) continue;
        try {
          h.removeItemVariant(vid);
        } catch {
          // Vật phẩm vẫn đang được giữ ở kho khác -> giữ nguyên
        }
      }
    });

    // 3. Đổi màu viền ô vật phẩm trong túi & trên lưới kinh mạch theo bậc Linh Vận
    mod.modify('itemTile', ({ item }) => {
      try {
        const meta = detectVariantMeta(item);
        if (!meta) return {};
        return { color: meta.tier.color };
      } catch {
        return {};
      }
    });

    // 4. Nổi bật nhãn bậc & thêm dòng giải thích Linh Vận trên thẻ chi tiết vật phẩm
    mod.modify('itemCard', ({ item, value }) => {
      try {
        const meta = detectVariantMeta(item);
        if (!meta) return value;
        const next = { ...value };
        if (value?.pham) {
          next.pham = {
            ...value.pham,
            label: `${value.pham.label} · ${meta.tier.label}`,
            color: meta.tier.color,
          };
        }
        const line = meta.summary
          ? `Linh Vận (${meta.affixName}): ${meta.summary}`
          : `Linh Vận: ${meta.tier.label}`;
        next.extra = [...(Array.isArray(value?.extra) ? value.extra : []), line];
        return next;
      } catch {
        return value;
      }
    });
  },

  ready(tt, mod) {
    if (mod?.id) activeModId = mod.id;
    installItemCardSealEnhancer(tt);
    mod.ui.addPanel({
      id: 'linh_van_panel',
      title: 'Khắc ấn & Thống kê',
      mount(el) {
        return mountPanel(el, tt);
      },
    });

    mod.ui.addSlot('characterTab', {
      id: 'linh_van_tab',
      title: 'Linh vận',
      mount(el, ttApi) {
        return mountPanel(el, ttApi);
      },
    });
  },
});

function countOwnedByTier(tt) {
  const run = tt.state?.()?.run;
  const counts = { total: 0 };
  for (const tid of Object.keys(TIERS)) counts[tid] = 0;
  if (!run?.itemVariants) return counts;
  const tui = run.nhanVat?.tuiDo || {};
  for (const [vid, rec] of Object.entries(run.itemVariants)) {
    if (!isOwnVariantMod(rec?.mod)) continue;
    const item = tt.content?.items?.get?.(vid);
    const meta = detectVariantMeta(item);
    if (!meta) continue;
    const qty = Number(tui[vid]) || 0;
    if (qty > 0) {
      counts[meta.tier.id] = (counts[meta.tier.id] || 0) + qty;
      counts.total += qty;
    }
  }
  return counts;
}

const REVERT_SKIP_KEYS = new Set(['itemVariants', 'lichSu', 'nhatKy', 'log', 'logs']);

function countOwnVariants(tt) {
  const iv = tt.state?.()?.run?.itemVariants;
  if (!iv || typeof iv !== 'object') return 0;
  let n = 0;
  for (const rec of Object.values(iv)) {
    if (isOwnVariantMod(rec?.mod) && typeof rec?.base === 'string' && rec.base) n += 1;
  }
  return n;
}

function revertAllSealsToBase(tt) {
  const run = tt.state?.()?.run;
  if (!run?.itemVariants || typeof run.itemVariants !== 'object') {
    return { ok: true, revertedItems: 0, cleanedVariants: 0 };
  }
  const variantToBase = new Map();
  for (const [vid, rec] of Object.entries(run.itemVariants)) {
    if (isOwnVariantMod(rec?.mod) && typeof rec?.base === 'string' && rec.base) {
      variantToBase.set(vid, rec.base);
    }
  }
  if (variantToBase.size === 0) {
    return { ok: true, revertedItems: 0, cleanedVariants: 0 };
  }

  let revertedItems = 0;
  const seen = new WeakSet();

  const walk = (node) => {
    if (!node || typeof node !== 'object' || seen.has(node)) return;
    seen.add(node);
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i += 1) {
        const v = node[i];
        if (typeof v === 'string' && variantToBase.has(v)) {
          node[i] = variantToBase.get(v);
          revertedItems += 1;
        } else if (v && typeof v === 'object') {
          walk(v);
        }
      }
      return;
    }
    const keys = Object.keys(node);
    for (const k of keys) {
      if (!variantToBase.has(k)) continue;
      const base = variantToBase.get(k);
      const val = node[k];
      if (typeof val === 'number') {
        if (typeof node[base] === 'number') node[base] += val;
        else if (node[base] === undefined) node[base] = val;
        revertedItems += val > 0 ? val : 1;
      } else {
        if (node[base] === undefined) node[base] = val;
        revertedItems += 1;
      }
      delete node[k];
    }
    for (const k of Object.keys(node)) {
      if (REVERT_SKIP_KEYS.has(k)) continue;
      const v = node[k];
      if (typeof v === 'string' && variantToBase.has(v)) {
        node[k] = variantToBase.get(v);
        revertedItems += 1;
      } else if (v && typeof v === 'object') {
        walk(v);
      }
    }
  };

  walk(run);

  for (const vid of variantToBase.keys()) {
    delete run.itemVariants[vid];
    try {
      tt.content?.items?.delete?.(vid);
    } catch {}
  }

  liveCfg = {
    ...liveCfg,
    applyLoot: false,
    applyCraft: false,
    applyShop: false,
    applyEnemy: false,
  };
  saveLiveConfig(liveCfg);

  try {
    tt.events?.emit?.('state:changed');
  } catch {}

  return { ok: true, revertedItems, cleanedVariants: variantToBase.size };
}

const KIND_LABELS = {
  all: 'Tất cả',
  gear: 'Công pháp & Pháp khí',
  mount: 'Phương tiện',
  bag: 'Trữ vật',
};

function mountPanel(el, tt) {
  const kit = tt.ui.kit;
  const root = document.createElement('div');
  root.className = 'kalv-root';
  el.append(root);

  let activeKindFilter = 'all';
  let activeTierFilter = 'all';
  let confirmRevert = false;
  let lastRevertMsg = '';

  // Tooltip điển tích / lore thủy mặc chuẩn game khi rê chuột vào từng dòng hoặc từng bậc Linh Vận
  let tipEl = null;
  const ensureTip = () => {
    if (tipEl && tipEl.isConnected) return tipEl;
    tipEl = document.createElement('div');
    tipEl.className = 'kalv-lore-tip';
    tipEl.hidden = true;
    document.body.append(tipEl);
    return tipEl;
  };
  const hideTip = () => {
    if (tipEl) tipEl.hidden = true;
  };
  const positionTip = (ev) => {
    if (!tipEl || tipEl.hidden) return;
    const pad = 14;
    const rect = tipEl.getBoundingClientRect();
    let x = (ev.clientX || 0) + pad;
    let y = (ev.clientY || 0) + pad;
    if (x + rect.width > window.innerWidth - 10) x = Math.max(10, (ev.clientX || 0) - rect.width - pad);
    if (y + rect.height > window.innerHeight - 10) y = Math.max(10, (ev.clientY || 0) - rect.height - pad);
    tipEl.style.left = `${Math.round(x)}px`;
    tipEl.style.top = `${Math.round(y)}px`;
  };
  const bindLoreHover = (node, { title, tier, lore, summary }) => {
    node.addEventListener('mouseenter', (ev) => {
      const tip = ensureTip();
      tip.className = `kalv-lore-tip tier-${tier.id}`;
      tip.replaceChildren();
      const head = document.createElement('div');
      head.className = 'kalv-tip-head';
      const strong = document.createElement('strong');
      strong.textContent = title;
      const pill = document.createElement('span');
      pill.className = `kalv-badge tier-${tier.id}`;
      pill.append(createTierIconEl(tier.id), document.createTextNode(`${tier.label} · ×${tier.priceMult}`));
      head.append(strong, pill);
      tip.append(head);
      if (lore) {
        const lEl = document.createElement('div');
        lEl.className = 'kalv-tip-lore';
        lEl.textContent = `“${lore}”`;
        tip.append(lEl);
      }
      if (summary) {
        const sEl = document.createElement('div');
        sEl.className = 'kalv-tip-stats';
        sEl.textContent = summary;
        tip.append(sEl);
      }
      tip.hidden = false;
      positionTip(ev);
    });
    node.addEventListener('mousemove', positionTip);
    node.addEventListener('mouseleave', hideTip);
  };

  const draw = () => {
    hideTip();
    root.replaceChildren();
    const counts = countOwnedByTier(tt);
    const tierList = Object.values(TIERS);

    // Thống kê hiện có trong túi theo 10 bậc (rê chuột xem điển tích, bấm vào để lọc theo bậc)
    const stats = document.createElement('div');
    stats.className = 'kalv-stat-grid';
    for (const tier of tierList) {
      const box = document.createElement('div');
      box.className = `kalv-stat-box tier-${tier.id}${activeTierFilter === tier.id ? ' is-selected' : ''}`;
      box.style.cursor = 'pointer';
      const num = document.createElement('div');
      num.className = `kalv-stat-num tier-${tier.id}`;
      num.textContent = String(counts[tier.id] || 0);
      const lbl = document.createElement('div');
      lbl.className = 'kalv-stat-label';
      lbl.textContent = tier.label;
      box.append(num, lbl);
      const gradeNames = {
        1: 'Phàm', 2: 'Hoàng', 3: 'Huyền', 4: 'Địa',
        5: 'Thiên', 6: 'Tiên', 7: 'Thần', 8: 'Thánh phẩm+',
      };
      const gradeEntries = Object.entries(GRADE_TIER_WEIGHTS)
        .map(([g, w]) => ({ g: Number(g), pct: Number(w?.[tier.id]) || 0 }))
        .filter((x) => x.pct > 0);
      const minGrade = gradeEntries.length ? gradeNames[gradeEntries[0].g] : 'Phàm';
      const minGradeText = minGrade.endsWith('+') ? minGrade : `${minGrade} phẩm`;
      const rateLine = gradeEntries.map((x) => `${gradeNames[x.g]} ${x.pct}%`).join(' · ');
      const cs = COMBAT_SEAL_SCALE[tier.id];
      const enemyLine = cs
        ? `Địch mang ấn: Công +${Math.round((cs.dmgMult - 1) * 100)}%, Giảm ST nhận ${Math.round((1 - cs.takenMult) * 100)}%, Hộ thuẫn ${Math.round(cs.shieldPct * 100)}%`
        : '';
      bindLoreHover(box, {
        title: tier.label,
        tier,
        lore: tier.lore,
        summary: [
          `Xuất hiện từ: ${minGradeText} · Giá trị ×${tier.priceMult}`,
          rateLine ? `Tỉ lệ theo phẩm đồ: ${rateLine}` : '',
          enemyLine,
          'Bấm để lọc riêng bậc này',
        ].filter(Boolean).join('\n'),
      });
      box.addEventListener('click', () => {
        activeTierFilter = activeTierFilter === tier.id ? 'all' : tier.id;
        draw();
      });
      stats.append(box);
    }
    root.append(stats);

    // Tùy chỉnh trực tiếp
    const cfgCard = document.createElement('div');
    cfgCard.className = 'kalv-card';
    cfgCard.append(
      kit.text({ text: 'Tùy chỉnh khắc ấn', variant: 'heading' }),
      kit.select({
        prefix: 'Tỉ lệ',
        value: String(liveCfg.rate),
        options: [
          { value: '10', label: '10% (hiếm)' },
          { value: '25', label: '25% (vừa)' },
          { value: '40', label: '40% (thường)' },
          { value: '60', label: '60% (cao)' },
          { value: '100', label: '100% (luôn khắc)' },
        ],
        onChange: (v) => {
          liveCfg = { ...liveCfg, rate: Number(v) || 25 };
          saveLiveConfig(liveCfg);
          draw();
        },
      }),
      kit.toggle({
        label: 'Đồ rơi và kỳ ngộ',
        checked: liveCfg.applyLoot,
        onChange: (on) => {
          liveCfg = { ...liveCfg, applyLoot: on };
          saveLiveConfig(liveCfg);
          draw();
        },
      }),
      kit.toggle({
        label: 'Pháp khí tự luyện',
        checked: liveCfg.applyCraft,
        onChange: (on) => {
          liveCfg = { ...liveCfg, applyCraft: on };
          saveLiveConfig(liveCfg);
          draw();
        },
      }),
      kit.toggle({
        label: 'Đồ mua ở tiệm và đấu giá',
        checked: liveCfg.applyShop,
        onChange: (on) => {
          liveCfg = { ...liveCfg, applyShop: on };
          saveLiveConfig(liveCfg);
          draw();
        },
      }),
      kit.toggle({
        label: 'Khắc lên Phương tiện / Tọa kỵ (tốc độ, bỏ chạy, ô túi)',
        checked: liveCfg.applyMount !== false,
        onChange: (on) => {
          liveCfg = { ...liveCfg, applyMount: on };
          saveLiveConfig(liveCfg);
          draw();
        },
      }),
      kit.toggle({
        label: 'Khắc lên Túi / Nhẫn trữ vật (tăng sức chứa ô túi)',
        checked: liveCfg.applyBag !== false,
        onChange: (on) => {
          liveCfg = { ...liveCfg, applyBag: on };
          saveLiveConfig(liveCfg);
          draw();
        },
      }),
      kit.toggle({
        label: 'Đối thủ & Yêu thú mang Khắc Ấn (thắng trận lụm đúng ấn địch cầm)',
        checked: liveCfg.applyEnemy !== false,
        onChange: (on) => {
          liveCfg = { ...liveCfg, applyEnemy: on };
          saveLiveConfig(liveCfg);
          draw();
        },
      }),
    );

    // Nút gỡ Khắc Ấn an toàn 2 bước (trả toàn bộ đồ về bản gốc trước khi tắt mod)
    const ownVarCount = countOwnVariants(tt);
    const safeBox = document.createElement('div');
    safeBox.className = 'kalv-safe-uninstall';
    const safeTitle = document.createElement('div');
    safeTitle.className = 'kalv-safe-title';
    safeTitle.textContent = 'Gỡ Khắc Ấn an toàn (trước khi tắt mod)';
    const safeDesc = document.createElement('div');
    safeDesc.className = 'kalv-safe-desc';
    safeDesc.textContent = 'Đổi toàn bộ đồ mang Khắc Ấn trong túi, trang bị, kinh mạch và động phủ về bản gốc rồi tạm tắt khắc mới. Lưu game xong tắt mod sẽ không mất đồ.';
    const safeActions = document.createElement('div');
    safeActions.className = 'kalv-safe-actions';
    if (!confirmRevert) {
      const revBtn = document.createElement('button');
      revBtn.type = 'button';
      revBtn.className = 'kalv-danger-btn';
      revBtn.disabled = ownVarCount === 0;
      revBtn.textContent = ownVarCount > 0
        ? `Trả toàn bộ đồ Khắc Ấn về bản gốc (${ownVarCount} biến thể)`
        : 'Hiện không có đồ Khắc Ấn nào cần trả';
      revBtn.addEventListener('click', () => {
        confirmRevert = true;
        draw();
      });
      safeActions.append(revBtn);
    } else {
      const yesBtn = document.createElement('button');
      yesBtn.type = 'button';
      yesBtn.className = 'kalv-danger-btn is-confirm';
      yesBtn.textContent = `Xác nhận trả ${ownVarCount} biến thể về đồ gốc?`;
      yesBtn.addEventListener('click', () => {
        const res = revertAllSealsToBase(tt);
        confirmRevert = false;
        lastRevertMsg = `Đã trả ${res.revertedItems} món (${res.cleanedVariants} biến thể) về đồ gốc và tạm tắt khắc mới. Hãy Lưu game trước khi tắt mod.`;
        try {
          tt.ui?.toast?.(lastRevertMsg);
        } catch {}
        draw();
      });
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'kalv-filter-btn';
      cancelBtn.textContent = 'Hủy';
      cancelBtn.addEventListener('click', () => {
        confirmRevert = false;
        draw();
      });
      safeActions.append(yesBtn, cancelBtn);
    }
    safeBox.append(safeTitle, safeDesc, safeActions);
    if (lastRevertMsg) {
      const statusEl = document.createElement('div');
      statusEl.className = 'kalv-safe-status';
      statusEl.textContent = lastRevertMsg;
      safeBox.append(statusEl);
    }
    cfgCard.append(safeBox);
    root.append(cfgCard);

    // Kho 76 dòng Linh Vận · 10 bậc có lọc nhóm & lọc bậc + tooltip điển tích khi rê chuột
    const codex = document.createElement('div');
    codex.className = 'kalv-card';
    codex.append(
      kit.text({
        text: `Kho ${AFFIXES.length} dòng Linh Vận · ${tierList.length} bậc (rê chuột xem điển tích)`,
        variant: 'heading',
      }),
    );

    const filterBar = document.createElement('div');
    filterBar.className = 'kalv-filter-bar';
    for (const fk of ['all', 'gear', 'mount', 'bag']) {
      const cnt = fk === 'all' ? AFFIXES.length : AFFIXES.filter((a) => a.kind === fk).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `kalv-filter-btn${activeKindFilter === fk ? ' is-active' : ''}`;
      btn.textContent = `${KIND_LABELS[fk]} (${cnt})`;
      btn.addEventListener('click', () => {
        activeKindFilter = fk;
        draw();
      });
      filterBar.append(btn);
    }
    if (activeTierFilter !== 'all') {
      const clearTierBtn = document.createElement('button');
      clearTierBtn.type = 'button';
      clearTierBtn.className = 'kalv-filter-btn is-active';
      clearTierBtn.textContent = `Bậc: ${TIERS[activeTierFilter]?.label || activeTierFilter} ×`;
      clearTierBtn.addEventListener('click', () => {
        activeTierFilter = 'all';
        draw();
      });
      filterBar.append(clearTierBtn);
    }
    codex.append(filterBar);

    const list = document.createElement('div');
    list.className = 'kalv-affix-list';
    const tierRank = Object.fromEntries(tierList.map((t, i) => [t.id, i]));
    const filtered = AFFIXES.filter((a) => {
      if (activeKindFilter !== 'all' && a.kind !== activeKindFilter) return false;
      if (activeTierFilter !== 'all' && a.tier !== activeTierFilter) return false;
      return true;
    }).sort((a, b) => (tierRank[a.tier] ?? 99) - (tierRank[b.tier] ?? 99));

    for (const a of filtered) {
      const tier = TIERS[a.tier];
      const item = document.createElement('div');
      item.className = `kalv-affix-item tier-${tier.id}`;

      const top = document.createElement('div');
      top.className = 'kalv-row';
      const title = document.createElement('strong');
      title.textContent = a.name;
      const badge = document.createElement('span');
      badge.className = `kalv-badge tier-${tier.id}`;
      badge.append(createTierIconEl(tier.id), document.createTextNode(`${tier.label} · ×${tier.priceMult}`));
      top.append(title, badge);

      const desc = document.createElement('div');
      desc.className = 'kalv-meta';
      desc.textContent = a.summary;

      item.append(top, desc);
      bindLoreHover(item, {
        title: a.name,
        tier,
        lore: a.lore || tier.lore,
        summary: a.summary,
      });
      list.append(item);
    }
    codex.append(list);
    root.append(codex);
  };

  draw();
  const unsub = tt.subscribe(draw);
  return () => {
    hideTip();
    tipEl?.remove();
    if (typeof unsub === 'function') unsub();
  };
}

// =========================================================================
// HIỂN THỊ KHUNG ẤN LINH VẬN + ĐIỂN TÍCH TRỰC TIẾP TRÊN THẺ VẬT PHẨM (.ui-the-vat)
// =========================================================================
const AFFIX_BY_NAME = new Map(AFFIXES.map((a) => [a.name, a]));
const TIERS_BY_SUFFIX_LEN = Object.values(TIERS).sort((a, b) => b.suffix.length - a.suffix.length);
const TIER_BY_LABEL = new Map(
  Object.values(TIERS).flatMap((t) =>
    [t.label, ...(t.legacyLabels || [])].map((lbl) => [lbl.toLowerCase(), t])
  )
);

// Parse dòng "[Đạo Vận · Pháp Nguyên] Pháp lực +8%, Thần thức +2, Ngộ tính +2." hoặc "[Khắc Ấn — ...]"
const SEAL_NOTE_RE = /\[(?:Khắc Ấn\s*—\s*)?([^·\]]+?)\s*·\s*([^\]]+)\]\s*([^「\n]+)?/;
const SEAL_STRIP_RE = /\s*\[(?:Khắc Ấn\s*—\s*)?[^·\]]+·\s*[^\]]+\][^\n]*(?:\s*「[^」]*」)?/g;

function parseSealSummaryRows(summary) {
  const raw = String(summary || '').replace(/\.$/, '').trim();
  if (!raw) return [];
  return raw
    .split(/\s*,\s*/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const m = part.match(/^(.*?)\s*([+−-]\d[\d.,]*\s*(?:%|ô|lượt)?)$/);
      if (m) return { label: m[1].trim(), value: m[2].trim() };
      return { label: part, value: '' };
    });
}

function installItemCardSealEnhancer(tt) {
  if (typeof document === 'undefined' || !document.body) return;
  if (document.body.dataset.kalvCardEnhancer === '1') return;
  document.body.dataset.kalvCardEnhancer = '1';

  // Tooltip điển tích dùng chung khi rê chuột vào huy hiệu Khắc Ấn trên thẻ vật phẩm
  let cardTipEl = null;
  const ensureCardTip = () => {
    if (cardTipEl && cardTipEl.isConnected) return cardTipEl;
    cardTipEl = document.createElement('div');
    cardTipEl.className = 'kalv-lore-tip';
    cardTipEl.hidden = true;
    document.body.append(cardTipEl);
    return cardTipEl;
  };
  const hideCardTip = () => {
    if (cardTipEl) cardTipEl.hidden = true;
  };
  const positionCardTip = (ev) => {
    if (!cardTipEl || cardTipEl.hidden) return;
    const pad = 14;
    const rect = cardTipEl.getBoundingClientRect();
    let x = ev.clientX + pad;
    let y = ev.clientY + pad;
    if (x + rect.width > window.innerWidth - 10) x = Math.max(10, ev.clientX - rect.width - pad);
    if (y + rect.height > window.innerHeight - 10) y = Math.max(10, ev.clientY - rect.height - pad);
    cardTipEl.style.left = `${x}px`;
    cardTipEl.style.top = `${y}px`;
  };
  const bindCardTip = (target, meta) => {
    target.addEventListener('mouseenter', (ev) => {
      const tip = ensureCardTip();
      tip.className = `kalv-lore-tip tier-${meta.tier.id}`;
      tip.innerHTML = '';
      const head = document.createElement('div');
      head.className = 'kalv-tip-head';
      const ttl = document.createElement('strong');
      ttl.textContent = meta.affixName || meta.tier.label;
      const bdg = document.createElement('span');
      bdg.className = `kalv-badge tier-${meta.tier.id}`;
      bdg.append(createTierIconEl(meta.tier.id), document.createTextNode(`${meta.tier.label} · ×${meta.tier.priceMult}`));
      head.append(ttl, bdg);
      tip.append(head);
      if (meta.lore) {
        const lEl = document.createElement('div');
        lEl.className = 'kalv-tip-lore';
        lEl.textContent = `“${meta.lore}”`;
        tip.append(lEl);
      }
      if (meta.summary) {
        const sEl = document.createElement('div');
        sEl.className = 'kalv-tip-stats';
        sEl.textContent = meta.summary;
        tip.append(sEl);
      }
      tip.hidden = false;
      positionCardTip(ev);
    });
    target.addEventListener('mousemove', positionCardTip);
    target.addEventListener('mouseleave', hideCardTip);
  };

  let cacheKey = '';
  let byTitleMap = new Map();

  const rebuildMap = () => {
    const run = tt?.state?.()?.run;
    const variants = run?.itemVariants;
    const keys = variants ? Object.keys(variants) : [];
    const nextKey = `${run?.seed || ''}|${keys.length}`;
    if (nextKey === cacheKey) return byTitleMap;
    cacheKey = nextKey;
    const map = new Map();
    if (variants) {
      for (const vid of keys) {
        const rec = variants[vid];
        if (!rec || !isOwnVariantMod(rec.mod)) continue;
        const item = tt?.content?.items?.get?.(vid) || rec.patch;
        const ten = String(item?.ten || rec?.patch?.ten || '').trim();
        if (!ten) continue;
        const meta = detectVariantMeta(item || rec.patch);
        if (!meta) continue;
        const affixObj = meta.affixName ? AFFIX_BY_NAME.get(meta.affixName) : null;
        map.set(ten, {
          tier: meta.tier,
          affixName: meta.affixName || meta.tier.label,
          summary: affixObj?.summary || meta.summary || '',
          lore: affixObj?.lore || meta.tier.lore || '',
        });
      }
    }
    byTitleMap = map;
    return byTitleMap;
  };

  const stripTierSuffix = (title, tier) => {
    if (!title || !tier) return title;
    const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const labels = [tier.label, ...(tier.legacyLabels || [])]
      .sort((a, b) => b.length - a.length)
      .map(esc)
      .join('|');
    // Gỡ hậu tố " · <Tên Bậc>" (kể cả tên cũ trong save) ở cuối tên vật phẩm vì đã có huy hiệu ngay bên dưới
    const re = new RegExp(`\\s*[·•\\-—]+\\s*(?:${labels})\\s*$`, 'i');
    const stripped = title.replace(re, '').trim();
    return stripped || title;
  };

  const resolveCardMeta = (card) => {
    const titleEl = card.querySelector('.bnv-tt-ten, .ui-the-vat-ten, h2, h3, h4, b');
    const liveTitle = (titleEl?.textContent || '').replace(/\s+/g, ' ').trim();
    if (!liveTitle) return null;
    // Nếu React vừa đổi sang vật phẩm khác, liveTitle sẽ khác kalvCleanTitle -> dùng liveTitle mới
    const isSameCleaned = Boolean(
      titleEl?.dataset?.kalvOrigTitle && titleEl.dataset.kalvCleanTitle === liveTitle
    );
    const rawTitle = isSameCleaned ? titleEl.dataset.kalvOrigTitle : liveTitle;

    const descEl = card.querySelector('.bnv-tt-mo-ta');
    const rawDesc = descEl?.dataset?.kalvRawText ?? (descEl?.textContent || '');
    const noteMatch = rawDesc.match(SEAL_NOTE_RE) || (card.textContent || '').match(SEAL_NOTE_RE);
    const parsedTierLabel = noteMatch ? noteMatch[1].trim() : '';
    const parsedAffixName = noteMatch ? noteMatch[2].trim() : '';
    const parsedSummary = noteMatch && noteMatch[3] ? noteMatch[3].replace(/\.$/, '').trim() : '';

    const map = rebuildMap();
    if (map.has(rawTitle)) {
      const m = map.get(rawTitle);
      return {
        key: `${rawTitle}|${m.tier.id}|${m.affixName}`,
        rawTitle,
        ...m,
        summary: m.summary || parsedSummary,
      };
    }

    // Chỉ nhận diện theo hậu tố "· <Tên Bậc>" (kể cả legacy) ở cuối tên hoặc dòng [Bậc · Tên Ấn] trong mô tả
    // Tuyệt đối không dùng includes(tier.label) kẻo nhận nhầm vật phẩm gốc như "Huyền Văn Phấn", "Thiên Đạo Đan"...
    let matchedTier = null;
    for (const tier of TIERS_BY_SUFFIX_LEN) {
      const suffixes = [tier.suffix, ...(tier.legacyLabels || []).map((l) => `· ${l}`)];
      if (suffixes.some((sf) => rawTitle.endsWith(sf))) {
        matchedTier = tier;
        break;
      }
    }
    if (!matchedTier && parsedTierLabel) {
      matchedTier = TIER_BY_LABEL.get(parsedTierLabel.toLowerCase()) || null;
    }
    if (!matchedTier) return null;

    const affixObj = parsedAffixName ? AFFIX_BY_NAME.get(parsedAffixName) : null;
    return {
      key: `${rawTitle}|${matchedTier.id}|${parsedAffixName}`,
      rawTitle,
      tier: matchedTier,
      affixName: affixObj?.name || parsedAffixName || matchedTier.label,
      summary: affixObj?.summary || parsedSummary || '',
      lore: affixObj?.lore || matchedTier.lore || '',
    };
  };

  const enhanceAllCards = () => {
    const cards = document.querySelectorAll('.ui-the-vat, .bnv-tt');
    if (!cards.length) return;
    for (const card of cards) {
      const meta = resolveCardMeta(card);
      const titleEl = card.querySelector('.bnv-tt-ten, .ui-the-vat-ten');
      const existingBadgeRow = card.querySelector('.kalv-card-seal-row');
      const existingNativeSec = card.querySelector('.kalv-native-section');
      const oldBox = card.querySelector('.kalv-item-seal-box');
      if (oldBox) oldBox.remove();

      if (!meta) {
        if (existingBadgeRow) existingBadgeRow.remove();
        if (existingNativeSec) existingNativeSec.remove();
        if (titleEl?.dataset) {
          delete titleEl.dataset.kalvOrigTitle;
          delete titleEl.dataset.kalvCleanTitle;
        }
        continue;
      }

      // Gỡ hậu tố " · Linh Ấn" thừa trên tiêu đề thẻ vật phẩm (vì đã hiển thị huy hiệu rực sáng ngay bên dưới)
      if (titleEl) {
        const cleanTitle = stripTierSuffix(meta.rawTitle, meta.tier);
        if (cleanTitle !== meta.rawTitle) {
          titleEl.dataset.kalvOrigTitle = meta.rawTitle;
          titleEl.dataset.kalvCleanTitle = cleanTitle;
          if ((titleEl.textContent || '').replace(/\s+/g, ' ').trim() !== cleanTitle) {
            titleEl.textContent = cleanTitle;
          }
        }
      }

      const isCompact = card.classList.contains('ui-the-vat-gon');
      const sigKey = `${meta.key}|${isCompact ? 'c' : 'f'}`;

      // 1. Huy hiệu Khắc Ấn 3 cột phát sáng (Icon riêng bậc | Bậc trên + Tên Ấn dưới | ×Hệ số) ngay DƯỚI TÊN VẬT PHẨM
      if (!existingBadgeRow || existingBadgeRow.dataset.kalvKey !== sigKey) {
        if (existingBadgeRow) existingBadgeRow.remove();
        if (titleEl && titleEl.parentNode) {
          const row = document.createElement('div');
          const hasDistinctAffix = Boolean(meta.affixName && meta.affixName !== meta.tier.label);

          row.className = `kalv-card-seal-row tier-${meta.tier.id}`;
          row.dataset.kalvKey = sigKey;

          const pill = document.createElement('div');
          pill.className = `kalv-badge kalv-card-badge tier-${meta.tier.id}`;

          const iconEl = createTierIconEl(meta.tier.id, 'kalv-card-badge-icon');

          const midEl = document.createElement('div');
          midEl.className = 'kalv-card-badge-mid';
          const tierSpan = document.createElement('span');
          tierSpan.className = 'kalv-card-badge-tier';
          tierSpan.textContent = meta.tier.label;
          midEl.append(tierSpan);
          if (hasDistinctAffix) {
            const affixSpan = document.createElement('span');
            affixSpan.className = 'kalv-card-badge-affix';
            affixSpan.textContent = meta.affixName;
            midEl.append(affixSpan);
          }

          const multEl = document.createElement('span');
          multEl.className = 'kalv-card-badge-mult';
          multEl.textContent = `×${meta.tier.priceMult}`;

          pill.append(iconEl, midEl, multEl);
          bindCardTip(pill, meta);

          row.append(pill);
          titleEl.insertAdjacentElement('afterend', row);
        }
      }

      // 2. Khối thông tin Khắc Ấn chuẩn bố cục bảng chỉ số của game (.bnv-tt-bang) + điển tích
      if (!existingNativeSec || existingNativeSec.dataset.kalvKey !== sigKey) {
        if (existingNativeSec) existingNativeSec.remove();
        const rows = parseSealSummaryRows(meta.summary);
        if (rows.length > 0 || meta.lore) {
          const sec = document.createElement('div');
          sec.className = `kalv-native-section tier-${meta.tier.id}${isCompact ? ' is-compact' : ''}`;
          sec.dataset.kalvKey = sigKey;

          const head = document.createElement('div');
          head.className = 'kalv-native-head';
          const hTitle = document.createElement('span');
          hTitle.className = 'kalv-native-title';
          hTitle.textContent = meta.affixName && meta.affixName !== meta.tier.label
            ? `Khắc Ấn · ${meta.affixName}`
            : `Khắc Ấn · ${meta.tier.label}`;
          const hSub = document.createElement('span');
          hSub.className = 'kalv-native-sub';
          hSub.textContent = `${meta.tier.label} · ×${meta.tier.priceMult}`;
          head.append(hTitle, hSub);
          sec.append(head);

          if (rows.length > 0) {
            const dl = document.createElement('dl');
            dl.className = 'bnv-tt-bang kalv-native-dl';
            for (const r of rows) {
              const rowDiv = document.createElement('div');
              const dt = document.createElement('dt');
              dt.textContent = r.label;
              const dd = document.createElement('dd');
              dd.className = 'kalv-native-val';
              dd.textContent = r.value;
              rowDiv.append(dt, dd);
              dl.append(rowDiv);
            }
            sec.append(dl);
          }

          if (meta.lore && !isCompact) {
            const loreEl = document.createElement('div');
            loreEl.className = 'kalv-native-lore';
            loreEl.textContent = `“${meta.lore}”`;
            sec.append(loreEl);
          }

          const descWrap = card.querySelector('.bnv-tt-mo-ta-khung, .bnv-tt-mo-ta');
          if (descWrap && descWrap.parentNode) {
            descWrap.parentNode.insertBefore(sec, descWrap);
          } else {
            card.append(sec);
          }
        }
      }

      // 3. Làm sạch dòng chữ thô "[Đạo Vận · Pháp Nguyên] ..." bị lặp trong đoạn mô tả gốc ở dưới
      const descEl = card.querySelector('.bnv-tt-mo-ta');
      if (descEl) {
        const curText = descEl.textContent || '';
        if (SEAL_NOTE_RE.test(curText)) {
          descEl.dataset.kalvRawText = curText;
          const cleaned = curText.replace(SEAL_STRIP_RE, '').replace(/\n{2,}/g, '\n').trim();
          if (cleaned !== curText) {
            descEl.textContent = cleaned;
          }
        }
      }
    }
  };

  let rafId = 0;
  const schedule = () => {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      try { enhanceAllCards(); } catch {}
      try { enhanceFilterPopover(tt); } catch {}
    });
  };

  const mo = new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.target instanceof Element && m.target.closest('.kalv-card-seal-row, .kalv-hover-seal-row, .kalv-native-section, .kalv-lore-tip, .kalv-filter-section, .ui-hover-tip')) continue;
      if (document.querySelector('.ui-the-vat, .bnv-tt, .ui-filter-pop .ui-filter-body')) {
        schedule();
        break;
      }
    }
  });
  mo.observe(document.body, { childList: true, subtree: true });
  schedule();
}

// =========================================================================
// BỘ LỌC KHẮC ẤN TRONG HỘP THOẠI "BỘ LỌC" TÚI ĐỒ / TIỆM (.ui-filter-pop)
// =========================================================================
const activeSealFilters = new Set();
const sealFilterListeners = new Set();

function notifySealFilterChange() {
  for (const fn of sealFilterListeners) {
    try { fn(); } catch {}
  }
  try {
    const hasFilter = activeSealFilters.size > 0;
    document.querySelectorAll('.ui-filter-toggle').forEach((btn) => {
      btn.classList.toggle('kalv-filter-active', hasFilter);
    });
  } catch {}
}

export function onSealFilterChange(fn) {
  if (typeof fn !== 'function') return () => {};
  sealFilterListeners.add(fn);
  return () => sealFilterListeners.delete(fn);
}

export function getSealFilterKey() {
  if (!activeSealFilters.size) return '';
  return [...activeSealFilters].sort().join(',');
}

export function matchesSealFilter(sealTier) {
  if (!activeSealFilters.size) return true;
  if (activeSealFilters.has('any') && Boolean(sealTier)) return true;
  if (activeSealFilters.has('none') && !sealTier) return true;
  if (sealTier && activeSealFilters.has(sealTier)) return true;
  return false;
}

function enhanceFilterPopover(tt) {
  const bodies = document.querySelectorAll('.ui-filter-pop .ui-filter-body');
  if (!bodies.length) return;
  const counts = countOwnedByTier(tt);

  for (const body of bodies) {
    // Chỉ gắn vào Bộ lọc vật phẩm (có mục Bậc / Cảnh giới / Hệ)
    const headings = [...body.querySelectorAll(':scope > section:not(.kalv-filter-section) > h4')].map((h) => (h.textContent || '').trim());
    if (!headings.some((t) => /Bậc|Cảnh giới|Hệ/i.test(t))) continue;

    // Gắn nghe nút "Bỏ lọc" ở chân popover (1 lần duy nhất)
    const pop = body.closest('.ui-filter-pop');
    const clearBtn = pop ? [...pop.querySelectorAll('.ui-filter-foot button')].find((b) => /Bỏ lọc/i.test(b.textContent || '')) : null;
    if (clearBtn && clearBtn.dataset.kalvClearBound !== '1') {
      clearBtn.dataset.kalvClearBound = '1';
      clearBtn.addEventListener('click', () => {
        if (activeSealFilters.size) {
          activeSealFilters.clear();
          notifySealFilterChange();
          enhanceFilterPopover(tt);
        }
      });
    }

    const tierList = Object.values(TIERS).filter((t) => (counts[t.id] || 0) > 0 || activeSealFilters.has(t.id));
    const renderSig = `${getSealFilterKey()}|${tierList.map((t) => `${t.id}:${counts[t.id] || 0}`).join(',')}`;
    let sec = body.querySelector(':scope > section.kalv-filter-section');
    if (sec && sec.dataset.kalvSig === renderSig) continue;
    if (!sec) {
      sec = document.createElement('section');
      sec.className = 'kalv-filter-section';
      body.append(sec);
    }
    sec.dataset.kalvSig = renderSig;
    sec.replaceChildren();

    const h4 = document.createElement('h4');
    h4.className = 'kalv-filter-h4';
    h4.append(document.createTextNode('Khắc Ấn'));
    if (activeSealFilters.size > 0) {
      const clr = document.createElement('button');
      clr.type = 'button';
      clr.className = 'kalv-filter-clear';
      clr.textContent = 'Bỏ lọc ấn';
      clr.addEventListener('click', (ev) => {
        ev.stopPropagation();
        activeSealFilters.clear();
        notifySealFilterChange();
        enhanceFilterPopover(tt);
      });
      h4.append(clr);
    }
    sec.append(h4);

    const chips = document.createElement('div');
    chips.className = 'ui-filter-chips';

    const makeChip = ({ value, label, tierId = '', count = null }) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ui-filter-chip kalv-filter-chip${tierId ? ` tier-${tierId}` : ''}`;
      const pressed = activeSealFilters.has(value);
      btn.setAttribute('aria-pressed', pressed ? 'true' : 'false');
      if (tierId) {
        btn.append(createTierIconEl(tierId, 'kalv-filter-chip-ico'));
      }
      const txt = count !== null ? `${label} (${count})` : label;
      btn.append(document.createTextNode(txt));
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (activeSealFilters.has(value)) activeSealFilters.delete(value);
        else {
          if (value === 'none') activeSealFilters.clear();
          else activeSealFilters.delete('none');
          activeSealFilters.add(value);
        }
        notifySealFilterChange();
        enhanceFilterPopover(tt);
      });
      return btn;
    };

    chips.append(
      makeChip({ value: 'any', label: 'Có Khắc Ấn', count: counts.total || 0 }),
      makeChip({ value: 'none', label: 'Chưa khắc' }),
    );
    for (const tier of tierList) {
      chips.append(makeChip({ value: tier.id, label: tier.label, tierId: tier.id, count: counts[tier.id] || 0 }));
    }

    sec.append(chips);
  }
}

// Lấy ID bậc Khắc Ấn (linh..dao_bao) của vật phẩm theo itemId (O(1), không đụng DOM)
export function getSealTierId(ttApi, itemId) {
  if (!itemId) return '';
  try {
    const item = ttApi?.content?.items?.get?.(itemId) || ttApi?.state?.()?.run?.itemVariants?.[itemId]?.patch;
    const meta = detectVariantMeta(item);
    return meta?.tier?.id || '';
  } catch {
    return '';
  }
}

// Tạo huy hiệu Khắc Ấn gọn chuẩn React-safe để gắn trực tiếp vào slot itemTooltip chính thức của game
export function createHoverSealRow(ttApi, itemId) {
  if (!itemId) return null;
  try {
    const item = ttApi?.content?.items?.get?.(itemId) || ttApi?.state?.()?.run?.itemVariants?.[itemId]?.patch;
    const meta = detectVariantMeta(item);
    if (!meta?.tier) return null;
    const row = document.createElement('div');
    row.className = `kalv-hover-seal-row tier-${meta.tier.id}`;
    row.dataset.kalvTier = meta.tier.id;
    const pill = document.createElement('span');
    pill.className = `kalv-badge kalv-hover-badge tier-${meta.tier.id}`;
    pill.append(createTierIconEl(meta.tier.id), document.createTextNode(meta.tier.label));
    row.append(pill);
    return row;
  } catch {
    return null;
  }
}

export const subMod = __subModQueue[0] || null;
